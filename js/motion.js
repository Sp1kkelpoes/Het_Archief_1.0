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

  /* Kinetic type ----------------------------------------------------------- */
  // A temporary aria-hidden copy of a heading animates letter by letter on top of
  // the real text, then disappears. The real text node is never touched, so
  // translation, textContent writes and screen readers keep working.
  const CUT_ENTRANCE = { slice: "slam", pull: "pop", drop: "drop" };
  function type(host, variant = "pull", delay = 0) {
    // Cut-out headings bring their own letters; animate those instead of a copy.
    if (host && window.ArchiveCut?.play(host, CUT_ENTRANCE[variant], delay)) return;
    if (!host || reduced.matches || !host.getClientRects().length) return;
    host._typeDone?.();
    const nodes = [...host.childNodes];
    if (nodes.some(node => node.nodeType === 1 && node.tagName !== "BR")) return;
    const style = getComputedStyle(host);
    const layer = document.createElement("span");
    layer.className = `k-layer k-${variant}`;
    layer.setAttribute("aria-hidden", "true");
    let count = 0;
    for (const node of nodes) {
      if (node.nodeType === 1) { layer.append(document.createElement("br")); continue; }
      node.nodeValue.split(/(\s+)/).forEach(part => {
        if (!part) return;
        const box = document.createElement("span");
        if (!part.trim()) { box.className = "k-sp"; layer.append(box); return; }
        box.className = "k-word";
        for (const character of part) {
          const letter = document.createElement("span");
          letter.className = "k-ch";
          letter.dataset.ch = character;
          letter.style.setProperty("--i", count++);
          box.append(letter);
        }
        layer.append(box);
      });
    }
    if (!count) return;
    const step = Math.min(30, 300 / count);
    layer.style.setProperty("--step", `${step}ms`);
    layer.style.setProperty("--delay", `${delay}ms`);
    Object.assign(layer.style, {
      color: style.color, textShadow: style.textShadow,
      left: style.paddingLeft, top: style.paddingTop
    });
    const madeRelative = style.position === "static";
    if (madeRelative) host.style.position = "relative";
    host.classList.add("k-host-playing");
    // Measured with the class on (no kerning), so the copy breaks where the text does.
    const oneLine = host.clientHeight < parseFloat(style.fontSize) * 1.9;
    layer.style.width = `${host.clientWidth - parseFloat(layer.style.left) - parseFloat(style.paddingRight) + 3}px`;
    if (oneLine) layer.style.whiteSpace = "nowrap";
    host.append(layer);
    const done = () => {
      clearTimeout(timer);
      observer.disconnect();
      layer.remove();
      host.classList.remove("k-host-playing");
      if (madeRelative) host.style.position = "";
      host._typeDone = null;
    };
    // If the app rewrites the heading while it plays, show the new text at once.
    const observer = new MutationObserver(() => { if (!layer.isConnected) done(); });
    observer.observe(host, { childList: true });
    const timer = setTimeout(done, delay + count * step + 460);
    host._typeDone = done;
  }

  function typeView(view) {
    if (!view) return;
    requestAnimationFrame(() => {
      view.querySelectorAll(".hero h1, .radio-hero h1").forEach(h => type(h, "slice", 60));
      view.querySelectorAll(".section-heading h2").forEach((h, i) => type(h, "pull", 180 + Math.min(i, 3) * 70));
    });
  }

  // Modal titles drop in when their modal opens.
  document.querySelectorAll(".modal").forEach(modal => {
    let open = !modal.classList.contains("hidden");
    new MutationObserver(() => {
      const now = !modal.classList.contains("hidden");
      if (now && !open) setTimeout(() => type(modal.querySelector("h2"), "drop"), 190);
      open = now;
    }).observe(modal, { attributes: true, attributeFilter: ["class"] });
  });
  // Entry screen title.
  setTimeout(() => type(document.querySelector("#auth-screen:not(.hidden) h1"), "slice"), 120);
  window.ArchiveMotion = { type };

  /* Section transitions ---------------------------------------------------- */
  let shownView = null;
  let wipe = null;

  function playWipe(view) {
    wipe?.remove();
    const layer = document.createElement("div");
    layer.className = "ha-wipe";
    layer.dataset.to = view;
    layer.setAttribute("aria-hidden", "true");
    const word = document.createElement("b");
    layer.append(document.createElement("i"), document.createElement("i"), word);
    document.body.append(layer);
    wipe = layer;
    // Read the label after i18n has had its turn to translate it.
    queueMicrotask(() => {
      word.textContent = $("page-label")?.textContent || "";
      word.style.setProperty("--len", Math.max(6, word.textContent.length));
    });
    setTimeout(() => { layer.remove(); if (wipe === layer) wipe = null; }, 620);
  }

  window.addEventListener("archive:view-changed", event => {
    const view = event.detail?.view;
    if (!view || view === shownView) return;
    shownView = view;
    if (!reduced.matches) playWipe(view);
    replay($(`${view}-view`), "ha-enter", 900);
    typeView($(`${view}-view`));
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
