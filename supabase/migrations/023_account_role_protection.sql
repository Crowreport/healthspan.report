-- Account profile editing must not grant a member control over their role.
-- Existing roles are preserved. Service-role administration is unchanged.
REVOKE INSERT, UPDATE ON public.users FROM PUBLIC, anon, authenticated;
GRANT UPDATE (username, first_name, last_name) ON public.users TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.users (id, username, first_name, last_name, role, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || SUBSTRING(NEW.id::TEXT, 1, 8)),
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    'member',
    NEW.email
  );
  RETURN NEW;
END;
$$;
