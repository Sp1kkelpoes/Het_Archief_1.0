-- HET ARCHIEF 1.1: profielbio's, rechten en betrouwbare stemrondes
-- Veilig opnieuw uitvoerbaar in Supabase SQL Editor.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_bio_length;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_bio_length CHECK (char_length(bio) <= 240);

-- Databaserechten voor ingelogde gebruikers.
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT SELECT ON public.radio_state TO authenticated;
GRANT SELECT ON public.radio_votes TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Stemmen: maximaal één stem per gebruiker per stemronde.
CREATE OR REPLACE FUNCTION public.archive_cast_vote(p_track_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  st public.radio_state%rowtype;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Log eerst in.';
  END IF;

  SELECT * INTO st FROM public.radio_state WHERE id = 1 FOR UPDATE;

  IF NOT FOUND OR st.status <> 'voting' THEN
    RAISE EXCEPTION 'Er is momenteel geen stemronde.';
  END IF;

  IF p_track_path IS NULL OR length(p_track_path) > 500 OR p_track_path NOT LIKE 'music/%' THEN
    RAISE EXCEPTION 'Ongeldig muziekbestand.';
  END IF;

  INSERT INTO public.radio_votes(round_id, user_id, track_path)
  VALUES (st.round_id, auth.uid(), p_track_path);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Je hebt in deze ronde al gestemd.';
END;
$$;

-- Alleen de eerste browser die dit uitvoert opent de stemronde.
CREATE OR REPLACE FUNCTION public.archive_open_voting()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.radio_state
  SET status = 'voting', updated_at = now()
  WHERE id = 1 AND status = 'playing';
END;
$$;

-- De database weigert de ronde vóór 30 seconden af te sluiten.
-- Meerdere bezoekers mogen dit proberen; door de row lock kiest maar één de winnaar.
CREATE OR REPLACE FUNCTION public.archive_finish_voting()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  st public.radio_state%rowtype;
  winner text;
BEGIN
  SELECT * INTO st FROM public.radio_state WHERE id = 1 FOR UPDATE;

  IF NOT FOUND OR st.status <> 'voting' THEN
    RAISE EXCEPTION 'Er is geen actieve stemronde.';
  END IF;

  IF st.updated_at > now() - interval '30 seconds' THEN
    RAISE EXCEPTION 'De stemronde is nog bezig.';
  END IF;

  SELECT track_path INTO winner
  FROM public.radio_votes
  WHERE round_id = st.round_id
  GROUP BY track_path
  ORDER BY count(*) DESC, random()
  LIMIT 1;

  IF winner IS NULL THEN
    winner := st.current_path;
  END IF;

  IF winner IS NULL THEN
    RAISE EXCEPTION 'Er is nog geen nummer ingesteld voor de radio.';
  END IF;

  UPDATE public.radio_state
  SET current_path = winner,
      status = 'playing',
      round_id = gen_random_uuid(),
      started_at = now(),
      updated_at = now()
  WHERE id = 1;

  RETURN winner;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_cast_vote(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_open_voting() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_finish_voting() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_cast_vote(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_open_voting() TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_finish_voting() TO authenticated;

INSERT INTO public.radio_state (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Profielen direct realtime verversen in de gebruikerslijst.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END;
$$;
