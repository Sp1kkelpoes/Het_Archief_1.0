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
  // The page you leave loses its colour and is cut away while the next one is torn
  // open. "swap" always runs, also when the browser has no view transitions.
  const FROM_LEFT = new Set(["radio", "map", "admin"]);
  function leave(view, swap) {
    if (view === shownView) { swap(); return; }
    if (reduced.matches || !document.startViewTransition || document.hidden) { swap(); return; }
    const root = document.documentElement;
    root.dataset.cut = FROM_LEFT.has(view) ? "left" : "right";
    let swapped = false;
    const once = () => { if (!swapped) { swapped = true; swap(); } };
    try {
      const transition = document.startViewTransition(once);
      transition.ready.catch(() => {});
      transition.finished.catch(() => {}).finally(() => { delete root.dataset.cut; });
    } catch { once(); }
  }
  window.ArchiveMotion.leave = leave;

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
    document.body.dataset.view = view;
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

  /* Navigation: one spear that travels to the chosen word ------------------- */
  const nav = document.querySelector(".sidebar nav");
  if (nav) {
    const spear = document.createElement("i");
    spear.className = "nav-spear";
    spear.setAttribute("aria-hidden", "true");
    nav.append(spear);
    nav.classList.add("has-spear");
    const links = () => [...nav.querySelectorAll(".nav-link[data-view]")].filter(link => link.getClientRects().length);
    let at = null;
    function aim(jump) {
      const active = nav.querySelector(".nav-link.active");
      if (!active || !active.offsetHeight) { spear.style.opacity = 0; at = null; return; }
      const moved = at !== null && at !== active;
      if (jump || !moved) spear.style.transition = "none";
      spear.style.opacity = "";
      spear.style.width = `${active.offsetWidth + 10}px`;
      spear.style.height = `${active.offsetHeight + 6}px`;
      spear.style.translate = `${active.offsetLeft - 6}px ${active.offsetTop - 3}px`;
      if (jump || !moved) { void spear.offsetWidth; spear.style.transition = ""; }
      if (moved && !jump) replay(spear, "is-hit", 320);
      at = active;
    }
    new MutationObserver(records => {
      if (records.some(record => record.target.matches?.(".nav-link"))) aim();
      links().forEach(link => {
        if (link.classList.contains("active")) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
    if ("ResizeObserver" in window) {
      const watch = new ResizeObserver(() => aim(true));
      watch.observe(nav);
      nav.querySelectorAll(".nav-link[data-view]").forEach(link => watch.observe(link));
    }
    nav.addEventListener("keydown", event => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step && event.key !== "Home" && event.key !== "End") return;
      const list = links();
      const index = list.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : (index + step + list.length) % list.length;
      list[next].focus();
      window.ArchiveSound?.play("move");
    });
    window.addEventListener("archive:ready", () => {
      nav.querySelectorAll(".nav-link").forEach((link, i) => link.style.setProperty("--n", i));
      replay(nav, "is-dealt", 900);
      aim(true);
    }, { once: true });
  }

  /* The illustration leans towards the pointer ------------------------------- */
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  document.querySelectorAll(".hero, .radio-hero, .game-feature").forEach(hero => {
    let frame = 0;
    hero.addEventListener("pointermove", event => {
      if (frame || reduced.matches || !fine.matches) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = hero.getBoundingClientRect();
        hero.style.setProperty("--px", ((event.clientX - box.left) / box.width - .5).toFixed(3));
        hero.style.setProperty("--py", ((event.clientY - box.top) / box.height - .5).toFixed(3));
      });
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { hero.style.removeProperty("--px"); hero.style.removeProperty("--py"); });
  });

  /* The chat page swings open like a phone ----------------------------------- */
  const shell = $("app");
  const chatPanel = document.querySelector(".chat-panel");
  if (shell && chatPanel) {
    const isOpen = () => shell.classList.contains("chat-open-mobile") || !shell.classList.contains("chat-collapsed");
    let wasOpen = isOpen();
    new MutationObserver(() => {
      const now = isOpen();
      if (now && !wasOpen) replay(chatPanel, "is-opening", 420);
      wasOpen = now;
    }).observe(shell, { attributes: true, attributeFilter: ["class"] });
  }

  /* Mark the signed-in user's own chat messages ---------------------------- */
  const chat = $("chat-messages");
  if (chat) {
    new MutationObserver(records => {
      const me = window.ArchiveApp?.getUser()?.id;
      if (!me) return;
      const added = records.flatMap(record => [...record.addedNodes]).filter(node => node.nodeType === 1);
      added.forEach(node => { if (node.dataset?.userId === me) node.classList.add("is-own"); });
      // One message at a time is live talk: first the plate, then the words.
      if (added.length === 1 && chat.children.length > 1 && added[0] === chat.lastElementChild) {
        replay(added[0], "is-fresh", 420);
        window.ArchiveSound?.play("pop");
      }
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
