ALTER TABLE public.ask_me_history
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

CREATE OR REPLACE FUNCTION public.edit_ask_me_turn(_message_id uuid, _question text, _answer text)
RETURNS SETOF public.ask_me_history
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target public.ask_me_history%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  IF _question IS NULL OR length(btrim(_question)) < 2 OR length(_question) > 4000
     OR _answer IS NULL OR btrim(_answer) = '' THEN
    RAISE EXCEPTION 'A valid question and answer are required';
  END IF;

  SELECT * INTO target
  FROM public.ask_me_history AS history
  WHERE history.id = _message_id
    AND history.user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation turn not found';
  END IF;

  IF target.conversation_id IS NOT NULL THEN
    DELETE FROM public.ask_me_history AS history
    WHERE history.user_id = auth.uid()
      AND history.conversation_id = target.conversation_id
      AND (history.created_at, history.id) > (target.created_at, target.id);
  END IF;

  RETURN QUERY
  UPDATE public.ask_me_history AS history
  SET question = btrim(_question),
      answer = _answer,
      edited_at = now()
  WHERE history.id = target.id
    AND history.user_id = auth.uid()
  RETURNING history.*;
END;
$$;

REVOKE ALL ON FUNCTION public.edit_ask_me_turn(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_ask_me_turn(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
