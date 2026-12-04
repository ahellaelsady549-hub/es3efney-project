CREATE OR REPLACE FUNCTION public.get_public_site_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT jsonb_build_object(
    'registered_users', (
      SELECT count(*)::integer
      FROM public.profiles AS profile
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.account_suspensions AS suspension
        WHERE suspension.user_id = profile.user_id
          AND suspension.ends_at > now()
      )
    ),
    'doctors', (
      SELECT count(*)::integer
      FROM public.doctors AS doctor
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.account_suspensions AS suspension
        WHERE suspension.user_id = doctor.user_id
          AND suspension.ends_at > now()
      )
    )
  );
$$;
