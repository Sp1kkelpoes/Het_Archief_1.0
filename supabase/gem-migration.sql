-- HET ARCHIEF: GEM chatbot migration
-- Run once in Supabase Dashboard > SQL Editor.
-- GEM messages are inserted only by the Edge Function using the service role.

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS is_gem boolean NOT NULL DEFAULT false;

-- Prevent normal authenticated clients from impersonating GEM.
DROP POLICY IF EXISTS "Users send own messages" ON public.messages;
CREATE POLICY "Users send own messages"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND is_gem = false);

-- Atomic per-user rate limit: 5 GEM calls per rolling minute.
CREATE TABLE IF NOT EXISTS public.gem_rate_limits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0
);
ALTER TABLE public.gem_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gem_rate_limits FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.archive_gem_consume_rate_limit(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE allowed boolean;
BEGIN
  INSERT INTO public.gem_rate_limits(user_id, window_started_at, request_count)
  VALUES (p_user_id, now(), 1)
  ON CONFLICT (user_id) DO UPDATE
  SET window_started_at = CASE
        WHEN public.gem_rate_limits.window_started_at < now() - interval '1 minute' THEN now()
        ELSE public.gem_rate_limits.window_started_at
      END,
      request_count = CASE
        WHEN public.gem_rate_limits.window_started_at < now() - interval '1 minute' THEN 1
        ELSE public.gem_rate_limits.request_count + 1
      END;

  SELECT request_count <= 5 INTO allowed
  FROM public.gem_rate_limits WHERE user_id = p_user_id;
  RETURN COALESCE(allowed, false);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_gem_consume_rate_limit(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.archive_gem_consume_rate_limit(uuid) TO service_role;

-- Make the new field available to the chat's normal Realtime row fetch.
