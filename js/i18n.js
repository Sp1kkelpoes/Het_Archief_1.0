/* Het Archief language layer. Music titles, lyrics and user-generated music data are deliberately excluded. */
(() => {
  const translations = {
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
  const ignored = '#song-list,.song-title,.song-path,#radio-track-name,#radio-track-sub,#radio-next-name,.track-meta,.personal-player,.community-music-row,#playlist-track-list,#playlist-detail-name,.shuffle-next strong,.now-track,.radio-queue-list';
  const original = new WeakMap(), rendered = new WeakMap();
  let lang = localStorage.getItem('archive-language') === 'en' ? 'en' : 'nl';
  const excluded = node => node.parentElement?.closest(ignored);
  function translateText(node) {
    if (!node || excluded(node)) return;
    const current = node.nodeValue;
    if (!current || !current.trim()) return;
    if (rendered.get(node) === current) return;
    const previous = original.get(node);
    if (previous === undefined || current !== rendered.get(node)) original.set(node, current);
    const source = original.get(node), trimmed = source.trim();
    const translated = lang === 'en' ? translations[trimmed] : null;
    const value = translated ? source.replace(trimmed, translated) : source;
    if (value !== current) { node.nodeValue = value; rendered.set(node, value); }
    else rendered.set(node, current);
  }
  function translateAttributes(root=document) {
    if (root.nodeType===1 && root.matches?.(ignored)) return;
    const nodes=[];
    if(root.nodeType===1 && root.matches?.('input,textarea,button,[aria-label],[title]')) nodes.push(root);
    nodes.push(...(root.querySelectorAll?.('input,textarea,button,[aria-label],[title]')||[]));
    for(const el of nodes){
      if(el.closest(ignored)) continue;
      for(const attr of ['placeholder','aria-label','title']){
        const value=el.getAttribute(attr); if(!value) continue;
        const translated=lang==='en'?translations[value]:null;
        if(translated){ if(!el.dataset['i18n'+attr])el.dataset['i18n'+attr]=value; el.setAttribute(attr,translated); }
        else if(lang==='nl' && el.dataset['i18n'+attr]){el.setAttribute(attr,el.dataset['i18n'+attr]);delete el.dataset['i18n'+attr];}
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
    if(button){button.textContent=lang==='nl'?'EN':'NL';button.setAttribute('aria-label',lang==='nl'?'Switch to English':'Schakel naar Nederlands');button.title=lang==='nl'?'Switch to English':'Schakel naar Nederlands';}
    document.documentElement.lang=lang;
  }
  document.addEventListener('click',event=>{
    if(event.target.closest('#language-toggle')){
      lang=lang==='nl'?'en':'nl';
      localStorage.setItem('archive-language',lang);
      applyLanguage();
    }
  });
  const observer=new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='characterData') translateText(record.target);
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
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  applyLanguage();
  window.ArchiveI18n={getLanguage:()=>lang,translate:applyLanguage};
})();
