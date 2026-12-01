CREATE TABLE IF NOT EXISTS public.account_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ends_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 5 AND 1000),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > created_at)
);

CREATE INDEX IF NOT EXISTS account_suspensions_user_end_idx
  ON public.account_suspensions (user_id, ends_at DESC);

CREATE TABLE IF NOT EXISTS public.terms_acceptances (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.terms_acceptances ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.terms_acceptances TO authenticated;

DROP POLICY IF EXISTS "Users view their own terms acceptance" ON public.terms_acceptances;
CREATE POLICY "Users view their own terms acceptance"
ON public.terms_acceptances FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users accept current terms for themselves" ON public.terms_acceptances;
CREATE POLICY "Users accept current terms for themselves"
ON public.terms_acceptances FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update their own terms acceptance" ON public.terms_acceptances;
CREATE POLICY "Users update their own terms acceptance"
ON public.terms_acceptances FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

ALTER TABLE public.account_suspensions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.account_suspensions TO authenticated;

DROP POLICY IF EXISTS "Users view their own account restrictions" ON public.account_suspensions;
CREATE POLICY "Users view their own account restrictions"
ON public.account_suspensions FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage account restrictions" ON public.account_suspensions;
CREATE POLICY "Admins manage account restrictions"
ON public.account_suspensions FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.user_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.user_role));

CREATE OR REPLACE FUNCTION public.current_user_is_suspended()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.account_suspensions AS suspension
      WHERE suspension.user_id = auth.uid()
        AND suspension.ends_at > now()
    );
$$;

REVOKE ALL ON FUNCTION public.current_user_is_suspended() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_is_suspended() TO authenticated;

DO $$
DECLARE
  table_name text;
  restricted_tables text[] := ARRAY[
    'profiles', 'doctors', 'user_diseases', 'user_medications', 'user_diet_plans',
    'user_personality_results', 'gym_nutrition_goals', 'gym_user_program',
    'gym_workout_logs', 'gym_food_logs', 'gym_video_analyses', 'conversations',
    'messages', 'doctor_bookings', 'identity_applications',
    'doctor_verification_requests', 'user_reports', 'community_posts',
    'community_likes', 'first_aid_learning_stats',
    'first_aid_lesson_completions', 'first_aid_runner_records',
    'first_aid_simulator_progress', 'first_aid_daily_missions', 'ask_me_history',
    'student_learning_items', 'chat_notifications', 'appointment_notifications',
    'doctor_application_notifications', 'web_push_subscriptions'
  ];
BEGIN
  FOREACH table_name IN ARRAY restricted_tables LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.%I',
        'Block suspended accounts',
        table_name
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.current_user_is_suspended()) WITH CHECK (NOT public.current_user_is_suspended())',
        'Block suspended accounts',
        table_name
      );
    END IF;
  END LOOP;
END;
$$;

CREATE TABLE IF NOT EXISTS public.admin_action_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  target_user_id uuid,
  action text NOT NULL,
  resource_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_action_audit_created_idx
  ON public.admin_action_audit (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_action_audit_resource_idx
  ON public.admin_action_audit (resource_id, created_at DESC);

ALTER TABLE public.admin_action_audit ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.admin_action_audit TO authenticated;
GRANT ALL ON public.admin_action_audit TO service_role;

DROP POLICY IF EXISTS "Admins view platform audit history" ON public.admin_action_audit;
CREATE POLICY "Admins view platform audit history"
ON public.admin_action_audit FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.user_role));

CREATE TABLE IF NOT EXISTS public.admin_support_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_support_threads_user_updated_idx
  ON public.admin_support_threads (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS admin_support_threads_status_updated_idx
  ON public.admin_support_threads (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.admin_support_threads(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_support_messages_thread_created_idx
  ON public.admin_support_messages (thread_id, created_at);

CREATE TABLE IF NOT EXISTS public.admin_support_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  thread_id uuid NOT NULL REFERENCES public.admin_support_threads(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.admin_support_messages(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  preview text NOT NULL DEFAULT '',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recipient_user_id, message_id)
);

CREATE INDEX IF NOT EXISTS admin_support_notifications_recipient_created_idx
  ON public.admin_support_notifications (recipient_user_id, created_at DESC);

ALTER TABLE public.admin_support_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_support_notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.admin_support_threads TO authenticated;
GRANT SELECT, INSERT ON public.admin_support_messages TO authenticated;
GRANT SELECT ON public.admin_support_notifications TO authenticated;
GRANT UPDATE (is_read) ON public.admin_support_notifications TO authenticated;
GRANT ALL ON public.admin_support_threads, public.admin_support_messages,
  public.admin_support_notifications TO service_role;

DROP POLICY IF EXISTS "Users and admins view support threads" ON public.admin_support_threads;
CREATE POLICY "Users and admins view support threads"
ON public.admin_support_threads FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.user_role));

DROP POLICY IF EXISTS "Users and admins create support threads" ON public.admin_support_threads;
CREATE POLICY "Users and admins create support threads"
ON public.admin_support_threads FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.user_role))
);

DROP POLICY IF EXISTS "Admins update support thread status" ON public.admin_support_threads;
CREATE POLICY "Admins update support thread status"
ON public.admin_support_threads FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.user_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.user_role));

DROP POLICY IF EXISTS "Participants view support messages" ON public.admin_support_messages;
CREATE POLICY "Participants view support messages"
ON public.admin_support_messages FOR SELECT TO authenticated
USING (
  sender_user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.user_role)
  OR EXISTS (
    SELECT 1 FROM public.admin_support_threads AS thread
    WHERE thread.id = thread_id AND thread.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Participants send support messages" ON public.admin_support_messages;
CREATE POLICY "Participants send support messages"
ON public.admin_support_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.admin_support_threads AS thread
    WHERE thread.id = thread_id
      AND thread.status = 'open'
      AND (
        thread.user_id = auth.uid()
        OR public.has_role(auth.uid(), 'admin'::public.user_role)
      )
  )
);

DROP POLICY IF EXISTS "Users view their support notifications" ON public.admin_support_notifications;
CREATE POLICY "Users view their support notifications"
ON public.admin_support_notifications FOR SELECT TO authenticated
USING (recipient_user_id = auth.uid());

DROP POLICY IF EXISTS "Users mark their support notifications read" ON public.admin_support_notifications;
CREATE POLICY "Users mark their support notifications read"
ON public.admin_support_notifications FOR UPDATE TO authenticated
USING (recipient_user_id = auth.uid())
WITH CHECK (recipient_user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.notify_admin_support_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  thread_user_id uuid;
  sender_is_admin boolean;
BEGIN
  UPDATE public.admin_support_threads
  SET updated_at = now()
  WHERE id = NEW.thread_id
  RETURNING user_id INTO thread_user_id;

  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = NEW.sender_user_id AND role::text = 'admin'
  ) INTO sender_is_admin;

  IF sender_is_admin THEN
    INSERT INTO public.admin_support_notifications (
      recipient_user_id, thread_id, message_id, sender_user_id, preview
    )
    SELECT thread_user_id, NEW.thread_id, NEW.id, NEW.sender_user_id,
      left(NEW.content, 160)
    WHERE thread_user_id <> NEW.sender_user_id
    ON CONFLICT (recipient_user_id, message_id) DO NOTHING;
  ELSE
    INSERT INTO public.admin_support_notifications (
      recipient_user_id, thread_id, message_id, sender_user_id, preview
    )
    SELECT roles.user_id, NEW.thread_id, NEW.id, NEW.sender_user_id,
      left(NEW.content, 160)
    FROM public.user_roles AS roles
    WHERE roles.role::text = 'admin'
      AND roles.user_id <> NEW.sender_user_id
    ON CONFLICT (recipient_user_id, message_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_admin_support_message() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_admin_support_message ON public.admin_support_messages;
CREATE TRIGGER notify_admin_support_message
AFTER INSERT ON public.admin_support_messages
FOR EACH ROW EXECUTE FUNCTION public.notify_admin_support_message();

CREATE TABLE IF NOT EXISTS public.admin_session_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.doctor_bookings(id) ON DELETE SET NULL,
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('upcoming', 'session_started')),
  title_ar text NOT NULL,
  title_en text NOT NULL,
  body_ar text NOT NULL,
  body_en text NOT NULL,
  href text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (booking_id, recipient_user_id, event_type)
);

CREATE INDEX IF NOT EXISTS admin_session_notifications_recipient_created_idx
  ON public.admin_session_notifications (recipient_user_id, created_at DESC);

ALTER TABLE public.admin_session_notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.admin_session_notifications TO authenticated;
GRANT UPDATE (is_read) ON public.admin_session_notifications TO authenticated;
GRANT ALL ON public.admin_session_notifications TO service_role;

DROP POLICY IF EXISTS "Admins view session notifications" ON public.admin_session_notifications;
CREATE POLICY "Admins view session notifications"
ON public.admin_session_notifications FOR SELECT TO authenticated
USING (
  recipient_user_id = auth.uid()
  AND public.has_role(auth.uid(), 'admin'::public.user_role)
);

DROP POLICY IF EXISTS "Admins mark session notifications read" ON public.admin_session_notifications;
CREATE POLICY "Admins mark session notifications read"
ON public.admin_session_notifications FOR UPDATE TO authenticated
USING (
  recipient_user_id = auth.uid()
  AND public.has_role(auth.uid(), 'admin'::public.user_role)
)
WITH CHECK (
  recipient_user_id = auth.uid()
  AND public.has_role(auth.uid(), 'admin'::public.user_role)
);

CREATE OR REPLACE FUNCTION public.notify_admins_of_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  conversation uuid;
  event_name text;
BEGIN
  IF NEW.status::text <> 'confirmed' THEN
    RETURN NEW;
  END IF;
  IF NEW.ends_at <= now() THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.conversations (user_id, doctor_id)
  VALUES (NEW.user_id, NEW.doctor_id)
  ON CONFLICT (user_id, doctor_id) DO NOTHING;

  SELECT id INTO conversation
  FROM public.conversations
  WHERE user_id = NEW.user_id AND doctor_id = NEW.doctor_id
  LIMIT 1;

  event_name := CASE WHEN NEW.starts_at <= now() THEN 'session_started' ELSE 'upcoming' END;

  INSERT INTO public.admin_session_notifications (
    recipient_user_id, booking_id, conversation_id, event_type,
    title_ar, title_en, body_ar, body_en, href
  )
  SELECT
    roles.user_id,
    NEW.id,
    conversation,
    event_name,
    CASE WHEN event_name = 'upcoming' THEN 'جلسة طبية قادمة' ELSE 'بدأ موعد جلسة طبية' END,
    CASE WHEN event_name = 'upcoming' THEN 'Upcoming medical session' ELSE 'Medical session started' END,
    CASE WHEN event_name = 'upcoming' THEN 'لديك جلسة طبية قادمة. اضغط لعرضها بوضع القراءة فقط.' ELSE 'بدأت جلسة طبية. اضغط للاطلاع عليها بوضع القراءة فقط.' END,
    CASE WHEN event_name = 'upcoming' THEN 'An upcoming medical session is scheduled. Open it in read-only mode.' ELSE 'A medical session has started. Open it in read-only mode.' END,
    '/admin?tab=sessions&booking=' || NEW.id::text
  FROM public.user_roles AS roles
  WHERE roles.role::text = 'admin'
  ON CONFLICT (booking_id, recipient_user_id, event_type) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_admins_of_booking() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_admins_of_booking ON public.doctor_bookings;
CREATE TRIGGER notify_admins_of_booking
AFTER INSERT OR UPDATE OF status, starts_at ON public.doctor_bookings
FOR EACH ROW EXECUTE FUNCTION public.notify_admins_of_booking();

ALTER TABLE public.user_reports
  ADD COLUMN IF NOT EXISTS anonymized_at timestamptz;

ALTER TABLE public.user_reports
  ALTER COLUMN reporter_id DROP NOT NULL;

ALTER TABLE public.community_reports
  ADD COLUMN IF NOT EXISTS anonymized_at timestamptz;

ALTER TABLE public.community_reports
  ALTER COLUMN reporter_id DROP NOT NULL;

ALTER TABLE public.user_reports
  DROP CONSTRAINT IF EXISTS user_reports_target_matches_type;

ALTER TABLE public.user_reports
  ADD CONSTRAINT user_reports_target_matches_type CHECK (
    (
      (target_type = 'user' AND target_user_id IS NOT NULL AND target_doctor_id IS NULL)
      OR (target_type = 'doctor' AND target_doctor_id IS NOT NULL AND target_user_id IS NULL)
    )
    OR (
      target_user_id IS NULL
      AND target_doctor_id IS NULL
      AND anonymized_at IS NOT NULL
    )
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'admin_support_notifications'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_support_notifications';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'admin_support_messages'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_support_messages';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'admin_support_threads'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_support_threads';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'admin_session_notifications'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_session_notifications';
    END IF;
  END IF;
END;
$$;

DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN
    SELECT DISTINCT relation.relname
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    JOIN pg_attribute AS column_info ON column_info.attrelid = relation.oid
    WHERE namespace.nspname = 'public'
      AND relation.relkind = 'r'
      AND relation.relrowsecurity
      AND column_info.attnum > 0
      AND NOT column_info.attisdropped
      AND column_info.attname IN ('user_id', 'recipient_user_id', 'sender_id', 'sender_user_id', 'target_user_id')
      AND relation.relname <> 'account_suspensions'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.%I',
      'Block suspended accounts',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.current_user_is_suspended()) WITH CHECK (NOT public.current_user_is_suspended())',
      'Block suspended accounts',
      table_name
    );
  END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';
