const $w = id => document.getElementById(id);
let client = null, activeItemId = null, ytPlayer = null, ytReady = false, ytReadyPromise = null;
let snapshotTimer = null, snapshotRefreshTimer = null, heartbeatTimer = null, syncTimer = null, countdownTimer = null, ytCountdownTimer = null, realtime = null;
let currentSnapshot = null, muted = true, busy = false, localVolume = 0.7;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (ytReadyPromise) return ytReadyPromise;
  ytReadyPromise = new Promise(resolve => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === "function") previous();
      resolve();
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.append(script);
    }
  });
  return ytReadyPromise;
}

function youtubeId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") return parsed.pathname.slice(1).split("/")[0];
    if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
    const match = parsed.pathname.match(/\/embed\/([A-Za-z0-9_-]{11})/);
    return match?.[1] || null;
  } catch { return null; }
}

function expectedSeconds() {
  if (!currentSnapshot?.current?.started_at) return 0;
  const started=Date.parse(currentSnapshot.current.started_at);
  return Number.isFinite(started)?Math.max(0,(Date.now()-started)/1000):0;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
}

function updateRemainingTime() {
  const display = $w("watchroom-remaining-time");
  const fill = $w("watchroom-time-fill");
  if (!display) return;
  const video = $w("watchroom-mp4");
  let duration = 0, current = 0;
  if (video && Number.isFinite(video.duration)) {
    duration = video.duration;
    current = video.currentTime;
  } else if (ytPlayer?.getDuration && ytPlayer?.getCurrentTime) {
    duration = ytPlayer.getDuration();
    current = ytPlayer.getCurrentTime();
  }
  if (!Number.isFinite(duration) || duration <= 0) {
    display.textContent = "Resterend: --:--";
    if (fill) fill.style.width = "0%";
    return;
  }
  const remaining = Math.max(0, duration - current);
  display.textContent = "Nog " + formatTime(remaining);
  if (fill) fill.style.width = Math.min(100, Math.max(0, current / duration * 100)) + "%";
}

function canPlayWatchroomAudio() {
  const app = window.ArchiveApp;
  if (!app || $w("watchroom-view")?.classList.contains("hidden")) return false;
  try { return localStorage.getItem(app.audioOwnerKey || "archive-audio-owner") === app.audioTabId; }
  catch { return false; }
}

// Silent here, silent in this tab, or the whole site silenced at the top right.
const silent = () => muted || !canPlayWatchroomAudio() || !!window.ArchiveSound?.isMuted();

function applyEffectiveMute() {
  const shouldMute = muted || !canPlayWatchroomAudio();
  const video = $w("watchroom-mp4");
  if (video) video.muted = silent();
  if (ytPlayer?.mute && ytPlayer?.unMute) { if (silent()) ytPlayer.mute(); else ytPlayer.unMute(); }
  const button = $w("watchroom-sound");
  if (button) button.textContent = shouldMute ? "Geluid aan" : "Dempen";
}

function setStatus(message) {
  const node = $w("watchroom-status");
  if (node) node.textContent = message;
}

/* Do not send protected Watchroom RPCs while the Supabase client is anon. */
async function watchroomRpc(name, args) {
  if (!client) return { data: null, error: { message: "Supabase-client ontbreekt." } };

  let sessionResult = await client.auth.getSession();
  let session = sessionResult.data?.session;

  if (!session?.access_token) {
    return { data: null, error: sessionResult.error || { message: "Geen ingelogde sessie; Watchroom wacht op login." } };
  }

  if (session.expires_at && session.expires_at <= Math.floor(Date.now() / 1000) + 60) {
    sessionResult = await client.auth.refreshSession();
    session = sessionResult.data?.session;
    if (sessionResult.error || !session?.access_token) {
      return { data: null, error: sessionResult.error || { message: "Supabase-sessie vernieuwen mislukt." } };
    }
  }

  return client.rpc(name, args);
}

function renderQueue(queue = []) {
  const list = $w("watchroom-queue");
  if (!list) return;
  list.replaceChildren();
  if (!queue.length) {
    const empty = document.createElement("p");
    empty.className = "muted tiny";
    empty.textContent = "De wachtrij is nog leeg. Voeg de eerste video toe.";
    list.append(empty);
    return;
  }
  queue.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "watchroom-queue-row";
    const number = document.createElement("span");
    number.className = "watchroom-queue-number";
    number.textContent = String(index + 1).padStart(2, "0");
    const info = document.createElement("div");
    info.className = "watchroom-queue-info";
    const title = document.createElement("strong");
    title.textContent = item.title || (item.provider === "youtube" ? "YouTube-video" : "MP4-video");
    const source = document.createElement("small");
    source.textContent = item.provider === "youtube" ? "YOUTUBE" : "DIRECTE MP4";
    info.append(title, source);
    row.append(number, info);
    list.append(row);
  });
}

function scheduleSnapshotRefresh() {
  if (!watchroomRunning) return;
  if (snapshotRefreshTimer) clearTimeout(snapshotRefreshTimer);
  snapshotRefreshTimer = setTimeout(() => {
    snapshotRefreshTimer = null;
    fetchSnapshot();
  }, 250);
}

async function fetchSnapshot() {
  if (!client || !watchroomRunning) return;
  const { data, error } = await watchroomRpc("watchroom_snapshot");
  if (error) {
    setStatus("Watchroom-database nog niet ingesteld. Voer eerst supabase-watchroom.sql uit in Supabase.");
    return;
  }
  currentSnapshot = data;
  const online = Number(data.online || 0);
  $w("watchroom-online").textContent = online + (online === 1 ? " online" : " online");
  renderQueue(data.queue || []);
  const item = data.current?.item;
  if (!item) {
    $w("watchroom-current-title").textContent = "Nog geen video";
    $w("watchroom-current-source").textContent = "Voeg een YouTube- of MP4-link toe.";
    $w("watchroom-skip-count").textContent = "0 stemmen";
    if (activeItemId) {
      stopPlayer();
      activeItemId = null;
    }
    setStatus("De Watchroom wacht op de eerste video.");
    return;
  }
  $w("watchroom-current-title").textContent = item.title || (item.provider === "youtube" ? "YouTube-video" : "MP4-video");
  $w("watchroom-current-source").textContent = item.provider === "youtube" ? "AFSPELEN VIA YOUTUBE" : "DIRECTE MP4-STREAM";
  if (item.id !== activeItemId) {
    activeItemId = item.id;
    startPlayer(item, expectedSeconds());
    setStatus("Gezamenlijke video actief. Pauzeren is uitgeschakeld.");
  }
  await updateVoteCount(item.id);
}

async function updateVoteCount(itemId) {
  const votes = Number(currentSnapshot?.votes || 0);
  const needed = Number(currentSnapshot?.needed || Math.max(1, Math.ceil(Math.max(1, Number(currentSnapshot?.online || 1)) / 2)));
  $w("watchroom-skip-count").textContent = votes + " / " + needed + " skips nodig";
}

function stopPlayer() {
  if (ytPlayer?.destroy) {
    try { ytPlayer.destroy(); } catch {}
  }
  if (ytCountdownTimer) clearInterval(ytCountdownTimer);
  ytCountdownTimer = null;
  ytPlayer = null;
  const stage = $w("watchroom-player-stage");
  if (stage) stage.innerHTML = '<div id="watchroom-player" class="watchroom-player-placeholder">Wachten op video…</div>';
  updateRemainingTime();
}

async function startPlayer(item, offset) {
  const stage = $w("watchroom-player-stage");
  if (!stage) return;
  if (item.provider === "mp4") {
    stage.innerHTML = '<video id="watchroom-mp4" class="watchroom-media" autoplay playsinline disablepictureinpicture></video>';
    const video = $w("watchroom-mp4");
    video.muted = silent();
    video.volume = localVolume;
    video.src = item.url;
    video.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        reportDuration(item.id, video.duration);
        if (offset >= video.duration - 1) return advanceEnded(item.id);
        video.currentTime = Math.min(offset, Math.max(0, video.duration - 0.5));
      }
      updateRemainingTime();
      video.play().catch(() => setStatus("Klik op Geluid aan om de video te starten."));
    }, { once: true });
    video.addEventListener("timeupdate", updateRemainingTime);
    video.addEventListener("durationchange", updateRemainingTime);
    video.addEventListener("ended", () => advanceEnded(item.id));
    video.addEventListener("error", () => setStatus("Deze MP4-link kan niet rechtstreeks worden afgespeeld."));
    return;
  }
  const id = youtubeId(item.url);
  if (!id) return setStatus("Deze YouTube-link is ongeldig.");
  stage.innerHTML = '<div id="watchroom-player" class="watchroom-media"></div>';
  try {
    await loadYouTubeApi();
    if (activeItemId !== item.id) return;
    // Create an empty player; load the video exactly once in onReady below.
    ytPlayer = new window.YT.Player("watchroom-player", {
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, playsinline: 1, mute: silent() },
      events: {
        onReady: event => {
          const iframe = event.target.getIframe?.();
          if (iframe) { iframe.style.pointerEvents = "none"; iframe.setAttribute("tabindex", "-1"); }
          event.target.setVolume(Math.round(localVolume * 100));
          if (silent()) event.target.mute(); else event.target.unMute();
          // Start at the shared offset in one operation. Calling seekTo() and
          // playVideo() separately can make YouTube restart the opening seconds.
          if (!watchroomRunning || activeItemId !== item.id) {
            try { event.target.stopVideo(); } catch {}
            return;
          }
          event.target.loadVideoById({videoId:id,startSeconds:Math.max(0,Number(offset)||0)});
          if (ytCountdownTimer) clearInterval(ytCountdownTimer);
          ytCountdownTimer = setInterval(() => {
            if (!ytPlayer || activeItemId !== item.id) return;
            try {
              const duration = Number(ytPlayer.getDuration());
              const current = Number(ytPlayer.getCurrentTime());
              const display = $w("watchroom-remaining-time");
              const fill = $w("watchroom-time-fill");
              if (Number.isFinite(duration) && duration > 0 && Number.isFinite(current)) {
                display.textContent = "Nog " + formatTime(Math.max(0, duration - current));
                if (fill) fill.style.width = Math.min(100, Math.max(0, current / duration * 100)) + "%";
              }
            } catch (error) { /* YouTube levert soms pas na het laden tijdinformatie. */ }
          }, 500);
          updateRemainingTime();
        },
        onStateChange: event => {
          updateRemainingTime();
          if(event.data===window.YT.PlayerState.CUED){
            const duration=Number(event.target.getDuration());
            if(Number.isFinite(duration)&&duration>0){
              reportDuration(item.id,duration);
              if(Number(offset)>=duration-1){advanceEnded(item.id);return;}
              event.target.playVideo();
            }
          }
          if(event.data===window.YT.PlayerState.PAUSED){event.target.playVideo();}
          if(event.data===window.YT.PlayerState.PLAYING){
            const duration=Number(event.target.getDuration());
            if(Number.isFinite(duration)&&duration>0)reportDuration(item.id,duration);
          }
          if(event.data===window.YT.PlayerState.ENDED)advanceEnded(item.id);
        },
        onError: () => setStatus("YouTube staat insluiten voor deze video niet toe.")
      }
    });
  } catch (error) {
    setStatus("YouTube-speler kon niet worden geladen.");
  }
}

function toggleFullscreen() {
  const stage = $w("watchroom-player-stage");
  if (!stage) return;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    return;
  }
  const request = stage.requestFullscreen || stage.webkitRequestFullscreen;
  if (request) request.call(stage).catch?.(() => setStatus("Fullscreen kon niet worden geopend."));
  else setStatus("Fullscreen wordt niet ondersteund door deze browser.");
}

let endedAdvanceInFlight = new Set();
let durationReportedFor = new Set();
async function reportDuration(itemId,seconds){
 if(!itemId||!Number.isFinite(seconds)||seconds<=0||durationReportedFor.has(itemId))return;
 durationReportedFor.add(itemId);
 const {error}=await watchroomRpc("watchroom_report_duration",{p_item_id:itemId,p_duration_seconds:Math.min(86400,Math.ceil(seconds))});
 if(error){durationReportedFor.delete(itemId);console.warn("Watchroom videoduur opslaan:",error.message);}
}

async function advanceEnded(itemId) {
  // Natural end advances the shared queue atomically; it is not a skip vote.
  if (!itemId || endedAdvanceInFlight.has(itemId)) return;
  endedAdvanceInFlight.add(itemId);
  try {
    const { error } = await watchroomRpc("watchroom_advance_ended", { p_item_id: itemId });
    if (error) {
      setStatus("Volgende video starten mislukt: " + error.message);
      return;
    }
    await fetchSnapshot();
  } finally {
    endedAdvanceInFlight.delete(itemId);
  }
}

async function heartbeat() {
  const { error } = await watchroomRpc("watchroom_heartbeat");
  if (error) console.warn("Watchroom heartbeat:", error.message);
}

async function addVideo(event) {
  event.preventDefault();
  if (busy) return;
  const input = $w("watchroom-url");
  const url = input.value.trim();
  if (!url) return;
  busy = true;
  $w("watchroom-add").disabled = true;
  setStatus("Video toevoegen…");
  const { error } = await watchroomRpc("watchroom_add_video", { p_url: url });
  busy = false;
  $w("watchroom-add").disabled = false;
  if (error) {
    setStatus(error.message);
    return;
  }
  input.value = "";
  setStatus("Video toegevoegd aan de gezamenlijke wachtrij.");
  await fetchSnapshot();
}

async function voteSkip() {
  const item = currentSnapshot?.current?.item;
  if (!item) return;
  $w("watchroom-skip").disabled = true;
  const { data, error } = await watchroomRpc("watchroom_vote_skip", { p_item_id: item.id });
  $w("watchroom-skip").disabled = false;
  if (error) return setStatus(error.message);
  $w("watchroom-skip-count").textContent = data.votes + " / " + data.needed + " skips";
  setStatus(data.advanced ? "De skipdrempel is gehaald. Volgende video wordt gestart." : "Skipstem geregistreerd.");
  await fetchSnapshot();
  if (data.advanced) window.dispatchEvent(new CustomEvent("archive:celebrate",{detail:{level:2,kicker:"STEMMING",title:"Gehaald!",sub:"De volgende video start",art:"stamp"}}));
}

function applyLocalVolume() {
  const slider = $w("watchroom-volume");
  const value = Number(slider?.value ?? Math.round(localVolume * 100));
  localVolume = Math.max(0, Math.min(1, value / 100));
  muted = value === 0;
  const video = $w("watchroom-mp4");
  if (video) { video.volume = localVolume; video.muted = silent(); }
  if (ytPlayer?.setVolume) {
    ytPlayer.setVolume(value);
    if (silent()) ytPlayer.mute(); else ytPlayer.unMute();
  }
  applyEffectiveMute();
  const label = $w("watchroom-volume-value");
  if (label) label.textContent = value + "%";
}

function toggleLocalSound() {
  muted = !muted;
  if (!muted && localVolume === 0) localVolume = 0.7;
  const slider = $w('watchroom-volume');
  if (slider && Number(slider.value) === 0 && !muted) slider.value = String(Math.round(localVolume * 100));
  const video = $w('watchroom-mp4');
  if (video) { video.volume = localVolume; video.muted = silent(); }
  if (ytPlayer?.setVolume) {
    ytPlayer.setVolume(Math.round(localVolume * 100));
    if (silent()) ytPlayer.mute(); else ytPlayer.unMute();
  }
  applyEffectiveMute();
}

window.addEventListener("archive:mute-changed", applyEffectiveMute);

function startSync() {
  if(syncTimer)clearInterval(syncTimer);if(countdownTimer)clearInterval(countdownTimer);countdownTimer=setInterval(updateRemainingTime,1000);
  syncTimer=setInterval(()=>{
    if(!currentSnapshot?.current?.item||!activeItemId)return;
    const target=expectedSeconds(),video=$w("watchroom-mp4");
    if(video&&Number.isFinite(video.duration)&&target<video.duration){if(Math.abs(video.currentTime-target)>1.75)video.currentTime=Math.min(target,Math.max(0,video.duration-.25));if(video.paused)video.play().catch(()=>{});}
    if(ytPlayer?.getCurrentTime&&ytPlayer?.seekTo&&ytPlayer?.getPlayerState){try{const duration=Number(ytPlayer.getDuration()),current=Number(ytPlayer.getCurrentTime()),state=ytPlayer.getPlayerState();if(Number.isFinite(duration)&&duration>0&&target<duration){if(Math.abs(current-target)>2.25)ytPlayer.seekTo(Math.min(target,duration-.25),true);if(state!==window.YT.PlayerState.PLAYING&&state!==window.YT.PlayerState.BUFFERING)ytPlayer.playVideo();}}catch{}}
  },4000);
}

let watchroomListenersBound = false, watchroomRunning = false;

function stopWatchroom() {
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  if (snapshotTimer) clearInterval(snapshotTimer);
  if (snapshotRefreshTimer) clearTimeout(snapshotRefreshTimer);
  if (syncTimer) clearInterval(syncTimer);
  if (countdownTimer) clearInterval(countdownTimer);
  heartbeatTimer = snapshotTimer = syncTimer = countdownTimer = null;
  snapshotRefreshTimer = null;
  if (realtime && client) client.removeChannel(realtime);
  realtime = null;
  stopPlayer();
  activeItemId = null;
  watchroomRunning = false;
}

function init() {
  // The view can emit archive:view-changed before authentication completes.
  // Bind controls once, but only run polling/Realtime while Watchroom is visible.
  const app = window.ArchiveApp;
  if (!app?.getUser?.()) return;
  client = app.supabase;
  if (!client) return;

  if (!watchroomListenersBound) {
    $w("watchroom-add-form")?.addEventListener("submit", addVideo);
    $w("watchroom-skip")?.addEventListener("click", voteSkip);
    $w("watchroom-sound")?.addEventListener("click", toggleLocalSound);
    $w("watchroom-volume")?.addEventListener("input", applyLocalVolume);
    $w("watchroom-volume")?.addEventListener("change", applyLocalVolume);
    $w("watchroom-fullscreen")?.addEventListener("click", toggleFullscreen);
    watchroomListenersBound = true;
  }

  if ($w("watchroom-view")?.classList.contains("hidden")) {
    stopWatchroom();
    return;
  }
  if (watchroomRunning) return;

  watchroomRunning = true;
  fetchSnapshot();
  heartbeat();
  heartbeatTimer = setInterval(heartbeat, 15000);
  // Realtime delivers normal updates immediately; this is only a recovery fallback.
  snapshotTimer = setInterval(fetchSnapshot, 30000);
  startSync();
  realtime = client.channel("watchroom-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "watchroom_queue" }, scheduleSnapshotRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "watchroom_state" }, scheduleSnapshotRefresh)
    .subscribe();
}

window.addEventListener("archive:ready", init);
window.addEventListener("archive:view-changed", event => {
  if (event.detail?.view === "watchroom") init();
  else stopWatchroom();
  applyEffectiveMute();
});
window.addEventListener("archive:session-ended", stopWatchroom);
window.addEventListener("archive:audio-owner-changed", applyEffectiveMute);
window.addEventListener("storage", event => {
  if (event.key === (window.ArchiveApp?.audioOwnerKey || "archive-audio-owner")) applyEffectiveMute();
});
