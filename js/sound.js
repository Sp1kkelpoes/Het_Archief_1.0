// Het Archief interface sounds: "a print shop at night".
// Everything is synthesized here. Off by default (switch: profile settings), quiet, and on
// its own audio context, so it never touches the music, radio or watchroom players.
// The button at the top right is something else: it silences the whole site. Every player
// asks isMuted() and listens to "archive:mute-changed"; everything keeps running meanwhile.
(() => {
  const KEY = "ha-sounds";
  const read = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
  let on = read();
  const MUTE_KEY = "ha-mute";
  const readMute = () => { try { return localStorage.getItem(MUTE_KEY) === "on"; } catch { return false; } };
  let muted = readMute();
  let context = null;
  let out = null;
  let soft = null;
  let loud = null;
  let hiss = null;
  let last = 0;

  function ready(force) {
    if (muted || !(on || force) || document.hidden) return null;
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      context = new Context();
      soft = context.createGain();
      soft.gain.value = .16;
      loud = context.createGain();
      loud.gain.value = .3;
      soft.connect(context.destination);
      loud.connect(context.destination);
      hiss = context.createBuffer(1, context.sampleRate * .5, context.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    out = force ? loud : soft;
    return context;
  }

  // Filtered noise: paper, tearing, metal type.
  function noise(from, to, length, volume = 1, q = 1.2, delay = 0) {
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = hiss;
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.001, start + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(start, Math.random() * .2);
    source.stop(start + length + .02);
  }
  // A struck tone: stamps, type bars, wood.
  function strike(from, to, length, volume = 1, type = "triangle", delay = 0) {
    const start = context.currentTime + delay;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.001, start + length);
    tone.connect(gain).connect(out);
    tone.start(start);
    tone.stop(start + length + .02);
  }

  const SOUNDS = {
    move: () => noise(5200, 7000, .045, .35, 2),
    pick: () => { noise(6200, 5200, .05, .7, 2); strike(120, 70, .11, .9); },
    back: () => noise(5200, 1800, .09, .5, 1.6),
    tear: () => { noise(700, 1600, .2, 1.1, .9); noise(3000, 5200, .12, .25, 2, .06); },
    note: () => { strike(880, 860, .1, .4, "square"); strike(1320, 1300, .14, .3, "square", .08); },
    stamp: () => { strike(150, 48, .16, 1.4); noise(1800, 600, .06, .8, .8); },
    pop: () => strike(420, 900, .05, .4),
    // game
    hit: ({ power = 0 } = {}) => { strike(300 + power * 420, 180 + power * 240, .06, .9); noise(3200, 2200, .03, .5, 1); },
    wall: () => strike(190, 150, .045, .5),
    counter: () => { noise(900, 6400, .22, 1, 1.4); strike(220, 660, .2, .7, "sawtooth"); strike(110, 55, .18, 1.2); },
    charge: () => { strike(520, 1040, .1, .4, "square"); },
    point: () => { strike(392, 392, .1, .5, "square"); strike(587, 587, .18, .5, "square", .09); },
    miss: () => { strike(200, 60, .3, .9, "sawtooth"); noise(1200, 300, .25, .5, .8); },
    // football: a pea whistle, a stand full of people, a ball in the net
    whistle: ({ long = false, short = false } = {}) => (long ? [0, .34, .68] : [0]).forEach((at, i) => { const length = short ? .14 : i === 2 ? .7 : .26; for (let k = 0; k < length / .022; k += 1) strike(k % 2 ? 2850 : 3150, k % 2 ? 2900 : 3080, .03, .5, "square", at + k * .022); noise(3000, 3100, length, .5, 5, at); }),
    crowd: () => { [[500, 900, 1.900], [900, 1400, 1.600], [1300, 700, 2.100]].forEach(([from, to, length], i) => { for (let k = 0; k < 5; k += 1) noise(from + k * 60, to, .48, 1.1, .7, i * .05 + k * length / 6); }); },
    ball: ({ power = 0 } = {}) => { strike(150 + power * 60, 48, .07 + power * .05, .7 + power * .7, "sine"); noise(1100 + power * 1400, 300, .035 + power * .03, .5 + power * .6, .7); },
    bounce: ({ power = .3 } = {}) => strike(120, 60, .06, .25 + power * .5, "sine"),
    post: () => { [[1240, .5], [1870, .35], [2630, .18]].forEach(([f, v]) => strike(f, f * .995, .42, v, "sine")); strike(180, 60, .08, .8, "sine"); },
    glove: () => { noise(900, 260, .09, 1, .6); strike(110, 55, .09, .7, "sine"); },
    studs: () => noise(2600, 700, .2, .5, .6),
    ooh: () => { for (let k = 0; k < 6; k += 1) noise(420 + k * 70, 300, .48, .8, 1.1, k * .1); },
    net: () => { noise(5200, 1400, .28, .9, .8); strike(130, 60, .2, .8); },
    count: () => strike(330, 320, .08, .7, "square"),
    go: () => { strike(660, 650, .2, .7, "square"); noise(2000, 6000, .15, .5, 1.2); },
    win: () => [262, 330, 392, 523, 659].forEach((f, i) => strike(f, f, .22, .45, "square", i * .075))
  };

  // force: the game has its own sound switch (js/games/noise.js).
  function play(name, options) {
    const sound = SOUNDS[name];
    if (!sound) return;
    // Sliding over a menu must not turn into a buzz.
    const now = performance.now();
    if (name === "move" && now - last < 45) return;
    last = now;
    try { if (ready(options?.force)) sound(options); } catch (error) { console.warn("Interfacegeluid:", error); }
  }

  // A stand full of people, as long as somebody keeps asking for it: 0 is silence, 1 a goal.
  let stand = null;
  function atmosphere(level) {
    if (!level || muted || document.hidden) { if (stand) stand.gain.setTargetAtTime(0, context.currentTime, .15); return; }
    if (!ready(true)) return;
    if (!stand) {
      const length = context.sampleRate * 5, buffer = context.createBuffer(1, length, context.sampleRate), data = buffer.getChannelData(0), seam = context.sampleRate * .5;
      let slow = 0;
      for (let i = 0; i < length; i += 1) { slow = slow * .97 + (Math.random() * 2 - 1) * .24; data[i] = slow * (.8 + .2 * Math.sin(i / context.sampleRate * 2.513)); }
      // The end runs into the beginning, so the loop cannot be heard.
      for (let i = 0; i < seam; i += 1) data[length - seam + i] = data[length - seam + i] * (1 - i / seam) + data[i] * (i / seam);
      const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
      source.buffer = buffer; source.loop = true; source.loopStart = .5; source.loopEnd = 5;
      filter.type = "bandpass"; filter.frequency.value = 620; filter.Q.value = .45;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(loud);
      source.start();
      stand = { gain: gain.gain, filter: filter.frequency };
    }
    stand.gain.setTargetAtTime(level * 1.5, context.currentTime, level > .7 ? .12 : .7);
    stand.filter.setTargetAtTime(520 + level * 620, context.currentTime, .4);
  }

  const button = document.getElementById("sound-toggle");
  const box = document.getElementById("pref-sounds");
  function show() {
    button?.setAttribute("aria-pressed", String(muted));
    if (box) box.checked = on;
  }
  function set(value) {
    on = value;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
    show();
    if (on) play("pick");
  }
  function setMuted(value, store = true) {
    if (muted === value) return;
    muted = value;
    if (store) try { localStorage.setItem(MUTE_KEY, muted ? "on" : "off"); } catch { /* private mode */ }
    // Also cuts off what is still ringing.
    if (muted) context?.suspend().catch(() => {});
    show();
    window.dispatchEvent(new Event("archive:mute-changed"));
  }
  button?.addEventListener("click", () => {
    setMuted(!muted);
    window.ArchiveApp?.toast(muted ? "De hele site is stil." : "Het geluid staat weer aan.");
    if (on) play("pick");
  });
  // Another tab of the site follows.
  window.addEventListener("storage", event => { if (event.key === MUTE_KEY || event.key === null) setMuted(readMute(), false); });
  // Pressing play while everything is silent would look broken.
  document.addEventListener("click", event => {
    if (muted && event.target.closest?.("#radio-play, #personal-play, .song-play, #watchroom-sound")) window.ArchiveApp?.toast("De hele site is stil. Rechtsboven zet je het geluid aan.");
  });
  box?.addEventListener("change", () => set(box.checked));
  show();

  const quiet = "#sound-toggle, .game-stage *, [data-silent]";
  const lively = ".nav-link, .primary, .secondary, .send-button, .song-play, .game-card, .person-card, .playlist-card, .icon-button";
  document.addEventListener("pointerover", event => {
    if (!on || event.pointerType === "touch") return;
    const target = event.target.closest?.(lively);
    if (!target || target.contains(event.relatedTarget) || target.matches(quiet)) return;
    play("move");
  }, { passive: true });
  document.addEventListener("click", event => {
    if (!on) return;
    const target = event.target.closest?.("button, .game-card");
    if (!target || target.disabled || target.matches(quiet)) return;
    if (target.matches(".nav-link[data-view]")) return; // the tear answers
    play(target.matches(".modal-close, .chat-close-button, [id$='-close'], [id$='-hide']") ? "back" : "pick");
  });
  window.addEventListener("archive:view-changed", () => play("tear"));

  window.ArchiveSound = { play, atmosphere, set, isOn: () => on, isMuted: () => muted, setMuted };
})();
