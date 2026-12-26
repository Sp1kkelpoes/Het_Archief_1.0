// The trailer: a big player over the page, for visitors on the sign-in page and for members.
// Nothing is loaded before somebody presses the button. The other players wait meanwhile.
(() => {
  const BASE = "./assets/video/", VERSION = "?v=trailer-1";
  let dialog = null;

  // A phone, or somebody who saves data, gets the small one.
  function source() {
    const line = navigator.connection, small = Math.min(screen.width, screen.height) < 600;
    return `${BASE}trailer-${small || line?.saveData || /2g|3g/.test(line?.effectiveType || "") ? 720 : 1080}.mp4${VERSION}`;
  }
  const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

  function open() {
    if (dialog) return;
    const own = dialog = document.createElement("dialog");
    own.className = "trailer";
    own.setAttribute("aria-labelledby", "trailer-title");
    own.innerHTML = `
      <div class="trailer-top"><h2 id="trailer-title"><span class="cut-me">De trailer</span></h2><button type="button" class="modal-close trailer-close" aria-label="Sluiten" title="Sluiten"></button></div>
      <div class="trailer-frame">
        <video playsinline preload="auto" poster="${BASE}trailer.jpg${VERSION}"></video>
        <p class="trailer-note hidden" role="alert"></p>
        <div class="trailer-bar">
          <button type="button" data-do="play" aria-label="Afspelen" title="Afspelen"><i class="ico" data-ico="play" aria-hidden="true"></i></button>
          <input type="range" min="0" max="1000" value="0" step="1" aria-label="Plek in de trailer">
          <span class="trailer-time">0:00</span>
          <button type="button" data-do="sound" class="trailer-sound" aria-pressed="false" aria-label="Geluid uit" title="Geluid uit"><i class="ico" data-ico="volume" aria-hidden="true"></i></button>
          <button type="button" data-do="full" aria-label="Volledig scherm" title="Volledig scherm"><i class="ico" data-ico="volledig-scherm" aria-hidden="true"></i></button>
        </div>
      </div>
      <p class="trailer-warning">Let op: snelle flitsen.</p>`;
    const find = selector => own.querySelector(selector);
    const video = find("video"), frame = find(".trailer-frame"), seek = find("input"), time = find(".trailer-time");
    const name = (button, text) => { button.setAttribute("aria-label", text); button.title = text; };

    // The page's own messages would end up behind the player.
    function tell(text, ms) {
      const note = find(".trailer-note");
      note.textContent = text; note.classList.remove("hidden");
      if (ms) setTimeout(() => note.classList.add("hidden"), ms);
    }
    const toggle = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); };
    function paint() {
      const button = find('[data-do="play"]'), sound = find(".trailer-sound");
      button.firstElementChild.dataset.ico = video.paused ? "play" : "pause";
      name(button, video.paused ? "Afspelen" : "Pauzeren");
      sound.setAttribute("aria-pressed", String(video.muted));
      name(sound, video.muted ? "Geluid aan" : "Geluid uit");
      if (video.paused) wake();
    }
    function tick() {
      const share = video.duration ? video.currentTime / video.duration : 0;
      if (!seek.matches(":active")) seek.value = Math.round(share * 1000);
      seek.style.setProperty("--p", `${seek.value / 10}%`);
      time.textContent = clock(Math.max(0, (video.duration || 0) - video.currentTime));
    }
    // On the full screen the bar leaves the picture alone while nobody moves.
    let rest = 0;
    function wake() {
      frame.classList.remove("is-idle"); clearTimeout(rest);
      rest = setTimeout(() => { if (!video.paused) frame.classList.add("is-idle"); }, 2400);
    }
    const isFull = () => (document.fullscreenElement || document.webkitFullscreenElement) === frame;
    async function full() {
      try {
        if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else if (frame.requestFullscreen || frame.webkitRequestFullscreen) await (frame.requestFullscreen || frame.webkitRequestFullscreen).call(frame);
        else video.webkitEnterFullscreen(); // iPhone: only the video itself
      } catch { tell("Volledig scherm lukt niet in deze browser.", 3500); }
    }

    ["play", "pause", "volumechange", "ended"].forEach(type => video.addEventListener(type, paint));
    ["timeupdate", "loadedmetadata", "seeked"].forEach(type => video.addEventListener(type, tick));
    video.addEventListener("error", () => { if (own.open) tell("De trailer laden lukt niet. Probeer het later opnieuw."); });
    video.addEventListener("click", toggle);
    seek.addEventListener("input", () => { if (video.duration) video.currentTime = seek.value / 1000 * video.duration; tick(); });
    find('[data-do="play"]').addEventListener("click", toggle);
    find('[data-do="full"]').addEventListener("click", full);
    find(".trailer-sound").addEventListener("click", () => { video.muted = !video.muted; });
    find(".trailer-close").addEventListener("click", () => own.close());
    ["pointermove", "pointerdown", "keydown", "focusin"].forEach(type => frame.addEventListener(type, wake));
    // Pressed and released next to the player, so dragging the slider too far does not close it.
    let beside = false;
    own.addEventListener("pointerdown", event => { beside = event.target === own; });
    own.addEventListener("click", event => { if (beside && event.target === own) own.close(); });
    own.addEventListener("keydown", event => { if (event.key === " " && !event.target.closest("button")) { event.preventDefault(); toggle(); } });

    // Whoever silenced the whole site keeps that; the button in the bar gives the trailer its sound.
    video.muted = !!window.ArchiveSound?.isMuted(true);
    const alone = !!window.ArchiveSound && window.ArchiveSound.isMuted() && !window.ArchiveSound.isMuted(true);
    own.addEventListener("close", () => {
      clearTimeout(rest);
      dialog = null;
      video.pause(); video.removeAttribute("src"); video.load(); // stops the download as well
      own.remove();
      if (!alone) window.ArchiveSound?.solo(false);
      window.ArchiveApp?.holdPlayers(false);
    });

    document.body.append(own);
    window.ArchiveApp?.holdPlayers(true);
    if (!alone) window.ArchiveSound?.solo(true);
    own.showModal();
    find('[data-do="play"]').focus({ preventScroll: true });
    video.src = source();
    video.play().catch(() => {});
    paint();
  }

  document.addEventListener("click", event => { if (event.target.closest?.("[data-trailer]")) open(); });
})();
