// The noise of TEGENSLAG: announcer, effects and background music. On by default, and
// apart from the interface sounds. Everything sits in one file, assets/sounds/tegenslag.mp3:
// this table says where each piece starts and how long it lasts, in seconds.
const SHEET = {
  ready: [0.0, 1.431], fight: [1.581, 1.548], first: [3.279, 2.058], double: [5.487, 1.963], triple: [7.6, 2.051], quad: [9.801, 2.129], mega: [12.08, 2.047],
  ultra: [14.278, 2.097], monster: [16.524, 2.6], godlike: [19.275, 2.325], denied: [21.749, 1.783], headshot: [23.682, 1.991], humiliation: [25.823, 2.189], rekt: [28.162, 1.532],
  easy: [29.844, 1.461], boom: [31.455, 2.968], mama: [34.573, 1.746], cry: [36.469, 2.019], oof: [38.638, 1.294], skill: [40.082, 1.691], grandma: [41.923, 2.39],
  awake: [44.463, 1.799], embarrassing: [46.412, 2.067], combo: [48.63, 1.619], insane: [50.398, 2.018], room: [52.566, 2.357], match: [55.073, 2.064], levelup: [57.286, 1.72],
  life: [59.156, 1.936], victory: [61.242, 2.003], flawless: [63.395, 3.975], defeat: [67.52, 2.023], gameover: [69.694, 2.325], record: [72.169, 2.034], sabotage: [74.353, 2.007],
  mash: [76.51, 2.127], strong: [78.786, 2.106], weak: [81.042, 1.492], drugs: [82.684, 2.22], fx_horn: [85.054, 1.545], fx_trombone: [86.749, 2.25], fx_boom: [89.149, 1.7],
  fx_scratch: [90.999, 0.57], fx_coo: [91.719, 1.03], fx_warp: [92.899, 2.3], fx_crit: [95.349, 0.667], fx_pick: [96.166, 0.201]
};
// "Beneath the Mask", from the site's own library. A game may bring another song from it.
const SONG = "mEpsyvKCV3k";
const SONG_VOLUME = .34;

const app = () => window.ArchiveApp;
const read = key => { try { return localStorage.getItem(key) !== "off"; } catch { return true; } };
const write = (key, value) => { try { localStorage.setItem(key, value ? "on" : "off"); } catch { /* private window */ } };
let soundOn = read("ha-game-sound"), musicOn = read("ha-game-music");
// The button at the top right of the site goes over both switches.
const siteMuted = () => !!window.ArchiveSound?.isMuted();
let context = null, out = null, sheet = null, loading = null, speaking = null;

function load() {
  if (loading || !soundOn) return;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  context ||= new Context();
  if (!out) {
    // Several loud things at once must not crackle.
    out = context.createDynamicsCompressor();
    const gain = context.createGain();
    gain.gain.value = .6;
    out.connect(gain).connect(context.destination);
  }
  loading = fetch(new URL("../../assets/sounds/tegenslag.mp3?v=editie-21", import.meta.url))
    .then(answer => { if (!answer.ok) throw new Error(`HTTP ${answer.status}`); return answer.arrayBuffer(); })
    .then(data => context.decodeAudioData(data))
    .then(buffer => { sheet = buffer; })
    .catch(error => { loading = null; console.warn("Spelgeluid laden:", error); });
}
function start(name, { volume = 1, rate = 1, delay = 0 } = {}) {
  if (!soundOn || siteMuted() || !sheet || document.hidden || !SHEET[name]) return null;
  if (context.state === "suspended") context.resume().catch(() => {});
  const [from, length] = SHEET[name];
  const source = context.createBufferSource(), gain = context.createGain();
  source.buffer = sheet;
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  source.connect(gain).connect(out);
  source.start(context.currentTime + delay, from, length);
  return { gain, stop() { try { gain.gain.setTargetAtTime(0, context.currentTime, .02); source.stop(context.currentTime + .1); } catch { /* already over */ } } };
}

/* Music ------------------------------------------------------------------------------ */
// Everybody hears the same moment of the song: its place follows from the server clock.
// A list plays one song after the other, also in the same place for everybody. Next only skips for you.
let song = null, wanted = false, drift = 0, list = [[SONG, 0]], playing = "", ahead = 0, turn = 0, told = () => {};
function due() {
  const now = app().serverNow() / 1000 + ahead, whole = list.reduce((sum, [, length]) => sum + length, 0);
  let at = whole ? now % whole : now;
  for (const [name, length, from = 0] of list) { if (!length || at < length) return { name, at, from, left: length ? length - at : Infinity }; at -= length; }
  return { name: list[0][0], at: 0, from: list[0][2] || 0, left: list[0][1] };
}
// "music/1797-ab12-Hollow-Purple.mp3" is "Hollow Purple".
const titled = path => path.replace(/^.*\//, "").replace(/\.\w+$/, "").replace(/^\d{9,}-[0-9a-f]+-/, "").replace(/\[[\w-]{11}\]|-Lyrics$|-[\w-]{11}$(?<=[A-Z\d][\w-]*)|-Reload-|- Persona 3 Reload Original Soundtrack/g, m => (m.length === 12 && !/\d/.test(m) ? m : "")).replace(/-+/g, " ").replace(/\s+/g, " ").trim();
const place = () => { const { name, at, from } = due(); return name === playing && list.length > 1 ? Math.min(at + from, song.duration - .1) : at % song.duration; };
function align() {
  if (due().name !== playing) { roll(); return; }
  if (!song || !Number.isFinite(song.duration) || song.paused) return;
  const off = Math.abs(place() - song.currentTime);
  if (off > .4 && song.duration - off > .4) song.currentTime = place();
}
// How loud this game wants its music, and how far it sinks for a voice. Songs in a list say how loud they
// were made (their average, in decibels), so that a quiet one is not drowned by the next.
let base = SONG_VOLUME, dip = .12;
const level = () => { const mean = list.find(([name]) => name === playing)?.[3]; return base * (mean ? Math.max(.55, Math.min(1.8, 10 ** ((-11 - mean) / 20))) : 1); };
// A song that begins halfway comes up slowly.
let rising = 0;
// Somebody on the pitch talks: the music goes far down until he is done, quickly but without a jump.
let under = 1, sink = 1, sinking = 0;
function duck(yes) {
  sink = yes ? dip : 1; if (sinking) return;
  sinking = setInterval(() => { under += (sink - under) * (sink < under ? .4 : .09); if (Math.abs(sink - under) < .02) { under = sink; clearInterval(sinking); sinking = 0; } if (song) quiet(); }, 40);
}
function quiet() {
  const { at, from } = due(), part = from ? Math.min(1, .02 + at / 5) : 1;
  song.volume = Math.max(0, Math.min(1, level() * (speaking ? .45 : 1) * under * part * part));
  clearTimeout(rising); if (part < 1) rising = setTimeout(() => { if (song) quiet(); }, 80);
}
let missed = 0;
async function roll() {
  if (!wanted || !musicOn) return;
  const { name, left } = due();
  clearTimeout(turn);
  if (left < 1e6) turn = setTimeout(roll, left * 1000 + 60);
  if (!song || playing !== name) {
    const found = app()?.getSongs().find(item => item.path.includes(name)), before = playing;
    song?.pause();
    song = null;
    playing = name;
    // Somebody took it out of the library: on to the next one.
    if (!found) { if (list.length > 1 && before !== name && (missed += 1) < list.length) { ahead += left + .01; roll(); } else missed = 0; return; }
    missed = 0;
    song = new Audio(found.url);
    song.loop = list.length === 1;
    song.muted = siteMuted();
    song.addEventListener("loadedmetadata", align);
    song.addEventListener("playing", align);
    if (list.length > 1) told(titled(found.path));
  }
  quiet();
  // Browsers may refuse sound until something is pressed; then try once more.
  try { await song.play(); } catch { ["pointerdown", "keydown"].forEach(type => document.addEventListener(type, roll, { once: true })); }
  if (!wanted || !musicOn) song?.pause();
}

// Some browsers only let sound begin inside a click or a key press.
["pointerup", "keydown"].forEach(type => document.addEventListener(type, () => { if (wanted && context?.state === "suspended") context.resume().catch(() => {}); }));

window.addEventListener("archive:mute-changed", () => { if (siteMuted()) noise.hush(); if (song) song.muted = siteMuted(); });

export const noise = {
  // The stage opens: the site goes silent (it keeps running), the game takes over.
  // Football has no announcer and does not need the file with voices.
  // songs: part of a file name, or a list of [part of a file name, seconds, from which second, how loud it was made].
  open(songs = SONG, voices = true, onSong = () => {}, { volume = SONG_VOLUME, sunk = .12 } = {}) { base = volume; dip = sunk; list = typeof songs === "string" ? [[songs, 0]] : songs; told = onSong; ahead = 0; if (voices) load(); app()?.setGameAudio?.(true); wanted = true; roll(); clearInterval(drift); drift = setInterval(align, 8000); },
  setLevel(volume) { base = volume; if (song) quiet(); },
  next() { if (list.length < 2) return; ahead += due().left + .01; if (musicOn) roll(); else noise.setMusic(true); },
  close() { wanted = false; duck(false); clearTimeout(turn); playing = ""; noise.stand(0); clearInterval(drift); song?.pause(); noise.hush(); app()?.setGameAudio?.(false); },
  // Sounds from the file; anything else is made on the spot by js/sound.js.
  play(name, options) {
    if (!soundOn) return;
    if (SHEET[`fx_${name}`]) { if (start(`fx_${name}`, options)) return; }
    window.ArchiveSound?.play(name, { ...options, force: true });
  },
  stand(level) { window.ArchiveSound?.atmosphere?.(soundOn ? level * (.4 + under * .6) : 0); },
  duck,
  // One voice at a time. Returns how long the line takes, also without sound.
  speak(name) {
    noise.hush();
    const line = start(name, { volume: 1.15 });
    if (line) {
      speaking = line;
      if (song) quiet();
      setTimeout(() => { if (speaking === line) { speaking = null; if (song) quiet(); } }, SHEET[name][1] * 1000);
    }
    return SHEET[name]?.[1] || 1;
  },
  hush() { speaking?.stop(); speaking = null; if (song) quiet(); },
  // Turning something on in the game while the site is silent lifts that silence.
  isOn: () => soundOn && !siteMuted(),
  setOn(value) { if (value) window.ArchiveSound?.setMuted(false); soundOn = value; write("ha-game-sound", value); if (value) load(); else noise.hush(); },
  isMusicOn: () => musicOn && !siteMuted(),
  setMusic(value) { if (value) window.ArchiveSound?.setMuted(false); musicOn = value; write("ha-game-music", value); if (value) roll(); else song?.pause(); }
};
