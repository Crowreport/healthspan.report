-- Run in the Supabase SQL editor as postgres after migration 022.
-- All test profile writes are rolled back. No account is created or changed.
BEGIN;
DO $$
DECLARE
  owner_id UUID;
  affected INTEGER;
BEGIN
  SELECT id INTO owner_id FROM auth.users ORDER BY created_at LIMIT 1;
  IF owner_id IS NULL THEN RAISE EXCEPTION 'An existing account is needed for this test'; END IF;
  PERFORM set_config('request.jwt.claim.sub', owner_id::TEXT, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  INSERT INTO public.member_profiles (user_id, display_name, introduction, interests)
  VALUES (owner_id, 'Profile permission test', 'Initial introduction', ARRAY['Nutrition', 'Fitness'])
  ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name,
    introduction = EXCLUDED.introduction, interests = EXCLUDED.interests;
  IF NOT EXISTS (SELECT 1 FROM public.member_profiles WHERE user_id = owner_id AND display_name = 'Profile permission test')
    THEN RAISE EXCEPTION 'Owner could not read the saved profile'; END IF;
  UPDATE public.member_profiles SET introduction = 'Updated introduction' WHERE user_id = owner_id;
  IF NOT EXISTS (SELECT 1 FROM public.member_profiles WHERE user_id = owner_id AND introduction = 'Updated introduction')
    THEN RAISE EXCEPTION 'Owner update did not persist'; END IF;

  BEGIN
    UPDATE public.member_profiles SET introduction = repeat('x', 501) WHERE user_id = owner_id;
    RAISE EXCEPTION 'Overlong introduction was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub', gen_random_uuid()::TEXT, true);
  IF EXISTS (SELECT 1 FROM public.member_profiles WHERE user_id = owner_id)
    THEN RAISE EXCEPTION 'Another member could read the profile'; END IF;
  UPDATE public.member_profiles SET introduction = 'Unauthorized edit' WHERE user_id = owner_id;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'Another member could edit the profile'; END IF;
  BEGIN
    INSERT INTO public.member_profiles (user_id, display_name) VALUES (owner_id, 'Forged owner');
    RAISE EXCEPTION 'Another member could insert for the owner';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN
    PERFORM * FROM public.member_profiles;
    RAISE EXCEPTION 'Anonymous access was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;
SELECT 'PASS: owner save/read/update, length constraint, cross-owner read/update/insert denied, anonymous access denied. All writes rolled back.' AS result;
