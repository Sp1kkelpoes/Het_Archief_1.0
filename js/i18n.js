/* Het Archief language layer. Music titles, lyrics and user-generated music data are deliberately excluded. */
(() => {
  const translations = {
    "Je zit nog in een spel. Terug naar binnen":"You are still in a game. Back inside",
    "Sla de prop voorbij de ander. Dat is alles.":"Knock the wad past the other side. That is all.",
    "Beweeg":"Move",
    "Tags bewerken":"Edit tags",
    "Spelgeluid":"Game sound","Sabotage":"Sabotage","Er is een nieuwe versie van het spel. De pagina wordt ververst.":"There is a new version of the game. The page will reload.","Sabotagekaarten":"Sabotage cards","pest de ander met een kaart.":"annoy the others with a card.","Tik op een kaart en pest de ander.":"Tap a card and annoy the others.","Trip":"Trip","Trip!":"Trip!","Omgekeerd":"Reversed","Omgekeerd!":"Reversed!","Inktvlek":"Ink spill","Inktvlek!":"Ink spill!","Duivenplaag":"Pigeon swarm","Duivenplaag!":"Pigeons!","Aardbeving":"Earthquake","Aardbeving!":"Earthquake!","Rammen!":"Mash it!","Ram!":"Mash!","Wie drukt het vaakst?":"Who presses the most?","Te sterk!":"Too strong!","Zwak!":"Weak!","Gelijk!":"Draw!","Niemand krijgt iets.":"Nobody gets anything.","Geen sabotage voor jou.":"No sabotage for you.","Dat wordt trippen.":"You are going to trip.","Jouw meter is vol, zij gaan trippen.":"Your meter is full, they are going to trip.","Hun meter is vol, jij gaat trippen.":"Their meter is full, you are going to trip.","Tik!":"Tap!","Spelmuziek":"Game music","Gerrit vindt je":"Gerrit thinks you are","beleefd":"polite","netjes":"decent","dood vanbinnen":"dead inside","onbeleefd":"rude",
    "of je muis":"or your mouse",
    "Mik":"Aim",
    "Raak met de rand voor een scherpe hoek.":"Hit with the edge for a sharp angle.",
    "Meter vol?":"Meter full?",
    "Eigen spel":"Your own game",
    "1v1 of 2v2, met vrienden en bots.":"1v1 or 2v2, with friends and bots.",
    "Snel duel":"Quick duel",
    "Eindeloos":"Endless",
    "Alleen, voor de hoogste score.":"Alone, for the highest score.",
    "Code gekregen?":"Got a code?",
    "Open kamers":"Open rooms",
    "Jouw spellen":"Your games",
    "Hier komen je laatste vijf uitslagen.":"Your last five results will appear here.",
    "bewegen":"move",
    "vlak voor je slaat":"just before you hit","vlak voor je slaat.":"just before you hit.","Sleep je vinger over het veld.":"Drag your finger across the field.","Meter vol? Tik op de knop, vlak voor je slaat.":"Meter full? Tap the button, just before you hit.",
    "Sleep om te bewegen":"Drag to move",
    "Meter vol? Tik op Tegenslag, vlak voor je slaat":"Meter full? Tap Tegenslag, just before you hit",
    "tegenslag":"tegenslag",
    "Er hapert een speler…":"A player is lagging…",
    "Nog niemand gevonden. Roep iemand in de chat, of kies Eigen spel en speel tegen bots.":"Nobody found yet. Call someone in the chat, or pick Your own game and play against bots.",
    "Link kopiëren":"Copy link",
    "Iedereen mag binnenlopen":"Anyone may walk in",
    "Starten":"Start",
    "Regels of teams wijzigen":"Change rules or teams",
    "Vrije plek":"Free seat",
    "Jij":"You",
    "Maakte de kamer":"Made the room",
    "Speler":"Player",
    "Wordt een bot bij de start":"Becomes a bot at the start",
    "Hier zitten":"Sit here",
    "Wie speelt hier?":"Who plays here?",
    "Vrij voor een mens":"Free for a person",
    "Bot: makkelijk":"Bot: easy",
    "Bot: normaal":"Bot: normal",
    "Bot: moeilijk":"Bot: hard",
    "Bot: meester":"Bot: master",
    "Spelers":"Players",
    "1 tegen 1":"1 against 1",
    "2 tegen 2":"2 against 2",
    "Tempo":"Pace",
    "Rustig":"Calm",
    "Normaal":"Normal",
    "Snel":"Fast",
    "Razend":"Furious",
    "Sneller per slag":"Faster per hit",
    "Beetje":"A little",
    "Veel":"A lot",
    "Nee":"No",
    "Plaat":"Plate",
    "Klein":"Small",
    "Groot":"Large",
    "Tegenslag na":"Tegenslag after",
    "Uit":"Off",
    "Samen spelen":"Playing together",
    "Om de beurt":"Take turns",
    "Elk een helft":"Half each",
    "Krimpende plaat":"Shrinking plate",
    "Standaard":"Standard",
    "Rustig aan":"Take it easy",
    "Wachten tot de maker van de kamer start.":"Waiting for the room's maker to start.",
    "Dit duel telt mee voor de ranglijst.":"This duel counts for the ranking.",
    "Deel de code, of start meteen: vrije plekken worden bots.":"Share the code, or start now: free seats become bots.",
    "Er zitten te veel mensen in de kamer voor 1 tegen 1.":"There are too many people in the room for 1 against 1.",
    "Punt voor hen":"Point for them",
    "Een bot neemt het over":"A bot takes over",
    "Weet je het zeker? Een bot neemt je plek over.":"Are you sure? A bot will take your seat.",
    "Link gekopieerd. Stuur hem naar je vrienden.":"Link copied. Send it to your friends.",
    "Je bent uit de kamer gehaald.":"You were removed from the room.",
    "Deze kamer bestaat niet meer.":"This room no longer exists.",
    "Wachten op de rest…":"Waiting for the others…",
    "Er wil iemand nog een keer!":"Someone wants another round!",
    "Jouw beurt":"Your turn",
    "Je maat":"Your partner",
    "Deze kamer bestaat niet of is verlopen.":"This room does not exist or has expired.",
    "Ze zijn al aan het spelen. Probeer het zo nog eens.":"They are already playing. Try again in a moment.",
    "DE SPEELPAGINA":"THE GAMES PAGE",
    "Speel tegen de drukpers of tegen elkaar. Je muziek speelt gewoon door.":"Play against the press or against each other. Your music keeps playing.",
    "UITGELICHT":"FEATURED",
    "Eindeloze editie":"Endless edition",
    "Tegen wie er nu ook zoekt.":"Against whoever is searching now.",
    "Er zoekt iemand!":"Someone is searching!",
    "Meedoen":"Join",
    "JOUW CIJFERS":"YOUR NUMBERS",
    "Persoonlijk":"Personal",
    "Beste score":"Best score",
    "Hoogste editie":"Highest edition",
    "Gewonnen":"Won",
    "Verloren":"Lost",
    "Langste reeks":"Best streak",
    "EINDELOZE EDITIE":"ENDLESS EDITION",
    "Hoogste scores":"High scores",
    "Nog niemand. De voorpagina is van jou.":"Nobody yet. The front page is yours.",
    "DUELS":"DUELS",
    "Meeste winst":"Most wins",
    "Nog geen duels gespeeld.":"No duels played yet.",
    "UITSLAGEN":"RESULTS",
    "Spatie":"Space",
    "Editie":"Edition",
    "Pauze of stoppen":"Pause or stop",
    "Tegenslag klaarzetten":"Prepare counter",
    "Je verbinding hapert…":"Your connection is lagging…",
    "Pauze":"Paused",
    "Verder spelen":"Continue",
    "Opnieuw beginnen":"Start over",
    "Stoppen":"Stop",
    "Zoeken":"Searching",
    "Wachten op een tegenstander":"Waiting for an opponent",
    "Geen verbinding. We proberen het opnieuw.":"No connection. Trying again.",
    "Stoppen met zoeken":"Stop searching",
    "Klaar":"Ready",
    "Nog":"Only",
    "seconden":"seconds left",
    "Weggaan":"Leave",
    "Uitgedrukt":"Out of print",
    "Voorpagina!":"Front page!",
    "Nieuw record":"New record",
    "Nog een keer":"Play again",
    "Opslaan opnieuw proberen":"Try saving again",
    "Terug naar Games":"Back to Games",
    "Oefenronde: deze score is niet opgeslagen.":"Practice run: this score was not saved.",
    "Oefenronde: score telt niet mee":"Practice run: score does not count",
    "Score wordt nagekeken…":"Checking your score…",
    "Nagekeken en opgeslagen.":"Checked and saved.",
    "Opslaan is niet gelukt.":"Saving failed.",
    "Editie gehaald":"Edition reached",
    "Langste rally":"Longest rally",
    "Teruggeslagen":"Returns",
    "Punten":"Points",
    "Gewonnen!":"You won!",
    "Je tegenstander is weg.":"Your opponent has left.",
    "Je tegenstander is weggegaan.":"Your opponent left the duel.",
    "Weet je het zeker? Als je nu stopt, wint je tegenstander.":"Are you sure? If you stop now, your opponent wins.",
    "Doorspelen":"Keep playing",
    "Tegenslag!":"Counter!",
    "Rally van":"Rally of",
    "Doorgeslagen!":"Knocked through!",
    "Raak!":"Got it!",
    "Mis!":"Missed!",
    "Schone druk":"Clean print",
    "Smalle kolom":"Narrow column",
    "Dubbele druk":"Double print",
    "Mist":"Fog",
    "Tocht":"Draught",
    "opgegeven":"forfeited","Winst":"Win",
    "Verlies":"Loss",
    "Duels gewonnen":"Duels won",
    "Duels verloren":"Duels lost",
    "Kopiëren lukte niet. Deel de code.":"Copying failed. Share the code.",
    "De scores konden niet worden geladen.":"The scores could not be loaded.",
    "Deze kamer is al vol.":"This room is already full.",
    "Te veel pogingen. Wacht een minuut.":"Too many attempts. Wait a minute.",
    "Geen verbinding. Probeer het opnieuw.":"No connection. Please try again.",
    "GAMES":"GAMES",
    "JOUW MUZIEK. JOUW PLEK.":"YOUR MUSIC. YOUR PLACE.",
    "Log in of maak een account om mee te luisteren en te chatten.":"Log in or create an account to listen and chat.",
    "E-mailadres":"Email address","Wachtwoord":"Password","Inloggen":"Log in","Account maken":"Create account",
    "Wachtwoord vergeten?":"Forgot password?","Doorgaan met Google":"Continue with Google",
    "Gebruik een e-mailadres dat je kunt verifiëren. Deel nooit je wachtwoord.":"Use an email address you can verify. Never share your password.",
    "HET ARCHIEF · TOEGANGSCONTROLE":"THE ARCHIVE · ACCESS CONTROL","Even vol.":"At capacity.",
    "Het Archief heeft op dit moment het maximale aantal actieve gebruikers bereikt.":"The Archive has reached its current active-user limit.",
    "Opnieuw proberen":"Try again","Je account en gegevens blijven gewoon behouden. Je hoeft geen nieuw account te maken.":"Your account and data are safe. You do not need to create a new account.",
    "Archief Radio":"Archive Radio","Watchroom":"Watchroom","Gebruikers":"Members","Playlists":"Playlists","Kaart":"Map",
    "Community Muziek":"Community Music","Admin Panel":"Admin Panel","Gebruiker":"User","Mijn profiel aanpassen":"Edit my profile","Uitloggen":"Log out",
    "MUZIEK":"MUSIC","Meldingen":"Notifications","Alles gelezen":"Mark all as read","Meldingen laden...":"Loading notifications...",
    "Profiel":"Profile","JOUW MUZIEKVERZAMELING":"YOUR MUSIC COLLECTION",
    "Blader door alle nummers en speel af waar je zin in hebt.":"Browse all tracks and play whatever you feel like.",
    "BIBLIOTHEEK":"LIBRARY","Alle nummers":"All tracks","Vernieuwen":"Refresh","Zoek een nummer...":"Search for a track...",
    "Muziekbibliotheek laden...":"Loading music library...","ÉÉN VIDEO. DE HELE COMMUNITY.":"ONE VIDEO. THE WHOLE COMMUNITY.",
    "Archief Watchroom":"Archive Watchroom","Plak een YouTube-link of directe MP4-link en kijk samen.":"Paste a YouTube or direct MP4 link and watch together.",
    "NU AAN HET SPELEN":"NOW PLAYING","Nog geen video":"No video yet","Voeg een YouTube- of MP4-link toe.":"Add a YouTube or MP4 link.",
    "Wachten op video…":"Waiting for video…","VIDEO VOORTGANG":"VIDEO PROGRESS","Resterend: --:--":"Remaining: --:--",
    "Geluid aan":"Sound on","Fullscreen":"Fullscreen","Volume":"Volume","Stem om over te slaan":"Vote to skip",
    "Watchroom maakt verbinding…":"Connecting to Watchroom…","VIDEO TOEVOEGEN":"ADD VIDEO","Gooi een link in de wachtrij":"Add a link to the queue",
    "Toevoegen":"Add","YouTube en directe MP4-links. Video's worden niet naar Het Archief geüpload.":"YouTube and direct MP4 links. Videos are not uploaded to The Archive.",
    "GEZAMENLIJKE WACHTRIJ":"SHARED QUEUE","Hierna":"Up next","ÉÉN RADIO. IEDEREEN LUISTERT.":"ONE RADIO. EVERYONE LISTENS.",
    "Luister samen en chat samen terwijl Archief Radio voor iedereen speelt.":"Listen and chat together while Archive Radio plays for everyone.",
    "GEZAMENLIJKE SESSIE":"SHARED SESSION","NU OP DE RADIO":"NOW ON THE RADIO","Nog geen nummer":"No track yet",
    "De radio wacht op een startnummer.":"The radio is waiting for a starting track.","Radio maakt verbinding...":"Connecting to radio...",
    "De afspeelknop bedient alleen jouw browser. De gezamenlijke radio blijft voor iedereen gelijk.":"The play button controls only your browser. The shared radio stays synchronized for everyone.",
    "CENTRALE SHUFFLE":"CENTRAL SHUFFLE","Hierna op de radio":"Up next on the radio","VOLGENDE NUMMER":"NEXT TRACK",
    "Shuffle wordt opgebouwd…":"Building shuffle…","Gezamenlijke wachtrij laden…":"Loading shared queue…","ADMIN RADIOBEHEER":"RADIO ADMIN",
    "Nummer overslaan":"Skip track","Nieuwe shufflelijst":"New shuffle list","Nummer verplicht hierna":"Force next track",
    "Kies een nummer...":"Choose a track...","Zet als volgende":"Set as next","Playlist van moderator importeren":"Import moderator playlist",
    "Kies je playlist...":"Choose your playlist...","Volgorde van de setlist":"Setlist order","Start setlist voor iedereen":"Start setlist for everyone",
    "NA DIT NUMMER":"AFTER THIS TRACK","Stemronde":"Voting round","Stem op welk nummer hierna moet spelen.":"Vote for which track should play next.",
    "WACHT OP HET EINDE VAN HET NUMMER":"WAITING FOR THE TRACK TO END",
    "JOUW MUZIEK, JOUW KEUZE":"YOUR MUSIC, YOUR CHOICE","Maak je eigen verzamelingen en ontdek openbare playlists.":"Create your own collections and discover public playlists.",
    "NIEUWE VERZAMELING":"NEW COLLECTION","Playlist maken":"Create playlist","Openbaar":"Public","Aanmaken":"Create",
    "JOUW COLLECTIE":"YOUR COLLECTION","Mijn playlists":"My playlists","VAN DE COMMUNITY":"FROM THE COMMUNITY",
    "Openbare playlists":"Public playlists","AFSPEELLIJST":"PLAYLIST","Alles afspelen":"Play all","Sluiten":"Close",
    "Nummer toevoegen uit Het Archief":"Add a track from The Archive","LIVE VLUCHTVERKEER":"LIVE AIR TRAFFIC",
    "Vliegtuigkaart":"Aircraft map","Live vliegtuigposities boven Nederland en omgeving.":"Live aircraft positions over the Netherlands and surrounding area.",
    "Kaart wordt geladen...":"Loading map...","Wachten op vliegtuiggegevens...":"Waiting for aircraft data...","Gegevens:":"Data:",
    "Deel muziek met iedereen in Het Archief.":"Share music with everyone in The Archive.","MUZIEK TOEVOEGEN":"ADD MUSIC",
    "Upload een nummer":"Upload a track","Muziekbestand":"Audio file","Maximaal 20 MB per bestand.":"Maximum 20 MB per file.",
    "Muziek uploaden":"Upload music","MUZIEKBIBLIOTHEEK":"MUSIC LIBRARY","Nummers beheren":"Manage tracks",
    "BEHEER":"MANAGEMENT","Gebruikersbeheer voor Het Archief.":"User management for The Archive.","GEBRUIKERS":"MEMBERS",
    "Community beheren":"Manage community","DE COMMUNITY":"THE COMMUNITY",
    "Ontdek wie er in Het Archief zit en bekijk openbare profielen.":"Discover who's in The Archive and view public profiles.",
    "ARCHIEFLEDEN":"ARCHIVE MEMBERS","Alle profielen":"All profiles","Mijn vrienden":"My friends",
    "Vriendschapsverzoeken":"Friend requests","ONTDEKKEN":"DISCOVER","Kies een nummer":"Choose a track",
    "Persoonlijke speler":"Personal player","Speler tonen":"Show player","Chat":"Chat","LIVE":"LIVE",
    "Nog geen berichten. Begin het gesprek.":"No messages yet. Start the conversation.","Antwoord aan":"Replying to",
    "JOUW ACCOUNT":"YOUR ACCOUNT","Profiel aanpassen":"Edit profile","Gebruikersnaam":"Username","Bio":"Bio",
    "Profielfoto":"Profile picture","Profielfoto uitsnede":"Profile picture crop","Vierkant · sleep de foto":"Square · drag the photo",
    "Sleep horizontaal en verticaal om de uitsnede te verplaatsen.":"Drag horizontally and vertically to move the crop.",
    "In-/uitzoomen":"Zoom in/out","Profielbanner":"Profile banner","Banner uitsnede":"Banner crop",
    "Brede banner · sleep de foto":"Wide banner · drag the photo","Opslaan":"Save","ACCOUNTBEHEER":"ACCOUNT MANAGEMENT",
    "E-mailadres wijzigen":"Change email address","Nieuw wachtwoord":"New password","Wachtwoord wijzigen":"Change password",
    "ACCOUNT BEVEILIGING":"ACCOUNT SECURITY","Kies een nieuw wachtwoord voor je account.":"Choose a new password for your account.",
    "Wachtwoord opslaan":"Save password","ARCHIEFPROFIEL":"ARCHIVE PROFILE","Nog geen bio toegevoegd.":"No bio added yet.",
    "Volgers":"Followers","Volgend":"Following","Volgen":"Follow","Vriend toevoegen":"Add friend"
  };
  Object.assign(translations, {
  "JOUW MUZIEKVERZAMELING": "YOUR MUSIC COLLECTION",
  "Pauzeren en doorspoelen zijn uitgeschakeld. Volume is alleen lokaal. De gezamenlijke afspeeltijd wordt automatisch gesynchroniseerd.": "Pausing and seeking are disabled. Volume is local only. Playback is automatically synchronized for everyone.",
  "Vernieuwen":"Refresh","Fullscreen":"Fullscreen","Stem om over te slaan":"Vote to skip","Nummer overslaan":"Skip track","Voeg nummer toe":"Add track","Alles afspelen":"Play all","Toevoegen":"Add","Muziek uploaden":"Upload music","Vriend toevoegen":"Add friend","Volgen":"Follow","Aanmaken":"Create","Naam wijzigen":"Rename","Cover wijzigen":"Change cover","Rond · sleep de foto":"Round · drag the photo",
  "EFFECTEN":"EFFECTS","Grote animaties bij speciale momenten":"Big animations for special moments","Interfacegeluiden":"Interface sounds","Voorbeeld bekijken":"Show preview","Klik of druk op Esc om over te slaan":"Click or press Esc to skip",
  "VRIENDEN":"FRIENDS","Nieuwe vriend":"New friend","Setlist live":"Setlist live","PLAYLIST":"PLAYLIST","Nieuwe playlist":"New playlist","NIEUW IN HET ARCHIEF":"NEW IN THE ARCHIVE","Nummer toegevoegd":"Track added","Klaar om te draaien":"Ready to play","STEMMING":"VOTE","Gehaald!":"Passed!","De volgende video start":"The next video starts","MIJLPAAL":"MILESTONE","Het Archief groeit door":"The Archive keeps growing","AANKONDIGING":"ANNOUNCEMENT","MELDING":"NOTIFICATION","VOORBEELD":"PREVIEW","Zo ziet een groot moment eruit":"This is what a big moment looks like",
  "⇩ Importeer playlist (min. 10 nummers)": "⇩ Import playlist (min. 10 tracks)",
  "Nummer toevoegen aan setlist": "Add track to setlist",
  "＋ Voeg nummer toe": "＋ Add track",
  "▶ Start setlist voor iedereen": "▶ Start setlist for everyone",
  "Gebruik Omhoog/Omlaag om de volgorde te bepalen. De lijst vervangt de huidige gezamenlijke wachtrij.": "Use Up/Down to set the order. This list replaces the current shared queue.",
  "＋ Aanmaken": "＋ Create",
  "▶ Alles afspelen": "▶ Play all",
  "Upload een nummer": "Upload a track",
  "Kies een MP3-, WEBM- of MP4-bestand. Je upload wordt toegevoegd aan de gezamenlijke muziekbibliotheek.": "Choose an MP3, WEBM or MP4 file. Your upload will be added to the shared music library.",
  "♫ Muziek uploaden": "♫ Upload music",
  "Iedereen kan de titel en cover van elk nummer aanpassen. Covers mogen JPG, PNG, WebP of GIF zijn. Geanimeerde GIF-covers blijven bewegen in de speler.": "Anyone can edit the title and cover of each track. Covers can be JPG, PNG, WebP or GIF. Animated GIF covers keep moving in the player.",
  "♫ Speler tonen": "♫ Show player",
  "Tip: typ": "Tip: type",
  "om iemand te taggen of": "to tag someone, or",
  "voor GEM.": "for GEM.",
  "Verstuur ↗": "Send ↗",
  "De uitsnede wordt exact zo opgeslagen als in het voorbeeld. Profielfoto wordt vierkant en de banner breed uitgesneden. Bio maximaal 240 tekens.": "The crop is saved exactly as shown in the preview. Profile pictures are square and banners are wide. Bio limit: 240 characters.",
  "Accountcode laden...": "Loading account code...",
  "Chat sluiten": "Close chat",
  "Chat openen": "Open chat",
  "Persoonlijk afspelen": "Play personally",
  "Klik nogmaals op afspelen om de muziek te starten.": "Click play again to start the music.",
  "De muziekbibliotheek is nog leeg.": "The music library is empty.",
  "Afspelen is niet gelukt.": "Playback failed.",
  "Geen nummers gevonden.": "No tracks found.",
  "Je hebt nog geen meldingen.": "You have no notifications yet.",
  "Meldingen konden niet worden bijgewerkt.": "Notifications could not be updated.",
  "Meldingen laden mislukt. Voer SQL 2.0 uit.": "Could not load notifications. Run SQL 2.0.",
  "Toegang controleren:": "Checking access:",
  "We kunnen je toegang momenteel niet controleren. Probeer het over een paar seconden opnieuw.": "We can't verify your access right now. Please try again in a few seconds.",
  "Ingelogd.": "Logged in.",
  "Inloggen...": "Logging in...",
  "Account wordt aangemaakt...": "Creating account...",
  "Account aangemaakt! Controleer je e-mail om je account te bevestigen.": "Account created! Check your email to confirm your account.",
  "Account aangemaakt en ingelogd!": "Account created and logged in!",
  "Vul eerst je e-mailadres en wachtwoord in.": "Enter your email address and password first.",
  "Gebruik minimaal 6 tekens voor je wachtwoord.": "Your password must be at least 6 characters.",
  "Vul eerst je e-mailadres in.": "Enter your email address first.",
  "Als dit account bestaat, ontvang je een e-mail met een herstelkoppeling.": "If this account exists, you'll receive an email with a recovery link.",
  "E-mailadres of wachtwoord is onjuist.": "Email address or password is incorrect.",
  "Bevestig eerst je e-mailadres via de e-mail die je hebt ontvangen.": "Confirm your email address using the email we sent you.",
  "Voor dit e-mailadres bestaat al een account. Log in of herstel je wachtwoord.": "An account already exists for this email address. Log in or reset your password.",
  "Je wachtwoord is bijgewerkt.": "Your password has been updated.",
  "Gebruik minimaal 8 tekens.": "Use at least 8 characters.",
  "Wachtwoord bijgewerkt.": "Password updated.",
  "Vul een ander e-mailadres in.": "Enter a different email address.",
  "Controleer je nieuwe e-mailadres om de wijziging te bevestigen.": "Check your new email address to confirm the change.",
  "Je hebt geen toestemming om dit profiel te wijzigen.": "You don't have permission to edit this profile.",
  "Gebruikersnaam of bio is ongeldig.": "Username or bio is invalid.",
  "Profielfoto is groter dan 12 MB.": "Profile picture is larger than 12 MB.",
  "Kies een geldige afbeelding.": "Choose a valid image.",
  "Banner is groter dan 20 MB.": "Banner is larger than 20 MB.",
  "Banner moet PNG, JPG, WebP of GIF zijn.": "Banner must be PNG, JPG, WebP or GIF.",
  "Profiel opgeslagen.": "Profile saved.",
  "Profiel laden:": "Loading profile:",
  "Muziek laden mislukt:": "Failed to load music:",
  "Muziekcovers niet beschikbaar:": "Music covers unavailable:",
  "music.json bevat geen geldige muzieklijst.": "music.json does not contain a valid track list.",
  "Er ging iets mis. Probeer het opnieuw.": "Something went wrong. Please try again.",
  "Onbekende fout": "Unknown error",
  "Klik één keer op het radio-geluid om afspelen toe te staan.": "Click the radio audio once to allow playback.",
  "Wordt geselecteerd…": "Selecting…",
  "Shufflewachtrij wordt opgebouwd…": "Building shuffle queue…",
  "Er staan nog geen nummers klaar.": "No tracks are queued yet.",
  "Radio wordt klaargemaakt…": "Preparing radio…",
  "Nummer staat niet in de huidige bibliotheek.": "Track is not in the current library.",
  "Radio speelt · synchroon automatisch shuffle": "Radio playing · synchronized automatic shuffle",
  "Radiopositie synchroniseren:": "Syncing radio position:",
  "Radio-database niet beschikbaar:": "Radio database unavailable:",
  "Radio-kloksynchronisatie niet beschikbaar:": "Radio clock sync unavailable:",
  "Gezamenlijke shufflewachtrij:": "Shared shuffle queue:",
  "Shufflewachtrij laden mislukt:": "Failed to load shuffle queue:",
  "Volgend nummer starten mislukt:": "Failed to start next track:",
  "Automatisch volgend radionummer:": "Automatic next radio track:"
});
Object.assign(translations, {
  "Ontvolgen": "Unfollow",
  "Nieuwe naam voor je playlist:": "New name for your playlist:",
  "Dit bericht definitief verwijderen?": "Delete this message for good?",
  "Reden voor de chatmute (optioneel):": "Reason for the chat mute (optional):",
  "Lid sinds: Onbekend": "Member since: unknown",
  "Verzoek verstuurd": "Request sent",
  "Vriend verwijderen": "Remove friend",
  "Gezamenlijke Radio": "Shared Radio",
  "GEZAMENLIJKE RADIO": "SHARED RADIO",
  "KAART": "MAP",
  "COMMUNITY MUZIEK": "COMMUNITY MUSIC",
  "Speler sluiten": "Close player",
  "Speler openen": "Open player",
  "Profiel- en accountinstellingen": "Profile and account settings",
  "Jouw volume": "Your volume",
  "⤨ Nieuwe shufflelijst": "⤨ New shuffle list",
  "Nog geen nummers toegevoegd.": "No tracks added yet.",
  "Ontdek wie er lid is en zie direct wie online of offline is.": "See who is a member and who is online right now.",
  "Alle leden": "All members",
  "Leden": "Members",
  "Je hebt nog geen vrienden toegevoegd.": "You have not added any friends yet.",
  "Geen openstaande verzoeken.": "No open requests.",
  "Muziek in bulk uploaden": "Upload music in bulk",
  "Selecteer meerdere MP3-, WEBM- of MP4-bestanden tegelijk. Ze worden één voor één veilig toegevoegd aan de gezamenlijke muziekbibliotheek.": "Select several MP3, WEBM or MP4 files at once. They are added safely to the shared music library one by one.",
  "Muziekbestanden": "Music files",
  "Meerdere bestanden tegelijk · maximaal 10 MB per bestand. Bestanden worden na elkaar verwerkt.": "Several files at once · 10 MB per file at most. Files are processed one after another.",
  "Profiel bewerken": "Edit profile",
  "Tags + gradients opslaan": "Save tags + gradients",
  "Admin verwijderen": "Remove admin",
  "Admin maken": "Make admin",
  "Verwijderen": "Delete",
  "Annuleren": "Cancel",
  "Ja, doorgaan": "Yes, continue"
});
  const ignored = '#song-list,.song-title,.song-path,#radio-track-name,#radio-track-sub,#radio-next-name,.track-meta,.personal-player,.community-music-row,#playlist-track-list,#playlist-detail-name,.shuffle-next strong,.now-track,.radio-queue-list,.chat-message,#side-name,#top-name,.person-card,#public-profile-name,#public-profile-tags,#public-profile-bio,#public-follow-list,.notification-item,.playlist-card,.playlist-grid,.gs-player strong,.ci-name,.rm-who .is-name,.game-rooms strong,#gs-versus-result,#gs-code,.game-top,.game-history strong';
  const original = new WeakMap(), rendered = new WeakMap();
  const storageKey = 'archive-language-v3';
  let lang = localStorage.getItem(storageKey) === 'en' ? 'en' : 'nl';
  const excluded = node => node.parentElement?.closest(ignored);
  function translateText(node) {
    if (!node || !node.parentElement || excluded(node)) return;
    const current = node.nodeValue;
    if (!current || !current.trim()) return;
    const last = rendered.get(node);
    if (!original.has(node) || (last !== undefined && current !== last)) original.set(node, current);
    const source = original.get(node), trimmed = source.trim();
    const translated = lang === 'en' ? translations[trimmed] : null;
    const value = translated ? source.replace(trimmed, translated) : source;
    if (value !== current) node.nodeValue = value;
    rendered.set(node, value);
  }
  function translateAttributes(root=document) {
    const nodes=[];
    if(root.nodeType===1 && root.matches?.('input,textarea,button,[aria-label],[title]')) nodes.push(root);
    nodes.push(...(root.querySelectorAll?.('input,textarea,button,[aria-label],[title]')||[]));
    for(const el of nodes){
      if(el.closest(ignored)) continue;
      let originals=el.__archiveI18nOriginals;
      if(!originals){originals={};Object.defineProperty(el,'__archiveI18nOriginals',{value:originals,configurable:true});}
      let renderedAttrs=el.__archiveI18nRendered;
      if(!renderedAttrs){renderedAttrs={};Object.defineProperty(el,'__archiveI18nRendered',{value:renderedAttrs,configurable:true});}
      for(const attr of ['placeholder','aria-label','title']){
        const current=el.getAttribute(attr); if(current===null) continue;
        if(!(attr in originals) || (attr in renderedAttrs && current!==renderedAttrs[attr])) originals[attr]=current;
        const source=originals[attr];
        const next=lang==='en'?(translations[source]||source):source;
        if(next!==current)el.setAttribute(attr,next);
        renderedAttrs[attr]=next;
      }
    }
  }
  function applyLanguage(){
    document.documentElement.lang=lang;
    document.querySelectorAll('body *').forEach(el=>{
      if(el.closest(ignored)) return;
      el.childNodes.forEach(node=>{if(node.nodeType===3)translateText(node);});
    });
    translateAttributes();
    const button=document.getElementById('language-toggle');
    if(button){button.textContent=lang==='nl'?'EN':'NL';button.setAttribute('aria-label',lang==='nl'?'Switch to English':'Switch to Dutch');button.title=lang==='nl'?'Switch to English':'Switch to Dutch';}
    document.documentElement.lang=lang;
  }
  document.addEventListener('click',event=>{
    if(event.target.closest('#language-toggle')){
      lang=lang==='en'?'nl':'en';
      localStorage.setItem(storageKey,lang);
      applyLanguage();
    }
  });
  const observer=new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='characterData') translateText(record.target);
      if(record.type==='attributes') translateAttributes(record.target);
      for(const node of record.addedNodes||[]){
        if(node.nodeType===3) translateText(node);
        else if(node.nodeType===1){
          node.querySelectorAll?.('*').forEach(el=>el.childNodes.forEach(child=>{if(child.nodeType===3)translateText(child);}));
          node.childNodes?.forEach(child=>{if(child.nodeType===3)translateText(child);});
          translateAttributes(node);
        }
      }
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','title']});
  applyLanguage();
  window.ArchiveI18n={getLanguage:()=>lang,translate:applyLanguage};
})();
