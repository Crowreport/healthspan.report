-- Run as postgres after migration 023. Every fixture/write is rolled back.
BEGIN;
DO $$
DECLARE
  fixture_id UUID := gen_random_uuid();
  affected INTEGER;
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES (fixture_id, 'auth-test+' || fixture_id::TEXT || '@example.invalid',
    jsonb_build_object('username', 'authtest_' || left(replace(fixture_id::TEXT, '-', ''), 11),
      'first_name', 'Auth', 'last_name', 'Test', 'role', 'admin'));
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = fixture_id AND role = 'member')
    THEN RAISE EXCEPTION 'Signup metadata was able to grant an elevated role'; END IF;
  PERFORM set_config('request.jwt.claim.sub', fixture_id::TEXT, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.users SET first_name = 'Updated' WHERE id = fixture_id;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Allowed account name update failed'; END IF;
  BEGIN
    UPDATE public.users SET role = 'admin' WHERE id = fixture_id;
    RAISE EXCEPTION 'Member role escalation was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.users SET email = 'changed@example.invalid' WHERE id = fixture_id;
    RAISE EXCEPTION 'Direct account email mutation was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.users (id, username, first_name, last_name, role, email)
      VALUES (fixture_id, 'forged_member', 'Test', 'Test', 'admin', 'forged@example.invalid');
    RAISE EXCEPTION 'Direct privileged profile insert was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;
SELECT 'PASS: signup forces member role; permitted name updates work; role/email mutation and direct inserts denied. All fixtures rolled back.' AS result;
