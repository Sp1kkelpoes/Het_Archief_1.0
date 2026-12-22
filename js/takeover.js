// Het Archief "Archive Takeover": original cinematic moments, in three sizes.
//   level 1  cut-in     a slanted tag at the edge, never blocks
//   level 2  showtime   a diagonal band with portraits and sliced titles, never blocks
//   level 3  takeover   full screen; click or Esc ends it at once
// Purely presentational. The app announces real events with
// "archive:celebrate" and "archive:notification"; nothing here touches data or playback.
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };
  const prefs = {
    big: () => read("ha-takeovers", "on") === "on",
    sound: () => read("ha-sounds", "off") === "on"
  };

  /* Sounds: synthesized here, quiet, off by default, never touch the music players. */
  let audio = null;
  function sound(level) {
    if (!prefs.sound() || document.hidden) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume?.();
      const now = audio.currentTime;
      const out = audio.createGain();
      out.gain.value = .08;
      out.connect(audio.destination);
      const noise = audio.createBuffer(1, audio.sampleRate * .22, audio.sampleRate);
      noise.getChannelData(0).forEach((_, i, data) => { data[i] = (Math.random() * 2 - 1) * (1 - i / data.length); });
      const slash = audio.createBufferSource();
      const band = audio.createBiquadFilter();
      slash.buffer = noise;
      band.type = "bandpass";
      band.Q.value = 3;
      band.frequency.setValueAtTime(500, now);
      band.frequency.exponentialRampToValueAtTime(4200, now + .2);
      slash.connect(band).connect(out);
      slash.start(now);
      const notes = level > 2 ? [146.8, 220, 293.7, 440] : level > 1 ? [220, 329.6, 440] : [659.3];
      notes.forEach((frequency, i) => {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        const start = now + .08 + i * .07;
        tone.type = i ? "triangle" : "sawtooth";
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(.7, start + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, start + .34);
        tone.connect(gain).connect(out);
        tone.start(start);
        tone.stop(start + .36);
      });
    } catch (error) {
      console.warn("Interfacegeluid:", error);
    }
  }

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const ART = { mask: "assets/brand/mask.svg", stamp: "assets/brand/stamp.svg", radio: "assets/brand/radio.svg", mark: "assets/brand/mark-dark.svg" };
  const art = name => {
    const image = el("img", `tk-art tk-art-${name}`);
    image.src = `./${ART[name] || ART.mark}?v=nachtzender-3`;
    image.alt = "";
    return image;
  };
  // A portrait: the member's own picture, or an original angular silhouette.
  function portrait(person, index) {
    const panel = el("figure", "tk-cut");
    panel.style.setProperty("--n", index);
    if (person?.src) {
      const image = el("img");
      image.src = person.src;
      image.alt = "";
      panel.append(image);
    } else {
      panel.classList.add("is-silhouette");
    }
    if (person?.name) panel.append(el("figcaption", "", person.name));
    return panel;
  }

  function cutIn(d) {
    const box = el("div", "tk tk-cutin");
    const text = el("div", "tk-text");
    if (d.kicker) text.append(el("small", "", d.kicker));
    text.append(el("strong", "", d.title));
    if (d.sub) text.append(el("span", "", d.sub));
    box.append(art(d.art || "mark"), text);
    return { box, life: 3200 };
  }

  function band(d) {
    const box = el("div", "tk tk-band");
    const ghost = el("b", "tk-ghost", d.kicker || "ARCHIEF");
    const head = el("div", "tk-head");
    if (d.kicker) head.append(el("small", "tk-kicker", d.kicker));
    head.append(el("h2", "tk-title", d.title));
    if (d.sub) head.append(el("p", "tk-sub", d.sub));
    const people = (d.avatars || []).slice(0, 2);
    box.append(el("i", "tk-slab"), el("i", "tk-stripe"), ghost, head);
    if (people.length) people.forEach((person, i) => box.append(portrait(person, i)));
    else box.append(art(d.art || "stamp"));
    return { box, life: 2600 };
  }

  function full(d) {
    const box = el("div", "tk tk-full");
    const field = el("div", "tk-field");
    field.append(el("i", "tk-speed"), el("b", "tk-ghost", d.kicker || "ARCHIEF"));
    const cuts = el("div", "tk-cuts");
    const people = (d.avatars?.length ? d.avatars : [null, null, null]).slice(0, 4);
    people.forEach((person, i) => cuts.append(portrait(person, i)));
    const head = el("div", "tk-head");
    if (d.kicker) head.append(el("small", "tk-kicker", d.kicker));
    head.append(el("h2", "tk-title", d.title));
    if (d.sub) head.append(el("p", "tk-sub", d.sub));
    field.append(cuts, art(d.art || "mask"), head);
    const shards = el("div", "tk-shards");
    for (let i = 0; i < 6; i += 1) {
      const shard = el("i");
      shard.style.setProperty("--n", i);
      shards.append(shard);
    }
    box.append(field, shards, el("p", "tk-skip", "Klik of druk op Esc om over te slaan"));
    return { box, life: 3600 };
  }

  const queue = [];
  let active = null;
  const recent = new Map();

  function end(instant = false) {
    if (!active) return;
    const current = active;
    active = null;
    clearTimeout(current.timer);
    current.box.classList.add("tk-out");
    setTimeout(() => {
      current.box.remove();
      if (queue.length) run(queue.shift());
    }, instant || reduced.matches ? 0 : 280);
  }

  function run(d) {
    let level = d.level || 1;
    // Never cover the screen while someone is typing, or when big effects are off.
    const typing = document.activeElement?.matches?.("input:not([type=checkbox]):not([type=range]), textarea");
    if (level > 2 && typing) level = 2;
    if (level > 1 && (!prefs.big() || reduced.matches)) level = 1;
    const scene = level > 2 ? full(d) : level > 1 ? band(d) : cutIn(d);
    scene.box.setAttribute("role", "status");
    document.body.append(scene.box);
    active = scene;
    scene.timer = setTimeout(end, scene.life);
    if (level > 2) scene.box.addEventListener("click", () => end(true));
    // Letters after translation has run on the new nodes.
    requestAnimationFrame(() => window.ArchiveMotion?.type(scene.box.querySelector(".tk-title"), "slice", level > 2 ? 520 : 260));
    sound(level);
  }

  function show(detail) {
    if (!detail?.title) return;
    const key = `${detail.title}|${detail.sub || ""}`;
    if (Date.now() - (recent.get(key) || 0) < 8000 && !detail.force) return;
    recent.set(key, Date.now());
    if (!active) run(detail);
    else if (queue.length < 2) queue.push(detail);
  }

  document.addEventListener("keydown", event => { if (event.key === "Escape") end(true); });
  window.addEventListener("archive:session-ended", () => { queue.length = 0; end(true); });
  window.addEventListener("archive:celebrate", event => show(event.detail));
  window.addEventListener("archive:notification", event => {
    const note = event.detail;
    if (!note?.title) return;
    if (note.kind === "system") {
      show({ level: 3, kicker: "AANKONDIGING", title: note.title, sub: note.message, art: "mask" });
    } else {
      show({ level: 1, kicker: "MELDING", title: note.title, sub: note.message });
    }
  });

  /* Settings in the profile window ------------------------------------------ */
  function bind(id, key, fallback) {
    const box = document.getElementById(id);
    if (!box) return;
    box.checked = read(key, fallback) === "on";
    box.addEventListener("change", () => {
      write(key, box.checked ? "on" : "off");
      if (key === "ha-sounds") sound(1);
    });
  }
  bind("pref-takeovers", "ha-takeovers", "on");
  bind("pref-sounds", "ha-sounds", "off");
  document.getElementById("takeover-preview")?.addEventListener("click", () => show({
    level: 3, force: true, kicker: "VOORBEELD", title: "Archive Takeover", sub: "Zo ziet een groot moment eruit",
    avatars: [{ src: document.getElementById("side-avatar")?.src, name: document.getElementById("side-name")?.textContent }, null, null]
  }));

  window.ArchiveTakeover = { show, end };
})();
