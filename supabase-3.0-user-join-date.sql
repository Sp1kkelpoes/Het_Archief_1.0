-- Het Archief: gebruikersdatum en profieltoegang via chatmentions
-- Voer dit eenmalig uit in Supabase SQL Editor.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS joined_at timestamptz;

-- Gebruik de echte account-aanmaakdatum, ook voor bestaande gebruikers.
UPDATE public.profiles AS p
SET joined_at = u.created_at
FROM auth.users AS u
WHERE u.id = p.id
  AND p.joined_at IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN joined_at SET DEFAULT now();

UPDATE public.profiles
SET joined_at = updated_at
WHERE joined_at IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN joined_at SET NOT NULL;
