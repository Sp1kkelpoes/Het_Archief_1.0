// Het Archief motion layer.
// Purely presentational: it listens to events the app already emits and never
// touches playback, data or auth. Classic script, so it is ready before app.js.
(() => {
  const $ = id => document.getElementById(id);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Restart a CSS animation class on an element.
  function replay(element, className, lifetime) {
    if (!element) return;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    clearTimeout(element["_" + className]);
    element["_" + className] = setTimeout(() => element.classList.remove(className), lifetime);
  }

  /* Section transitions ---------------------------------------------------- */
  let shownView = null;
  let wipe = null;

  function playWipe() {
    wipe?.remove();
    const layer = document.createElement("div");
    layer.className = "ha-wipe";
    layer.setAttribute("aria-hidden", "true");
    const word = document.createElement("b");
    layer.append(document.createElement("i"), document.createElement("i"), word);
    document.body.append(layer);
    wipe = layer;
    // Read the label after i18n has had its turn to translate it.
    queueMicrotask(() => { word.textContent = $("page-label")?.textContent || ""; });
    setTimeout(() => { layer.remove(); if (wipe === layer) wipe = null; }, 620);
  }

  window.addEventListener("archive:view-changed", event => {
    const view = event.detail?.view;
    if (!view || view === shownView) return;
    shownView = view;
    if (!reduced.matches) playWipe();
    replay($(`${view}-view`), "ha-enter", 900);
    syncAllRanges();
  });
  window.addEventListener("archive:session-ended", () => {
    shownView = null;
    document.body.classList.remove("ha-radio-on");
  });

  /* Range fill ------------------------------------------------------------- */
  const rangeIds = ["personal-seek", "personal-volume", "radio-volume", "watchroom-volume"];
  function syncRange(input) {
    if (!input) return;
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const share = max > min ? (Number(input.value) - min) / (max - min) : 0;
    input.style.setProperty("--p", `${Math.max(0, Math.min(1, share)) * 100}%`);
  }
  // Deferred one frame so values the app sets in its own handlers are included.
  const syncAllRanges = () => requestAnimationFrame(() => rangeIds.forEach(id => syncRange($(id))));
  rangeIds.forEach(id => $(id)?.addEventListener("input", event => syncRange(event.target)));
  ["timeupdate", "emptied", "volumechange", "loadedmetadata"].forEach(type => {
    $("personal-audio")?.addEventListener(type, syncAllRanges);
    $("radio-audio")?.addEventListener(type, syncAllRanges);
  });
  syncAllRanges();

  /* Live state ------------------------------------------------------------- */
  const radio = $("radio-audio");
  radio?.addEventListener("playing", () => document.body.classList.add("ha-radio-on"));
  ["pause", "ended", "emptied"].forEach(type =>
    radio?.addEventListener(type, () => document.body.classList.remove("ha-radio-on")));

  /* Track changes ---------------------------------------------------------- */
  function watchTitle(titleId, containerSelector) {
    const title = $(titleId);
    if (!title) return;
    let previous = title.textContent;
    new MutationObserver(() => {
      if (title.textContent === previous) return;
      previous = title.textContent;
      replay(title.closest(containerSelector), "ha-swap", 550);
      if (titleId === "personal-title") replay($("personal-art"), "ha-swap", 550);
    }).observe(title, { childList: true, characterData: true, subtree: true });
  }
  watchTitle("personal-title", ".personal-meta");
  watchTitle("radio-track-name", ".now-track");

  /* Mark the signed-in user's own chat messages ---------------------------- */
  const chat = $("chat-messages");
  if (chat) {
    new MutationObserver(records => {
      const me = window.ArchiveApp?.getUser()?.id;
      if (!me) return;
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node.dataset?.userId === me) node.classList.add("is-own");
      }));
    }).observe(chat, { childList: true });
  }

  /* Click burst on actions that matter ------------------------------------- */
  const burstTargets = ".primary, .send-button, .play-button, .personal-play, .vote-list button";
  document.addEventListener("click", event => {
    const button = event.target.closest?.(burstTargets);
    if (!button || button.disabled || reduced.matches) return;
    const box = button.getBoundingClientRect();
    const burst = document.createElement("div");
    burst.className = "ha-burst";
    burst.setAttribute("aria-hidden", "true");
    // Keyboard activation has no pointer position: use the button centre.
    burst.style.left = `${event.clientX || box.left + box.width / 2}px`;
    burst.style.top = `${event.clientY || box.top + box.height / 2}px`;
    for (let n = 0; n < 8; n++) {
      const shard = document.createElement("i");
      const angle = (Math.PI * 2 * n) / 8 + Math.random() * .5;
      const distance = 28 + Math.random() * 22;
      shard.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
      shard.style.setProperty("--y", `${Math.sin(angle) * distance}px`);
      shard.style.setProperty("--r", `${angle * 57.3 + 90}deg`);
      burst.append(shard);
    }
    document.body.append(burst);
    setTimeout(() => burst.remove(), 550);
  }, true);
})();
