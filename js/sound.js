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
  // One player asks for the room to itself (the dance in the wardrobe): silence for all the others, here only.
  let alone = false;
  let context = null;
  let out = null;
  let soft = null;
  let loud = null;
  let hiss = null;
  let last = 0;

  function ready(force) {
    if (muted || alone || !(on || force) || document.hidden) return null;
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
    // the house: a pin, a coin, a playing card
    peg: ({ step = 0 } = {}) => strike(380 + step * 46, 350 + step * 44, .045, .28, "triangle"),
    coin: ({ step = 0 } = {}) => { strike(1240 + step * 70, 1230 + step * 70, .07, .3, "sine"); strike(1860 + step * 105, 1850 + step * 105, .22, .28, "sine", .05); noise(6200, 7600, .03, .25, 2); },
    card: () => { noise(4200, 1500, .07, .7, 1.2); strike(240, 120, .04, .4); },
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
    post: ({ power = .6 } = {}) => { [[620, .5, 1.1], [1240, .6, .9], [1873, .42, .7], [2630, .26, .5], [3910, .12, .3]].forEach(([f, v, l]) => { strike(f, f * .996, l * (.6 + power * .6), v * (.6 + power * .7), "sine"); strike(f * 1.006, f * .999, l * .5, v * .4, "sine"); }); strike(190, 52, .12, 1 + power, "sine"); noise(3400, 1500, .03, 1.2 + power, .8); },
    clang: () => { strike(330, 326, .5, .8, "sine"); strike(910, 900, .4, .5, "sine"); strike(1430, 1415, .3, .3, "sine"); strike(150, 44, .16, 1.6, "sine"); noise(700, 200, .08, 1.4, .7); },
    heart: ({ power = 1 } = {}) => [0, .2, .82, 1.02, 1.5, 1.66].forEach((at, i) => { strike(i % 2 ? 62 : 74, 34, .15, (i % 2 ? 1.3 : 1.9) * power, "sine", at); }),
    cocked: () => { strike(420, 640, .06, .35, "square"); strike(840, 1280, .07, .2, "square", .05); },
    smash: ({ power = 1 } = {}) => { noise(380, 2900, .2, 1.6 * power, .8); strike(120, 36, .22, 1.8 * power, "sine", .1); noise(900, 160, .2, 1.8 * power, .6, .11); },
    thunk: ({ power = 1 } = {}) => { strike(240, 90, .07, 1 * power, "triangle"); noise(1500, 400, .06, 1 * power, .8); strike(730, 700, .22, .16 * power, "triangle", .02); },
    glove: () => { noise(900, 260, .09, 1, .6); strike(110, 55, .09, .7, "sine"); },
    studs: () => noise(2600, 700, .2, .5, .6),
    // the secret cupboard: Kalashnikov, shotgun, bazooka, an explosion, a new magazine
    ak: ({ power = 1 } = {}) => { strike(210, 42, .09, 1.5 * power, "sawtooth"); noise(2600, 420, .1, 2 * power, .5); noise(900, 160, .17, 1.1 * power, .6); },
    shotgun: ({ power = 1 } = {}) => { strike(150, 30, .24, 2 * power, "sawtooth"); noise(1700, 160, .34, 2.6 * power, .45); strike(900, 500, .04, .3 * power, "square", .34); strike(700, 380, .05, .3 * power, "square", .46); },
    minigun: ({ power = 1 } = {}) => { strike(260, 60, .05, 1.2 * power, "sawtooth"); noise(3000, 700, .06, 1.5 * power, .5); },
    sniper: ({ power = 1 } = {}) => { strike(320, 28, .3, 2.2 * power, "sawtooth"); noise(4200, 180, .46, 2.8 * power, .4); noise(1200, 90, .48, 1.2 * power, .5, .16); strike(1700, 900, .04, .4, "square", .6); },
    deagle: ({ power = 1 } = {}) => { strike(240, 36, .16, 1.9 * power, "sawtooth"); noise(3000, 260, .2, 2.4 * power, .45); },
    katana: ({ power = 1 } = {}) => { noise(1800, 7600, .16, 1.3 * power, 1.4); strike(2900, 3500, .22, .22 * power, "sine", .04); },
    knife: ({ power = 1 } = {}) => { noise(2600, 6200, .07, .8 * power, 1.2); noise(900, 160, .16, 1.7 * power, .6, .05); strike(170, 60, .09, .8 * power, "sine", .05); },
    beat: ({ step = 0 } = {}) => { if (step % 2 === 0) strike(150, 44, .13, .8, "sine"); else { noise(1900, 1400, .08, .5, .8); } noise(8200, 7600, .03, .22, 1.2); const note = [220, 0, 262, 330, 0, 294, 262, 196][step % 8]; if (note) strike(note, note, .12, .16, "square"); },
    grenade: () => { strike(2600, 2300, .05, .35, "square"); noise(700, 1700, .16, .8, .9); },
    splat: () => { noise(620, 130, .26, 2, .5); noise(1500, 240, .14, 1.1, .7, .05); strike(130, 40, .15, .9, "sine"); },
    bazooka: ({ power = 1 } = {}) => { noise(300, 2600, .45, 1.8 * power, .6); strike(90, 240, .3, 1 * power, "sawtooth"); },
    blast: ({ power = 1 } = {}) => { strike(110, 22, .7, 2.4 * power, "sawtooth"); strike(60, 24, .9, 2 * power, "sine"); noise(900, 60, .48, 3 * power, .4); noise(420, 50, .48, 2 * power, .4, .22); },
    reload: () => { strike(1500, 700, .04, .5, "square"); noise(3000, 1500, .06, .7, 1); strike(900, 420, .05, .6, "square", .5); noise(2400, 1200, .07, .8, 1, .95); strike(1800, 800, .04, .6, "square", 1.05); },
    thud: ({ power = .6 } = {}) => { strike(105, 38, .14, .7 + power, "sine"); noise(500, 120, .12, .5 + power * .7, .6); },
    // The dissecting room.
    slice: ({ power = 1 } = {}) => { noise(3400, 1500, .09, .5 * power, 1.1); noise(700, 240, .13, 1.1 * power, .6, .01); },
    chop: () => { noise(1500, 180, .12, 2.2, .5); strike(170, 48, .13, 1.6); noise(420, 120, .2, 1.5, .5, .05); },
    sawing: ({ power = 1 } = {}) => { noise(1700 + Math.random() * 700, 900, .085, .75 * power, 2.6); noise(320, 200, .07, .6 * power, .8); },
    motor: ({ power = 1 } = {}) => { const f = 74 + power * 62 + Math.random() * 8; strike(f, f * .96, .11, .6, "sawtooth"); strike(f * 2.02, f * 1.9, .1, .3, "square"); noise(2400 + power * 1500, 1700, .1, .26 + power * .3, 1.4); },
    bone: () => { noise(2600, 700, .035, 2, 1.2); strike(520, 130, .06, 1.2, "square"); noise(1900, 500, .05, 1.3, 1.4, .045); },
    glass: () => { for (let i = 0; i < 9; i += 1) { const f = 2100 + Math.random() * 3600; strike(f, f * .98, .16 + Math.random() * .2, .22, "sine", Math.random() * .16); } noise(6500, 3200, .22, 1.1, .9); },
    zap: () => { for (let i = 0; i < 4; i += 1) { strike(110 + Math.random() * 90, 60, .05, .8, "sawtooth", i * .035); noise(5200, 2600, .035, .8, 2, i * .035); } },
    burning: () => { noise(420, 260, .3, .55, .5); if (Math.random() < .5) noise(3800, 1900, .025, .6, 2, Math.random() * .2); },
    spray: () => noise(2300, 1900, .2, .4, .5),
    freeze: () => { noise(6200, 8000, .22, .32, 1.1); },
    fizz: () => { noise(7000, 4500, .2, .35, 1.6); noise(1200, 800, .12, .25, 2, Math.random() * .1); },
    inject: () => { noise(5200, 2600, .05, .7, 2); noise(900, 1700, .28, .3, 1.4, .06); },
    monitor: () => strike(980, 975, .07, .16, "sine"),
    flat: () => strike(980, 978, 1.6, .16, "sine"),
    groan: ({ power = .5 } = {}) => { const f = 118 + power * 70 + Math.random() * 26, l = .22 + power * .32; strike(f, f * .7, l, .5, "sawtooth"); strike(f * 1.5, f * 1.02, l, .16, "sawtooth"); noise(760, 520, l, .9 * power + .2, 4); noise(1250, 950, l * .8, .5 * power + .1, 5); },
    // A match that got out of hand. Bones, meat and what is inside, wet and heavy.
    crack: () => { noise(3400, 500, .03, 2.8, .8); strike(330, 58, .08, 1.9, "square"); noise(1500, 240, .1, 2.2, .7, .025); noise(2700, 900, .03, 2, 1.1, .06); strike(210, 70, .06, 1.1, "square", .06); noise(520, 90, .24, 1.6, .5, .07); },
    rip: () => { for (let i = 0; i < 9; i += 1) noise(900 + Math.random() * 1500, 380, .045, 1.5, .8, i * .028); noise(420, 90, .34, 2, .5, .08); strike(120, 34, .2, 1.2, "sine", .05); },
    burstOpen: () => { strike(150, 26, .2, 2.2, "sine"); noise(760, 70, .3, 2.8, .4); for (let i = 0; i < 6; i += 1) noise(500 + Math.random() * 700, 160, .06, 1.2, .9, .08 + i * .05); },
    spurt: () => { for (let i = 0; i < 4; i += 1) noise(2600 - i * 260, 1100, .1, .7 - i * .12, .8, i * .11); noise(640, 200, .3, .7, .6); },
    boot: ({ power = .5 } = {}) => { strike(130 + power * 40, 30, .14 + power * .14, 1.2 + power * 1.6, "sine"); noise(900 + power * 900, 120, .1 + power * .1, 1.4 + power * 1.4, .5); if (power > .55) { noise(3000, 500, .03, 2.2, .9, .02); strike(300, 60, .07, 1.4, "square", .02); } },
    stampOn: ({ power = .5 } = {}) => { strike(92, 26, .2, 1.8 + power, "sine"); noise(560, 80, .3, 2.2 + power, .45); noise(1700, 320, .07, 1.7, .7, .03); if (power > .4) strike(260, 60, .07, 1.5, "square", .02); },
    punch: () => { strike(160, 52, .09, 1.5, "sine"); noise(1300, 240, .07, 1.5, .6); },
    bonk: ({ power = 1 } = {}) => { strike(430, 170, .06, 1.1 * power, "triangle"); strike(140, 40, .16, 1.7 * power, "sine"); noise(1600, 200, .11, 1.9 * power, .6, .01); noise(500, 90, .22, 1.3 * power, .5, .04); },
    scream: ({ power = .7, high = 1 } = {}) => { const f = (330 + Math.random() * 150) * high, l = .4 + power * .4; strike(f, f * 1.35, .09, .5 * power, "sawtooth"); strike(f * 1.35, f * .62, l, .62 * power, "sawtooth", .08); strike(f * 2.7, f * 1.3, l, .2 * power, "sawtooth", .08); noise(1500, 900, l, 1.3 * power, 3.2, .08); noise(2700, 2100, l * .8, .5 * power, 4, .1); },
    sob: ({ power = .5 } = {}) => { for (let i = 0; i < 4; i += 1) { const f = 290 - i * 22 + Math.random() * 30; strike(f, f * .8, .12, .3 * power, "sawtooth", i * .2); noise(1100, 800, .1, .8 * power, 3, i * .2); noise(2300, 3000, .09, .3 * power, 1.5, i * .2 + .12); } },
    laugh: ({ power = .6 } = {}) => { for (let i = 0; i < 6; i += 1) { const f = 250 - i * 9 + Math.random() * 24; strike(f, f * .84, .08, .5 * power, "sawtooth", i * .13); noise(980, 760, .08, 1.1 * power, 3, i * .13); } },
    gasp: () => { for (let i = 0; i < 3; i += 1) { noise(1500, 2700, .2, .8, 1, i * .62); noise(1900, 700, .3, .9, .9, i * .62 + .26); } },
    choke: () => { for (let i = 0; i < 7; i += 1) { noise(420 + Math.random() * 500, 240, .05, 1.1, 2, i * .07 + Math.random() * .03); strike(100 + Math.random() * 40, 74, .05, .5, "sawtooth", i * .07); } },
    motorVan: ({ power = 1 } = {}) => { strike(62, 74, .4, .9 * power, "sawtooth"); strike(93, 111, .4, .5 * power, "square"); noise(240, 420, .4, 1 * power, .7); },
    horn: () => { for (const at of [0, .34]) { strike(370, 368, .24, .6, "sawtooth", at); strike(466, 464, .24, .5, "sawtooth", at); } },
    skid: () => { noise(1900, 1200, .48, 1.1, 5); noise(2500, 1700, .42, .6, 6); },
    riot: () => { for (let k = 0; k < 7; k += 1) { noise(420 + Math.random() * 360, 520, .46, 1.7, 1.4, k * .24); strike(150 + Math.random() * 70, 128, .3, .32, "sawtooth", k * .24); } for (let k = 0; k < 4; k += 1) strike(70, 42, .2, 1.3, "sine", k * .42); },
    fuse: () => { noise(5200, 7600, .42, .5, 1.8); noise(3400, 2600, .3, .2, 3, .1); },
    fireUp: () => { noise(300, 1400, .4, 1.6, .5); noise(700, 240, .48, 1.3, .5, .3); },
    chirp: () => { strike(2100, 5200, .35, .22, "sine"); noise(5200, 7800, .3, .4, 2); },
    flies: () => { const f = 172 + Math.random() * 60; strike(f, f * 1.14, .3, .07, "sawtooth"); strike(f * 1.03, f * .94, .34, .06, "sawtooth", .16); },
    whoosh: () => noise(700, 2600, .16, .9, 1),
    landing: () => { strike(96, 40, .1, .8, "sine"); noise(900, 260, .08, .7, .6); },
    lawUp: () => { [330, 415, 330, 494].forEach((f, i) => strike(f, f, .1, .5, "square", i * .09)); },
    // Sirens, a bomb far too big, bees, and everything a stomach can do.
    airraid: () => { for (let k = 0; k < 3; k += 1) { strike(210, 620, 1.5, .5, "sawtooth", k * 3); strike(214, 626, 1.5, .35, "sawtooth", k * 3 + .02); strike(620, 205, 1.6, .42, "sawtooth", k * 3 + 1.4); } },
    nuke: () => { strike(70, 18, 3.4, 3, "sine"); strike(120, 20, 1.6, 2.6, "sawtooth"); for (let k = 0; k < 9; k += 1) noise(1100 - k * 95, 50, .48, 3.2 - k * .28, .4, k * .3); },
    drone: ({ power = 1 } = {}) => { const f = 190 + Math.random() * 24; strike(f, f * 1.04, .42, .34 * power, "sawtooth"); strike(f * 1.51, f * 1.46, .42, .2 * power, "square"); },
    buzz: ({ power = 1 } = {}) => { for (let i = 0; i < 4; i += 1) { const f = 170 + Math.random() * 90; strike(f, f * (.86 + Math.random() * .3), .42, .2 * power, "sawtooth", i * .12); } },
    choir: () => { [262, 330, 392, 523, 659].forEach((f, i) => { strike(f, f * 1.003, 2.6, .22, "sine", i * .16); strike(f * 2, f * 2.006, 2.2, .07, "triangle", i * .16 + .1); }); },
    squirt: ({ power = 1 } = {}) => { for (let i = 0; i < 5; i += 1) { const f = 74 + Math.random() * 44; strike(f, f * .7, .09, .9 * power, "sawtooth", i * .085); noise(340 + Math.random() * 300, 130, .1, 1.6 * power, 1.2, i * .085); } },
    retch: ({ power = 1 } = {}) => { strike(180, 88, .3, .7 * power, "sawtooth"); noise(700, 240, .32, 1.6 * power, 1.6); noise(1300, 320, .34, 1.7 * power, .7, .3); strike(120, 70, .24, .5 * power, "sawtooth", .32); },
    gulp: ({ power = 1 } = {}) => { for (const at of [0, .2, .4]) strike(210, 96, .09, .8 * power, "sine", at); noise(3000, 5200, .05, .4 * power, 2, .62); },
    siren: ({ power = 1 } = {}) => { for (let k = 0; k < 4; k += 1) { strike(k % 2 ? 580 : 440, k % 2 ? 578 : 438, .3, .4 * power, "square", k * .31); } },
    dry: () => strike(1900, 1500, .025, .4, "square"),
    ooh: () => { for (let k = 0; k < 6; k += 1) noise(420 + k * 70, 300, .48, .8, 1.1, k * .1); },
    net: ({ power = .6 } = {}) => { noise(6400, 1500, .2 + power * .24, .8 + power * 1.3, .7); noise(3200, 800, .34 + power * .14, .5 + power * .9, .9, .05); noise(7800, 5200, .16, .3 + power * .4, 2, .16); strike(140, 46, .16 + power * .12, .8 + power * 1.3, "sine"); },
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
    if (!level || muted || alone || document.hidden) { if (stand) stand.gain.setTargetAtTime(0, context.currentTime, .15); return; }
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
  function solo(value) {
    if (alone === value) return;
    alone = value;
    if (alone) { context?.suspend().catch(() => {}); window.speechSynthesis?.cancel(); }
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

  window.ArchiveSound = { play, atmosphere, set, isOn: () => on, isMuted: own => muted || (alone && !own), setMuted, solo };
})();
