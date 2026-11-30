-- Newsletter consent is separate from account state. Existing accounts are
-- opted OUT; logging in and editing auth metadata never resubscribe anyone.
BEGIN;

CREATE TABLE public.newsletter_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  subscribed BOOLEAN NOT NULL DEFAULT FALSE,
  consent_version TEXT,
  consent_given_at TIMESTAMPTZ,
  consent_source TEXT CHECK (consent_source IN ('signup', 'settings')),
  unsubscribed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (NOT subscribed OR (consent_version IS NOT NULL AND consent_given_at IS NOT NULL AND consent_source IS NOT NULL))
);
ALTER TABLE public.newsletter_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.newsletter_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.newsletter_preferences TO authenticated;
GRANT UPDATE (subscribed) ON public.newsletter_preferences TO authenticated;
CREATE POLICY "Members read their own newsletter preference" ON public.newsletter_preferences
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Members update their own newsletter preference" ON public.newsletter_preferences
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE FUNCTION public.stamp_newsletter_preference()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.subscribed IS DISTINCT FROM OLD.subscribed THEN
    NEW.updated_at = clock_timestamp();
    IF NEW.subscribed THEN
      NEW.consent_version = 'newsletter-2026-11-09';
      NEW.consent_given_at = NEW.updated_at;
      NEW.consent_source = 'settings';
      NEW.unsubscribed_at = NULL;
    ELSE
      NEW.unsubscribed_at = NEW.updated_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER stamp_newsletter_preference BEFORE UPDATE ON public.newsletter_preferences
  FOR EACH ROW EXECUTE FUNCTION public.stamp_newsletter_preference();

CREATE FUNCTION public.initialize_newsletter_preference()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  opted_in BOOLEAN := COALESCE(NEW.raw_user_meta_data->'newsletter_opt_in' = 'true'::jsonb, FALSE)
    AND COALESCE(NEW.raw_user_meta_data->>'newsletter_consent_version' = 'newsletter-2026-11-09', FALSE);
BEGIN
  INSERT INTO public.newsletter_preferences (user_id, subscribed, consent_version, consent_given_at, consent_source)
  VALUES (NEW.id, opted_in, CASE WHEN opted_in THEN 'newsletter-2026-11-09' END,
    CASE WHEN opted_in THEN clock_timestamp() END, CASE WHEN opted_in THEN 'signup' END);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_newsletter_preference() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER initialize_newsletter_preference AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.initialize_newsletter_preference();

-- Backfill never interprets existing metadata as consent.
INSERT INTO public.newsletter_preferences (user_id) SELECT id FROM auth.users;
COMMIT;
