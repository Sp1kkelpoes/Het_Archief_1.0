const cfg = window.ARCHIVE_CONFIG || {};
const supabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const radioAudio = $("radio-audio");
const personalAudio = $("personal-audio");

let user = null, profile = null, songs = [], currentView = "library";
let radioState = null, voted = false, channel = null, presenceChannel = null;
let personalIndex = -1, libraryInterval = null, votingInterval = null;
let starting = false, radioWantsPlay = true, seeking = false, finishingVoting = false, voteClock = null;

const fallbackAvatar = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" rx="40" fill="#26382b"/><text x="40" y="52" text-anchor="middle" font-size="38" fill="#1ed760">☺</text></svg>`
);

const toast = msg => {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 2600);
};
const fmt = s => Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00";
const configReady = () => cfg.SUPABASE_URL?.startsWith("https://") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR-") && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");

function setAvatar(url) {
  $("side-avatar").src = url || fallbackAvatar;
  $("top-avatar").src = url || fallbackAvatar;
}
function showApp() { $("auth-screen").classList.add("hidden"); $("app").classList.remove("hidden"); }
function showAuth() { $("app").classList.add("hidden"); $("auth-screen").classList.remove("hidden"); }
function setView(view) {
  currentView = view;
  ["library", "radio", "people"].forEach(name => $(`${name}-view`).classList.toggle("hidden", name !== view));
  $("page-label").textContent = ({library:"MUZIEK",radio:"ARCHIEF RADIO",people:"GEBRUIKERS"})[view] || "HET ARCHIEF";
  document.querySelectorAll(".nav-link[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if (view === "people") loadPeople();
}
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));

const authRedirect = "https://sp1kkelpoes.github.io/Het_Archief_1.0/";
$("auth-form").addEventListener("submit", async e => {
  e.preventDefault();
  if (!configReady()) return $("auth-message").textContent = "Vul eerst je Supabase URL en publishable key in js/config.js.";
  $("login-btn").disabled = true;
  $("auth-message").textContent = "Inloggen...";
  const {error} = await supabase.auth.signInWithPassword({email:$("auth-email").value.trim(),password:$("auth-password").value});
  $("login-btn").disabled = false;
  $("auth-message").textContent = error ? friendlyAuthError(error) : "Ingelogd.";
});
$("signup-btn").addEventListener("click", async () => {
  if (!configReady()) return $("auth-message").textContent = "Vul eerst je Supabase-configuratie in.";
  const email = $("auth-email").value.trim(), password = $("auth-password").value;
  if (!email || !password) return $("auth-message").textContent = "Vul eerst je e-mailadres en wachtwoord in.";
  if (password.length < 6) return $("auth-message").textContent = "Gebruik minimaal 6 tekens voor je wachtwoord.";
  $("signup-btn").disabled = true;
  $("auth-message").textContent = "Account wordt aangemaakt...";
  const {data,error} = await supabase.auth.signUp({email,password,options:{emailRedirectTo:authRedirect}});
  $("signup-btn").disabled = false;
  if (error) return $("auth-message").textContent = friendlyAuthError(error);
  $("auth-message").textContent = data.user && !data.session ? "Account aangemaakt! Controleer je e-mail om je account te bevestigen." : "Account aangemaakt en ingelogd!";
});
$("google-login-btn").addEventListener("click", async () => {
  if (!configReady()) return $("auth-message").textContent = "Vul eerst je Supabase-configuratie in.";
  $("google-login-btn").disabled = true;
  $("auth-message").textContent = "Google-login openen...";
  const {error} = await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:authRedirect}});
  if (error) { $("google-login-btn").disabled = false; $("auth-message").textContent = friendlyAuthError(error); }
});
$("forgot-password-btn").addEventListener("click", async () => {
  const email = $("auth-email").value.trim();
  if (!email) return $("auth-message").textContent = "Vul eerst je e-mailadres in.";
  const {error} = await supabase.auth.resetPasswordForEmail(email,{redirectTo:authRedirect});
  $("auth-message").textContent = error ? friendlyAuthError(error) : "Als dit account bestaat, ontvang je een e-mail met een herstelkoppeling.";
});
function friendlyAuthError(error) {
  const m = (error?.message || "Onbekende fout").toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mailadres of wachtwoord is onjuist.";
  if (m.includes("email not confirmed")) return "Bevestig eerst je e-mailadres via de e-mail die je hebt ontvangen.";
  if (m.includes("already registered")) return "Voor dit e-mailadres bestaat al een account. Log in of herstel je wachtwoord.";
  if (m.includes("password should be at least")) return "Je wachtwoord moet minimaal 6 tekens bevatten.";
  if (m.includes("rate limit")) return "Te veel pogingen achter elkaar. Wacht even en probeer opnieuw.";
  return error?.message || "Er ging iets mis. Probeer het opnieuw.";
}
$("password-close").addEventListener("click", () => $("password-modal").classList.add("hidden"));
$("password-form").addEventListener("submit", async e => {
  e.preventDefault();
  const password = $("new-password").value;
  if (password.length < 6) return $("password-message").textContent = "Gebruik minimaal 6 tekens.";
  const {error} = await supabase.auth.updateUser({password});
  if (error) return $("password-message").textContent = friendlyAuthError(error);
  $("password-message").textContent = "Je wachtwoord is bijgewerkt.";
  $("password-form").reset();
  setTimeout(() => $("password-modal").classList.add("hidden"), 1200);
});

$("logout-btn").addEventListener("click", async () => { await supabase.auth.signOut(); });

function openProfileEditor() {
  $("profile-name").value = profile?.username || "";
  $("profile-bio").value = profile?.bio || "";
  $("profile-message").textContent = "";
  $("profile-modal").classList.remove("hidden");
}
$("profile-open").addEventListener("click", openProfileEditor);
$("profile-open-top").addEventListener("click", openProfileEditor);
$("profile-close").addEventListener("click", () => $("profile-modal").classList.add("hidden"));
$("public-profile-close").addEventListener("click", () => $("public-profile-modal").classList.add("hidden"));
$("profile-form").addEventListener("submit", saveProfile);
$("refresh-library").addEventListener("click", loadLibrary);
$("refresh-people").addEventListener("click", loadPeople);
$("song-search").addEventListener("input", renderSongs);
$("people-search").addEventListener("input", renderPeople);
$("chat-image").addEventListener("change", () => $("image-name").textContent = $("chat-image").files[0]?.name || "");

async function saveProfile(e) {
  e.preventDefault();
  const username = $("profile-name").value.trim();
  const bio = $("profile-bio").value.trim();
  if (!username) return;
  if (username.length > 24 || bio.length > 240) return $("profile-message").textContent = "Gebruikersnaam of bio is te lang.";
  let avatar_url = profile?.avatar_url || null;
  const file = $("profile-image").files[0];
  if (file) {
    if (file.size > 3 * 1024 * 1024) return $("profile-message").textContent = "Afbeelding is groter dan 3 MB.";
    if (!file.type.startsWith("image/")) return $("profile-message").textContent = "Kies een geldige afbeelding.";
    const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const up = await supabase.storage.from("avatars").upload(path,file,{upsert:true});
    if (up.error) return $("profile-message").textContent = up.error.message;
    avatar_url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }
  const {data,error} = await supabase.from("profiles").upsert({id:user.id,username,bio,avatar_url,updated_at:new Date().toISOString()}).select().single();
  if (error) return $("profile-message").textContent = error.message;
  profile = data;
  updateProfileUI();
  $("profile-modal").classList.add("hidden");
  toast("Profiel opgeslagen.");
  loadPeople();
}
function updateProfileUI() {
  $("side-name").textContent = profile?.username || "Archiefgebruiker";
  $("top-name").textContent = profile?.username || "Profiel";
  setAvatar(profile?.avatar_url);
}
async function getProfile() {
  const {data,error} = await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();
  if (error) console.warn("Profiel laden:",error.message);
  profile = data || {id:user.id,username:"Archiefgebruiker",bio:"",avatar_url:null};
  if (!data) {
    const {data:created,error:createError} = await supabase.from("profiles").upsert({id:user.id,username:"Archiefgebruiker",bio:""}).select().single();
    if (!createError && created) profile = created;
  }
  updateProfileUI();
}

async function loadLibrary() {
  if (!cfg.GITHUB_OWNER || !cfg.GITHUB_REPO) return $("library-status").textContent = "Controleer GITHUB_OWNER en GITHUB_REPO in js/config.js.";
  $("library-status").textContent = "Muziekbibliotheek laden...";
  try {
    const branch = cfg.GITHUB_BRANCH || "main";
    const url = `https://raw.githubusercontent.com/${cfg.GITHUB_OWNER}/${cfg.GITHUB_REPO}/${branch}/music.json`;
    const response = await fetch(url,{cache:"no-store"});
    if (!response.ok) throw new Error(`music.json laden mislukt: HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("music.json bevat geen geldige muzieklijst.");
    songs = data.filter(s => s && typeof s.path === "string" && s.path.startsWith(cfg.MUSIC_FOLDER || "music/")).map(s => {
      const encoded = s.path.split("/").map(encodeURIComponent).join("/");
      return {name:s.name || s.path.split("/").pop(),path:s.path,url:`https://raw.githubusercontent.com/${cfg.GITHUB_OWNER}/${cfg.GITHUB_REPO}/${branch}/${encoded}`};
    }).sort((a,b)=>a.path.localeCompare(b.path));
    $("library-status").textContent = `${songs.length} nummers gevonden in ${cfg.MUSIC_FOLDER || "music/"}`;
    renderSongs();
    if (radioState?.current_path) syncRadioTrack();
    renderVotes();
  } catch(e) {
    console.error(e);
    $("library-status").textContent = "Muziek laden mislukt: " + e.message;
  }
}
function renderSongs() {
  const q = $("song-search").value.toLowerCase(), list = $("song-list");
  list.replaceChildren();
  const filtered = songs.filter(s => s.name.toLowerCase().includes(q));
  if (!filtered.length) { list.innerHTML = '<div class="empty-state">Geen nummers gevonden.</div>'; return; }
  filtered.forEach((s,i) => {
    const row = document.createElement("div");
    row.className = "song-row" + (personalIndex >= 0 && songs[personalIndex]?.path === s.path && !personalAudio.paused ? " song-playing" : "");
    const number = document.createElement("span"); number.className="song-number"; number.textContent=String(i+1).padStart(2,"0");
    const meta=document.createElement("div");
    const title=document.createElement("div"); title.className="song-title"; title.textContent=s.name;
    const path=document.createElement("div"); path.className="song-path"; path.textContent=s.path;
    meta.append(title,path);
    const play=document.createElement("button"); play.className="song-play"; play.textContent="▶"; play.title="Persoonlijk afspelen"; play.setAttribute("aria-label",`Speel ${s.name} af`);
    play.addEventListener("click",()=>playSong(songs.findIndex(x=>x.path===s.path)));
    row.append(number,meta,play); list.append(row);
  });
}
function playSong(index) {
  if (index < 0 || index >= songs.length) return;
  personalIndex = index;
  const song = songs[index];
  personalAudio.src = song.url;
  $("personal-title").textContent = song.name;
  $("personal-subtitle").textContent = "Het Archief · persoonlijke speler";
  $("personal-art").classList.add("is-playing");
  personalAudio.play().then(()=>{$("personal-play").textContent="Ⅱ";}).catch(()=>toast("Klik nogmaals op afspelen om de muziek te starten."));
  renderSongs();
}
function togglePersonalPlayback() {
  if (!personalAudio.src) {
    if (songs.length) playSong(0);
    else toast("De muziekbibliotheek is nog leeg.");
    return;
  }
  if (personalAudio.paused) personalAudio.play().catch(()=>toast("Afspelen is niet gelukt."));
  else personalAudio.pause();
}
$("personal-play").addEventListener("click",togglePersonalPlayback);
$("personal-prev").addEventListener("click",()=>{if(songs.length)playSong((personalIndex-1+songs.length)%songs.length);});
$("personal-next").addEventListener("click",()=>{if(songs.length)playSong((personalIndex+1)%songs.length);});
$("personal-volume").addEventListener("input",e=>personalAudio.volume=Number(e.target.value));
$("personal-seek").addEventListener("input",e=>{seeking=true;if(Number.isFinite(personalAudio.duration))personalAudio.currentTime=Number(e.target.value)/1000*personalAudio.duration;});
$("personal-seek").addEventListener("change",()=>seeking=false);
personalAudio.volume=.8;
personalAudio.addEventListener("play",()=>{$("personal-play").textContent="Ⅱ";$("personal-art").classList.add("is-playing");renderSongs();});
personalAudio.addEventListener("pause",()=>{$("personal-play").textContent="▶";$("personal-art").classList.remove("is-playing");renderSongs();});
personalAudio.addEventListener("timeupdate",()=>{
  $("personal-current").textContent=fmt(personalAudio.currentTime);
  if(!seeking && Number.isFinite(personalAudio.duration)) $("personal-seek").value=Math.round(personalAudio.currentTime/personalAudio.duration*1000);
});
personalAudio.addEventListener("loadedmetadata",()=>{$("personal-duration").textContent=fmt(personalAudio.duration);});
personalAudio.addEventListener("ended",()=>{if(songs.length)playSong((personalIndex+1)%songs.length);});

$("radio-play").addEventListener("click", async()=>{
  if (!radioState?.current_path) return toast("De radio heeft nog geen nummer.");
  if (!["playing","paused"].includes(radioState.status)) return;
  const action = radioState.status === "playing" ? "pause" : "resume";
  const position = Number.isFinite(radioAudio.currentTime)
    ? radioAudio.currentTime
    : Number(radioState.position_seconds || 0);
  const button = $("radio-play");
  button.disabled = true;
  const {error} = await supabase.rpc("archive_set_radio_playback", {
    p_action: action,
    p_position_seconds: position
  });
  button.disabled = false;
  if (error) return toast(error.message);
  await loadRadioState();
});
radioAudio.addEventListener("play",()=>{$("radio-play").textContent="Ⅱ";$("radio-cover").classList.add("is-playing");});
radioAudio.addEventListener("pause",()=>{$("radio-play").textContent="▶";$("radio-cover").classList.remove("is-playing");});
radioAudio.addEventListener("timeupdate",()=>{
  const p=radioAudio.duration?radioAudio.currentTime/radioAudio.duration*100:0;
  $("radio-progress").style.width=p+"%";
  $("radio-current-time").textContent=fmt(radioAudio.currentTime);
});
radioAudio.addEventListener("loadedmetadata",()=>{$("radio-duration").textContent=fmt(radioAudio.duration);});
radioAudio.addEventListener("ended",openVoting);

async function loadRadioState() {
  const {data,error}=await supabase.from("radio_state").select("*").eq("id",1).maybeSingle();
  if(error){$("radio-status").textContent="Radio-database niet beschikbaar: "+error.message;return;}
  radioState=data;
  syncRadioTrack();
  updateVoteClock();
  renderVotes();
}
function syncRadioTrack() {
  if(!radioState?.current_path) {
    $("radio-track-name").textContent="Nog geen nummer";
    $("radio-status").textContent="De radio wacht op een startnummer.";
    return;
  }
  const song=songs.find(s=>s.path===radioState.current_path);
  $("radio-track-name").textContent=song?.name || radioState.current_path.split("/").pop();
  $("radio-track-sub").textContent="Archief Radio · gezamenlijke luistersessie";
  if(!song){$("radio-status").textContent="Nummer staat niet in de huidige bibliotheek.";return;}
  if(radioAudio.dataset.path!==song.path || radioAudio.dataset.roundId!==radioState.round_id) {
    radioAudio.pause();
    radioAudio.dataset.path=song.path;
    radioAudio.dataset.roundId=radioState.round_id;
    radioAudio.src=song.url;
    radioAudio.load();
    radioAudio.addEventListener("loadedmetadata",()=>{
      if(radioState?.status==="paused") {
        radioAudio.currentTime=Math.max(0,Number(radioState.position_seconds||0));
      } else {
        const elapsed=radioState?.started_at?Math.max(0,(Date.now()-new Date(radioState.started_at).getTime())/1000):0;
        if(Number.isFinite(radioAudio.duration) && elapsed<radioAudio.duration) radioAudio.currentTime=elapsed;
      }
      if(radioState?.status==="playing") radioAudio.play().catch(()=>{});
    },{once:true});
  } else if(radioState.status==="playing" && radioAudio.paused) {
    radioAudio.play().catch(()=>{});
  } else if(radioState.status==="paused") {
    if(!radioAudio.paused) radioAudio.pause();
    if(Number.isFinite(Number(radioState.position_seconds))) {
      radioAudio.currentTime=Math.max(0,Number(radioState.position_seconds));
    }
  }
  if(radioState.status!=="playing" && !radioAudio.paused) radioAudio.pause();
  $("radio-status").textContent=radioState.status==="voting"?"Stemronde geopend. Er kan gestemd worden.":radioState.status==="paused"?"Gezamenlijke radio gepauzeerd.":radioState.status==="playing"?"Radio gesynchroniseerd.":"Radio staat stil.";
  $("radio-play").disabled=!["playing","paused"].includes(radioState.status);
}
async function openVoting() {
  if(!radioState || radioState.status!=="playing") return;
  const {error}=await supabase.rpc("archive_open_voting",{p_round_id:radioState.round_id});
  if(error){$("radio-status").textContent=error.message;return;}
  await loadRadioState();
  toast("Stemronde geopend! Je hebt 30 seconden om te stemmen.");
}
function updateVoteClock() {
  const voting = radioState?.status === "voting";
  const phase = $("vote-phase"), countdown = $("vote-countdown"), fill = $("vote-timer-fill");
  if (!voting) {
    phase.textContent = "WACHT OP HET EINDE VAN HET NUMMER";
    countdown.textContent = "--:--";
    fill.style.width = "0%";
    return;
  }
  const opened = new Date(radioState.updated_at).getTime();
  const remaining = Math.max(0, 30000 - (Date.now() - opened));
  countdown.textContent = `0:${String(Math.ceil(remaining / 1000)).padStart(2,"0")}`;
  phase.textContent = remaining > 0 ? "STEMRONDE ACTIEF" : "UITSLAG WORDT VERWERKT";
  fill.style.width = `${Math.min(100, ((30000 - remaining) / 30000) * 100)}%`;
}
async function maybeFinishVoting() {
  updateVoteClock();
  if (!radioState || radioState.status !== "voting" || finishingVoting) return;
  const opened = new Date(radioState.updated_at).getTime();
  if (!Number.isFinite(opened) || Date.now() - opened < 30000) return;
  finishingVoting = true;
  const {data,error} = await supabase.rpc("archive_finish_voting");
  finishingVoting = false;
  if (!error) {
    await loadRadioState();
    toast(data ? `Stemronde gesloten. Volgende nummer: ${data.split("/").pop()}` : "Stemronde gesloten. Het volgende nummer start.");
  } else if (!/geen actieve stemronde|no active voting/i.test(error.message || "")) {
    console.warn("Stemronde afronden:", error.message);
  }
}

async function renderVotes() {
  const list=$("vote-list"); list.replaceChildren();
  if(!songs.length){list.innerHTML='<div class="empty-state">Voeg eerst nummers toe aan music/.</div>';return;}
  if(!radioState?.round_id){$("vote-description").textContent="De radio is nog niet gestart.";return;}
  const {data:votes,error}=await supabase.from("radio_votes").select("track_path,user_id").eq("round_id",radioState.round_id);
  if(error){$("vote-description").textContent="Stemmen laden mislukt: "+error.message;return;}
  const counts={}; (votes||[]).forEach(v=>counts[v.track_path]=(counts[v.track_path]||0)+1);
  const mine=(votes||[]).find(v=>v.user_id===user.id);
  voted=!!mine;
  $("vote-description").textContent=radioState.status==="voting"?(voted?"Je hebt al gestemd. De uitslag volgt na de stemronde.":"Stem op het nummer dat hierna moet spelen."):"Stemmen worden geopend zodra het huidige nummer is afgelopen.";
  const ordered=[...songs].sort((a,b)=>(counts[b.path]||0)-(counts[a.path]||0)||a.name.localeCompare(b.name));
  ordered.forEach(s=>{
    const b=document.createElement("button"); b.className="vote-option"+(mine?.track_path===s.path?" selected":"");
    const strong=document.createElement("strong");strong.textContent=s.name;
    const span=document.createElement("span");span.textContent=`${counts[s.path]||0} stemmen`;
    b.append(strong,span);b.disabled=radioState.status!=="voting"||voted;b.addEventListener("click",()=>castVote(s.path));list.append(b);
  });
}
async function castVote(path) {
  const {error}=await supabase.rpc("archive_cast_vote",{p_track_path:path});
  if(error){toast(error.message);return;}
  voted=true;toast("Stem uitgebracht.");await renderVotes();
}

$("chat-form").addEventListener("submit",sendMessage);
async function sendMessage(e) {
  e.preventDefault();
  const content=$("chat-input").value.trim(),file=$("chat-image").files[0];
  if(!content&&!file)return;
  let image_url=null;
  if(file){
    if(file.size>5*1024*1024)return toast("Afbeelding maximaal 5 MB.");
    if(!file.type.startsWith("image/"))return toast("Alleen afbeeldingen toegestaan.");
    const path=`${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const up=await supabase.storage.from("chat-images").upload(path,file);
    if(up.error)return toast(up.error.message);
    image_url=supabase.storage.from("chat-images").getPublicUrl(path).data.publicUrl;
  }
  const {error}=await supabase.from("messages").insert({user_id:user.id,content:content||"",image_url});
  if(error)return toast(error.message);
  $("chat-input").value="";$("chat-image").value="";$("image-name").textContent="";
}
function safeTime(v){return new Date(v).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"});}
async function showPublicProfile(id) {
  if(!id)return;
  const {data,error}=await supabase.from("profiles").select("id,username,bio,avatar_url,updated_at").eq("id",id).maybeSingle();
  if(error||!data){toast("Profiel kon niet worden geladen.");return;}
  $("public-profile-avatar").src=data.avatar_url||fallbackAvatar;
  $("public-profile-name").textContent=data.username||"Archiefgebruiker";
  $("public-profile-bio").textContent=data.bio||"Deze gebruiker heeft nog geen bio toegevoegd.";
  $("public-profile-date").textContent="Laatst bijgewerkt: "+new Date(data.updated_at).toLocaleDateString("nl-NL");
  $("public-profile-modal").classList.remove("hidden");
}
function addMessage(m) {
  if(document.querySelector(`[data-message="${m.id}"]`))return;
  const wrap=document.createElement("div");wrap.className="chat-message";wrap.dataset.message=m.id;
  const img=document.createElement("img");img.className="avatar clickable-avatar";img.src=m.profiles?.avatar_url||fallbackAvatar;img.alt="Profielfoto";img.title="Bekijk profiel";img.addEventListener("click",()=>showPublicProfile(m.user_id));
  const body=document.createElement("div");body.className="message-body";
  const top=document.createElement("div");top.className="message-top";
  const name=document.createElement("button");name.className="chat-profile-link";name.textContent=m.profiles?.username||"Archiefgebruiker";name.addEventListener("click",()=>showPublicProfile(m.user_id));
  const time=document.createElement("time");time.textContent=safeTime(m.created_at);top.append(name,time);body.append(top);
  if(m.content){const text=document.createElement("div");text.className="message-text";text.textContent=m.content;body.append(text);}
  if(m.image_url){const image=document.createElement("img");image.className="message-image";image.src=m.image_url;image.alt="Gedeelde afbeelding";body.append(image);}
  wrap.append(img,body);$("chat-messages").append(wrap);$("chat-messages").scrollTop=$("chat-messages").scrollHeight;
}
async function loadMessages() {
  const {data,error}=await supabase.from("messages").select("id,user_id,content,image_url,created_at,profiles(username,avatar_url)").order("created_at",{ascending:true}).limit(100);
  if(error){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="Chat niet beschikbaar: "+error.message;$("chat-messages").replaceChildren(empty);return;}
  $("chat-messages").replaceChildren();
  if(!data.length)$("chat-messages").innerHTML='<div class="empty-state">Nog geen berichten. Begin het gesprek.</div>';
  data.forEach(addMessage);
}

let peopleCache=[];
async function loadPeople() {
  $("people-status").textContent="Profielen laden...";
  const {data,error}=await supabase.from("profiles").select("id,username,bio,avatar_url,updated_at").order("username",{ascending:true}).limit(200);
  if(error){$("people-status").textContent="Gebruikers laden mislukt: "+error.message;return;}
  peopleCache=data||[];renderPeople();
  $("people-status").textContent=`${peopleCache.length} profielen in Het Archief`;
}
function renderPeople() {
  const q=$("people-search").value.trim().toLowerCase(),list=$("people-list");list.replaceChildren();
  const people=peopleCache.filter(p=>(p.username||"").toLowerCase().includes(q)||(p.bio||"").toLowerCase().includes(q));
  if(!people.length){list.innerHTML='<div class="empty-state">Geen gebruikers gevonden.</div>';return;}
  people.forEach(p=>{
    const card=document.createElement("button");card.className="person-card";card.addEventListener("click",()=>showPublicProfile(p.id));
    const img=document.createElement("img");img.src=p.avatar_url||fallbackAvatar;img.alt="";
    const name=document.createElement("strong");name.textContent=p.username||"Archiefgebruiker";
    const bio=document.createElement("span");bio.textContent=p.bio||"Nog geen bio toegevoegd.";
    card.append(img,name,bio);list.append(card);
  });
}
function subscribe() {
  if(channel)supabase.removeChannel(channel);
  channel=supabase.channel("archive-live")
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},async payload=>{
      const {data}=await supabase.from("messages").select("id,user_id,content,image_url,created_at,profiles(username,avatar_url)").eq("id",payload.new.id).single();
      if(data)addMessage(data);
    })
    .on("postgres_changes",{event:"*",schema:"public",table:"radio_state"},async()=>{await loadRadioState();})
    .on("postgres_changes",{event:"*",schema:"public",table:"radio_votes"},renderVotes)
    .on("postgres_changes",{event:"*",schema:"public",table:"profiles"},()=>{if(currentView==="people")loadPeople();})
    .subscribe();
  if(presenceChannel)supabase.removeChannel(presenceChannel);
  presenceChannel=supabase.channel("archive-presence",{config:{presence:{key:user.id}}});
  presenceChannel.on("presence",{event:"sync"},()=>{
    const state=presenceChannel.presenceState();
    const count=Object.keys(state).length;
    $("online-count").textContent=`${count} online`;
  }).subscribe(async status=>{
    if(status==="SUBSCRIBED"){
      await presenceChannel.track({user_id:user.id,username:profile?.username||"Gebruiker",online_at:new Date().toISOString()});
    }
  });
}
async function start() {
  if(starting)return;
  starting=true;
  try {
    if(!configReady()){showAuth();$("auth-message").textContent="Eerst Supabase instellen: vul js/config.js in.";return;}
    const {data:{session}}=await supabase.auth.getSession();
    user=session?.user||null;
    if(!user){showAuth();return;}
    showApp();
    await getProfile();
    await Promise.all([loadLibrary(),loadMessages(),loadRadioState()]);
    subscribe();
    if(!libraryInterval)libraryInterval=setInterval(loadLibrary,300000);
    if(!votingInterval)votingInterval=setInterval(maybeFinishVoting,1000);
  } finally {starting=false;}
}
supabase.auth.onAuthStateChange((event,session)=>{
  if (event === "PASSWORD_RECOVERY") {
    $("password-message").textContent = "";
    $("password-modal").classList.remove("hidden");
  }
  user=session?.user||null;
  if(user)start();
  else {
    if(channel)supabase.removeChannel(channel);
    if(presenceChannel)supabase.removeChannel(presenceChannel);
    channel=null;presenceChannel=null;
    personalAudio.pause();
    radioWantsPlay=false;
    radioAudio.pause();
    if(libraryInterval){clearInterval(libraryInterval);libraryInterval=null;}
    if(votingInterval){clearInterval(votingInterval);votingInterval=null;}
    radioState=null; updateVoteClock();
    showAuth();
  }
});
start();
