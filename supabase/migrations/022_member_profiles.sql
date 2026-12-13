-- Member-editable details live separately from credentials and account roles.
-- Profiles are owner-only until Community visibility rules are approved.
CREATE TABLE IF NOT EXISTS public.member_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 60),
  introduction TEXT NOT NULL DEFAULT '' CHECK (char_length(introduction) <= 500),
  interests TEXT[] NOT NULL DEFAULT '{}' CHECK (
    cardinality(interests) <= 5
    AND array_position(interests, NULL) IS NULL
    AND interests <@ ARRAY['Healthy aging', 'Nutrition', 'Fitness', 'Sleep',
      'Mental wellbeing', 'Research', 'Caregiving', 'Community']::TEXT[]
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.member_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.member_profiles TO authenticated;

DROP POLICY IF EXISTS "Members read their own profile" ON public.member_profiles;
CREATE POLICY "Members read their own profile" ON public.member_profiles
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Members create their own profile" ON public.member_profiles;
CREATE POLICY "Members create their own profile" ON public.member_profiles
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Members update their own profile" ON public.member_profiles;
CREATE POLICY "Members update their own profile" ON public.member_profiles
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP TRIGGER IF EXISTS update_member_profiles_updated_at ON public.member_profiles;
CREATE TRIGGER update_member_profiles_updated_at
  BEFORE UPDATE ON public.member_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
