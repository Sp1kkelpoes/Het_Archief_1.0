
const cfg = window.ARCHIVE_CONFIG || {};
// Gebruik één gedeelde client voor alle modules; meerdere GoTrueClients
// met dezelfde storage key kunnen elkaars auth-sessie verstoren.
window.ARCHIVE_SUPABASE ||= window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
const supabase = window.ARCHIVE_SUPABASE;
const $ = id => document.getElementById(id);
const radioAudio = $("radio-audio");
const personalAudio = $("personal-audio");
const audioTabId = sessionStorage.getItem("archive-audio-tab-id") || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
sessionStorage.setItem("archive-audio-tab-id", audioTabId);
const AUDIO_OWNER_KEY = "archive-audio-owner";

let user = null, profile = null, songs = [], currentView = "library";
let radioState = null, voted = false, channel = null, presenceChannel = null;
let personalIndex = -1, libraryInterval = null;
let playlistQueue = null;
let starting = false, seeking = false, advancingRadio = false;
let admissionInterval = null, siteAdmissionGranted = false;
let heldPlayers = null;  // the trailer is playing: what was on before it, waits here
let gameAudio = false;   // TEGENSLAG is open and plays its own music
let radioMuted = false, radioNormalVolume = 0.8, watchroomActive = false;
let radioServerOffsetMs = 0, radioSyncTimer = null, radioLoadSequence = 0;

function playbackIconMarkup(playing) {
  return `<svg class="playback-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="icon-play" d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.2-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z"/><g class="icon-pause"><rect x="6.5" y="4.5" width="4.2" height="15" rx="1.1"/><rect x="13.3" y="4.5" width="4.2" height="15" rx="1.1"/></g></svg>`;
}
function setPlaybackButton(button, playing) {
  if (!button) return;
  button.classList.toggle("is-playing", playing);
  button.innerHTML = playbackIconMarkup(playing);
  button.setAttribute("aria-label", playing ? "Pauzeren" : "Afspelen");
}

function updateRadioVolume() {
  // Demp beide achtergrondspelers lokaal in de Watchroom. De streams blijven doorlopen.
  let ownsWatchroomAudio = false;
  try { ownsWatchroomAudio = watchroomActive && localStorage.getItem(AUDIO_OWNER_KEY) === audioTabId; } catch {}
  const silenceRadio = gameAudio || ownsWatchroomAudio || radioMuted || !personalAudio.paused;
  radioAudio.volume = radioNormalVolume;
  // The button at the top right silences everything; the players keep their own state.
  const siteMuted = !!window.ArchiveSound?.isMuted();
  radioAudio.muted = siteMuted || silenceRadio;
  personalAudio.muted = siteMuted || gameAudio || ownsWatchroomAudio;
  setPlaybackButton($("radio-play"), !silenceRadio && !radioAudio.paused);
}

const gemAvatar = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><defs><linearGradient id="g"><stop stop-color="#4285f4"/><stop offset="1" stop-color="#9b59b6"/></linearGradient></defs><rect width="80" height="80" rx="40" fill="#172333"/><circle cx="40" cy="40" r="31" fill="url(#g)"/><text x="40" y="52" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="35" fill="white">G</text></svg>`
);
// DeepState draait op de pc van de eigenaar; uitleg in docs/DEEPSTATE.md.
const deepstateAvatar = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#e5000f"/><path fill="#050505" d="M39 5 77 72 3 68z"/><path fill="#f6f3ec" d="M17 50 39 35l25 13-23 14z"/><path fill="#050505" d="m33 38 16 1 2 17-15 3-7-10z"/><path fill="#e5000f" d="m37 44 8 0 1 8-8 1z"/></svg>`
);
const botOf = m => !m.is_gem ? null : m.bot === "deepstate"
  ? {name:"DEEPSTATE",alt:"DeepState",avatar:deepstateAvatar}
  : {name:"GEM — DE WAARHEIDSMACHINE",alt:"GEM",avatar:gemAvatar};
const fallbackAvatar = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" rx="40" fill="#2a2639"/><text x="40" y="52" text-anchor="middle" font-size="38" fill="#ff2a4d">☺</text></svg>`
);

const toast = msg => {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 2600);
};

// Persoonlijk notificatiecentrum
let notificationChannel = null;
function subscribeNotifications(){
  if(!user)return;
  if(notificationChannel)supabase.removeChannel(notificationChannel);
  notificationChannel=supabase.channel("archive-notifications-"+user.id)
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"user_id=eq."+user.id},payload=>{loadNotifications();window.dispatchEvent(new CustomEvent("archive:notification",{detail:payload.new}));})
    .subscribe();
}
async function loadNotifications(){
  if(!user)return;
  const list=$("notifications-list");
  if(!list)return;
  const {data,error}=await supabase.from("notifications").select("id,kind,title,message,created_at,read_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30);
  if(error){list.textContent="Meldingen laden mislukt. Voer SQL 2.0 uit.";return;}
  list.replaceChildren();
  const unread=(data||[]).filter(n=>!n.read_at).length;
  $("notification-count").textContent=unread>99?"99+":String(unread);
  $("notification-count").classList.toggle("hidden",unread===0);
  if(!data?.length){const empty=document.createElement("p");empty.className="tiny muted";empty.textContent="Je hebt nog geen meldingen.";list.append(empty);return;}
  data.forEach(n=>{
    const item=document.createElement("article");item.className="notification-item"+(n.read_at?"":" unread");
    const title=document.createElement("strong");title.textContent=n.title;
    const message=document.createElement("p");message.textContent=n.message;
    const date=document.createElement("small");date.textContent=new Date(n.created_at).toLocaleString("nl-NL",{dateStyle:"short",timeStyle:"short"});
    item.append(title,message,date);list.append(item);
  });
}
async function markNotificationsRead(){
  if(!user)return;
  const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",user.id).is("read_at",null);
  if(error){toast("Meldingen konden niet worden bijgewerkt.");return;}
  await loadNotifications();
}
$("notifications-toggle")?.addEventListener("click",async()=>{
  const menu=$("notifications-menu"),open=menu.classList.contains("hidden");
  menu.classList.toggle("hidden",!open);
  $("notifications-toggle").setAttribute("aria-expanded",String(open));
  if(open)await loadNotifications();
});
$("notifications-read-all")?.addEventListener("click",markNotificationsRead);
$("notifications-close")?.addEventListener("click",event=>{
  event.preventDefault();
  event.stopPropagation();
  $("notifications-menu")?.classList.add("hidden");
  $("notifications-toggle")?.setAttribute("aria-expanded","false");
});
document.addEventListener("click",event=>{
  if(!event.target.closest(".notification-wrap")){
    $("notifications-menu")?.classList.add("hidden");
    $("notifications-toggle")?.setAttribute("aria-expanded","false");
  }
});

const fmt = s => Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00";
const configReady = () => cfg.SUPABASE_URL?.startsWith("https://") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR-") && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");

function setAvatar(url) {
  const avatarUrl = typeof url === "string" && url.trim() ? url.trim() : fallbackAvatar;
  const position = profile?.avatar_position || "50% 50%";
  ["side-avatar","top-avatar"].forEach(id => {
    const image = $(id);
    if (!image) return;
    image.onerror = () => {
      if (image.src !== fallbackAvatar) image.src = fallbackAvatar;
    };
    image.loading = "eager";
    image.decoding = "async";
    image.alt = id === "top-avatar" ? "Jouw profielfoto" : "Profielfoto";
    image.style.objectPosition = position;
    image.style.display = "block";
    image.style.visibility = "visible";
    image.src = avatarUrl;
  });
}

// Vol? Dan sta je in de rij. De pagina vraagt zelf steeds of je aan de beurt bent.
let waitingTimer = null;
function stopWaiting() { clearTimeout(waitingTimer); waitingTimer = null; }
function waitForTurn() {
  stopWaiting();
  waitingTimer = setTimeout(async () => {
    if (!user || siteAdmissionGranted) return;
    if (await checkSiteAdmission()) start(); else waitForTurn();
  }, 6000);
}

function showApp() {
  stopWaiting();
  $("capacity-screen")?.classList.add("hidden");
  $("auth-screen").classList.add("hidden");
  $("app").classList.remove("hidden");
}

function showAuth() {
  stopWaiting();
  $("capacity-screen")?.classList.add("hidden");
  $("app").classList.add("hidden");
  $("auth-screen").classList.remove("hidden");
}

function showCapacityBlocked(message = "Het Archief heeft op dit moment het maximale aantal actieve gebruikers bereikt.") {
  $("app").classList.add("hidden");
  $("auth-screen").classList.add("hidden");
  $("capacity-screen")?.classList.remove("hidden");
  $("capacity-message").textContent = message;
}

async function checkSiteAdmission() {
  const {data,error} = await supabase.rpc("archive_admit_user");
  if (error) {
    console.error("Toegang controleren:", error);
    // Wie al binnen is, gaat niet naar buiten door een haperende verbinding.
    if (siteAdmissionGranted) return true;
    $("capacity-place").classList.add("hidden");
    showCapacityBlocked("We kunnen je toegang momenteel niet controleren. Probeer het over een paar seconden opnieuw.");
    return false;
  }
  if (!data?.allowed) {
    const place = Number(data?.place) || 0, english = window.ArchiveI18n?.getLanguage() === "en";
    $("capacity-place").classList.toggle("hidden", !place);
    $("capacity-place").textContent = english ? `You are number ${place} in the queue` : `Je bent nummer ${place} in de rij`;
    showCapacityBlocked(english ? `All ${data?.limit ?? ""} places are taken. Keep this page open: you come in by yourself when it is your turn.` : `Alle ${data?.limit ?? ""} plekken zijn bezet. Laat deze pagina open: je komt vanzelf binnen als je aan de beurt bent.`);
    return false;
  }
  siteAdmissionGranted = true;
  $("capacity-screen")?.classList.add("hidden");
  return true;
}

function startAdmissionHeartbeat() {
  if (admissionInterval) clearInterval(admissionInterval);
  admissionInterval = setInterval(async () => {
    if (!user || !siteAdmissionGranted) return;
    const allowed = await checkSiteAdmission();
    if (!allowed) {
      siteAdmissionGranted = false;
      window.dispatchEvent(new Event("archive:session-ended"));
      if (channel) supabase.removeChannel(channel);
      if (presenceChannel) supabase.removeChannel(presenceChannel);
      channel = null; presenceChannel = null;
      personalAudio.pause(); radioAudio.pause();
      if (libraryInterval) { clearInterval(libraryInterval); libraryInterval = null; }
      waitForTurn();
    }
  }, 20000);
}

function setView(view) {
  // Admin is uitsluitend toegankelijk voor accounts met de rol admin of owner.
  if (view === "admin" && !isAdmin()) {
    view = "radio";
    $("admin-nav")?.remove();
  }
  currentView = view;
  watchroomActive = view === "watchroom";
  // Eén tab krijgt de Watchroom-audio. Andere tabs houden hun Watchroom stil
  // en blijven terugvallen op de gezamenlijke radio.
  try {
    if (watchroomActive) localStorage.setItem(AUDIO_OWNER_KEY, audioTabId);
    else if (localStorage.getItem(AUDIO_OWNER_KEY) === audioTabId) localStorage.removeItem(AUDIO_OWNER_KEY);
  } catch (error) { console.warn("Audio-tab synchronisatie:", error); }
  updateRadioVolume();
  window.dispatchEvent(new CustomEvent("archive:audio-owner-changed"));
  ["library", "radio", "watchroom", "games", "football", "rewards", "house", "people", "playlists", "map", "community-music", "admin"].forEach(name => {
    const section = $(`${name}-view`);
    if (section) section.classList.toggle("hidden", name !== view);
  });
  $("page-label").textContent = ({library:"MUZIEK",radio:"GEZAMENLIJKE RADIO",watchroom:"WATCHROOM",games:"GAMES",football:"VOETBAL",rewards:"REWARDS",house:"HOUSE GAMES",people:"COMMUNITY",playlists:"PLAYLISTS",map:"KAART","community-music":"COMMUNITY MUZIEK",admin:"ADMIN PANEL"})[view] || "HET ARCHIEF";
  document.querySelectorAll(".nav-link[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if (view === "people") loadPeople();
  if (view === "admin") loadAdminUsers();
  if (view === "radio" && isAdmin()) loadRadioAdminPlaylistOptions();
  if (view === "playlists") window.ArchivePlaylists?.load();
  if (view === "map") window.dispatchEvent(new Event("archive:map-open"));
  window.dispatchEvent(new CustomEvent("archive:view-changed",{detail:{view}}));
}

document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => {
  const open = () => setView(b.dataset.view);
  // De motionlaag laat het oude scherm wegscheuren; zonder die laag wisselt de pagina direct.
  if (window.ArchiveMotion?.leave) window.ArchiveMotion.leave(b.dataset.view, open); else open();
}));

// Het logo brengt bezoekers altijd naar de gezamenlijke radio.
document.querySelector(".brand")?.addEventListener("click", event => {
  event.preventDefault();
  setView("radio");
});

// Chatbediening: zijpaneel op desktop, volledig scherm op mobiel.
function setChatOpen(open) {
  const mobile = window.matchMedia("(max-width: 650px)").matches;
  const appElement = $("app");
  if (!appElement) return;

  appElement.classList.toggle("chat-open-mobile", mobile && open);
  appElement.classList.toggle("chat-collapsed", !mobile && !open);
  try { localStorage.setItem("archive-chat-open", String(open)); } catch {}
  if (open) {
    // De chat kan tijdens het laden verborgen zijn geweest. Scroll pas nadat
    // het paneel zichtbaar is en de browser de nieuwe layout heeft berekend.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const messages = $("chat-messages");
      if (messages) messages.scrollTop = messages.scrollHeight;
      pendingChatMessages = 0;
      updateChatLatestButton();
    }));
  }

  ["chat-nav-toggle","chat-nav-toggle-mobile"].forEach(id=>{
    const navTab=$(id);if(!navTab)return;
    navTab.setAttribute("aria-expanded",String(open));
    navTab.classList.toggle("active",open);
    navTab.classList.toggle("chat-is-open",open);
    navTab.setAttribute("aria-label",open?"Chat sluiten":"Chat openen");
    navTab.setAttribute("title",open?"Chat sluiten":"Chat openen");
    const label=navTab.querySelector("span");
    if(label) label.textContent=open?"Chat sluiten":"Chat openen";
  });

  const toggle = $("chat-toggle");
  if (toggle) {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Chat sluiten" : "Chat openen");
  }
}

function toggleChat() {
  const mobile = window.matchMedia("(max-width: 650px)").matches;
  const navTab = mobile ? $("chat-nav-toggle-mobile") : $("chat-nav-toggle");
  const appElement = $("app");
  if (!appElement) return;

  const currentlyOpen = navTab
    ? navTab.getAttribute("aria-expanded") === "true"
    : (mobile
        ? appElement.classList.contains("chat-open-mobile")
        : !appElement.classList.contains("chat-collapsed"));

  setChatOpen(!currentlyOpen);
}

$("chat-toggle")?.addEventListener("click", toggleChat);
$("chat-nav-toggle")?.addEventListener("click", toggleChat);
$("chat-nav-toggle-mobile")?.addEventListener("click", toggleChat);
$("chat-toggle-close")?.addEventListener("click", () => setChatOpen(false));

// Herstel de chatstatus na een refresh: open blijft open, gesloten blijft gesloten.
let savedChatOpen = false;
try { savedChatOpen = localStorage.getItem("archive-chat-open") === "true"; } catch {}
setChatOpen(savedChatOpen);

let previousMobileChatMode = window.matchMedia("(max-width: 650px)").matches;
window.addEventListener("resize", () => {
  const mobile = window.matchMedia("(max-width: 650px)").matches;
  if (mobile !== previousMobileChatMode) {
    const wasOpen = previousMobileChatMode
      ? $("app").classList.contains("chat-open-mobile")
      : !$("app").classList.contains("chat-collapsed");
    previousMobileChatMode = mobile;
    setChatOpen(wasOpen);
  }
});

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
  // Supabase intentionally returns a masked success for duplicate emails when
  // email confirmations are enabled. Existing users have an empty identities array.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    $("auth-message").textContent = "Voor dit e-mailadres bestaat al een account. Log in of herstel je wachtwoord.";
    return;
  }
  $("auth-message").textContent = data.user && !data.session ? "Account aangemaakt! Controleer je e-mail om je account te bevestigen." : "Account aangemaakt en ingelogd!";
});

$("google-login-btn").addEventListener("click", async () => {
  if (!configReady()) return $("auth-message").textContent = "Vul eerst je Supabase-configuratie in.";
  $("google-login-btn").disabled = true;
  $("auth-message").textContent = "Google-login openen...";
  const {error} = await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:authRedirect}});
  if (error) {
    $("google-login-btn").disabled = false;
    $("auth-message").textContent = friendlyAuthError(error);
  }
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

document.querySelectorAll("#logout-btn, #logout-btn-mobile").forEach(button => button.addEventListener("click", async () => {
  try { await supabase.rpc("archive_release_user"); } catch (e) { console.warn("Sessie vrijgeven:", e); }
  // Je plek is meteen vrij voor de volgende.
  await supabase.rpc("archive_leave_site").then(() => {}, () => {});
  await supabase.auth.signOut();
}));

let editingProfileTarget=null;
function openProfileEditor(target=null) {
  editingProfileTarget=target;
  const source=target||profile||{};
  $("profile-editor-title").textContent=target?"Profiel van "+(target.username||"gebruiker")+" bewerken":"Profiel aanpassen";
  $("profile-editor-eyebrow").textContent=target?"ADMINISTRATIE · PROFIELBEHEER":"JOUW ACCOUNT";
  $("profile-name").value=source.username||"";
  $("profile-bio").value=source.bio||"";
  $("profile-email").value=user?.email||"";
  $("profile-banner").value="";$("profile-image").value="";selectedKlipyAvatarUrl=null;selectedKlipyBannerUrl=null;
  $("avatar-crop-zoom").value="1";$("banner-crop-zoom").value="1";
  $("avatar-preview").src=source.avatar_url||fallbackAvatar;$("banner-preview").src=source.banner_url||"";
  bindCropPreview("avatar-crop",source.avatar_position||"50% 50%");
  bindCropPreview("banner-crop",source.banner_position||"50% 50%");
  $("account-settings").classList.toggle("hidden",!!target);
  $("profile-message").textContent="";$("account-message").textContent="";
  $("profile-modal").classList.remove("hidden");
}

$("profile-open").addEventListener("click",()=>openProfileEditor());
$("profile-settings-mobile")?.addEventListener("click",()=>openProfileEditor());
$("profile-open-top").addEventListener("click",()=>showPublicProfile(user?.id));
$("profile-close").addEventListener("click", () => $("profile-modal").classList.add("hidden"));
$("public-profile-close").addEventListener("click", () => $("public-profile-modal").classList.add("hidden"));
$("profile-form").addEventListener("submit", saveProfile);
$("profile-image").addEventListener("change",()=>{const f=$("profile-image").files[0];if(f){$("avatar-preview").src=URL.createObjectURL(f);$("avatar-preview").style.objectPosition=cropPosition($("avatar-crop-x").value,$("avatar-crop-y").value);}});
$("profile-banner").addEventListener("change",()=>{const f=$("profile-banner").files[0];if(f){$("banner-preview").src=URL.createObjectURL(f);$("banner-preview").style.objectPosition=cropPosition($("banner-crop-x").value,$("banner-crop-y").value);}});
$("profile-email-save").addEventListener("click", async()=>{
  const email=$("profile-email").value.trim();
  if(!email||email===user.email)return $("account-message").textContent="Vul een ander e-mailadres in.";
  const {error}=await supabase.auth.updateUser({email});
  $("account-message").textContent=error?friendlyAuthError(error):"Controleer je nieuwe e-mailadres om de wijziging te bevestigen.";
});
$("profile-password-save").addEventListener("click", async()=>{
  const password=$("profile-new-password").value;
  if(password.length<8)return $("account-message").textContent="Gebruik minimaal 8 tekens.";
  const {error}=await supabase.auth.updateUser({password});
  $("account-message").textContent=error?friendlyAuthError(error):"Wachtwoord bijgewerkt.";
  if(!error)$("profile-new-password").value="";
});
$("refresh-library").addEventListener("click", loadLibrary);
$("refresh-people").addEventListener("click", loadPeople);
$("song-search").addEventListener("input", renderSongs);
$("people-search").addEventListener("input", renderPeople);
$("chat-image").addEventListener("change", () => $("image-name").textContent = $("chat-image").files[0]?.name || "");

async function saveProfile(e) {
  e.preventDefault();
  const target=editingProfileTarget;
  if(target&&!isAdmin())return $("profile-message").textContent="Je hebt geen toestemming om dit profiel te wijzigen.";
  const username=$("profile-name").value.trim(),bio=$("profile-bio").value.trim();
  if(!username||username.length>24||bio.length>240)return $("profile-message").textContent="Gebruikersnaam of bio is ongeldig.";
  let avatar_url=selectedKlipyAvatarUrl||(target?.avatar_url??profile?.avatar_url??null),banner_url=selectedKlipyBannerUrl||(target?.banner_url??profile?.banner_url??null);
  let avatar_position=target?.avatar_position||profile?.avatar_position||"50% 50%",banner_position=target?.banner_position||profile?.banner_position||"50% 50%";
  const targetId=target?.id||user.id,file=$("profile-image").files[0];
  // Controleer eerst of de naam al door iemand anders wordt gebruikt.
  // Zo voorkomen we een verwachte unique-index violation in PostgreSQL.
  const escapedUsername=username.replace(/[\\%_]/g,"\\$&");
  const {data:usernameMatch,error:usernameCheckError}=await supabase
    .from("profiles")
    .select("id")
    .neq("id",targetId)
    .ilike("username",escapedUsername)
    .limit(1)
    .maybeSingle();
  if(usernameCheckError){
    return $("profile-message").textContent="Gebruikersnaam controleren is momenteel niet mogelijk. Probeer opnieuw.";
  }
  if(usernameMatch){
    return $("profile-message").textContent="Deze gebruikersnaam is al in gebruik. Kies een andere.";
  }
  const avatarStage=$("avatar-preview").closest(".crop-stage");
  const avatarCropChanged=Number($("avatar-crop-x").value)!==Number(avatarStage?.dataset.cropStartX??50)
    ||Number($("avatar-crop-y").value)!==Number(avatarStage?.dataset.cropStartY??50)
    ||Number($("avatar-crop-zoom").value)!==1;
  const avatarIsGif=file?.type==="image/gif"||(!file&&/\.gif(?:$|[?#])/i.test(avatar_url||""))||!!selectedKlipyAvatarUrl;
  if(file?.type==="image/gif"){
    if(file.size>12*1024*1024)return $("profile-message").textContent="GIF-profielfoto is groter dan 12 MB.";
    $("profile-message").textContent="Geanimeerde GIF-profielfoto wordt opgeslagen...";
    const path=targetId+"/"+Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_").replace(/\.[^.]+$/,"")+".gif";
    const up=await supabase.storage.from("avatars").upload(path,file,{upsert:true,contentType:"image/gif",cacheControl:"31536000"});
    if(up.error)return $("profile-message").textContent=up.error.message;
    avatar_url=supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    avatar_position=Math.round(Number($("avatar-crop-x").value))+"% "+Math.round(Number($("avatar-crop-y").value))+"%";
  }else if(file||(avatar_url&&avatarCropChanged&&!avatarIsGif)){
    let cropFile;
    try{cropFile=await loadProfileCropSource(file,avatar_url,"profile-avatar.webp");}
    catch(error){return $("profile-message").textContent=error.message;}
    if(cropFile.size>12*1024*1024)return $("profile-message").textContent="Profielfoto is groter dan 12 MB.";
    if(!["image/png","image/jpeg","image/webp"].includes(cropFile.type))return $("profile-message").textContent="Profielfoto moet PNG, JPG, WebP of GIF zijn.";
    $("profile-message").textContent="Profielfoto wordt op hoge kwaliteit uitgesneden...";
    let cropped;try{cropped=await createProfileCrop(cropFile,1,$("avatar-crop-x").value,$("avatar-crop-y").value,Number($("avatar-crop-zoom").value),1024,1024);}catch(error){return $("profile-message").textContent=error.message;}
    const path=targetId+"/"+Date.now()+"-"+cropFile.name.replace(/[^a-zA-Z0-9._-]/g,"_").replace(/\.[^.]+$/,"")+".webp";
    const up=await supabase.storage.from("avatars").upload(path,cropped,{upsert:true,contentType:"image/webp",cacheControl:"31536000"});
    if(up.error)return $("profile-message").textContent=up.error.message;
    avatar_url=supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;avatar_position="50% 50%";
  }else if(avatarIsGif&&avatarCropChanged){
    // Houd de originele GIF intact; alleen de positie wordt opgeslagen.
    avatar_position=Math.round(Number($("avatar-crop-x").value))+"% "+Math.round(Number($("avatar-crop-y").value))+"%";
  }
  const bannerFile=$("profile-banner").files[0];
  const bannerStage=$("banner-preview").closest(".crop-stage");
  const bannerCropChanged=Number($("banner-crop-x").value)!==Number(bannerStage?.dataset.cropStartX??50)
    ||Number($("banner-crop-y").value)!==Number(bannerStage?.dataset.cropStartY??50)
    ||Number($("banner-crop-zoom").value)!==1;
  if(bannerFile||(banner_url&&bannerCropChanged&&!selectedKlipyBannerUrl)){
    let cropFile;
    try{cropFile=await loadProfileCropSource(bannerFile,banner_url,"profile-banner.webp");}
    catch(error){return $("profile-message").textContent=error.message;}
    if(cropFile.size>20*1024*1024)return $("profile-message").textContent="Banner is groter dan 20 MB.";
    if(cropFile.type==="image/gif"){
      $("profile-message").textContent="Geanimeerde GIF-banner wordt opgeslagen...";
      const path=targetId+"/"+Date.now()+"-"+cropFile.name.replace(/[^a-zA-Z0-9._-]/g,"_").replace(/\.[^.]+$/,"")+".gif";
      const up=await supabase.storage.from("profile-banners").upload(path,cropFile,{upsert:true,contentType:"image/gif",cacheControl:"31536000"});
      if(up.error)return $("profile-message").textContent=up.error.message;
      banner_url=supabase.storage.from("profile-banners").getPublicUrl(path).data.publicUrl;
      banner_position=Math.round(Number($("banner-crop-x").value))+"% "+Math.round(Number($("banner-crop-y").value))+"%";
    }else{
      if(!["image/png","image/jpeg","image/webp"].includes(cropFile.type))return $("profile-message").textContent="Banner moet PNG, JPG, WebP of GIF zijn.";
      $("profile-message").textContent="Banner wordt op hoge kwaliteit uitgesneden...";
      let cropped;try{cropped=await createProfileCrop(cropFile,3.2,$("banner-crop-x").value,$("banner-crop-y").value,Number($("banner-crop-zoom").value),1920,600);}catch(error){return $("profile-message").textContent=error.message;}
      const path=targetId+"/"+Date.now()+"-"+cropFile.name.replace(/[^a-zA-Z0-9._-]/g,"_").replace(/\.[^.]+$/,"")+".webp";
      const up=await supabase.storage.from("profile-banners").upload(path,cropped,{upsert:true,contentType:"image/webp",cacheControl:"31536000"});
      if(up.error)return $("profile-message").textContent=up.error.message;
      banner_url=supabase.storage.from("profile-banners").getPublicUrl(path).data.publicUrl;banner_position="50% 50%";
    }
  }
  let data,error;
  if(target)({data,error}=await supabase.rpc("archive_admin_update_profile",{p_target_user_id:targetId,p_username:username,p_bio:bio,p_avatar_url:avatar_url,p_banner_url:banner_url,p_avatar_position:avatar_position,p_banner_position:banner_position}));
  else ({data,error}=await supabase.rpc("archive_update_own_profile",{p_username:username,p_bio:bio,p_avatar_url:avatar_url,p_banner_url:banner_url,p_avatar_position:avatar_position,p_banner_position:banner_position}));
  if(error){
    const duplicateName = error.code === "23505" || /duplicate key|profiles_username/i.test(error.message || "");
    return $("profile-message").textContent = duplicateName ? "Deze gebruikersnaam is al in gebruik. Kies een andere." : error.message;
  }
  $("profile-modal").classList.add("hidden");editingProfileTarget=null;selectedKlipyAvatarUrl=null;selectedKlipyBannerUrl=null;
  if(target){Object.assign(target,{username,bio,avatar_url,banner_url,avatar_position,banner_position});toast("Profiel van "+username+" bijgewerkt.");await loadAdminUsers();if(openPublicProfileId===targetId)await showPublicProfile(targetId);if(peopleCache.some(p=>p.id===targetId))await loadPeople();}
  else{profile=data;updateProfileUI();toast("Profiel opgeslagen.");loadPeople();loadNotifications();}
}

function updateProfileUI() {
  $("side-name").textContent = profile?.username || "Archiefgebruiker";
  $("top-name").textContent = profile?.username || "Profiel";
  $("top-name").querySelectorAll(".profile-tags").forEach(n=>n.remove());addProfileTags($("top-name"),profile?.profile_tags,profile?.profile_tag_colors,profile?.profile_tag_styles);
  $("side-name").querySelectorAll(".role-badge").forEach(node=>node.remove());
  $("top-name").parentElement.querySelectorAll(".role-badge").forEach(node=>node.remove());
  addRoleBadge($("top-name").parentElement,profile?.role);
  $("side-account-code").textContent=profile?.public_id?"#"+profile.public_id:"#------";
  const adminNav = $("admin-nav");
  if (adminNav) {
    if (isAdmin()) adminNav.classList.remove("hidden");
    else adminNav.remove();
  }
  $("radio-admin-controls")?.classList.toggle("hidden",!isAdmin());
  setAvatar(profile?.avatar_url);
}

async function getProfile() {
  const {data,error} = await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();
  if (error) console.warn("Profiel laden:",error.message);
  let loadedProfile = data || null;

  // De database-trigger maakt normaal al een profiel tijdens signup.
  // Als dat profiel nog niet zichtbaar is, probeer veilig te inserten. Gebruik
  // GEEN upsert: die kan bij een gelijktijdige trigger een bestaande username
  // overschrijven en zo profiles_username_ci_unique laten falen.
  for (let attempt = 0; !loadedProfile && !error && attempt < 5; attempt++) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    const suffix = Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("").slice(0,7);
    const candidate = "Archiefgebruiker-" + suffix;
    const {error:createError} = await supabase.from("profiles")
      .insert({id:user.id,username:candidate,bio:""});
    const reread = await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();
    if (reread.data) loadedProfile = reread.data;
    else if (createError && createError.code !== "23505") {
      console.warn("Profiel aanmaken:",createError.message);
      break;
    }
  }

  profile = loadedProfile || {id:user.id,username:"Archiefgebruiker",bio:"",avatar_url:null};
  updateProfileUI();
  loadNotifications();
  subscribeNotifications();
}

async function loadLibrary() {
  if (!cfg.GITHUB_OWNER || !cfg.GITHUB_REPO) return $("library-status").textContent = "Controleer GITHUB_OWNER en GITHUB_REPO in js/config.js.";
  $("library-status").textContent = "Muziekbibliotheek laden...";
  try {
    const branch = cfg.GITHUB_BRANCH || "main";
    const url = `https://raw.githubusercontent.com/${cfg.GITHUB_OWNER}/${cfg.GITHUB_REPO}/${branch}/music.json?t=${Date.now()}`;
    const response = await fetch(url,{cache:"no-store"});
    if (!response.ok) throw new Error(`music.json laden mislukt: HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("music.json bevat geen geldige muzieklijst.");
    const activePath = personalIndex >= 0 ? songs[personalIndex]?.path : null;
    let coverMap = new Map();
    try{const {data:coverRows,error:coverError}=await supabase.from("music_covers").select("path,cover_url");if(!coverError)coverMap=new Map((coverRows||[]).map(row=>[row.path,row.cover_url]));}catch(error){console.warn("Muziekcovers niet beschikbaar:",error);}
    songs = data.filter(s => s && typeof s.path === "string" && s.path.startsWith(cfg.MUSIC_FOLDER || "music/")).map(s => {
      const encoded = s.path.split("/").map(encodeURIComponent).join("/");
      return {name:s.name || s.path.split("/").pop(),path:s.path,url:`https://raw.githubusercontent.com/${cfg.GITHUB_OWNER}/${cfg.GITHUB_REPO}/${branch}/${encoded}`,cover_url:coverMap.get(s.path)||null};
    }).sort((a,b)=>a.path.localeCompare(b.path));

    // Houd de actieve audiostream ongemoeid, maar ververs de zichtbare titel.
    if (activePath) {
      const activeIndex = songs.findIndex(song => song.path === activePath);
      if (activeIndex >= 0) {
        personalIndex = activeIndex;
        $("personal-title").textContent = songs[activeIndex].name;
        setPersonalPlayerCover(songs[activeIndex].cover_url);
      }
    }

    window.dispatchEvent(new Event("archive:library-updated"));
    $("library-status").textContent = `${songs.length} nummers gevonden in ${cfg.MUSIC_FOLDER || "music/"}`;
    renderSongs();
    refreshRadioAdminTracks();
    if (radioState?.current_path) syncRadioTrack();
    await loadShuffleQueue();
  } catch(e) {
    console.error(e);
    $("library-status").textContent = "Muziek laden mislukt: " + e.message;
  }
}

window.addEventListener("archive:music-uploaded", () => loadLibrary());
window.addEventListener("archive:music-cover-updated",event=>{const {path,cover_url}=event.detail||{};if(!path)return;const song=songs.find(item=>item.path===path);if(song)song.cover_url=cover_url||null;if(songs[personalIndex]?.path===path)setPersonalPlayerCover(song.cover_url);if(radioState?.current_path===path)setRadioCover(cover_url||null);renderSongs();});

// A rename changes metadata only. Update visible titles immediately without
// touching either audio element or restarting the current radio stream.
window.addEventListener("archive:music-renamed", event => {
  const { path, name } = event.detail || {};
  if (!path || typeof name !== "string") return;
  const song = songs.find(item => item.path === path);
  if (!song) {
    loadLibrary();
    return;
  }
  song.name = name;
  renderSongs();
  if (personalIndex >= 0 && songs[personalIndex]?.path === path) {
    $("personal-title").textContent = name;
  }
  if (radioState?.current_path === path) {
    $("radio-track-name").textContent = name;
  }
});

function renderSongs() {
  const q = $("song-search").value.toLowerCase(), list = $("song-list");
  list.replaceChildren();
  const filtered = songs.filter(s => s.name.toLowerCase().includes(q));
  if (!filtered.length) {
    list.innerHTML = '<div class="empty-state">Geen nummers gevonden.</div>';
    return;
  }
  filtered.forEach((s,i) => {
    const row = document.createElement("div");
    row.className = "song-row" + (personalIndex >= 0 && songs[personalIndex]?.path === s.path && !personalAudio.paused ? " song-playing" : "");
    const number = document.createElement("span");
    number.className="song-number";
    number.textContent=String(i+1).padStart(2,"0");
    const meta=document.createElement("div");
    const title=document.createElement("div");
    title.className="song-title";
    title.textContent=s.name;
    const path=document.createElement("div");
    path.className="song-path";
    path.textContent=s.path;
    meta.append(title,path);
    const isPlaying = personalIndex >= 0 && songs[personalIndex]?.path === s.path && !personalAudio.paused;
    const play=document.createElement("button");
    play.className="song-play" + (isPlaying ? " is-playing" : "");
    play.type="button";
    play.innerHTML=playbackIconMarkup(isPlaying);
    play.title=isPlaying?"Pauzeren":"Persoonlijk afspelen";
    play.setAttribute("aria-label",`${isPlaying?"Pauzeer":"Speel"} ${s.name} ${isPlaying?"af":"af"}`);
    play.addEventListener("click",event=>{event.stopPropagation();toggleLibrarySong(songs.findIndex(x=>x.path===s.path));});
    row.addEventListener("click",()=>toggleLibrarySong(songs.findIndex(x=>x.path===s.path)));
    row.append(number,meta,play);
    list.append(row);
  });
}

function toggleLibrarySong(index) {
  if (index < 0 || index >= songs.length) return;
  if (personalIndex === index && personalAudio.src) {
    if (personalAudio.paused) personalAudio.play().catch(()=>toast("Afspelen is niet gelukt."));
    else personalAudio.pause();
    return;
  }
  playSong(index);
}

function playSong(index, keepPlaylistQueue = false) {
  if (index < 0 || index >= songs.length) return;
  if (!keepPlaylistQueue) playlistQueue = null;
  personalIndex = index;
  const song = songs[index];
  personalAudio.src = song.url;
  $("personal-title").textContent = song.name;
  $("personal-subtitle").textContent = "Het Archief · persoonlijke speler";
  setPersonalPlayerCover(song.cover_url);
  $("personal-art").classList.add("is-playing");
  personalAudio.play().catch(()=>toast("Klik nogmaals op afspelen om de muziek te starten."));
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
$("personal-prev").addEventListener("click",()=>{
  if (!songs.length) return;
  if (playlistQueue?.length) {
    const current = playlistQueue.indexOf(songs[personalIndex]?.path);
    if (current >= 0) {
      const previous = Math.max(0, current - 1);
      const index = songs.findIndex(song => song.path === playlistQueue[previous]);
      if (index >= 0) return playSong(index, true);
    }
  }
  playSong((personalIndex - 1 + songs.length) % songs.length);
});
$("personal-next").addEventListener("click",()=>{
  if (!songs.length) return;
  if (playlistQueue?.length) {
    const current = playlistQueue.indexOf(songs[personalIndex]?.path);
    const next = current + 1;
    if (current >= 0) {
      if (next >= playlistQueue.length) {
        playlistQueue = null;
        personalAudio.pause();
        return;
      }
      const index = songs.findIndex(song => song.path === playlistQueue[next]);
      if (index >= 0) return playSong(index, true);
    }
  }
  playSong((personalIndex + 1) % songs.length);
});
$("personal-volume").addEventListener("input",e=>personalAudio.volume=Number(e.target.value));
$("personal-seek").addEventListener("input",e=>{seeking=true;if(Number.isFinite(personalAudio.duration))personalAudio.currentTime=Number(e.target.value)/1000*personalAudio.duration;});
$("personal-seek").addEventListener("change",()=>seeking=false);
personalAudio.volume=.8;

personalAudio.addEventListener("play",()=>{setPlaybackButton($("personal-play"),true);$("personal-art").classList.add("is-playing");updateRadioVolume();renderSongs();});
personalAudio.addEventListener("pause",()=>{setPlaybackButton($("personal-play"),false);$("personal-art").classList.remove("is-playing");updateRadioVolume();renderSongs();});
personalAudio.addEventListener("timeupdate",()=>{
  $("personal-current").textContent=fmt(personalAudio.currentTime);
  if(!seeking && Number.isFinite(personalAudio.duration)) $("personal-seek").value=Math.round(personalAudio.currentTime/personalAudio.duration*1000);
});
personalAudio.addEventListener("loadedmetadata",()=>{$("personal-duration").textContent=fmt(personalAudio.duration);});
personalAudio.addEventListener("ended",()=>{
  if (playlistQueue?.length) {
    const current = playlistQueue.indexOf(songs[personalIndex]?.path);
    const next = current + 1;
    if (next < playlistQueue.length) {
      const index = songs.findIndex(song => song.path === playlistQueue[next]);
      if (index >= 0) return playSong(index, true);
    }
    playlistQueue = null;
    return;
  }
  if(songs.length) playSong((personalIndex+1)%songs.length);
});

const radioVolumeSlider = $("radio-volume");
const radioVolumeValue = $("radio-volume-value");
if (radioVolumeSlider) {
  radioVolumeSlider.addEventListener("input", () => {
    radioNormalVolume = Math.max(0, Math.min(1, Number(radioVolumeSlider.value) / 100));
    if (radioVolumeValue) radioVolumeValue.textContent = radioVolumeSlider.value + "%";
    updateRadioVolume();
  });
}

$("radio-play").title="Lokaal radio-geluid aan/uit";
$("radio-play").setAttribute("aria-label","Lokaal radio-geluid aan/uit");
$("radio-play").addEventListener("click",()=>{
  // Hervat de radio zodra persoonlijke muziek speelt of de radio gedempt is.
  if (!personalAudio.paused || radioMuted || radioAudio.paused) {
    radioMuted = false;
    if (!personalAudio.paused) personalAudio.pause();
    updateRadioVolume();

    if (radioState?.status === "playing" && radioAudio.paused) {
      radioAudio.play()
        .then(updateRadioVolume)
        .catch(()=>{
          updateRadioVolume();
          toast("Klik nogmaals om de radio te starten.");
        });
    }
  } else {
    // De radio speelt al hoorbaar: demp alleen de lokale uitvoer.
    radioMuted = true;
    updateRadioVolume();
  }
});

radioAudio.addEventListener("play",()=>{$("radio-cover").classList.add("is-playing");updateRadioVolume();});
radioAudio.addEventListener("pause",()=>{$("radio-cover").classList.remove("is-playing");updateRadioVolume();});
radioAudio.addEventListener("timeupdate",()=>{
  const p=radioAudio.duration?radioAudio.currentTime/radioAudio.duration*100:0;
  $("radio-progress").style.width=p+"%";
  $("radio-current-time").textContent=fmt(radioAudio.currentTime);
});
radioAudio.addEventListener("loadedmetadata",()=>{$("radio-duration").textContent=fmt(radioAudio.duration);});
radioAudio.addEventListener("ended",advanceRadio);

async function loadRadioState() {
  // The radio tables and RPC are authenticated-only. Visibility changes can
  // fire before the auth session has finished restoring, so never query as anon.
  if (!user) return;
  const sequence = ++radioLoadSequence;
  const {data,error}=await supabase.rpc("archive_get_radio_sync");
  if(error){
    // Compatibility fallback keeps the radio visible if the sync migration
    // has not been installed yet, but exact cross-device timing needs the RPC.
    console.warn("Radio-kloksynchronisatie niet beschikbaar:",error.message);
    const fallback=await supabase.from("radio_state").select("*").eq("id",1).maybeSingle();
    if(fallback.error){$("radio-status").textContent="Radio-database niet beschikbaar: "+fallback.error.message;return;}
    if(sequence!==radioLoadSequence)return;
    radioState=fallback.data;
    radioServerOffsetMs=0;
  } else {
    if(sequence!==radioLoadSequence)return;
    const serverNow=Date.parse(data?.server_now);
    if(Number.isFinite(serverNow)) radioServerOffsetMs=serverNow-Date.now();
    radioState=data?.state || null;
  }
  syncRadioTrack();
  await loadShuffleQueue();
}

let radioShuffleQueue = [];
let shuffleQueueLoadPromise = null;

async function loadShuffleQueue() {
  if (!user || !songs.length) {
    radioShuffleQueue = [];
    renderShuffleQueue();
    return;
  }
  // Voorkom dubbele RPC's wanneer library- en radio-updates tegelijk binnenkomen.
  if (shuffleQueueLoadPromise) return shuffleQueueLoadPromise;
  shuffleQueueLoadPromise = (async () => {
    const {data,error}=await supabase.rpc("archive_get_shuffle_queue",{
      p_available_tracks:songs.map(song=>song.path)
    });
    if(error) {
      console.warn("Gezamenlijke shufflewachtrij:",error.message);
      $("radio-queue-status").textContent="Shufflewachtrij laden mislukt: "+error.message;
      return;
    }
    radioShuffleQueue=Array.isArray(data?.queue)?data.queue:[];
    renderShuffleQueue();
  })();
  try {
    await shuffleQueueLoadPromise;
  } finally {
    shuffleQueueLoadPromise = null;
  }
}

function renderShuffleQueue() {
  const list=$("radio-queue-list");
  if(!list)return;
  list.replaceChildren();
  const next=radioShuffleQueue[0]?.path;
  $("radio-next-name").textContent=next
    ? (songs.find(song=>song.path===next)?.name || next.split("/").pop())
    : "Wordt geselecteerd…";
  $("radio-queue-status").textContent=radioShuffleQueue.length
    ? `${radioShuffleQueue.length} nummers in de gezamenlijke shufflewachtrij`
    : "Shufflewachtrij wordt opgebouwd…";
  radioShuffleQueue.slice(0,10).forEach((item,index)=>{
    const song=songs.find(entry=>entry.path===item.path);
    const row=document.createElement("div");
    row.className="shuffle-queue-row";
    const number=document.createElement("span");
    number.className="song-number";
    number.textContent=String(index+1).padStart(2,"0");
    const name=document.createElement("strong");
    name.className="song-title";
    name.textContent=song?.name || item.path.split("/").pop();
    row.append(number,name);
    list.append(row);
  });
  if(!radioShuffleQueue.length){
    const empty=document.createElement("p");
    empty.className="muted tiny";
    empty.textContent="Er staan nog geen nummers klaar.";
    list.append(empty);
  }
}

function radioExpectedPosition() {
  if(!radioState?.started_at)return 0;
  const started=Date.parse(radioState.started_at);
  if(!Number.isFinite(started))return 0;
  return Math.max(0,((Date.now()+radioServerOffsetMs)-started)/1000);
}

function syncRadioPosition(force=false) {
  if(!radioState || radioState.status!=="playing" || radioAudio.readyState<1)return;
  const expected=radioExpectedPosition();
  if(Number.isFinite(radioAudio.duration) && expected>=radioAudio.duration){
    advanceRadio();
    return;
  }
  if(heldPlayers) return;
  const drift=expected-radioAudio.currentTime;
  // Small differences are harmless; larger ones accumulate after buffering,
  // background-tab throttling, or a late page refresh.
  if(force || Math.abs(drift)>1.25) {
    try { radioAudio.currentTime=Math.min(expected,Math.max(0,(radioAudio.duration||expected)-0.25)); }
    catch(e) { console.warn("Radiopositie synchroniseren:",e); }
  }
  if(radioAudio.paused) radioAudio.play().catch(()=>{
    $("radio-status").textContent="Klik één keer op het radio-geluid om afspelen toe te staan.";
  });
}

function setRadioCover(url) {
  const cover=$("radio-cover");
  if(!cover)return;
  cover.replaceChildren();
  if(url){
    const img=document.createElement("img");
    img.className="radio-cover-image";
    img.src=url;
    img.alt="Albumcover";
    img.loading="lazy";
    img.onerror=()=>{
      if(cover.contains(img)) img.remove();
      if(!cover.querySelector(".radio-equalizer")) cover.insertAdjacentHTML("afterbegin",'<span class="radio-cover-fallback">♫</span>');
    };
    cover.append(img);
  } else {
    const fallback=document.createElement("span");
    fallback.className="radio-cover-fallback";
    fallback.textContent="♫";
    cover.append(fallback);
  }
  const eq=document.createElement("div");
  eq.className="equalizer radio-equalizer";
  eq.setAttribute("aria-hidden","true");
  for(let i=0;i<4;i++) eq.append(document.createElement("i"));
  cover.append(eq);
  cover.classList.toggle("is-playing",!radioAudio.paused);
}

function syncRadioTrack() {
  if(!radioState?.current_path) {
    $("radio-track-name").textContent="Nog geen nummer";
    $("radio-status").textContent="De radio wacht op een startnummer.";
    return;
  }
  const song=songs.find(s=>s.path===radioState.current_path);
  $("radio-track-name").textContent=song?.name || radioState.current_path.split("/").pop();
  setRadioCover(song?.cover_url);
  $("radio-track-sub").textContent="Archief Radio · gezamenlijke luistersessie";
  if(!song){$("radio-status").textContent="Nummer staat niet in de huidige bibliotheek.";return;}

  const newTrack=radioAudio.dataset.path!==song.path || radioAudio.dataset.roundId!==String(radioState.round_id);
  if(newTrack) {
    radioAudio.dataset.path=song.path;
    radioAudio.dataset.roundId=String(radioState.round_id);
    radioAudio.src=song.url;
    radioAudio.load();
    radioAudio.onloadedmetadata=()=>{
      // Ignore metadata from a previous track if the shared state changed
      // while this file was downloading.
      if(!radioState || radioState.current_path!==song.path || String(radioState.round_id)!==radioAudio.dataset.roundId)return;
      $("radio-duration").textContent=fmt(radioAudio.duration);
      syncRadioPosition(true);
    };
  } else {
    syncRadioPosition(false);
  }
  $("radio-status").textContent=radioState.status==="playing"?"Radio speelt · synchroon automatisch shuffle":"Radio wordt klaargemaakt…";
  updateRadioVolume();
  $("radio-play").disabled=false;
}

async function advanceRadio() {
  if(advancingRadio || !radioState || radioState.status!=="playing" || !songs.length)return;
  advancingRadio=true;
  const expectedRound=radioState.round_id;
  try {
    let {error}=await supabase.rpc("archive_advance_radio",{
      p_expected_round_id:expectedRound
    });
    // Geen willekeurige fallback: alleen de centrale SQL-wachtrij bepaalt het volgende nummer.
    if(error){console.warn("Automatisch volgend radionummer:",error.message);$("radio-status").textContent="Volgend nummer starten mislukt: "+error.message;return;}
    await loadRadioState();
  } finally { advancingRadio=false; }
}

// Re-align after returning to a background tab and periodically correct drift.
document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadRadioState();});
if(!radioSyncTimer)radioSyncTimer=setInterval(()=>{
  if(!document.hidden && radioState?.status==="playing")syncRadioPosition(false);
},5000);

$("chat-form").addEventListener("submit",sendMessage);
$("chat-input").addEventListener("input",()=>{updateChatCounter();updateMentionSuggestions();});
$("chat-input").addEventListener("keydown",handleMentionKeydown);
document.addEventListener("click",event=>{if(!event.target.closest(".chat-mention-picker")&&event.target!==$("chat-input"))hideMentionSuggestions();});

function updateChatCounter() {
  const length=$("chat-input").value.length;
  $("chat-counter").textContent=`${length} / 1500`;
  $("chat-counter").classList.toggle("limit-reached",length>=1500);
  toggleDeepstatePanel($("chat-input").value);
}

let gemBusy=false, lastGemRequestAt=0;

const DEEPSTATE_OFF="DeepState is niet beschikbaar: de pc waar hij op draait staat uit.";
let deepstateOnline=null, deepstateBusy=false, deepstateWait=0;

async function checkDeepstate(){
  if(!user)return;
  const {data,error}=await supabase.rpc("deepstate_online");
  const online=!error&&data===true;
  $("deepstate-state").textContent=online?"voor DeepState.":"voor DeepState (niet beschikbaar).";
  if(online===deepstateOnline)return;
  deepstateOnline=online;
  document.querySelectorAll(".deepstate-kind").forEach(node=>{node.textContent=deepstateKind();});
}
function deepstateKind(){return deepstateOnline?"BESCHIKBAAR":"NIET BESCHIKBAAR";}
setInterval(()=>{if(!document.hidden)checkDeepstate();},45000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkDeepstate();});

// Twee schuiven die verschijnen zodra je hem aanroept: hoe gek, en hoeveel hij lult.
const DEEP_EFFORT=["low","medium","high","ultra","max","persistent"];
const DEEP_TEMP=[[0.5,"SAAI"],[1.1,"NORMAAL"],[1.5,"GEK"],[1.8,"HEEL GEK"],[9,"KWIJT"]];
const deepTemp=$("deepstate-temp"),deepEffort=$("deepstate-effort");
function showDeepstateSettings(){
  const temp=Number(deepTemp.value),effort=DEEP_EFFORT[deepEffort.value].toUpperCase(),word=DEEP_TEMP.find(([top])=>temp<top)[1];
  $("deepstate-temp-word").textContent=word;
  $("deepstate-effort-word").textContent=effort;
  [deepTemp,deepEffort].forEach(slider=>slider.style.setProperty("--p",(slider.value-slider.min)/(slider.max-slider.min)*100+"%"));
  deepTemp.setAttribute("aria-valuetext",word);deepEffort.setAttribute("aria-valuetext",effort);
}
try{
  const saved=JSON.parse(localStorage.getItem("archive-deepstate"))||{};
  if(saved.temp>=0.1&&saved.temp<=2)deepTemp.value=saved.temp;
  if(DEEP_EFFORT.includes(saved.effort))deepEffort.value=DEEP_EFFORT.indexOf(saved.effort);
}catch{}
[deepTemp,deepEffort].forEach(slider=>slider.addEventListener("input",()=>{
  showDeepstateSettings();
  try{localStorage.setItem("archive-deepstate",JSON.stringify({temp:Number(deepTemp.value),effort:DEEP_EFFORT[deepEffort.value]}));}catch{}
}));
showDeepstateSettings();
function toggleDeepstatePanel(text){
  $("deepstate-panel").classList.toggle("hidden",!/^\/deepstate(?=\s|$)|(^|\s)@deepstate(?=$|\s|[.,!?])/i.test(text));
}

function stopDeepstateWait(){
  clearTimeout(deepstateWait);deepstateWait=0;
  $("deepstate-status")?.remove();
}
function startDeepstateWait(){
  stopDeepstateWait();
  const status=document.createElement("div");
  status.id="deepstate-status";status.className="gem-status";status.setAttribute("role","status");
  status.textContent="DeepState verzint iets";
  $("chat-form").append(status);
  deepstateWait=setTimeout(()=>{stopDeepstateWait();toast("DeepState geeft geen antwoord. Misschien ging de pc net uit.");checkDeepstate();},45000);
}

async function askDeepstate(content,prompt){
  if(deepstateBusy)return;
  deepstateBusy=true;
  try{
    // De database plaatst de vraag in de chat en zet hem klaar voor de pc.
    const {data,error}=await supabase.rpc("deepstate_ask",{p_content:content,p_prompt:prompt,p_temp:Number(deepTemp.value),p_effort:DEEP_EFFORT[deepEffort.value]});
    if(error)return toast(error.message);
    if(!data){toast(DEEPSTATE_OFF);checkDeepstate();return;}
    $("chat-input").value="";
    updateChatCounter();
    startDeepstateWait();
    await loadMessages();
  }finally{deepstateBusy=false;}
}

async function sendMessage(e) {
  e.preventDefault();
  const muteUntil=await getMyChatMute();
  if(muteUntil){toast("Je bent gemute tot "+new Date(muteUntil).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"})+".");return;}
  const content=$("chat-input").value.trim(),file=$("chat-image").files[0];
  if(!content&&!file)return;
  if(content.length>1500)return toast("Een chatbericht mag maximaal 1.500 tekens bevatten.");

  // /rain is for admins; the database checks that again.
  if(/^\/rain(?:\s|$)/i.test(content)){
    if(!isAdmin())return toast("Alleen admins kunnen het laten regenen.");
    $("chat-input").value="";updateChatCounter();
    return window.ArchiveRain?.call(content.slice(5).trim());
  }

  const slashGem=/^\/gem(?:\s|$)/i.test(content);
  const atGem=/(^|\s)@gem(?=$|\s|[.,!?])/i.test(content);
  const slashDeep=/^\/deepstate(?:\s|$)/i.test(content);
  const deepAt=content.search(/(^|\s)@deepstate(?=$|\s|[.,!?])/i);
  const gemAt=content.search(/(^|\s)@gem(?=$|\s|[.,!?])/i);
  // Staan ze er allebei in, dan antwoordt wie het eerst genoemd is.
  if(slashDeep||(!slashGem&&deepAt>=0&&(gemAt<0||deepAt<gemAt))){
    if(file)return toast("DeepState kan geen afbeeldingen zien.");
    const prompt=(slashDeep?content.replace(/^\/deepstate\s*/i,""):content.replace(/(^|\s)@deepstate(?=$|\s|[.,!?])/ig,"$1")).trim();
    if(!prompt)return toast("Typ na @deepstate of /deepstate ook je vraag.");
    return askDeepstate(slashDeep?prompt:content,prompt);
  }
  if(slashGem||atGem) {
    if(file)return toast("Voeg geen afbeelding toe aan een /gem-opdracht.");
    const prompt=(slashGem?content.replace(/^\/gem\s*/i,""):content.replace(/(^|\s)@gem(?=$|\s|[.,!?])/ig,"$1")).trim();
    if(!prompt)return toast("Typ na @gem of /gem ook je vraag.");
    if(prompt.length>1000)return toast("Een GEM-vraag mag maximaal 1.000 tekens bevatten.");
    if(gemBusy)return toast("GEM is nog bezig. Even wachten.");

    const now=Date.now();
    if(now-lastGemRequestAt<5000)return toast("Wacht even voordat je GEM opnieuw aanroept.");

    gemBusy=true;
    lastGemRequestAt=now;
    const submit=$("chat-form").querySelector('button[type="submit"]');
    submit.disabled=true;
    submit.textContent="GEM denkt…";
    let gemStatus=$("gem-status");
    if(!gemStatus){
      gemStatus=document.createElement("div");
      gemStatus.id="gem-status";
      gemStatus.className="gem-status";
      gemStatus.setAttribute("role","status");
      $("chat-form").append(gemStatus);
    }
    gemStatus.textContent="GEM denkt na";

    try {
      // Sla de vraag eerst op als normaal chatbericht,
      // zodat iedereen in de chat de vraag kan zien.
      const {error:messageError}=await supabase.from("messages").insert({
        user_id:user.id,
        content:slashGem?prompt:content,
        image_url:null
      });

      if(messageError)throw messageError;

      $("chat-input").value="";
      updateChatCounter();

      // Haal de chat opnieuw op zodat de vraag direct zichtbaar is.
      await loadMessages();

      // Laat GEM daarna antwoorden op dezelfde vraag.
      const {data,error}=await supabase.functions.invoke("gem-chat",{body:{prompt}});
      if(error)throw error;
      if(data?.error)throw new Error(data.error);

    } catch(err) {
      console.error("GEM:",err);
      toast(err?.message||"GEM kon niet antwoorden. Controleer de Supabase Edge Function en Gemini API-key.");
    } finally {
      gemBusy=false;
      if(gemStatus)gemStatus.remove();
      submit.disabled=false;
      submit.textContent="Verstuur ↗";
    }
    return;
  }

  let image_url=null;
  if(file){
    if(file.size>5*1024*1024)return toast("Afbeelding maximaal 5 MB.");
    if(!file.type.startsWith("image/"))return toast("Alleen afbeeldingen toegestaan.");
    const path=`${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const up=await supabase.storage.from("chat-images").upload(path,file);
    if(up.error)return toast(up.error.message);
    image_url=supabase.storage.from("chat-images").getPublicUrl(path).data.publicUrl;
  }

  const {error}=await supabase.from("messages").insert({user_id:user.id,content:content||"",image_url,reply_to_message_id:replyingToMessage?.id||null});
  if(error)return toast(error.message);
  $("chat-input").value="";
  cancelReply();
  $("chat-image").value="";
  $("image-name").textContent="";
  updateChatCounter();
}

let selectedKlipyAvatarUrl=null,selectedKlipyBannerUrl=null;
window.addEventListener("archive:klipy-selected",event=>{
 const {context,url}=event.detail||{};
 if(context==="avatar"){selectedKlipyAvatarUrl=url;$("avatar-preview").src=url;$("profile-image").value="";$("profile-message").textContent="GIF gekozen. Klik op Opslaan om je profielfoto bij te werken.";}
 if(context==="banner"){selectedKlipyBannerUrl=url;$("banner-preview").src=url;$("profile-banner").value="";$("profile-message").textContent="GIF gekozen. Klik op Opslaan om je banner bij te werken.";}
});
window.addEventListener("archive:klipy-sent",()=>{$("chat-input").value="";$("chat-image").value="";$("image-name").textContent="";updateChatCounter();loadMessages();});
window.addEventListener("archive:klipy-error",event=>toast(event.detail||"GIF versturen is mislukt."));
async function getMyChatMute(){
  const {data,error}=await supabase.rpc("archive_get_my_chat_mute");
  if(error){console.warn("Chatmute controleren:",error.message);return null;}
  const until=data&&new Date(data)>new Date()?data:null;
  const status=$("chat-muted-status");
  if(status){status.textContent=until?"Je kunt weer chatten vanaf "+new Date(until).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"}):"";status.classList.toggle("hidden",!until);}
  return until;
}
function safeTime(v){return new Date(v).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"});}

async function showPublicProfile(id) {
  if(!id)return;
  openPublicProfileId=id;
  await loadFriendData();
  const {data,error}=await supabase.from("profiles").select("id,username,public_id,bio,avatar_url,banner_url,avatar_position,banner_position,profile_tags,profile_tag_colors,profile_tag_styles,updated_at,joined_at,role").eq("id",id).maybeSingle();
  if(error||!data){toast("Profiel kon niet worden geladen.");return;}
  $("public-profile-avatar").src=data.avatar_url||fallbackAvatar;
  const publicPresence=$("public-profile-presence-dot");
  const publicOnline=onlineUserIds.has(id);
  publicPresence.classList.toggle("is-online",publicOnline);publicPresence.classList.toggle("is-offline",!publicOnline);
  publicPresence.setAttribute("aria-label",publicOnline?"Online":"Offline");publicPresence.title=publicOnline?"Online":"Offline";
  $("public-profile-avatar").style.objectPosition=data.avatar_position||"50% 50%";
  $("public-profile-banner").style.backgroundImage=data.banner_url?'url("'+data.banner_url+'")':"none";
  $("public-profile-banner").classList.toggle("has-banner",!!data.banner_url);
  $("public-profile-banner").style.backgroundPosition=data.banner_position||"50% 50%";
  $("public-profile-name").textContent=data.username||"Archiefgebruiker";
  $("public-profile-name").querySelectorAll(".role-badge").forEach(node=>node.remove());
  addRoleBadge($("public-profile-name"),data.role);
  $("public-profile-id").textContent=data.public_id?"Accountcode: #"+data.public_id:"Accountcode wordt geladen...";
  $("public-profile-bio").textContent=data.bio||"Deze gebruiker heeft nog geen bio toegevoegd.";
  $("public-profile-tags").replaceChildren();addProfileTags($("public-profile-tags"),data.profile_tags,data.profile_tag_colors,data.profile_tag_styles);
  $("public-profile-date").textContent="Lid sinds: "+(data.joined_at?new Date(data.joined_at).toLocaleString("nl-NL",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}):"Onbekend");
  await updatePublicFriendButton(id);
  await loadPublicFollowData(id);
  $("public-profile-modal").classList.remove("hidden");
  window.dispatchEvent(new CustomEvent("archive:profile-opened",{detail:{id}}));
}

async function loadPublicFollowData(id){
  followTargetId=id;
  const [{count:followers},{count:following},{data:mine}] = await Promise.all([
    supabase.from("user_follows").select("*",{count:"exact",head:true}).eq("following_id",id),
    supabase.from("user_follows").select("*",{count:"exact",head:true}).eq("follower_id",id),
    supabase.from("user_follows").select("following_id").eq("follower_id",user.id).eq("following_id",id).maybeSingle()
  ]);
  $("public-followers").innerHTML=(followers||0)+' <span>Volgers</span>';
  $("public-following").innerHTML=(following||0)+' <span>Volgend</span>';
  const follow=$("public-profile-follow");
  follow.classList.toggle("hidden",id===user.id);
  follow.textContent=mine?"Ontvolgen":"Volgen";follow.dataset.ico=mine?"sluiten":"plus";
  follow.onclick=async()=>{
    const result=mine
      ?await supabase.from("user_follows").delete().eq("follower_id",user.id).eq("following_id",id)
      :await supabase.from("user_follows").insert({follower_id:user.id,following_id:id});
    if(result.error){toast(result.error.message);return;}
    await loadPublicFollowData(id);
  };
  $("public-follow-list").classList.add("hidden");
}
async function showFollowList(mode){
  if(!followTargetId)return;
  const column=mode==="followers"?"follower_id":"following_id";
  const match=mode==="followers"?"following_id":"follower_id";
  const {data,error}=await supabase.from("user_follows").select(column+",created_at").eq(match,followTargetId).order("created_at",{ascending:false}).limit(100);
  const list=$("public-follow-list");list.replaceChildren();list.classList.remove("hidden");
  if(error){list.textContent="Lijst laden mislukt: "+error.message;return;}
  const ids=(data||[]).map(row=>row[column]);
  if(!ids.length){list.textContent=mode==="followers"?"Nog geen volgers.":"Volgt nog niemand.";return;}
  const {data:profiles}=await supabase.from("profiles").select("id,username,avatar_url,avatar_position,profile_tags,profile_tag_colors,profile_tag_styles,role").in("id",ids);
  const byId=new Map((profiles||[]).map(p=>[p.id,p]));
  ids.forEach(id=>{
    const p=byId.get(id);if(!p)return;
    const row=document.createElement("button");row.className="friend-row";
    const img=document.createElement("img");img.src=p.avatar_url||fallbackAvatar;img.style.objectPosition=p.avatar_position||"50% 50%";
    const name=document.createElement("strong");name.textContent=p.username||"Archiefgebruiker";
    row.append(img,name);addRoleBadge(row,p.role);addProfileTags(row,p.profile_tags,p.profile_tag_colors,p.profile_tag_styles);row.addEventListener("click",()=>showPublicProfile(id));list.append(row);
  });
}
$("public-followers").addEventListener("click",()=>showFollowList("followers"));
$("public-following").addEventListener("click",()=>showFollowList("following"));

let mentionCandidates=null, mentionCandidatesPromise=null, mentionMatches=[], mentionActiveIndex=0;
function appendMessageText(element, content, linkify=false) {
  if(!linkify){element.textContent=content;return;}
  const candidates=[...(mentionCandidates||[])].filter(p=>p.username&&p.id).sort((a,b)=>b.username.length-a.username.length);
  const pattern=/https?:\/\/[^\s<>"']+|@/g;
  let lastIndex=0,match;
  while((match=pattern.exec(content))!==null){
    const isUrl=match[0].startsWith("http"), at=match.index;
    let mention=null;
    if(!isUrl){
      const previous=content[at-1]||"";
      if(previous&&!/[\s([{]/.test(previous))continue;
      const tail=content.slice(at+1);
      mention=candidates.find(person=>{
        const name=person.username;
        if(tail.slice(0,name.length).toLocaleLowerCase("nl-NL")!==name.toLocaleLowerCase("nl-NL"))return false;
        const next=tail[name.length]||"";
        return !next||!/[\p{L}\p{N}_]/u.test(next);
      });
      if(!mention)continue;
    }
    element.append(document.createTextNode(content.slice(lastIndex,at)));
    if(isUrl){
      const raw=match[0],clean=raw.replace(/[.,!?;:)\]]+$/,"");
      try{
        const url=new URL(clean);
        if(url.protocol==="https:"||url.protocol==="http:"){
          const link=document.createElement("a");link.href=url.href;link.textContent=clean;link.target="_blank";link.rel="noopener noreferrer";link.className="gem-source-link";element.append(link);
          element.append(document.createTextNode(raw.slice(clean.length)));
        }else element.append(document.createTextNode(raw));
      }catch{element.append(document.createTextNode(raw));}
      lastIndex=at+raw.length;
    }else{
      const button=document.createElement("button");
      button.type="button";button.className="chat-mention chat-mention-link";
      button.textContent="@"+mention.username;button.title="Bekijk profiel";
      button.setAttribute("aria-label","Open profiel van "+mention.username);
      button.addEventListener("click",event=>{
        event.preventDefault();event.stopPropagation();
        openMentionProfile(mention.id);
      });
      element.append(button);
      lastIndex=at+1+mention.username.length;
      pattern.lastIndex=lastIndex;
    }
  }
  element.append(document.createTextNode(content.slice(lastIndex)));
}
async function openMentionProfile(profileId){
  if(!profileId){toast("Gebruiker niet gevonden.");return;}
  await showPublicProfile(profileId);
}
async function getMentionCandidates(){
  if(mentionCandidates)return mentionCandidates;
  if(!mentionCandidatesPromise){
    mentionCandidatesPromise=(async()=>{
      const {data,error}=await supabase.from("profiles").select("id,username,avatar_url").not("username","is",null).order("username",{ascending:true}).limit(500);
      if(error){console.warn("Gebruikers voor mentions laden:",error.message);return [];}
      mentionCandidates=(data||[]).filter(p=>p.username).map(p=>({id:p.id,username:p.username,avatar_url:p.avatar_url||null,kind:"user"}));
      return mentionCandidates;
    })();
  }
  return mentionCandidatesPromise;
}
function hideMentionSuggestions(){
  const picker=$("chat-mention-picker");if(!picker)return;
  picker.classList.add("hidden");picker.replaceChildren();mentionMatches=[];mentionActiveIndex=0;
}
function renderMentionSuggestions(query){
  const picker=$("chat-mention-picker");if(!picker)return;
  const q=query.toLowerCase();
  mentionMatches=[
    {id:"gem",username:"gem",kind:"gem"},
    {id:"deepstate",username:"deepstate",kind:"deepstate"},
    ...(mentionCandidates||[]).filter(p=>!["gem","deepstate"].includes(p.username.toLowerCase()))
  ].filter(p=>p.username.toLowerCase().startsWith(q));
  if(!mentionMatches.length){hideMentionSuggestions();return;}
  picker.replaceChildren();
  mentionMatches.forEach((person,index)=>{
    const option=document.createElement("button");option.type="button";option.className="chat-mention-option"+(index===mentionActiveIndex?" active":"");
    option.setAttribute("role","option");option.setAttribute("aria-selected",String(index===mentionActiveIndex));
    const avatar=person.kind==="gem"?document.createElement("span"):document.createElement("img");avatar.className="chat-mention-option-avatar";if(person.kind==="gem"){avatar.textContent="✦";}else{avatar.src=person.kind==="deepstate"?deepstateAvatar:(person.avatar_url||fallbackAvatar);avatar.alt="";avatar.loading="lazy";}
    const label=document.createElement("span");label.className="chat-mention-option-label";label.textContent="@"+person.username;
    const type=document.createElement("small");type.textContent=person.kind==="gem"?"GEMINI":person.kind==="deepstate"?deepstateKind():"GEBRUIKER";if(person.kind==="deepstate")type.className="deepstate-kind";
    option.append(avatar,label,type);
    option.addEventListener("click",event=>{event.preventDefault();selectMention(index);});
    picker.append(option);
  });
  picker.classList.remove("hidden");
  const active=picker.querySelector(".chat-mention-option.active");
  active?.scrollIntoView({block:"nearest"});
}
async function updateMentionSuggestions(){
  const input=$("chat-input"),before=input.value.slice(0,input.selectionStart);
  const match=before.match(/(^|\s)@([^\n]{0,24})$/);
  if(!match){hideMentionSuggestions();return;}
  if($("chat-mention-picker")?.classList.contains("hidden"))checkDeepstate();
  await getMentionCandidates();
  const current=$("chat-input").value.slice(0,$("chat-input").selectionStart).match(/(^|\s)@([^\n]{0,24})$/);
  if(!current)return;
  mentionActiveIndex=0;renderMentionSuggestions(current[2].trim());
}
function selectMention(index){
  const input=$("chat-input"),before=input.value.slice(0,input.selectionStart),after=input.value.slice(input.selectionStart);
  const match=before.match(/(^|\s)@([^\n]{0,24})$/);if(!match||!mentionMatches[index])return;
  const person=mentionMatches[index],start=before.length-match[0].length;
  const insert=(match[1]||"")+"@"+person.username+" ";
  input.value=before.slice(0,start)+insert+after;
  const cursor=start+insert.length;input.setSelectionRange(cursor,cursor);input.focus();
  updateChatCounter();hideMentionSuggestions();updateMentionSuggestions();
}
function handleMentionKeydown(event){
  const picker=$("chat-mention-picker");
  const pickerOpen=picker&&!picker.classList.contains("hidden");
  if(pickerOpen&&(event.key==="ArrowDown"||event.key==="ArrowUp")){
    event.preventDefault();mentionActiveIndex=(mentionActiveIndex+(event.key==="ArrowDown"?1:-1)+mentionMatches.length)%mentionMatches.length;
    renderMentionSuggestions($("chat-input").value.slice(0,$("chat-input").selectionStart).match(/@([^\n]{0,24})$/)?.[1]?.trim()||"");
    return;
  }
  if(pickerOpen&&(event.key==="Enter"||event.key==="Tab")){
    event.preventDefault();selectMention(mentionActiveIndex);return;
  }
  if(event.key==="Escape"&&pickerOpen){hideMentionSuggestions();return;}
  if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing){
    event.preventDefault();$("chat-form").requestSubmit();
  }
}
let replyingToMessage=null;
function setReplyTarget(message){
  replyingToMessage=message;
  const bar=$("chat-replying");
  if(!bar)return;
  bar.classList.remove("hidden");
  $("chat-replying-name").textContent=message.username||"Gebruiker";
  $("chat-replying-text").textContent=(message.content||"Afbeelding").slice(0,120);
  $("chat-input").focus();
}
function cancelReply(){
  replyingToMessage=null;
  $("chat-replying")?.classList.add("hidden");
}
$("chat-reply-cancel")?.addEventListener("click",cancelReply);
function jumpToMessage(id){
  const target=document.querySelector('[data-message="'+id+'"]');
  if(!target){toast("Het oorspronkelijke bericht staat niet meer in de geladen chat.");return;}
  target.scrollIntoView({behavior:"smooth",block:"center"});
  target.classList.add("message-highlight");
  setTimeout(()=>target.classList.remove("message-highlight"),2200);
}
async function loadReplyPreview(message,container){
  if(!message.reply_to_message_id)return;
  const {data,error}=await supabase.from("messages").select("id,content,user_id,image_url").eq("id",message.reply_to_message_id).maybeSingle();
  if(error||!data){container.remove();return;}
  const {data:author}=await supabase.from("profiles").select("username").eq("id",data.user_id).maybeSingle();
  const preview=document.createElement("button");
  preview.type="button";preview.className="message-reply-preview";
  const label=document.createElement("strong");label.textContent="↳ "+(author?.username||"Gebruiker");
  const snippet=document.createElement("span");snippet.textContent=(data.content||"Afbeelding").slice(0,110);
  preview.append(label,snippet);
  preview.addEventListener("click",()=>jumpToMessage(data.id));
  container.replaceWith(preview);
}
async function deleteOwnMessage(messageId,wrap){
  if(!await window.ArchiveDialog.ask("Dit bericht definitief verwijderen?",{yes:"Verwijderen"}))return;
  const {error}=await supabase.from("messages").delete().eq("id",messageId).eq("user_id",user.id);
  if(error){toast("Bericht verwijderen mislukt: "+error.message);return;}
  wrap.remove();toast("Bericht verwijderd.");
}
function chatIsNearBottom(el=$("chat-messages"),threshold=90){
  return !el || el.scrollHeight-el.clientHeight-el.scrollTop<=threshold;
}
function scrollChatToLatest(){
  const el=$("chat-messages");if(!el)return;
  el.scrollTo({top:el.scrollHeight,behavior:"smooth"});
  pendingChatMessages=0;
  updateChatLatestButton();
}
let pendingChatMessages=0;
function updateChatLatestButton(){
  const button=$("chat-jump-latest");if(!button)return;
  const atBottom=chatIsNearBottom();
  if(atBottom)pendingChatMessages=0;
  button.classList.toggle("hidden",atBottom);
  button.textContent=pendingChatMessages>0?(pendingChatMessages>99?"99+ nieuw ↓":`${pendingChatMessages} nieuw ↓`):"Nieuwste ↓";
  button.setAttribute("aria-label",pendingChatMessages>0?"Ga naar nieuwste bericht, "+pendingChatMessages+" nieuwe berichten":"Ga naar nieuwste bericht");
}
$("chat-messages")?.addEventListener("scroll",updateChatLatestButton,{passive:true});
$("chat-jump-latest")?.addEventListener("click",scrollChatToLatest);

function addMessage(m) {
  if(document.querySelector(`[data-message="${m.id}"]`))return;
  const messages=$("chat-messages");
  const wasAtBottom=chatIsNearBottom(messages);
  messages.querySelector(".empty-state")?.remove();
  const wrap=document.createElement("div");
  wrap.className="chat-message";
  wrap.dataset.message=m.id;
  wrap.dataset.userId=m.user_id||"";
  wrap.dataset.messageId=m.id;
  const avatarWrap=document.createElement("span");
  avatarWrap.className="chat-avatar-wrap";
  const img=document.createElement("img");
  img.className="avatar";
  const bot=botOf(m);
  if(m.bot==="deepstate"&&m.user_id===user?.id&&deepstateWait)stopDeepstateWait();
  img.src=bot?bot.avatar:(m.profiles?.avatar_url||fallbackAvatar);
  img.alt=bot?bot.alt:"Profielfoto";
  if(!m.is_gem){
    img.classList.add("clickable-avatar");
    img.title="Bekijk profiel";
    img.addEventListener("click",()=>showPublicProfile(m.user_id));
  }
  const body=document.createElement("div");
  body.className="message-body";
  const top=document.createElement("div");
  top.className="message-top";
  const identity=document.createElement("div");
  identity.className="message-identity";
  const name=document.createElement(m.is_gem?"strong":"button");
  if(!m.is_gem){
    name.className="chat-profile-link";
    name.addEventListener("click",()=>showPublicProfile(m.user_id));
  } else name.className="gem-name";
  name.textContent=bot?bot.name:(m.profiles?.username||"Archiefgebruiker");
  identity.append(name);
  if(!m.is_gem){addRoleBadge(identity,m.profiles?.role);addProfileTags(identity,m.profiles?.profile_tags,m.profiles?.profile_tag_colors,m.profiles?.profile_tag_styles);}
  const time=document.createElement("time");
  time.textContent=safeTime(m.created_at);
  top.append(identity,time);
  if(!m.is_gem){
    const actions=document.createElement("div");actions.className="message-actions";
    const reply=document.createElement("button");reply.type="button";reply.className="message-action";reply.textContent="↶";reply.title="Beantwoorden";reply.setAttribute("aria-label","Beantwoorden");
    reply.addEventListener("click",()=>setReplyTarget({id:m.id,username:m.profiles?.username||"Gebruiker",content:m.content||"Afbeelding"}));
    actions.append(reply);
    if(user&&m.user_id===user.id){
      const del=document.createElement("button");del.type="button";del.className="message-action message-delete";del.textContent="⌫";del.title="Bericht verwijderen";del.setAttribute("aria-label","Bericht verwijderen");
      del.addEventListener("click",()=>deleteOwnMessage(m.id,wrap));actions.append(del);
    }
    top.append(actions);
  }
  avatarWrap.append(img);
  body.append(top);
  if(m.reply_to_message_id){
    const loading=document.createElement("span");loading.className="message-reply-loading";loading.textContent="Antwoord laden…";body.append(loading);
    loadReplyPreview(m,loading);
  }
  if(m.content){
    const text=document.createElement("div");
    text.className="message-text";
    appendMessageText(text,m.content,true);
    body.append(text);
  }
  if(m.image_url){
    const image=document.createElement("img");
    image.className="message-image";
    image.src=m.image_url;
    image.alt="Gedeelde afbeelding";
    body.append(image);
  }
  wrap.append(avatarWrap,body);
  messages.append(wrap);
  if(!m.is_gem){updateChatPresenceDot(wrap);window.dispatchEvent(new CustomEvent("archive:chat-message",{detail:wrap}));}
  if(wasAtBottom)messages.scrollTop=messages.scrollHeight;
  else {pendingChatMessages++;updateChatLatestButton();}
}

function updateChatPresenceDot(wrap){
 if(!wrap||!wrap.dataset.userId)return;
 const avatar=wrap.querySelector(".chat-avatar-wrap");if(!avatar)return;
 let dot=avatar.querySelector(".chat-presence-dot");
 if(!dot){dot=document.createElement("i");dot.className="chat-presence-dot";dot.setAttribute("aria-label","Online-status");avatar.append(dot);}
 const online=onlineUserIds.has(wrap.dataset.userId);
 dot.classList.toggle("is-online",online);dot.classList.toggle("is-offline",!online);dot.title=online?"Online":"Offline";
}
async function refreshChatProfile(userId){
  if(!userId)return;
  const {data,error}=await supabase.from("profiles")
    .select("username,avatar_url,role,profile_tags,profile_tag_colors,profile_tag_styles")
    .eq("id",userId).maybeSingle();
  if(error||!data)return;
  document.querySelectorAll(".chat-message").forEach(wrap=>{
    if(wrap.dataset.userId!==userId)return;
    const avatar=wrap.querySelector(".avatar");
    const top=wrap.querySelector(".message-top");
    const name=top?.querySelector(".chat-profile-link");
    if(avatar&&data.avatar_url)avatar.src=data.avatar_url;
    if(name)name.textContent=data.username||"Archiefgebruiker";
    if(top){
      const identity=top.querySelector(".message-identity")||top;
      identity.querySelectorAll(".role-badge,.profile-tags").forEach(node=>node.remove());
      if(name){addRoleBadge(identity,data.role);addProfileTags(identity,data.profile_tags,data.profile_tag_colors,data.profile_tag_styles);updateChatPresenceDot(wrap);}
    }
  });
}

async function loadMessages() {
  const {data,error}=await supabase.from("messages").select("id,user_id,content,image_url,created_at,is_gem,bot,reply_to_message_id,profiles(username,avatar_url,role,profile_tags,profile_tag_colors,profile_tag_styles)").order("created_at",{ascending:false}).limit(100);
  if(error){
    console.error("Chat ophalen mislukt:",error);
    if(!$("chat-messages").querySelector(".chat-message")){
      const empty=document.createElement("div");
      empty.className="empty-state";
      empty.textContent="Chat niet beschikbaar: "+error.message;
      $("chat-messages").append(empty);
    }
    return;
  }

  $("chat-messages").querySelector(".empty-state")?.remove();

  (data||[]).reverse().forEach(addMessage);

  // Wacht tot chat-afbeeldingen hun afmetingen hebben, zodat de scroll na
  // een browser-refresh echt onder het nieuwste bericht blijft staan.
  const chatMessages=$("chat-messages");
  await Promise.all(Array.from(chatMessages.querySelectorAll(".message-image"),image=>
    typeof image.decode==="function"?image.decode().catch(()=>{}):Promise.resolve()
  ));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  chatMessages.scrollTop=chatMessages.scrollHeight;
  pendingChatMessages=0;
  updateChatLatestButton();

  if(!data?.length && !$("chat-messages").querySelector(".chat-message")){
    const empty=document.createElement("div");
    empty.className="empty-state";
    empty.textContent="Nog geen berichten. Begin het gesprek.";
    $("chat-messages").append(empty);
  }
}

let peopleCache=[];
let onlineUserIds=new Set();
let friendRows=[];
let openPublicProfileId=null;
let followTargetId=null;
const adminUsersCache=[];
const isAdmin=()=>["owner","admin"].includes(profile?.role);
const isOwner=()=>profile?.role==="owner";
const PROFILE_TAG_GRADIENTS={rainbow:"linear-gradient(90deg,#ff4d6d,#ffb84d,#f9f871,#55df91,#53baff,#b78cff)",fire:"linear-gradient(90deg,#fff1a8,#ff9b42,#ff405d,#a629d6)",ocean:"linear-gradient(90deg,#7cf7e8,#49b8ff,#6574ff,#b18cff)",gold:"linear-gradient(90deg,#fff0a6,#e8b84c,#fff2bd,#b77b22)",neon:"linear-gradient(90deg,#63ffb0,#48e7ff,#c66bff,#ff5bc8)",ice:"linear-gradient(90deg,#ffffff,#b5e8ff,#76baff,#e0d5ff)"};
function addProfileTags(parent,tags,colors={},styles={}){
 if(!Array.isArray(tags)||!tags.length)return;
 const wrap=document.createElement("span");wrap.className="profile-tags";
 tags.slice(0,8).forEach(tag=>{
  const el=document.createElement("span");el.className="profile-tag";el.setAttribute("aria-label",tag);
  const style=styles?.[tag]||{};const preset=style.preset;
  let gradient=PROFILE_TAG_GRADIENTS[preset];
  if(preset==="custom"){
   const stops=Array.isArray(style.stops)?style.stops.filter(stop=>/^#[0-9a-f]{6}$/i.test(stop.color||"")&&Number.isFinite(Number(stop.position))).map(stop=>stop.color+" "+Math.max(0,Math.min(100,Number(stop.position)))+"%"):(Array.isArray(style.colors)?style.colors.filter(color=>/^#[0-9a-f]{6}$/i.test(color)):[]);
   if(stops.length>=2)gradient="linear-gradient("+Math.max(0,Math.min(360,Number(style.angle)||90))+"deg,"+stops.join(",")+")";
  }
  if(gradient){
   el.classList.add("profile-tag-gradient");
   [...String(tag)].forEach((character,index)=>{
    const letter=document.createElement("span");letter.textContent=character;
    letter.style.backgroundImage=gradient;letter.style.backgroundSize=(Math.max(1,String(tag).length)*100)+"% 100%";
    letter.style.backgroundPosition=(String(tag).length<=1?0:index/(String(tag).length-1)*100)+"% 0";el.append(letter);
   });
  }else{
   el.textContent=tag;const color=colors?.[tag];
   el.style.color=/^#[0-9a-f]{6}$/i.test(color||"")?color:"#b9f5c5";
  }
  wrap.append(el);
 });parent.append(wrap);
}
function cropPosition(x,y){return Math.max(0,Math.min(100,Number(x)||50))+"% "+Math.max(0,Math.min(100,Number(y)||50))+"%";}
function bindCropPreview(prefix,initial="50% 50%"){
  const x=$(prefix+"-x"),y=$(prefix+"-y"),zoom=$(prefix+"-zoom");
  const preview=$(prefix==="banner-crop"?"banner-preview":"avatar-preview");
  if(!x||!y||!zoom||!preview)return;
  const parts=initial.split(/\\s+/).map(v=>parseFloat(v)||50);
  x.value=Math.max(0,Math.min(100,parts[0]));y.value=Math.max(0,Math.min(100,parts[1]));
  const output=zoom.parentElement.querySelector("output");
  const stage=preview.closest(".crop-stage");
  if(stage){stage.dataset.cropStartX=String(x.value);stage.dataset.cropStartY=String(y.value);}
  const update=()=>{
    const box=stage?.getBoundingClientRect();
    const factor=Number(zoom.value)||1;
    const dx=box?(50-Number(x.value))/50*box.width*factor:0;
    const dy=box?(50-Number(y.value))/50*box.height*factor:0;
    preview.style.objectPosition="50% 50%";
    preview.style.transform="translate("+dx+"px,"+dy+"px) scale("+factor+")";
    if(output)output.textContent=Number(factor).toFixed(2)+"×";
  };
  x.oninput=update;y.oninput=update;zoom.oninput=update;
  if(!stage)return;
  stage.style.background="#000";
  if(stage.dataset.dragBound)return;
  stage.dataset.dragBound="true";
  let dragging=false,lastX=0,lastY=0;
  stage.addEventListener("pointerdown",event=>{
    if(event.button!==undefined&&event.button!==0)return;
    if(!preview.complete||!preview.naturalWidth)return;
    dragging=true;lastX=event.clientX;lastY=event.clientY;
    stage.setPointerCapture?.(event.pointerId);
    stage.classList.add("is-cropping");
    event.preventDefault();
  });
  stage.addEventListener("pointermove",event=>{
    if(!dragging)return;
    const box=stage.getBoundingClientRect(),factor=Math.max(.25,Number(zoom.value)||1);
    x.value=String(Math.max(0,Math.min(100,Number(x.value)-(event.clientX-lastX)*50/(box.width*factor))));
    y.value=String(Math.max(0,Math.min(100,Number(y.value)-(event.clientY-lastY)*50/(box.height*factor))));
    lastX=event.clientX;lastY=event.clientY;update();
  });
  const stop=()=>{dragging=false;stage.classList.remove("is-cropping");};
  stage.addEventListener("pointerup",stop);
  stage.addEventListener("pointercancel",stop);
  stage.addEventListener("lostpointercapture",stop);
  preview.addEventListener("load",update);
  update();
}
async function loadProfileCropSource(file,url,name){
  if(file)return file;
  if(!url)throw new Error("Er is geen bestaande afbeelding om bij te snijden.");
  const response=await fetch(url,{mode:"cors",cache:"no-store"});
  if(!response.ok)throw new Error("Bestaande afbeelding kon niet worden geladen voor het bijsnijden.");
  const blob=await response.blob();
  return new File([blob],name,{type:blob.type||"image/webp",lastModified:Date.now()});
}
async function createProfileCrop(file,aspect,focusX,focusY,zoom,outWidth,outHeight){
  const objectUrl=URL.createObjectURL(file);
  try{
    const source=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Afbeelding kon niet worden gelezen."));img.src=objectUrl;});
    let baseWidth=source.width,baseHeight=source.height;
    if(source.width/source.height>aspect)baseWidth=source.height*aspect;else baseHeight=source.width/aspect;
    const factor=Math.max(.25,Math.min(3,Number(zoom)||1));
    const cropWidth=baseWidth/factor,cropHeight=baseHeight/factor;
    const fx=Math.max(0,Math.min(1,Number(focusX)/100)),fy=Math.max(0,Math.min(1,Number(focusY)/100));
    const sx=(source.width-baseWidth)/2+(fx-.5)*2*baseWidth+(baseWidth-cropWidth)/2;
    const sy=(source.height-baseHeight)/2+(fy-.5)*2*baseHeight+(baseHeight-cropHeight)/2;
    const canvas=document.createElement("canvas");canvas.width=outWidth;canvas.height=outHeight;
    const ctx=canvas.getContext("2d",{alpha:false});ctx.fillStyle="#000";ctx.fillRect(0,0,outWidth,outHeight);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    const left=Math.max(0,sx),top=Math.max(0,sy),right=Math.min(source.width,sx+cropWidth),bottom=Math.min(source.height,sy+cropHeight);
    if(right>left&&bottom>top){
      const dx=(left-sx)/cropWidth*outWidth,dy=(top-sy)/cropHeight*outHeight;
      const dw=(right-left)/cropWidth*outWidth,dh=(bottom-top)/cropHeight*outHeight;
      ctx.drawImage(source,left,top,right-left,bottom-top,dx,dy,dw,dh);
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",0.94));if(!blob)throw new Error("De uitsnede kon niet worden verwerkt.");
    return new File([blob],file.name.replace(/\.[^.]+$/,"")+".webp",{type:"image/webp",lastModified:Date.now()});
  }finally{URL.revokeObjectURL(objectUrl);}
}
function addRoleBadge(parent,role){
  if(!role||role==="user")return;
  const badge=document.createElement("span");
  badge.className="role-badge role-"+role;
  badge.textContent=role==="owner"?"[OWNER]":"[ADMIN]";
  parent.append(badge);
}
function formatMuteDuration(minutes){return minutes<60?minutes+" minuten":(minutes/60)+" uur";}

async function loadFriendData() {
  const {data,error}=await supabase.from("friend_requests").select("id,sender_id,receiver_id,status,created_at").or("sender_id.eq."+user.id+",receiver_id.eq."+user.id).order("created_at",{ascending:false});
  if(error){$("friends-status").textContent="Vrienden laden mislukt: "+error.message;return;}
  friendRows=data||[];
  renderFriendData();
}

function renderFriendData() {
  const friends=$("friends-list"),incoming=$("friend-requests-list");
  friends.replaceChildren(); incoming.replaceChildren();
  const accepted=friendRows.filter(x=>x.status==="accepted");
  const pending=friendRows.filter(x=>x.status==="pending" && x.receiver_id===user.id);
  $("friends-count").textContent=String(accepted.length);
  const renderUsers=async (target,rows,kind)=>{
    if(!rows.length){target.innerHTML=kind==="friend"?'<p class="tiny muted">Je hebt nog geen vrienden toegevoegd.</p>':'<p class="tiny muted">Geen openstaande verzoeken.</p>';return;}
    const {data}=await supabase.from("profiles").select("id,username,avatar_url").in("id",rows.map(x=>x.id));
    const byId=new Map((data||[]).map(x=>[x.id,x]));
    rows.forEach(row=>{
      const p=byId.get(row.id); if(!p)return;
      const item=document.createElement("div"); item.className="friend-row";
      const img=document.createElement("img"); img.src=p.avatar_url||fallbackAvatar; img.alt="";
      const name=document.createElement("button"); name.className="friend-name"; name.textContent=p.username||"Archiefgebruiker"; name.addEventListener("click",()=>showPublicProfile(p.id));
      item.append(img,name);
      if(kind==="incoming"){
        const accept=document.createElement("button"); accept.className="secondary friend-action"; accept.textContent="Accepteren"; accept.addEventListener("click",()=>respondFriendRequest(row.requestId,"accepted"));
        const decline=document.createElement("button"); decline.className="secondary friend-action"; decline.textContent="Weigeren"; decline.addEventListener("click",()=>removeFriend(row.requestId)); item.append(accept,decline);
      } else {
        const remove=document.createElement("button"); remove.className="secondary friend-action"; remove.textContent="Verwijderen"; remove.addEventListener("click",()=>removeFriend(row.requestId)); item.append(remove);
      }
      target.append(item);
    });
  };
  renderUsers(friends,accepted.map(x=>({id:x.sender_id===user.id?x.receiver_id:x.sender_id,requestId:x.id})),"friend");
  renderUsers(incoming,pending.map(x=>({id:x.sender_id,requestId:x.id})),"incoming");
  $("friends-status").textContent=accepted.length+" vrienden · "+pending.length+" verzoeken";
}

async function respondFriendRequest(id,status) {
  const {error}=await supabase.from("friend_requests").update({status,updated_at:new Date().toISOString()}).eq("id",id);
  if(error){toast("Verzoek bijwerken mislukt: "+error.message);return;}
  await loadFriendData();
  if(status==="accepted"){
    const other=peopleCache.find(p=>p.id===friendRows.find(row=>row.id===id)?.sender_id);
    window.dispatchEvent(new CustomEvent("archive:celebrate",{detail:{level:2,kicker:"VRIENDEN",title:"Nieuwe vriend",sub:other?.username||"",avatars:[{src:profile?.avatar_url,name:profile?.username},{src:other?.avatar_url,name:other?.username}]}}));
  }
  if(openPublicProfileId) await updatePublicFriendButton(openPublicProfileId);
}

async function removeFriend(id) {
  const {error}=await supabase.from("friend_requests").delete().eq("id",id);
  if(error){toast("Verwijderen mislukt: "+error.message);return;}
  await loadFriendData();
}

async function sendFriendRequest(id) {
  if(!id||id===user.id)return;
  const existing=friendRows.find(x=>(x.sender_id===user.id&&x.receiver_id===id)||(x.sender_id===id&&x.receiver_id===user.id));
  if(existing){
    if(existing.status==="accepted"){toast("Jullie zijn al vrienden.");return;}
    if(existing.receiver_id===user.id){await respondFriendRequest(existing.id,"accepted");toast("Vriendschapsverzoek geaccepteerd.");return;}
    toast("Je verzoek staat al open.");return;
  }
  const {error}=await supabase.from("friend_requests").insert({sender_id:user.id,receiver_id:id,status:"pending"});
  if(error){toast("Verzoek versturen mislukt: "+error.message);return;}
  toast("Vriendschapsverzoek verstuurd."); await loadFriendData(); updatePublicFriendButton(id);
}

async function updatePublicFriendButton(id) {
  const button=$("public-profile-friend"); if(!button)return;
  if(id===user.id){button.classList.add("hidden");return;}
  const row=friendRows.find(x=>(x.sender_id===user.id&&x.receiver_id===id)||(x.sender_id===id&&x.receiver_id===user.id));
  button.classList.remove("hidden"); button.disabled=false; button.onclick=null;
  if(row?.status==="accepted"){button.textContent="Vrienden";button.disabled=true;}
  else if(row?.receiver_id===user.id){button.textContent="Verzoek accepteren";button.onclick=()=>respondFriendRequest(row.id,"accepted");}
  else if(row){button.textContent="Verzoek verstuurd";button.disabled=true;}
  else {button.textContent="Vriend toevoegen";button.dataset.ico="plus";button.onclick=()=>sendFriendRequest(id);}
}

async function loadPeople() {
  $("people-status").textContent="Profielen laden...";
  await loadFriendData();
  const {data,error}=await supabase.from("profiles").select("id,username,public_id,bio,avatar_url,banner_url,avatar_position,banner_position,profile_tags,profile_tag_colors,profile_tag_styles,updated_at,role").order("username",{ascending:true}).limit(200);
  if(error){$("people-status").textContent="Gebruikers laden mislukt: "+error.message;return;}
  peopleCache=data||[];
  renderPeople();
  celebrateMilestone(peopleCache.length);
  $("people-status").textContent=peopleCache.length+" profielen in Het Archief";
}
// A member milestone is shown once per browser.
function celebrateMilestone(count){
  const reached=[10,25,50,100,250,500,1000].filter(step=>count>=step).pop();
  if(!reached)return;
  const seen=Number(localStorage.getItem("ha-milestone")||0);
  if(reached<=seen)return;
  localStorage.setItem("ha-milestone",String(reached));
  window.dispatchEvent(new CustomEvent("archive:celebrate",{detail:{level:seen?3:2,kicker:"MIJLPAAL",title:reached+" leden",sub:"Het Archief groeit door",art:"stamp",avatars:peopleCache.filter(p=>p.avatar_url).slice(0,4).map(p=>({src:p.avatar_url,name:p.username}))}}));
}

function renderPeople() {
  const q=$("people-search").value.trim().toLowerCase(),list=$("people-list");
  list.replaceChildren();
  const people=peopleCache.filter(p=>[p.username,p.bio,p.public_id,p.role,...(p.profile_tags||[])].some(value=>String(value||"").toLowerCase().includes(q.replace(/^#/,""))));
  if(!people.length){list.innerHTML='<div class="empty-state">Geen gebruikers gevonden.</div>';return;}
  people.forEach(p=>{
    const card=document.createElement("button");
    card.className="person-card";
    card.addEventListener("click",()=>showPublicProfile(p.id));
    const avatarWrap=document.createElement("div");
    avatarWrap.className="person-avatar-wrap";
    const img=document.createElement("img");
    img.src=p.avatar_url||fallbackAvatar;
    img.style.objectPosition=p.avatar_position||"50% 50%";
    img.alt="";
    const isOnline=onlineUserIds.has(p.id);
    const dot=document.createElement("i");
    dot.className="person-status-dot "+(isOnline?"is-online":"is-offline");
    dot.title=isOnline?"Online":"Offline";
    dot.setAttribute("aria-label",isOnline?"Online":"Offline");
    avatarWrap.append(img,dot);
    const details=document.createElement("div");
    details.className="person-card-details";
    const name=document.createElement("strong");
    name.className="person-card-name";
    name.textContent=p.username||"Archiefgebruiker";
    addRoleBadge(name,p.role);
    const code=document.createElement("small");
    code.className="person-id";
    code.textContent=p.public_id?"#"+p.public_id:"Code wordt geladen";
    const status=document.createElement("span");
    status.className="person-status-label "+(isOnline?"is-online":"is-offline");
    status.textContent=isOnline?"Online":"Offline";
    const bio=document.createElement("span");
    bio.className="person-card-bio";
    bio.textContent=p.bio||"Nog geen bio toegevoegd.";
    details.append(name,code,status,bio);
    addProfileTags(details,p.profile_tags,p.profile_tag_colors,p.profile_tag_styles);
    card.append(avatarWrap,details);
    list.append(card);
  });
}

async function loadAdminUsers(){
  if(!isAdmin())return;
  $("admin-status").textContent="Gebruikers laden...";
  const {data,error}=await supabase.from("profiles").select("id,public_id,username,bio,avatar_url,banner_url,avatar_position,banner_position,profile_tags,profile_tag_colors,profile_tag_styles,role").order("username",{ascending:true}).limit(500);
  if(error){$("admin-status").textContent="Laden mislukt: "+error.message;return;}
  adminUsersCache.splice(0,adminUsersCache.length,...(data||[]));renderAdminUsers();loadSiteBusy();
  $("admin-status").textContent=adminUsersCache.length+" gebruikers";
}
// Hoe druk is het, en hoeveel mensen mogen er tegelijk binnen. Alleen de owner past het aantal aan.
async function loadSiteBusy(limit=null){
  const {data,error}=await supabase.rpc("archive_site_busy",limit?{p_limit:limit}:{});
  if(error||!data){$("busy-now").textContent=error?.message||"Laden mislukt.";return;}
  const english=window.ArchiveI18n?.getLanguage()==="en";
  $("busy-now").textContent=english?`${data.online} of ${data.limit} inside, ${data.waiting} in the queue`:`${data.online} van ${data.limit} binnen, ${data.waiting} in de rij`;
  $("busy-limit").value=data.limit;$("busy-form").classList.toggle("hidden",!data.owner);
  if(limit)toast(english?"Maximum saved.":"Maximum opgeslagen.");
}
$("busy-form")?.addEventListener("submit",event=>{event.preventDefault();const value=Math.round(Number($("busy-limit").value));if(value>=2&&value<=180)loadSiteBusy(value);});
function renderAdminUsers(){
  const q=$("admin-search").value.trim().toLowerCase(),list=$("admin-user-list");list.replaceChildren();
  const rows=adminUsersCache.filter(p=>[p.username,p.public_id,p.bio,p.role,...(p.profile_tags||[])].some(value=>String(value||"").toLowerCase().includes(q.replace(/^#/,""))));
  rows.forEach(p=>{
    const card=document.createElement("div");card.className="admin-user-row";
    const img=document.createElement("img");img.src=p.avatar_url||fallbackAvatar;
    const details=document.createElement("div");details.className="admin-user-details";
    const name=document.createElement("strong");name.textContent=p.username||"Archiefgebruiker";addRoleBadge(name,p.role);
    const code=document.createElement("small");code.textContent="#"+(p.public_id||"??????");details.append(name,code);card.append(img,details);
    const edit=document.createElement("button");edit.className="secondary";edit.textContent="Profiel bewerken";
    edit.addEventListener("click",()=>openProfileEditor(p));
    card.append(edit);
    if(isAdmin()){
      const tags=document.createElement("div");tags.className="admin-tag-editor";
      const input=document.createElement("input");input.placeholder="Bijv. [SUPER], [VIP], [BUILDER]";input.value=(p.profile_tags||[]).join(", ");
      const colors=document.createElement("div");colors.className="admin-tag-colors";
      const drawColors=()=>{
        colors.replaceChildren();
        input.value.split(",").map(x=>x.trim()).filter(Boolean).slice(0,8).forEach(tag=>{
          const row=document.createElement("div");row.className="admin-tag-style-row";
          const title=document.createElement("strong");title.textContent=tag;
          const preset=document.createElement("select");preset.dataset.tag=tag;
          [["solid","Effen"],["rainbow","Regenboog"],["fire","Vuur"],["ocean","Oceaan"],["gold","Goud"],["neon","Neon"],["ice","IJs"],["custom","Eigen gradient"]].forEach(([v,l])=>{const o=document.createElement("option");o.value=v;o.textContent=l;preset.append(o);});
          const saved=p.profile_tag_styles?.[tag]||{};preset.value=saved.preset||"solid";
          const solid=document.createElement("input");solid.type="color";solid.dataset.solidTag=tag;solid.title="Tekstkleur";solid.value=p.profile_tag_colors?.[tag]||"#b9f5c5";
          let stops=Array.isArray(saved.stops)&&saved.stops.length>=2?saved.stops.map(x=>({position:Number(x.position)||0,color:x.color})):(Array.isArray(saved.colors)&&saved.colors.length>=2?saved.colors.map((color,i)=>({position:i/(saved.colors.length-1)*100,color})):[{position:0,color:"#ff4d6d"},{position:50,color:"#55df91"},{position:100,color:"#53baff"}]);
          stops.sort((a,b)=>a.position-b.position);let selected=0;
          const editor=document.createElement("div");editor.className="tag-sequence-editor";
          const track=document.createElement("div");track.className="tag-sequence-track";
          const color=document.createElement("input");color.type="color";
          const pos=document.createElement("input");pos.type="range";pos.min="0";pos.max="100";pos.step="1";
          const posLabel=document.createElement("small");
          const angle=document.createElement("input");angle.type="range";angle.min="0";angle.max="360";angle.value=String(saved.angle??90);angle.className="tag-gradient-angle";
          const angleLabel=document.createElement("small");angleLabel.textContent=angle.value+"°";
          const actions=document.createElement("div");actions.className="tag-sequence-actions";
          const add=document.createElement("button");add.type="button";add.className="secondary";add.textContent="+ Stop";
          const remove=document.createElement("button");remove.type="button";remove.className="secondary";remove.textContent="− Stop";actions.append(add,remove);
          const controls=document.createElement("div");controls.className="tag-sequence-stop-controls";controls.append(color,pos,posLabel,actions);
          const angleRow=document.createElement("label");angleRow.className="tag-sequence-angle";angleRow.append("Hoek",angle,angleLabel);
          const preview=document.createElement("span");preview.className="tag-editor-preview";
          const gradient=()=>"linear-gradient("+angle.value+"deg,"+stops.map(x=>x.color+" "+x.position+"%").join(",")+")";
          const render=()=>{
            track.replaceChildren();track.style.background=gradient();
            stops.forEach((stop,i)=>{
              const h=document.createElement("button");h.type="button";h.className="tag-sequence-handle"+(i===selected?" selected":"");h.style.left=stop.position+"%";h.style.background=stop.color;h.dataset.hex=stop.color;h.title="Stop "+(i+1);
              h.addEventListener("click",()=>{selected=i;render();});
              let drag=false;h.addEventListener("pointerdown",ev=>{drag=true;h.setPointerCapture(ev.pointerId);ev.preventDefault();});
              h.addEventListener("pointermove",ev=>{if(!drag)return;const r=track.getBoundingClientRect();stop.position=Math.max(0,Math.min(100,(ev.clientX-r.left)/r.width*100));h.style.left=stop.position+"%";track.style.background=gradient();});
              h.addEventListener("pointerup",()=>{if(!drag)return;drag=false;stops.sort((a,b)=>a.position-b.position);selected=stops.indexOf(stop);render();});track.append(h);
            });
            color.value=stops[selected].color;pos.value=String(Math.round(stops[selected].position));posLabel.textContent=pos.value+"%";remove.disabled=stops.length<=2;
            preview.replaceChildren();let g=PROFILE_TAG_GRADIENTS[preset.value];if(preset.value==="custom")g=gradient();
            if(g){const t=document.createElement("span");t.textContent=tag;t.style.backgroundImage=g;t.style.backgroundClip="text";t.style.webkitBackgroundClip="text";t.style.color="transparent";preview.append(t);}
            else{preview.textContent=tag;preview.style.color=solid.value;}
          };
          color.addEventListener("input",()=>{stops[selected].color=color.value;render();});
          pos.addEventListener("input",()=>{stops[selected].position=Number(pos.value);stops.sort((a,b)=>a.position-b.position);selected=stops.indexOf(stops.find(x=>x.position===Number(pos.value)));render();});
          angle.addEventListener("input",()=>{angleLabel.textContent=angle.value+"°";render();});
          add.addEventListener("click",()=>{if(stops.length>=10)return;const a=stops[selected],b=stops[Math.min(selected+1,stops.length-1)],x={position:(a.position+b.position)/2,color:a.color};stops.push(x);stops.sort((u,v)=>u.position-v.position);selected=stops.indexOf(x);render();});
          remove.addEventListener("click",()=>{if(stops.length<=2)return;stops.splice(selected,1);selected=Math.max(0,selected-1);render();});
          preset.addEventListener("change",()=>{editor.classList.toggle("hidden",preset.value!=="custom");render();});solid.addEventListener("input",render);
          editor.append(track,controls,angleRow);editor.classList.toggle("hidden",preset.value!=="custom");
          row.append(title,preset,solid,editor,preview);colors.append(row);render();
        });
      };
      input.addEventListener("input",drawColors);drawColors();
      const save=document.createElement("button");save.className="secondary";save.textContent="Tags + gradients opslaan";
      save.addEventListener("click",async()=>{
        if(!isAdmin())return toast("Alleen admins en owner kunnen tags uitdelen.");
        const values=[...new Set(input.value.split(",").map(x=>x.trim()).filter(Boolean))].slice(0,8);const styleMap={},colorMap={};
        colors.querySelectorAll(".admin-tag-style-row").forEach(row=>{
          const select=row.querySelector("select"),tag=select?.dataset.tag;if(!tag)return;
          const solid=row.querySelector("[data-solid-tag]");if(solid)colorMap[tag]=solid.value;
          if(select.value==="custom"){const stops=[...row.querySelectorAll(".tag-sequence-handle")].map(h=>({position:Number(h.style.left.replace("%","")),color:h.dataset.hex}));styleMap[tag]={preset:"custom",stops,angle:Number(row.querySelector(".tag-gradient-angle")?.value||90)};}else if(select.value!=="solid")styleMap[tag]={preset:select.value};
        });
        const {error}=await supabase.rpc("archive_admin_set_profile_tags",{p_target_user_id:p.id,p_tags:values,p_colors:colorMap,p_styles:styleMap});
        if(error)return toast(error.message);
        p.profile_tags=values;p.profile_tag_colors=colorMap;p.profile_tag_styles=styleMap;toast("Community-tags en gradients opgeslagen.");
        if(openPublicProfileId===p.id)await showPublicProfile(p.id);
        if(currentView==="people")renderPeople();
        document.querySelectorAll(".chat-message").forEach(wrap=>{if(wrap.dataset.userId===p.id)refreshChatProfile(p.id);});
      });
      tags.append(input,colors,save);
      const fold=document.createElement("details"),summary=document.createElement("summary");fold.className="admin-tags";summary.textContent="Tags bewerken";
      fold.append(summary,tags);card.append(fold);
    }
    if(isAdmin()){
      // Slide or type an amount, then press minus or plus as often as you like.
      const coins=document.createElement("div");coins.className="admin-coins";
      const slide=document.createElement("input");slide.type="range";slide.min="0";slide.max="5000";slide.step="50";slide.value="500";slide.setAttribute("aria-label","Aantal credits");
      const sum=document.createElement("input");sum.type="number";sum.className="admin-credits";sum.min="0";sum.max="100000";sum.step="1";sum.value="500";sum.setAttribute("aria-label","Aantal credits");
      const have=document.createElement("b");have.className="k-raw";
      slide.addEventListener("input",()=>{sum.value=slide.value;});sum.addEventListener("input",()=>{slide.value=sum.value||0;});
      const press=(text,label,sign)=>{const node=document.createElement("button");node.type="button";node.className="secondary";node.textContent=text;node.setAttribute("aria-label",label);
        node.addEventListener("click",async()=>{
          const value=Math.trunc(Number(sum.value));if(!(value>0&&value<=100000))return toast("Vul een getal in tot 100.000.");
          coins.querySelectorAll("button").forEach(item=>{item.disabled=true;});const {data,error}=await supabase.rpc("kist_give",{p_user:p.id,p_amount:sign*value,p_note:""});coins.querySelectorAll("button").forEach(item=>{item.disabled=false;});
          if(error||data?.error)return toast(error?.message||"Dat ging niet goed.");
          have.textContent=Number(data.credits).toLocaleString("nl-NL")+" credits";if(p.id===user?.id)window.dispatchEvent(new CustomEvent("archive:credits",{detail:{credits:data.credits,from:"admin"}}));
        });return node;};
      coins.append(press("−","Credits weghalen",-1),slide,sum,press("+","Credits geven",1),have);
      card.append(coins);
    }
    if(p.role!=="owner"){
      const duration=document.createElement("select");duration.className="admin-mute-select";
      [[5,"5 min"],[15,"15 min"],[30,"30 min"],[60,"1 uur"],[180,"3 uur"],[360,"6 uur"],[720,"12 uur"],[1440,"24 uur"]].forEach(([v,label])=>{const o=document.createElement("option");o.value=v;o.textContent=label;duration.append(o);});
      const mute=document.createElement("button");mute.className="secondary";mute.textContent="Mute";
      mute.addEventListener("click",async()=>{const reason=await window.ArchiveDialog.ask("Reden voor de chatmute (optioneel):",{value:"",yes:"Mute"});if(reason===null)return;const {error}=await supabase.rpc("archive_admin_mute_user",{p_target_user_id:p.id,p_minutes:Number(duration.value),p_reason:reason});if(error){toast(error.message);return;}toast("Chatmute ingesteld voor "+formatMuteDuration(Number(duration.value))+".");});
      const unmute=document.createElement("button");unmute.className="secondary";unmute.textContent="Unmute";
      unmute.addEventListener("click",async()=>{const {error}=await supabase.rpc("archive_admin_unmute_user",{p_target_user_id:p.id});if(error)toast(error.message);else toast("Chatmute opgeheven.");});
      card.append(duration,mute,unmute);
      if(isOwner()){
        const role=document.createElement("button");role.className="secondary";role.textContent=p.role==="admin"?"Admin verwijderen":"Admin maken";
        role.addEventListener("click",async()=>{const next=p.role==="admin"?"user":"admin";if(!await window.ArchiveDialog.ask((next==="admin"?"Admin maken: ":"Adminrechten verwijderen: ")+p.username+"?"))return;const {error}=await supabase.rpc("archive_admin_set_role",{p_target_user_id:p.id,p_role:next});if(error){toast(error.message);return;}toast("Rol bijgewerkt.");await loadAdminUsers();});
        card.append(role);
      }
    }
    list.append(card);
  });
  if(!rows.length)list.innerHTML='<div class="empty-state">Geen gebruikers gevonden.</div>';
}
$("admin-search").addEventListener("input",renderAdminUsers);
$("admin-refresh").addEventListener("click",loadAdminUsers);
function refreshRadioAdminTracks(){const select=$("radio-admin-force-track");if(!select)return;const current=select.value;select.replaceChildren();const first=document.createElement("option");first.value="";first.textContent="Kies een nummer...";select.append(first);songs.forEach(song=>{const o=document.createElement("option");o.value=song.path;o.textContent=song.name;select.append(o);});if(songs.some(s=>s.path===current))select.value=current;refreshRadioAdminSetlist();}
$("radio-admin-skip").addEventListener("click",async()=>{if(!isAdmin()||!radioState?.round_id)return;const {error}=await supabase.rpc("archive_admin_radio_skip",{p_expected_round_id:radioState.round_id});if(error)return toast(error.message);toast("Nummer overgeslagen voor iedereen.");await loadRadioState();});
$("radio-admin-reshuffle").addEventListener("click",async()=>{if(!isAdmin())return;const {data,error}=await supabase.rpc("archive_admin_radio_reshuffle",{p_available_tracks:songs.map(s=>s.path)});if(error)return toast(error.message);toast("Nieuwe gezamenlijke shufflelijst: "+data.queued+" nummers.");await loadShuffleQueue();});
$("radio-admin-force").addEventListener("click",async()=>{if(!isAdmin())return;const path=$("radio-admin-force-track").value;if(!path)return toast("Kies eerst een nummer.");const {error}=await supabase.rpc("archive_admin_radio_force_next",{p_track_path:path,p_available_tracks:songs.map(s=>s.path)});if(error)return toast(error.message);toast("Nummer staat bovenaan de gezamenlijke wachtrij.");await loadShuffleQueue();});
let radioAdminSetlist=[];
function refreshRadioAdminSetlist(){
  const select=$("radio-admin-setlist-source");if(!select)return;
  const current=select.value;select.replaceChildren();
  const first=document.createElement("option");first.value="";first.textContent="Kies een nummer...";select.append(first);
  songs.forEach(song=>{const o=document.createElement("option");o.value=song.path;o.textContent=song.name;select.append(o);});
  if(songs.some(s=>s.path===current))select.value=current;
  renderRadioAdminSetlist();
}
function renderRadioAdminSetlist(){
  const list=$("radio-admin-setlist-order");if(!list)return;list.replaceChildren();
  radioAdminSetlist.forEach((path,index)=>{
    const song=songs.find(s=>s.path===path);const li=document.createElement("li");
    const name=document.createElement("span");name.textContent=song?.name||path.split("/").pop();
    const controls=document.createElement("span");controls.className="admin-setlist-actions";
    [["↑",index-1,"Omhoog"],["↓",index+1,"Omlaag"]].forEach(([label,target,title])=>{
      const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=label;b.title=title;b.disabled=target<0||target>=radioAdminSetlist.length;
      b.addEventListener("click",()=>{const copy=[...radioAdminSetlist];[copy[index],copy[target]]=[copy[target],copy[index]];radioAdminSetlist=copy;renderRadioAdminSetlist();});controls.append(b);
    });
    const remove=document.createElement("button");remove.type="button";remove.className="secondary";remove.textContent="×";remove.title="Verwijderen";
    remove.addEventListener("click",()=>{radioAdminSetlist=radioAdminSetlist.filter((_,i)=>i!==index);renderRadioAdminSetlist();});
    controls.append(remove);li.append(name,controls);list.append(li);
  });
  if(!radioAdminSetlist.length){const empty=document.createElement("li");empty.className="muted tiny";empty.textContent="Nog geen nummers toegevoegd.";list.append(empty);}
}
$("radio-admin-setlist-add").addEventListener("click",()=>{
  const path=$("radio-admin-setlist-source").value;
  if(!path)return toast("Kies eerst een nummer.");
  if(radioAdminSetlist.includes(path))return toast("Dit nummer staat al in de setlist.");
  radioAdminSetlist.push(path);renderRadioAdminSetlist();
});
async function loadRadioAdminPlaylistOptions(){
  const select=$("radio-admin-import-playlist");if(!select)return;
  select.replaceChildren();
  const first=document.createElement("option");first.value="";first.textContent="Kies je playlist...";select.append(first);
  if(!isAdmin()||!user)return;
  const {data,error}=await supabase.from("playlists").select("id,name").eq("user_id",user.id).order("updated_at",{ascending:false});
  if(error){toast("Playlists laden mislukt: "+error.message);return;}
  (data||[]).forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=item.name;select.append(option);});
}
$("radio-admin-import-playlist-btn").addEventListener("click",async()=>{
  if(!isAdmin())return;
  const playlistId=$("radio-admin-import-playlist").value;
  if(!playlistId)return toast("Kies eerst een playlist.");
  const {data:tracks,error}=await supabase.from("playlist_tracks").select("track_path,position").eq("playlist_id",playlistId).order("position",{ascending:true});
  if(error)return toast("Playlist importeren mislukt: "+error.message);
  if(!tracks||tracks.length<10)return toast("Een playlist moet minimaal 10 nummers bevatten.");
  const available=new Set(songs.map(song=>song.path));
  const missing=tracks.filter(track=>!available.has(track.track_path));
  if(missing.length)return toast(missing.length+" nummers uit deze playlist staan niet meer in de muziekbibliotheek.");
  const paths=tracks.map(track=>track.track_path);
  if(new Set(paths).size!==paths.length)return toast("Deze playlist bevat dubbele nummers. Verwijder eerst de dubbelen.");
  radioAdminSetlist=paths;
  renderRadioAdminSetlist();
  toast("Playlist geïmporteerd: "+paths.length+" nummers. Controleer de volgorde en start de setlist.");
});
$("radio-admin-setlist-start").addEventListener("click",async()=>{
  if(!isAdmin())return;
  if(!radioAdminSetlist.length)return toast("Voeg minimaal één nummer toe.");
  const {data,error}=await supabase.rpc("archive_admin_radio_setlist",{p_track_paths:radioAdminSetlist,p_available_tracks:songs.map(s=>s.path)});
  if(error)return toast(error.message);
  toast("Gezamenlijke setlist gestart ("+data.count+" nummers).");
  window.dispatchEvent(new CustomEvent("archive:celebrate",{detail:{level:2,kicker:"ARCHIEF RADIO",title:"Setlist live",sub:data.count+" nummers voor iedereen",art:"radio"}}));
  await loadRadioState();await loadShuffleQueue();
});
function subscribe() {
  if(channel)supabase.removeChannel(channel);
  channel=supabase.channel("archive-live")
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},payload=>{
      const message=payload.new;
      if(!message?.id)return;

      // Toon het bericht direct vanuit het Realtime-event.
      addMessage({...message,profiles:null});

      // Haal de profielgegevens apart op; dit mag de weergave niet blokkeren.
      if(!message.is_gem){
        refreshChatProfile(message.user_id);
      }
    })
    // De gedeelde radio blijft globaal realtime: ook zonder online luisteraars blijft de server leidend.
    .on("postgres_changes",{event:"*",schema:"public",table:"radio_state"},async()=>{await loadRadioState();})
    // Profielwijzigingen alleen voor de ingelogde gebruiker volgen; geen updates van alle profielen ontvangen.
    .on("postgres_changes",{event:"UPDATE",schema:"public",table:"profiles",filter:"id=eq."+user.id},payload=>{if(currentView==="people")loadPeople();if(currentView==="admin"&&!$("admin-user-list").contains(document.activeElement))loadAdminUsers();if(payload?.new?.id)refreshChatProfile(payload.new.id);})
    // Alleen vriendschapsverzoeken waarbij deze gebruiker afzender of ontvanger is.
    .on("postgres_changes",{event:"*",schema:"public",table:"friend_requests",filter:"sender_id=eq."+user.id},()=>{loadFriendData();})
    .on("postgres_changes",{event:"*",schema:"public",table:"friend_requests",filter:"receiver_id=eq."+user.id},()=>{loadFriendData();})
    // Alleen volgrelaties waarbij de ingelogde gebruiker betrokken is.
    .on("postgres_changes",{event:"*",schema:"public",table:"user_follows",filter:"follower_id=eq."+user.id},()=>{if(openPublicProfileId)loadPublicFollowData(openPublicProfileId);})
    .on("postgres_changes",{event:"*",schema:"public",table:"user_follows",filter:"following_id=eq."+user.id},()=>{if(openPublicProfileId)loadPublicFollowData(openPublicProfileId);})
    .subscribe();

  if(presenceChannel)supabase.removeChannel(presenceChannel);
  presenceChannel=supabase.channel("archive-presence",{config:{presence:{key:user.id}}});
  presenceChannel.on("presence",{event:"sync"},()=>{
    const state=presenceChannel.presenceState();
    const membersById=new Map();
    Object.values(state).flat().forEach(member=>{
      if(member?.user_id && !membersById.has(member.user_id)) membersById.set(member.user_id,member);
    });
    const members=[...membersById.values()];
    onlineUserIds=new Set(members.map(member=>member.user_id));
    if(currentView==="people")renderPeople();
    document.querySelectorAll(".chat-message").forEach(updateChatPresenceDot);
  }).subscribe(async status=>{
    if(status==="SUBSCRIBED"){
      await presenceChannel.track({user_id:user.id,username:profile?.username||"Gebruiker",avatar_url:profile?.avatar_url||null,online_at:new Date().toISOString()});
    }
  });
}

let startRequested = false;
let pendingAuthSession = null;
let hasInitializedView = false;

async function start(sessionHint = null) {
  if (starting) {
    startRequested = true;
    if (sessionHint) pendingAuthSession = sessionHint;
    return;
  }
  starting = true;
  try {
    if(!configReady()){showAuth();$("auth-message").textContent="Eerst Supabase instellen: vul js/config.js in.";return;}
    let session = sessionHint || pendingAuthSession;
    pendingAuthSession = null;
    if (!session) {
      const sessionResult = await supabase.auth.getSession();
      session = sessionResult.data?.session || null;
    }
    user=session?.user||null;
    if(!user){showAuth();return;}
    const admitted = await checkSiteAdmission();
    if (!admitted) { waitForTurn(); return; }
    showApp();
    // Gezamenlijke radio is alleen de starttab bij de eerste app-load of na opnieuw inloggen.
    // Auth-tokenverversingen mogen de tab die de gebruiker open heeft niet resetten.
    if (!hasInitializedView) {
      setView("radio");
      hasInitializedView = true;
    }
    startAdmissionHeartbeat();
    await getProfile();
    await getMentionCandidates();
    checkDeepstate();
    await Promise.all([loadLibrary(),loadMessages(),loadRadioState(),getMyChatMute()]);
    subscribe();
    window.dispatchEvent(new Event("archive:ready"));
    // De muziekbibliotheek verandert zelden; periodiek verversen blijft beschikbaar zonder elke 10 sec queries te doen.
    if(!libraryInterval)libraryInterval=setInterval(loadLibrary,60000);
  } finally {
    starting=false;
    if (startRequested) {
      startRequested = false;
      const nextSession = pendingAuthSession;
      pendingAuthSession = null;
      setTimeout(() => start(nextSession), 0);
    }
  }
}


// Publieke brug voor de losse playlistmodule; de bestaande speler blijft leidend.
window.ArchiveApp = {
  supabase,
  audioTabId,
  audioOwnerKey: AUDIO_OWNER_KEY,
  getUser: () => user,
  getProfile: () => profile,
  isAdmin: () => isAdmin(),
  nobody: fallbackAvatar,
  toast: message => toast(message),
  getSongs: () => songs,
  serverNow: () => Date.now() + radioServerOffsetMs,
  // Silences the players of the site while a game is open; they keep running.
  setGameAudio: active => { gameAudio = active; updateRadioVolume(); },
  // Really stops both players while the trailer is on, and afterwards only starts what was playing.
  holdPlayers: active => {
    if (active) {
      if (heldPlayers) return;
      heldPlayers = { personal: !personalAudio.paused, radio: !radioAudio.paused };
      personalAudio.pause(); radioAudio.pause();
    } else if (heldPlayers) {
      const before = heldPlayers;
      heldPlayers = null;
      if (before.radio) syncRadioPosition(true); // the shared radio went on: join it where it is now
      if (before.personal) personalAudio.play().catch(() => {});
      updateRadioVolume();
    }
  },
  playSongByPath: path => {
    const index = songs.findIndex(song => song.path === path);
    if (index < 0) return false;
    playlistQueue = null;
    playSong(index);
    return true;
  },
  playPlaylistByPaths: paths => {
    const available = paths.filter(path => songs.some(song => song.path === path));
    if (!available.length) return false;
    playlistQueue = available;
    const index = songs.findIndex(song => song.path === available[0]);
    if (index < 0) return false;
    playSong(index, true);
    return true;
  }
};
supabase.auth.onAuthStateChange((event,session)=>{
  if (event === "PASSWORD_RECOVERY") {
    $("password-message").textContent = "";
    $("password-modal").classList.remove("hidden");
  }
  user=session?.user||null;
  if(user) {
    // Keep the session supplied by the auth event and never drop a start request
    // while another startup pass is still finishing.
    pendingAuthSession = session;
    setTimeout(() => start(session), 0);
  } else {
    hasInitializedView = false;
    siteAdmissionGranted = false;
    window.dispatchEvent(new Event("archive:session-ended"));
    if(admissionInterval){clearInterval(admissionInterval);admissionInterval=null;}
    if(channel)supabase.removeChannel(channel);
    if(presenceChannel)supabase.removeChannel(presenceChannel);
    channel=null;
    presenceChannel=null;
    personalAudio.pause();
    radioAudio.pause();
    if(libraryInterval){clearInterval(libraryInterval);libraryInterval=null;}
    radioState=null;
    showAuth();
  }
});

start();

window.addEventListener("archive:mute-changed", updateRadioVolume);
window.addEventListener("storage", event => {
  if (event.key === AUDIO_OWNER_KEY) {
    updateRadioVolume();
    window.dispatchEvent(new CustomEvent("archive:audio-owner-changed"));
  }
});
window.addEventListener("pagehide", () => { try { if (localStorage.getItem(AUDIO_OWNER_KEY) === audioTabId) localStorage.removeItem(AUDIO_OWNER_KEY); } catch {} });

const personalPlayer=$("personal-player");
const personalPlayerToggle=$("personal-player-toggle");
const personalPlayerHide=$("personal-player-hide");
const personalPlayerShow=$("personal-player-show");
if(personalPlayer){
  const playerShowLabel=personalPlayerShow?.querySelector(".personal-player-show-label");
  const syncPlayerVisibility=()=>{
    const hidden=personalPlayer.classList.contains("is-hidden");
    personalPlayerShow?.classList.remove("hidden");
    if(playerShowLabel) playerShowLabel.textContent=hidden?"Speler openen":"Speler sluiten";
    personalPlayerShow?.setAttribute("aria-label",hidden?"Speler openen":"Speler sluiten");
    personalPlayerShow?.setAttribute("title",hidden?"Speler openen":"Speler sluiten");
  };
  personalPlayer.classList.remove("is-hidden");
  syncPlayerVisibility();
  personalPlayerToggle?.addEventListener("click",()=>{
    const collapsed=personalPlayer.classList.toggle("is-collapsed");
    personalPlayerToggle.setAttribute("aria-expanded",String(!collapsed));
    personalPlayerToggle.setAttribute("aria-label",collapsed?"Speler uitklappen":"Speler inklappen");
    personalPlayerToggle.textContent=collapsed?"⌃":"⌄";
  });
  const setPlayerHidden=hidden=>{
    personalPlayer.classList.toggle("is-hidden",hidden);
    syncPlayerVisibility();
  };
  personalPlayerHide?.addEventListener("click",event=>{
    event.preventDefault();
    event.stopPropagation();
    setPlayerHidden(true);
  });
  personalPlayerShow?.addEventListener("click",event=>{
    event.preventDefault();
    event.stopPropagation();
    setPlayerHidden(!personalPlayer.classList.contains("is-hidden"));
  });
}
function setPersonalPlayerCover(url){
  const cover=$("personal-art-cover"),art=$("personal-art");
  if(!cover||!art)return;
  if(url){cover.src=url;cover.classList.remove("hidden");art.classList.add("has-cover");}
  else{cover.removeAttribute("src");cover.classList.add("hidden");art.classList.remove("has-cover");}
}
