-- Run as postgres after migration 024. Fixtures and every write are rolled back.
BEGIN;
DO $$
DECLARE
  owner_id UUID := gen_random_uuid();
  other_id UUID := gen_random_uuid();
  string_id UUID := gen_random_uuid();
  affected INTEGER;
  consent_time TIMESTAMPTZ;
  account_before JSONB;
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    (owner_id, 'newsletter+' || owner_id::TEXT || '@example.invalid',
      jsonb_build_object('newsletter_opt_in', true, 'newsletter_consent_version', 'newsletter-2026-11-09')),
    (other_id, 'newsletter+' || other_id::TEXT || '@example.invalid', '{}'::jsonb),
    (string_id, 'newsletter+' || string_id::TEXT || '@example.invalid',
      jsonb_build_object('newsletter_opt_in', 'true', 'newsletter_consent_version', 'newsletter-2026-11-09'));
  IF NOT EXISTS (SELECT 1 FROM public.newsletter_preferences WHERE user_id = owner_id
    AND subscribed AND consent_given_at IS NOT NULL AND consent_source = 'signup')
    THEN RAISE EXCEPTION 'Explicit signup consent was not captured'; END IF;
  IF EXISTS (SELECT 1 FROM public.newsletter_preferences WHERE user_id IN (other_id, string_id) AND subscribed)
    THEN RAISE EXCEPTION 'Missing or non-boolean signup consent opted someone in'; END IF;
  SELECT to_jsonb(u) INTO account_before FROM public.users u WHERE id = owner_id;

  PERFORM set_config('request.jwt.claim.sub', owner_id::TEXT, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.newsletter_preferences SET subscribed = false WHERE user_id = owner_id;
  IF NOT EXISTS (SELECT 1 FROM public.newsletter_preferences WHERE user_id = owner_id
    AND NOT subscribed AND unsubscribed_at IS NOT NULL)
    THEN RAISE EXCEPTION 'Owner opt-out failed'; END IF;
  IF (SELECT to_jsonb(u) FROM public.users u WHERE id = owner_id) IS DISTINCT FROM account_before
    THEN RAISE EXCEPTION 'Opt-out changed account details'; END IF;
  UPDATE public.newsletter_preferences SET subscribed = true WHERE user_id = owner_id;
  SELECT consent_given_at INTO consent_time FROM public.newsletter_preferences WHERE user_id = owner_id;
  IF NOT EXISTS (SELECT 1 FROM public.newsletter_preferences WHERE user_id = owner_id
    AND subscribed AND consent_source = 'settings' AND unsubscribed_at IS NULL)
    THEN RAISE EXCEPTION 'Owner opt-in did not stamp evidence'; END IF;
  UPDATE public.newsletter_preferences SET subscribed = true WHERE user_id = owner_id;
  IF (SELECT consent_given_at FROM public.newsletter_preferences WHERE user_id = owner_id) IS DISTINCT FROM consent_time
    THEN RAISE EXCEPTION 'Repeated save rewrote consent evidence'; END IF;
  BEGIN
    UPDATE public.newsletter_preferences SET consent_given_at = NULL WHERE user_id = owner_id;
    RAISE EXCEPTION 'A member could forge consent evidence';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.newsletter_preferences(user_id) VALUES (gen_random_uuid());
    RAISE EXCEPTION 'A member could insert preference identities';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.newsletter_preferences WHERE user_id = owner_id;
    RAISE EXCEPTION 'A member could delete the consent record';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', other_id::TEXT, true);
  IF EXISTS (SELECT 1 FROM public.newsletter_preferences WHERE user_id = owner_id)
    THEN RAISE EXCEPTION 'Cross-owner read was allowed'; END IF;
  UPDATE public.newsletter_preferences SET subscribed = false WHERE user_id = owner_id;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'Cross-owner update was allowed'; END IF;
  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN
    PERFORM * FROM public.newsletter_preferences;
    RAISE EXCEPTION 'Anonymous preference access was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
  UPDATE public.newsletter_preferences SET subscribed = false WHERE user_id = owner_id;
  UPDATE auth.users SET raw_user_meta_data = jsonb_build_object('newsletter_opt_in', true,
    'newsletter_consent_version', 'newsletter-2026-11-09') WHERE id = owner_id;
  IF EXISTS (SELECT 1 FROM public.newsletter_preferences WHERE user_id = owner_id AND subscribed)
    THEN RAISE EXCEPTION 'Updating auth metadata silently resubscribed the member'; END IF;
END;
$$;
ROLLBACK;
SELECT 'PASS: signup consent, default opt-out, owner update, evidence, idempotence, account preservation, cross-owner and anonymous denial, metadata cannot resubscribe. All fixtures rolled back.' AS result;
