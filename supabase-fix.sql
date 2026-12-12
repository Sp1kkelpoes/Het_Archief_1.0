GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE
ON public.profiles TO authenticated;

GRANT SELECT, INSERT, DELETE
ON public.messages TO authenticated;

GRANT SELECT
ON public.radio_state TO authenticated;

GRANT SELECT
ON public.radio_votes TO authenticated;

REVOKE ALL ON FUNCTION public.archive_cast_vote(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_open_voting() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_finish_voting() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.archive_cast_vote(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_open_voting() TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_finish_voting() TO authenticated;

INSERT INTO public.radio_state (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
