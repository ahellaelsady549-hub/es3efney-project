BEGIN;

CREATE OR REPLACE FUNCTION public.get_doctor_profiles_public()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  specialty text,
  bio text,
  workplace_type text,
  workplace_name text,
  rating numeric,
  rating_count integer,
  is_verified boolean,
  full_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d.id, d.user_id, d.specialty, d.bio, d.workplace_type, d.workplace_name,
         d.rating, d.rating_count, d.is_verified, p.full_name, p.avatar_url
  FROM public.doctors AS d
  LEFT JOIN public.profiles AS p ON p.user_id = d.user_id
  WHERE auth.uid() IS NOT NULL
    AND d.user_id <> auth.uid()
    AND d.is_verified = true
    AND NOT EXISTS (
      SELECT 1 FROM public.community_bans AS b WHERE b.user_id = d.user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.chat_bans AS cb
      WHERE cb.target_user_id = d.user_id
        AND (cb.expires_at IS NULL OR cb.expires_at > now())
    );
$$;

REVOKE ALL ON FUNCTION public.get_doctor_profiles_public() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_doctor_profiles_public() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_reportable_users(p_search text)
RETURNS TABLE (
  user_id uuid,
  full_name text,
  avatar_url text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  search_term text := btrim(COALESCE(p_search, ''));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF char_length(search_term) < 2 OR char_length(search_term) > 60 THEN
    RAISE EXCEPTION 'Search must be between 2 and 60 characters';
  END IF;

  RETURN QUERY
  SELECT p.user_id, p.full_name, p.avatar_url
  FROM public.profiles AS p
  WHERE p.user_id <> auth.uid()
    AND p.full_name IS NOT NULL
    AND position(lower(search_term) IN lower(p.full_name)) > 0
    AND NOT EXISTS (
      SELECT 1 FROM public.doctors AS d WHERE d.user_id = p.user_id
    )
  ORDER BY lower(p.full_name), p.user_id
  LIMIT 25;
END;
$$;

REVOKE ALL ON FUNCTION public.get_reportable_users(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_reportable_users(text) TO authenticated;

CREATE TABLE public.user_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('user', 'doctor')),
  target_user_id uuid,
  target_doctor_id uuid,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 10 AND 2000),
  image_path text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text CHECK (admin_notes IS NULL OR char_length(admin_notes) <= 5000),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_reports_target_matches_type CHECK (
    (target_type = 'user' AND target_user_id IS NOT NULL AND target_doctor_id IS NULL)
    OR (target_type = 'doctor' AND target_doctor_id IS NOT NULL AND target_user_id IS NULL)
  ),
  CONSTRAINT user_reports_image_owned_by_reporter CHECK (
    image_path IS NULL OR image_path LIKE reporter_id::text || '/%'
  )
);

CREATE INDEX user_reports_created_at_idx ON public.user_reports (created_at DESC);
CREATE INDEX user_reports_status_created_at_idx ON public.user_reports (status, created_at DESC);
CREATE INDEX user_reports_reporter_id_idx ON public.user_reports (reporter_id, created_at DESC);

ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reporters and admins can read reports" ON public.user_reports;
CREATE POLICY "Reporters and admins can read reports"
ON public.user_reports
FOR SELECT
TO authenticated
USING (
  reporter_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.user_role)
);

REVOKE ALL ON public.user_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_reports TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'user-reports',
  'user-reports',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Users upload their own report images" ON storage.objects;
CREATE POLICY "Users upload their own report images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-reports'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Reporters and admins can read report images" ON storage.objects;
CREATE POLICY "Reporters and admins can read report images"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'user-reports'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'admin'::public.user_role)
  )
);

DROP POLICY IF EXISTS "Users delete their own report images" ON storage.objects;
CREATE POLICY "Users delete their own report images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-reports'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE OR REPLACE FUNCTION public.create_user_report(
  p_target_type text,
  p_target_user_id uuid,
  p_target_doctor_id uuid,
  p_reason text,
  p_image_path text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage, pg_temp
AS $$
DECLARE
  reporter uuid := auth.uid();
  report_id uuid;
BEGIN
  IF reporter IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF char_length(btrim(COALESCE(p_reason, ''))) NOT BETWEEN 10 AND 2000 THEN
    RAISE EXCEPTION 'Report details must be between 10 and 2000 characters';
  END IF;
  IF p_target_type NOT IN ('user', 'doctor') THEN
    RAISE EXCEPTION 'Invalid report target type';
  END IF;

  IF p_target_type = 'user' THEN
    IF p_target_user_id IS NULL OR p_target_doctor_id IS NOT NULL OR p_target_user_id = reporter
      OR NOT EXISTS (
        SELECT 1 FROM public.profiles AS p
        WHERE p.user_id = p_target_user_id
          AND NOT EXISTS (
            SELECT 1 FROM public.doctors AS d WHERE d.user_id = p.user_id
          )
      ) THEN
      RAISE EXCEPTION 'Invalid user report target';
    END IF;
  ELSE
    IF p_target_doctor_id IS NULL OR p_target_user_id IS NOT NULL
      OR NOT EXISTS (
        SELECT 1 FROM public.doctors AS d
        WHERE d.id = p_target_doctor_id
          AND d.user_id <> reporter
          AND d.is_verified = true
          AND NOT EXISTS (
            SELECT 1 FROM public.community_bans AS b WHERE b.user_id = d.user_id
          )
          AND NOT EXISTS (
            SELECT 1 FROM public.chat_bans AS cb
            WHERE cb.target_user_id = d.user_id
              AND (cb.expires_at IS NULL OR cb.expires_at > now())
          )
      ) THEN
      RAISE EXCEPTION 'Invalid doctor report target';
    END IF;
  END IF;

  IF p_image_path IS NOT NULL AND (
    left(p_image_path, length(reporter::text) + 1) <> (reporter::text || '/')
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects AS object
      WHERE object.bucket_id = 'user-reports'
        AND object.name = p_image_path
    )
  ) THEN
    RAISE EXCEPTION 'Invalid report image';
  END IF;

  INSERT INTO public.user_reports (
    reporter_id, target_type, target_user_id, target_doctor_id, reason, image_path
  )
  VALUES (
    reporter, p_target_type, p_target_user_id, p_target_doctor_id, btrim(p_reason), p_image_path
  )
  RETURNING id INTO report_id;

  RETURN report_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_user_report(text, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_user_report(text, uuid, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_user_report(
  p_report_id uuid,
  p_status text,
  p_admin_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.user_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('reviewing', 'resolved', 'dismissed') THEN
    RAISE EXCEPTION 'Invalid report status';
  END IF;
  IF p_admin_notes IS NOT NULL AND char_length(p_admin_notes) > 5000 THEN
    RAISE EXCEPTION 'Administrator notes are too long';
  END IF;

  UPDATE public.user_reports
  SET status = p_status,
      admin_notes = NULLIF(btrim(p_admin_notes), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_report_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_user_report(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_user_report(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
