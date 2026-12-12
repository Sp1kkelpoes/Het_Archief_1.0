# Het Archief 1.2

Spotify-geïnspireerde muziekwebsite met GitHub Pages en Supabase. Deze update bouwt voort op de aangeleverde 1.1-code en behoudt de bestaande profielen, community, chat met afbeeldingen, aanwezigheid, muziekbibliotheek en persoonlijke speler.

## Wat is bijgewerkt
- Supabase e-mail/wachtwoord-login en registratie met duidelijkere foutmeldingen.
- Google OAuth-knop.
- Wachtwoordherstel per e-mail en formulier om het nieuwe wachtwoord op te slaan.
- Stemronde met zichtbare 30-seconden-afteller.
- Stemmen worden door de database beperkt tot één stem per gebruiker per ronde en na 30 seconden geweigerd.
- Afsluiten van stemrondes is atomair; gelijke standen worden deterministisch beslist op alfabetisch bestandspad.
- De gedeelde radio blijft database-gestuurd; de afspeelknop en het geluid blijven lokaal per browser.

## Installatie
1. Maak eerst een back-up van je repository.
2. Pak deze update uit over je bestaande repository. Behoud de bestaande `.git`-map en de map `music/`.
3. Behoud je eigen `js/config.js` of vergelijk de instellingen met de meegeleverde config. De Supabase publishable key mag in de browser staan; gebruik nooit een service-role key.
4. Open Supabase Dashboard > SQL Editor en controleer `supabase-1.2-migration.sql`. Voer daarna alleen dit migratiebestand uit op de bestaande 1.1-database. Voer niet opnieuw `supabase.sql` uit.
5. In Supabase Authentication > URL Configuration:
   - Site URL: `https://sp1kkelpoes.github.io/Het_Archief_1.0/`
   - Redirect URL: `https://sp1kkelpoes.github.io/Het_Archief_1.0/**`
6. In Authentication > Sign In / Providers: schakel Google in en vul de OAuth Client ID/Secret van Google in. Configureer de Supabase callback-URL bij Google Cloud.
7. Voor Google OAuth: gebruik als Authorized redirect URI bij Google Cloud `https://ggwliswzrgquzxydgryd.supabase.co/auth/v1/callback`. Controleer daarnaast de e-mailtemplates en SMTP-instellingen van Supabase voor bevestiging en wachtwoordherstel.
8. Je kunt de meegeleverde PowerShell-installer gebruiken: `./INSTALL-UPDATE.ps1 -RepoPath "C:\pad\naar\je\Het_Archief_1.0"`. Voeg `-CommitAndPush` toe als je na controle meteen wilt committen en pushen. GitHub Pages bouwt de site daarna opnieuw.

## Radio: belangrijke technische grens
De 30-secondenregel, unieke stem en winnaarselectie worden server-side in PostgreSQL afgedwongen. De browser toont de afteller en vraagt na het verstrijken van de termijn de afronding aan. Dat betekent dat er minstens één open browser op de site nodig is om de overgang precies op dat moment te activeren. Zonder een geplande servertaak (bijvoorbeeld Supabase Cron/Edge Function) kan een statische GitHub Pages-site geen taak uitvoeren wanneer niemand online is. Als er gebruikers online zijn, probeert elke actieve client de overgang; de database-lock zorgt dat slechts één overgang wint.

## Eerste radio-start
Als `radio_state` nog geen nummer bevat, stel dit één keer handmatig in met een bestaand bestand:

```sql
update public.radio_state
set current_path = 'music/jouw-nummer.mp3',
    status = 'playing',
    round_id = gen_random_uuid(),
    started_at = now(),
    updated_at = now()
where id = 1;
```

## PowerShell: lokaal bijwerken en pushen
Voer dit uit vanuit je bestaande lokale repositorymap. Controleer eerst `git status` en de diff voordat je commit.

```powershell
# Ga naar je bestaande clone
Set-Location "$HOME\source\Het_Archief_1.0"

# Pak de update-ZIP uit naar een tijdelijke map en kopieer de bestanden
# (pas het ZIP-pad aan naar waar je het bestand hebt opgeslagen)
$zip = "$HOME\Downloads\Het_Archief_1.2-update.zip"
$temp = Join-Path $env:TEMP "HetArchief12"
Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive -Path $zip -DestinationPath $temp -Force

# Kopieer de updatebestanden, maar behoud je eigen config en muziekbestanden
Copy-Item "$temp\Het_Archief_1.0-main\index.html" . -Force
Copy-Item "$temp\Het_Archief_1.0-main\css\*" .\css\ -Recurse -Force
Copy-Item "$temp\Het_Archief_1.0-main\jspp.js" .\jspp.js -Force
Copy-Item "$temp\Het_Archief_1.0-main\README.md" . -Force
Copy-Item "$temp\Het_Archief_1.0-main\supabase-1.2-migration.sql" . -Force

# Controleer, commit en push
 git status
 git diff --check
 git diff
 git add index.html css/style.css js/app.js README.md supabase-1.2-migration.sql
 git commit -m "Release Het Archief 1.2"
 git push origin main
```

## Regressiecheck
- [ ] Bestaand e-mailaccount kan inloggen.
- [ ] Nieuw account kan registreren en e-mail bevestigen.
- [ ] Google OAuth werkt na providerconfiguratie.
- [ ] Wachtwoordherstel verstuurt e-mail en nieuw wachtwoord kan worden opgeslagen.
- [ ] Profielnaam, bio en profielfoto blijven werken.
- [ ] Chatberichten, afbeeldingen en realtime updates werken.
- [ ] Persoonlijke speler werkt onafhankelijk van Archief Radio.
- [ ] Radio synchroniseert hetzelfde nummer en dezelfde startpositie op twee browsers.
- [ ] Lokale radio-pauze beïnvloedt andere luisteraars niet.
- [ ] Stemronde toont 30 seconden; één stem per gebruiker wordt afgedwongen.
- [ ] Stemmen na 30 seconden worden geweigerd.
- [ ] Gelijke stemmen geven steeds dezelfde winnaar (alfabetisch pad).
- [ ] Geen stemmen: huidig nummer wordt opnieuw gestart.
- [ ] Twee browsers die tegelijk afronden veroorzaken maar één volgende ronde.

## Opmerking over repository
De ZIP bevat geen `.git`-map. De update is daarom gebaseerd op de door jou aangeleverde bronbestanden; de commitgeschiedenis kan lokaal niet worden geverifieerd. De PowerShell-stappen gebruiken je bestaande clone zodat je Git-geschiedenis behouden blijft.
