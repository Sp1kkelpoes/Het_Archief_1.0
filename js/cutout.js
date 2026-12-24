// Het Archief cut-out lettering ("ransom note" headings, name tags, date block).
//
// The real text node always stays in the page for screen readers, translation and
// textContent writes. It is only made invisible; an aria-hidden layer next to it
// draws the letters from data attributes, so it adds no text of its own. When the
// app or the language layer changes the text, the layer is rebuilt.
(() => {
  const RULES = [
    ["title", ".hero h1, .radio-hero h1, .auth-card h1, .capacity-card h1, .tk-title, .gs-title, .game-title", 34],
    ["name", "#public-profile-name", 24],
    ["head", ".section-heading h2, .watchroom-side .panel > h2, .community-upload-panel > h2, .modal-card > h2, .klipy-gif-heading h2, .chat-header h2, .cut-me, .playlist-card h3", 30],
    ["nav", ".nav-label", 24],
    ["tag", ".person-card-name, .chat-profile-link, .gem-name, #side-name, .friend-name, .admin-user-details > strong:first-child", 40]
  ];
  const ALL = RULES.map(rule => rule[1]).join(",");
  const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  // The same word always gets the same cut: seeded, never random per render.
  function seeded(text) {
    let state = 2166136261;
    for (const c of text) state = Math.imul(state ^ c.codePointAt(0), 16777619);
    return () => {
      state = Math.imul(state ^ (state >>> 15), 2246822507) + 0x6D2B79F5 | 0;
      return ((state ^ (state >>> 13)) >>> 0) / 4294967296;
    };
  }
  // A neutral element: older rules such as ".person-card span" must not reach the letters.
  const span = className => Object.assign(document.createElement("ha-cut"), { className });

  // Letters that keep their meaning in lower case and look good enlarged.
  const LOWER = new Set([..."AEINRMU"]);
  function letter(character, options) {
    const node = span(`cut-l f-${options.font}${options.box ? " bx" : ""}`);
    node.dataset.ch = character;
    const back = document.createElement("i");
    back.dataset.ch = character;
    node.append(back);
    node.style.cssText = `--s:${options.scale.toFixed(2)};--r:${options.turn.toFixed(1)}deg;--y:${options.lift.toFixed(3)}em;--i:${options.index}`;
    return node;
  }

  function buildWords(text, kind) {
    const next = seeded(text + kind);
    const calm = kind === "nav";
    const layer = span("cut");
    let index = 0;
    text.split(" ").forEach((word, wordIndex) => {
      const box = span("cut-w");
      box.style.setProperty("--dir", wordIndex % 2 ? 1 : -1);
      const letters = Array.from(word);
      const boxes = new Set();
      if (letters.length > 3) boxes.add(1 + Math.floor(next() * (letters.length - 1)));
      if (letters.length > 8) boxes.add(1 + Math.floor(next() * (letters.length - 1)));
      let previous = "";
      letters.forEach((raw, at) => {
        const upper = raw.toLocaleUpperCase();
        // ẞ and friends can grow into two letters; keep those as typed.
        let character = Array.from(upper).length === 1 ? upper : raw;
        let scale = at === 0 ? 1.3 : .94 + next() * .16;
        if (at && LOWER.has(character) && next() < .34) { character = character.toLowerCase(); scale = 1.2; }
        const fonts = ["a", "b", "b", "a", "c", "d"].filter(font => font !== previous);
        const font = at === 0 ? (next() < .6 ? "b" : "a") : fonts[Math.floor(next() * fonts.length)];
        previous = font;
        box.append(letter(character, {
          font, index: index++, box: boxes.has(at),
          scale: calm ? 1 + (scale - 1) * .8 : scale,
          turn: (next() - .5) * (calm ? 9 : 15),
          lift: (next() - .5) * (calm ? .07 : .13)
        }));
      });
      layer.append(box);
    });
    return layer;
  }

  // Name tags stay readable: one letter is reversed out, the rest is plain.
  function buildTag(text) {
    const letters = Array.from(text);
    const usable = letters.map((c, i) => /[\p{L}\p{N}]/u.test(c) ? i : -1).filter(i => i > 0);
    const layer = span("cut cut-tag");
    const pick = usable.length ? usable[Math.floor(seeded(text)() * Math.min(usable.length, 6))] : -1;
    [[0, pick, "cut-t"], [pick, pick + 1, "cut-t cut-inv"], [pick + 1, letters.length, "cut-t"]].forEach(([from, to, className]) => {
      const part = letters.slice(Math.max(0, from), to).join("");
      if (!part) return;
      const node = span(className);
      node.dataset.ch = part;
      layer.append(node);
    });
    return layer;
  }

  function fit(host) {
    const layer = host._cutLayer;
    if (!layer?.isConnected || layer.classList.contains("cut-tag")) return;
    if (!host.clientWidth) return;
    // Measure at full size: the host may itself be as wide as its letters.
    layer.style.setProperty("--fit", 1);
    const room = host.clientWidth;
    let widest = 0;
    for (const word of layer.children) widest = Math.max(widest, word.offsetWidth);
    if (widest > room) layer.style.setProperty("--fit", Math.max(.4, room * .97 / widest).toFixed(3));
  }
  const sizes = "ResizeObserver" in window ? new ResizeObserver(entries => entries.forEach(entry => {
    const width = Math.round(entry.contentRect.width);
    if (entry.target._cutRoom === width) return;
    entry.target._cutRoom = width;
    fit(entry.target);
  })) : null;

  function render(host) {
    const rule = RULES.find(([, selector]) => host.matches(selector));
    if (!rule) return;
    const [kind, , limit] = rule;
    const texts = [...host.childNodes].filter(node => node.nodeType === 3 && node.nodeValue.trim());
    const text = texts.map(node => node.nodeValue).join(" ").trim().replace(/\s+/g, " ");
    if (host._cutText === text && (host._cutLayer?.isConnected || !host._cutLayer)) return;
    host._cutLayer?.remove();
    host._cutLayer = null;
    host._cutText = text;
    // Long file names and joined scripts (Arabic) are shown as normal type.
    const usable = text && Array.from(text).length <= limit && LATIN.test(text);
    host.classList.toggle("cut-host", !!usable);
    if (!usable) return;
    const layer = kind === "tag" ? buildTag(text) : buildWords(text, kind);
    layer.classList.add(`cut-${kind}`);
    layer.setAttribute("aria-hidden", "true");
    host._cutLayer = layer;
    host.insertBefore(layer, texts[0]);
    if (kind !== "tag") { sizes?.observe(host); fit(host); }
  }

  // Entrances: "slam" (words from both sides), "pop" (letters), "drop" (stamped down).
  function play(host, variant, delay = 0) {
    const layer = host?._cutLayer;
    if (!layer || reduced.matches) return !!layer;
    layer.classList.remove("in-slam", "in-pop", "in-drop");
    void layer.offsetWidth;
    layer.style.setProperty("--wait", `${delay}ms`);
    layer.classList.add(`in-${variant}`);
    clearTimeout(host._cutTimer);
    host._cutTimer = setTimeout(() => layer.classList.remove(`in-${variant}`), delay + 1100);
    return true;
  }

  const collect = (node, found) => {
    if (node.nodeType !== 1) return;
    if (node.matches(ALL)) found.add(node);
    node.querySelectorAll(ALL).forEach(host => found.add(host));
  };
  const start = new Set();
  collect(document.body, start);
  start.forEach(render);
  new MutationObserver(records => {
    const found = new Set();
    for (const record of records) {
      const element = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      const host = element?.closest(ALL);
      if (host) found.add(host);
      record.addedNodes.forEach(node => collect(node, found));
    }
    found.forEach(render);
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
  document.fonts?.ready.then(() => document.querySelectorAll(".cut-host").forEach(fit));

  /* Date block and front-page line ------------------------------------------ */
  const mast = [];
  document.querySelectorAll(".hero, .radio-hero").forEach(hero => {
    const line = span("mast");
    line.setAttribute("aria-hidden", "true");
    line.append(document.createElement("b"), document.createElement("span"), document.createElement("span"));
    hero.prepend(line);
    mast.push(line);
  });
  const PARTS = { nl: ["Nacht", "Ochtend", "Middag", "Avond"], en: ["Night", "Morning", "Afternoon", "Evening"] };
  function showDate() {
    const language = document.documentElement.lang === "en" ? "en" : "nl";
    const locale = language === "en" ? "en-GB" : "nl-NL";
    const now = new Date();
    const part = PARTS[language][Math.floor(now.getHours() / 6)];
    const set = (id, value) => { const node = document.getElementById(id); if (node && node.textContent !== value) node.textContent = value; };
    set("date-day-number", String(now.getDate()));
    set("date-month", String(now.getMonth() + 1));
    set("date-weekday", now.toLocaleDateString(locale, { weekday: "long" }));
    set("date-part", part);
    const number = Math.ceil((now - new Date(now.getFullYear(), 0, 0)) / 864e5) - 1;
    const words = [
      language === "en" ? "The Archive" : "Het Archief",
      `${language === "en" ? "No." : "Nr."} ${number} · ${now.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}`,
      language === "en" ? `${part} edition` : `${part}editie`
    ];
    mast.forEach(line => [...line.children].forEach((node, i) => { if (node.textContent !== words[i]) node.textContent = words[i]; }));
  }
  showDate();
  setInterval(showDate, 60000);
  new MutationObserver(showDate).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  /* Confirmation dialogs ----------------------------------------------------- */
  // ask(text) resolves to true/false; ask(text, {value}) resolves to the typed text or null.
  function ask(message, options = {}) {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.className = "ask";
      const form = document.createElement("form");
      form.method = "dialog";
      const text = Object.assign(document.createElement("p"), { className: "ask-text", id: "ask-text", textContent: message });
      dialog.setAttribute("aria-labelledby", "ask-text");
      form.append(text);
      let input = null;
      if (options.value !== undefined) {
        input = Object.assign(document.createElement("input"), { type: "text", value: options.value });
        if (options.max) input.maxLength = options.max;
        input.setAttribute("aria-labelledby", "ask-text");
        form.append(input);
      }
      const row = span("ask-actions");
      const yes = Object.assign(document.createElement("button"), { type: "submit", value: "yes", className: "primary", textContent: options.yes || "Ja, doorgaan" });
      const no = Object.assign(document.createElement("button"), { type: "button", className: "secondary", textContent: options.no || "Annuleren" });
      row.append(yes, no);
      form.append(row);
      dialog.append(form);
      document.body.append(dialog);
      no.addEventListener("click", () => dialog.close("no"));
      dialog.addEventListener("close", () => {
        const ok = dialog.returnValue === "yes";
        dialog.remove();
        resolve(input ? (ok ? input.value : null) : ok);
      });
      dialog.showModal();
      (input || no).focus();
      input?.select();
    });
  }

  window.ArchiveCut = { play, render };
  window.ArchiveDialog = { ask };
})();
