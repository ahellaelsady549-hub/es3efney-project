CREATE TABLE IF NOT EXISTS public.first_aid_runner_records (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  best_score integer NOT NULL DEFAULT 0 CHECK (best_score BETWEEN 0 AND 50),
  best_coins integer NOT NULL DEFAULT 0 CHECK (best_coins BETWEEN 0 AND 100),
  best_rounds integer NOT NULL DEFAULT 0 CHECK (best_rounds BETWEEN 0 AND 5),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.first_aid_runner_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.first_aid_runner_records TO authenticated;
DROP POLICY IF EXISTS "Users can view their own first-aid runner record" ON public.first_aid_runner_records;
CREATE POLICY "Users can view their own first-aid runner record"
  ON public.first_aid_runner_records FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.first_aid_simulator_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id integer NOT NULL CHECK (lesson_id BETWEEN 1 AND 501),
  decision_completed_at timestamptz,
  sequence_completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

ALTER TABLE public.first_aid_simulator_progress ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.first_aid_simulator_progress TO authenticated;
DROP POLICY IF EXISTS "Users can view their own rescue simulator progress" ON public.first_aid_simulator_progress;
CREATE POLICY "Users can view their own rescue simulator progress"
  ON public.first_aid_simulator_progress FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.save_first_aid_runner_record(
  p_score integer,
  p_coins integer,
  p_rounds integer
)
RETURNS TABLE(best_score integer, best_coins integer, best_rounds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication is required'; END IF;
  IF p_rounds IS NULL OR p_score IS NULL OR p_coins IS NULL
     OR p_rounds NOT BETWEEN 1 AND 5
     OR p_score NOT BETWEEN 0 AND p_rounds * 10
     OR p_score % 10 <> 0
     OR p_coins NOT BETWEEN 0 AND 100 THEN
    RAISE EXCEPTION 'Invalid first-aid runner result';
  END IF;

  INSERT INTO public.first_aid_runner_records AS records (user_id, best_score, best_coins, best_rounds)
  VALUES (v_user_id, p_score, p_coins, p_rounds)
  ON CONFLICT (user_id) DO UPDATE
  SET best_score = GREATEST(records.best_score, EXCLUDED.best_score),
      best_coins = GREATEST(records.best_coins, EXCLUDED.best_coins),
      best_rounds = GREATEST(records.best_rounds, EXCLUDED.best_rounds),
      updated_at = now();

  RETURN QUERY
  SELECT records.best_score, records.best_coins, records.best_rounds
  FROM public.first_aid_runner_records AS records
  WHERE records.user_id = v_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_first_aid_simulator_progress(
  p_lesson_id integer,
  p_mode text
)
RETURNS TABLE(decision_completed boolean, sequence_completed boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication is required'; END IF;
  IF p_lesson_id IS NULL OR p_mode IS NULL
     OR p_lesson_id NOT BETWEEN 1 AND 501 OR p_mode NOT IN ('decision', 'sequence') THEN
    RAISE EXCEPTION 'Invalid rescue simulator progress';
  END IF;

  INSERT INTO public.first_aid_simulator_progress AS progress (
    user_id, lesson_id, decision_completed_at, sequence_completed_at
  )
  VALUES (
    v_user_id,
    p_lesson_id,
    CASE WHEN p_mode = 'decision' THEN now() END,
    CASE WHEN p_mode = 'sequence' THEN now() END
  )
  ON CONFLICT (user_id, lesson_id) DO UPDATE
  SET decision_completed_at = COALESCE(progress.decision_completed_at, EXCLUDED.decision_completed_at),
      sequence_completed_at = COALESCE(progress.sequence_completed_at, EXCLUDED.sequence_completed_at),
      updated_at = now();

  RETURN QUERY
  SELECT progress.decision_completed_at IS NOT NULL, progress.sequence_completed_at IS NOT NULL
  FROM public.first_aid_simulator_progress AS progress
  WHERE progress.user_id = v_user_id AND progress.lesson_id = p_lesson_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_first_aid_runner_record(integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_first_aid_runner_record(integer, integer, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.record_first_aid_simulator_progress(integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_first_aid_simulator_progress(integer, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
