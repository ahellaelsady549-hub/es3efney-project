ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

CREATE OR REPLACE FUNCTION public.edit_own_chat_message(_message_id uuid, _content text)
RETURNS SETOF public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  message_row public.messages%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  IF _content IS NULL OR btrim(_content) = '' THEN
    RAISE EXCEPTION 'Message content cannot be empty';
  END IF;

  SELECT * INTO message_row
  FROM public.messages AS message
  WHERE message.id = _message_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Message not found';
  END IF;

  IF message_row.sender_id IS DISTINCT FROM auth.uid()
     OR message_row.deleted_at IS NOT NULL
     OR message_row.file_url IS NOT NULL
     OR message_row.content IS NULL THEN
    RAISE EXCEPTION 'You can only edit your own text messages';
  END IF;

  IF NOT public.can_chat(message_row.conversation_id, auth.uid()) THEN
    RAISE EXCEPTION 'Chat is not currently available';
  END IF;

  RETURN QUERY
  UPDATE public.messages AS message
  SET content = btrim(_content),
      edited_at = now()
  WHERE message.id = message_row.id
  RETURNING message.*;
END;
$$;

REVOKE ALL ON FUNCTION public.edit_own_chat_message(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_own_chat_message(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
