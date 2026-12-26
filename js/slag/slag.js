// SLAGWERK: play along with any song from the library. js/slag/baan.js makes the notes, regels.js keeps
// the score, podium.js draws; here is everything around it: choosing, sound, keys, pause and the result.
import { chart, atSpeed, secondOf, LEVELS } from "./baan.js?v=editie-32";
import { createRun, STARS, PERFECT } from "./regels.js?v=editie-32";
import { createStage } from "./podium.js?v=editie-32";
import { CIJFERS } from "./cijfers.js?v=editie-32";
import { library } from "../kist/dans.js?v=editie-32";
import { DANCE } from "../games/lijf.js?v=editie-32";

const english = () => window.ArchiveI18n?.getLanguage() === "en", T = (nl, en) => (english() ? en : nl), $ = id => document.getElementById(id), app = () => window.ArchiveApp;
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const number = value => Math.round(Number(value) || 0).toLocaleString(english() ? "en-GB" : "nl-NL"), one = value => Number(value).toFixed(1).replace(".", english() ? "." : ","), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = list => list[Math.floor(Math.random() * list.length)];
const NAMES = () => [T("Makkelijk", "Easy"), T("Normaal", "Normal"), T("Moeilijk", "Hard"), "Expert", T("Meester", "Master")];
const PARTS = () => [T("Alles", "Everything"), T("Zang", "Vocals"), "Drums", T("Bas", "Bass"), "Lead"], SR = 44100;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), finger = window.matchMedia("(pointer: coarse)");

/* What is kept in this browser -------------------------------------------------------------------------- */
const SAVED = "ha-slagwerk", STANDARD = { keys: { 4: ["KeyQ", "KeyW", "KeyO", "KeyP"], 5: ["KeyQ", "KeyW", "KeyE", "KeyO", "KeyP"] }, track: 1, tempo: 1, part: 0, offset: 0, taps: true, level: 1, song: "", ratings: {}, best: {} };
const keep = (() => { try { const data = JSON.parse(localStorage.getItem(SAVED)) || {}, keys = [4, 5].every(n => Array.isArray(data.keys?.[n]) && data.keys[n].length === n) ? data.keys : structuredClone(STANDARD.keys); const nested = Object.fromEntries(Object.entries(data.ratings || {}).filter(([, v]) => Array.isArray(v?.[0]))), best = Object.fromEntries(Object.entries(data.best || {}).map(([path, all]) => [path, Object.fromEntries(Object.entries(all).map(([key, v]) => [key.includes("-") ? key : `0-${key}`, v]))])); return { ...structuredClone(STANDARD), ...data, keys, ratings: nested, best, level: clamp(data.level | 0, 0, 4), part: clamp(data.part | 0, 0, 4), tempo: clamp(Number(data.tempo) || 1, .5, 2), track: clamp(Number(data.track) || (data.speed ? Math.round(20 / (1.62 - clamp(data.speed, 1, 10) * .124)) / 20 : 1), .5, 3) }; } catch { return structuredClone(STANDARD); } })();
if (!localStorage.getItem(SAVED)) keep.level = 1;
const store = () => { try { localStorage.setItem(SAVED, JSON.stringify(keep)); } catch { /* private window */ } };
const letter = code => ({ Space: T("Spatie", "Space"), ArrowLeft: "◀", ArrowRight: "▶", ArrowUp: "▲", ArrowDown: "▼", Semicolon: ";", Comma: ",", Period: ".", Slash: "/", Quote: "'", BracketLeft: "[", BracketRight: "]", ShiftLeft: "Shift", ShiftRight: "Shift", Enter: "Enter" }[code] || layout?.get(code)?.toUpperCase() || code.replace(/^(Key|Digit|Numpad)/, ""));
let layout = null; navigator.keyboard?.getLayoutMap?.().then(map => { layout = map; }, () => {});

/* The room it happens in ----------------------------------------------------------------------------------- */
const box = el("div", "sl-stage hidden"); box.id = "sl-stage"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Slagwerk"); document.body.append(box);
let open = false, screen = "", back2 = null, stage = null, doll = null, frame = 0, last = 0, returnTo = null, wake = null;
box.innerHTML = `<canvas id="sl-back" aria-hidden="true"></canvas><div class="sl-man" aria-hidden="true"><canvas id="sl-doll"></canvas><b id="sl-says" class="hidden"></b></div><canvas id="sl-road"></canvas>
  <div class="sl-hud" aria-hidden="true"><div class="sl-score"><b id="sl-points">0</b><div class="sl-line"><i id="sl-share"></i>${STARS.slice(0, 5).map(at => `<u style="left:${at / STARS[4] * 100}%"></u>`).join("")}</div></div><div class="sl-run"><b id="sl-times">×1</b><span id="sl-streak"></span><div class="sl-ten"><i id="sl-ten"></i></div></div></div>
  <div id="sl-extra" class="sl-extra" aria-hidden="true"><b>×2</b></div><button id="sl-pause" class="sl-pause" type="button"></button><div class="sl-time" aria-hidden="true"><i id="sl-time"></i><b id="sl-clock"></b></div>
  <div id="sl-menu" class="sl-menu"></div><p id="sl-tell" class="sl-tell" role="status"></p>`;
const road = $("sl-road"), menu = $("sl-menu");
let telling = 0; function tell(text, long = 2600) { $("sl-tell").textContent = text; $("sl-tell").classList.add("is-on"); clearTimeout(telling); telling = setTimeout(() => $("sl-tell").classList.remove("is-on"), long); }

/* Sound: one clock for what you hear, what you see and when you press ---------------------------------------- */
let ctx = null, out = null, tone = null, music = null, startAt = 0, line = null;
function audio() {
  if (!ctx) { const Sound = window.AudioContext || window.webkitAudioContext; try { ctx = new Sound({ latencyHint: "interactive", sampleRate: SR }); } catch { ctx = new Sound({ latencyHint: "interactive" }); } tone = ctx.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 20000; tone.Q.value = .4; out = ctx.createGain(); tone.connect(out); out.connect(ctx.destination); quiet(); }
  return ctx;
}
function quiet() { if (out) out.gain.value = window.ArchiveSound?.isMuted(true) ? 0 : .85; }
window.addEventListener("archive:mute-changed", quiet);
// Which moment of the sound card is in your ears at this moment of the page clock.
function heardAt(ms) {
  const stamp = ctx.getOutputTimestamp?.(), good = stamp && stamp.performanceTime > 0 && stamp.contextTime > 0 && performance.now() - stamp.performanceTime < 400;
  const now = good ? stamp.contextTime - stamp.performanceTime / 1000 : ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || .02) - performance.now() / 1000;
  if (line === null || Math.abs(now - line) > .04) line = now; else line += (now - line) * .06;
  return line + ms / 1000;
}
// During a break the clock stands still, whatever the sound card says meanwhile.
let frozen = null; const place = ms => frozen ?? heardAt(ms) - startAt - keep.offset / 1000;
function start(buffer, { at = 0, wait = 0, loud = 1, fade = .02 } = {}) {
  silence(.05); const source = ctx.createBufferSource(), gain = ctx.createGain(); source.buffer = buffer; source.connect(gain); gain.connect(tone); const from = ctx.currentTime + wait + .06; gain.gain.setValueAtTime(0, from); gain.gain.linearRampToValueAtTime(loud, from + fade); source.start(from, at); startAt = from - at; line = null; music = { source, gain, buffer }; return music;
}
function silence(fade = .25) { if (!music) return; const { source, gain, nodes } = music; music = null; gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); for (const node of nodes || [source]) try { node.stop(ctx.currentTime + fade + .05); } catch { /* never started */ } }
// The part you play and the rest, each on its own knob, at any tempo; faster is also higher. The worker makes it piece by piece.
let flows = 0;
function flow({ at = 0, wait = 0, own = 1, rest = 1, fade = .02 } = {}) {
  silence(.05); const gain = ctx.createGain(), mineNow = ctx.createGain(), back = ctx.createGain(); gain.gain.value = 0; mineNow.gain.value = own; back.gain.value = rest; mineNow.connect(gain); back.connect(gain); gain.connect(tone);
  const now = music = { id: flows += 1, gain, own: mineNow, back, loud: own, nodes: new Set(), first: null, wait, at, fade, laid: 0, over: false, asked: true, tempo };
  worker.postMessage({ job: "play", id: now.id, part, speed: tempo, from: Math.round(at * SR), length: SR * 2 }); return new Promise(done => { now.begun = done; });
}
function arrived({ id, sound, over }) {
  const now = music; if (now?.id !== id) return; if (now.first === null) { now.first = Math.round((ctx.currentTime + now.wait + .08) * SR) / SR; startAt = now.first - now.at / now.tempo; line = null; now.gain.gain.setValueAtTime(0, now.first); now.gain.gain.linearRampToValueAtTime(1, now.first + now.fade); now.begun(); }
  const from = now.first + now.laid / SR; [[now.own, 0], [now.back, 2]].forEach(([to, c]) => { const buffer = ctx.createBuffer(2, sound[c].length, SR), node = ctx.createBufferSource(); buffer.copyToChannel(sound[c], 0); buffer.copyToChannel(sound[c + 1], 1); node.buffer = buffer; node.connect(to); node.start(Math.max(from, ctx.currentTime)); now.nodes.add(node); node.onended = () => now.nodes.delete(node); });
  now.laid += sound[0].length; now.over = over; now.asked = false; feed();
}
function feed() { if (music?.own && !music.over && !music.asked && music.first + music.laid / SR - ctx.currentTime < 9) { music.asked = true; worker.postMessage({ job: "more", id: music.id, length: SR * 3 }); } }
// Miss a note and your part drops out of the song, until you hit one again.
function heardPart(on) { if (!music?.own || music.on === on) return; music.on = on; music.own.gain.cancelScheduledValues(ctx.currentTime); music.own.gain.setTargetAtTime(on ? music.loud : 0, ctx.currentTime, on ? .006 : .02); }
// Small sounds of its own: a tick for a hit, a dull knock for a miss.
function knock(kind) {
  if (!ctx || !keep.taps) return; const t = ctx.currentTime, wave = ctx.createOscillator(), gain = ctx.createGain(), [type, from, to, loud, long] = { hit: ["triangle", 1900, 900, .07, .035], good: ["triangle", 1300, 700, .06, .035], miss: ["sawtooth", 150, 60, .1, .11], empty: ["square", 110, 70, .05, .06], gold: ["triangle", 1300, 2600, .12, .22], extra: ["sawtooth", 200, 1600, .13, .5], tick: ["square", 1500, 1500, .12, .04], tock: ["square", 1000, 1000, .1, .04] }[kind];
  wave.type = type; wave.frequency.setValueAtTime(from, t); wave.frequency.exponentialRampToValueAtTime(to, t + long); gain.gain.setValueAtTime(loud, t); gain.gain.exponentialRampToValueAtTime(.0008, t + long); wave.connect(gain); gain.connect(out); wave.start(t); wave.stop(t + long + .02);
}
// Without parts the song goes dull for a moment instead.
function dull() { if (music?.own) { heardPart(false); return; } if (!tone) return; const t = ctx.currentTime; tone.frequency.cancelScheduledValues(t); tone.frequency.setValueAtTime(900, t); tone.frequency.setTargetAtTime(20000, t + .12, .09); }

/* Songs ------------------------------------------------------------------------------------------------------- */
let songs = [], song = null, level = keep.level, part = keep.part, tempo = keep.tempo, loading = null, ready = null, worker = null, words = "", mine = {}, board = null, sort = "best";
const fileOf = path => path.replace(/^music\//, ""), rated = item => CIJFERS[fileOf(item.path)] || keep.ratings[item.path] || null;
const ratingsOf = (item, p = part) => rated(item)?.[p] || null, slot = (l = level, p = part) => `${p}-${l}`, bestOf = (item, l = level, p = part) => mine[item.path]?.[slot(l, p)] || keep.best[item.path]?.[slot(l, p)] || null;
// What it is at the tempo you chose: only to be known once the song is here.
let known = null; const nowRatings = () => { const heard = ready?.heards?.[part]; if (Math.abs(tempo - 1) < .001 || !heard) return ratingsOf(song) || (heard ? ready.ratings[part] : null); if (known?.heard !== heard || known.tempo !== tempo) known = { heard, tempo, list: LEVELS.map((_, l) => atSpeed(chart(heard, l), tempo).rating) }; return known.list; };
const playable = () => !!ready?.heards?.[part] && (ready.split || ready.plain);
// What Demucs found in this very file (tools/delen.py), if there is anything: named after the file itself.
let shareList = null;
async function sharesOf(data) {
  try {
    const { GITHUB_OWNER: owner, GITHUB_REPO: repo, GITHUB_BRANCH: branch } = window.ARCHIVE_CONFIG, base = `https://raw.githubusercontent.com/${owner}/${repo}/${branch || "main"}/_delen/`, soon = AbortSignal.timeout(8000);
    const name = [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].slice(0, 8).map(v => v.toString(16).padStart(2, "0")).join("");
    shareList ||= await fetch(base + "lijst.json", { signal: soon }).then(answer => (answer.ok ? answer.json() : null)); if (!shareList?.includes(name)) return null;
    const answer = await fetch(`${base}${name}.gz`, { signal: soon }); return answer.ok ? await answer.arrayBuffer() : null;
  } catch { return null; }
}
// Fetch, decode, listen, take apart. The worker holds one song at a time and starts anew with every other.
async function prepare(item) {
  const stop = new AbortController(); loading = { item, stop, part: 0, step: "load" }; worker?.terminate(); worker = null;
  const mineNow = loading, answer = await fetch(item.url, { signal: stop.signal }); if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  const size = Number(answer.headers.get("content-length")) || 0, reader = answer.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (size) { mineNow.part = got / size; progress(); } }
  const data = new Uint8Array(got); let at = 0; for (const piece of parts) { data.set(piece, at); at += piece.length; }
  mineNow.step = "listen"; progress(); const shares = await sharesOf(data); if (loading !== mineNow) return null; const buffer = await audio().decodeAudioData(data.buffer); if (loading !== mineNow) return null;
  const small = new OfflineAudioContext(1, Math.max(1, Math.ceil(buffer.duration * 11025)), 11025), source = small.createBufferSource(); source.buffer = buffer; source.connect(small.destination); source.start(); const mono = (await small.startRendering()).getChannelData(0).slice(); if (loading !== mineNow) return null;
  const found = { item, buffer, heards: [], ratings: [], split: false, plain: false }, able = ctx.sampleRate === SR && buffer.duration < 900;
  try {
    await new Promise((done, failed) => {
      const own = worker = new Worker(new URL("./werker.js?v=editie-32", import.meta.url), { type: "module" });
      own.onerror = event => { if (worker === own) worker = null; failed(new Error(event.message || "worker")); };
      own.onmessage = ({ data: said }) => {
        if (worker !== own) return; if (said.kind === "sound") { arrived(said); return; } if (said.kind === "error") { console.warn("Slagwerk, werker:", said.error); found.plain = true; failed(new Error(said.error)); if (ready === found) paintSong(); return; }
        if (said.kind === "heard") { found.heards[0] = said.heard; found.ratings[0] = said.ratings; found.plain = !able; done(); }
        if (said.kind === "apart") { found.split = true; found.clean = said.clean; if (ready === found) { paintSong(); if (screen === "pick" && !part && tempo !== 1) taste(); } }
        if (said.kind === "part") { found.heards[said.part] = said.heard; found.ratings[said.part] = said.ratings || 0; if (said.part === 4 && !CIJFERS[fileOf(item.path)]) { keep.ratings[item.path] = found.ratings; store(); } if (ready === found && screen === "pick") { paintSong(); if (said.part === part) taste(); } }
      };
      const left = able ? buffer.getChannelData(0).slice() : null, right = able ? buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1)).slice() : null; own.postMessage({ job: "song", mono, left, right, shares }, able ? [left.buffer, right.buffer] : []);
    });
  } catch (error) { console.warn("Slagwerk, werker:", error); const { hear, chart: lay } = await import("./baan.js?v=editie-32"), heard = hear(mono); found.heards[0] = heard; found.ratings[0] = heard && LEVELS.map((_, l) => lay(heard, l).rating); found.plain = true; }
  return found;
}
async function choose(item) {
  if (!item || (song?.path === item.path && (ready || loading))) return;
  loading?.stop.abort(); loading = null; ready = null; song = item; keep.song = item.path; store(); silence(); paintSong(); mark(); loadBoard();
  try {
    const found = await prepare(item); if (!found || song !== item) return; loading = null; ready = found; paintSong(); mark(); const row = [...$("sl-list")?.querySelectorAll(".sl-song") || []].find(node => node.dataset.path === item.path), heavy = (ratingsOf(item) || found.ratings[part])?.[level]; if (row && heavy) row.querySelector("b").textContent = one(heavy);
    if (found.heards[0] && open && screen === "pick") taste();
  } catch (error) { if (error.name === "AbortError" || song !== item) return; console.warn("Slagwerk:", error); loading = null; ready = { failed: true }; paintSong(); }
}
// A taste of the wildest part while you choose: of your own part when you picked one.
let grid = null; const gridOf = speed => ready.heards[0].marks.map(([b, t]) => [b, t / speed]);
function taste() {
  if (!ready?.heards?.[0] || !open || screen !== "pick") return; const { heards: [heard], buffer } = ready, wild = [...heard.mood].map(Number), most = wild.length ? wild.indexOf(Math.max(...wild)) : 0, at = clamp(secondOf(heard.marks, most * 16), 0, Math.max(0, buffer.duration - 20)); ctx.resume();
  if (ready.split && (part || tempo !== 1)) { grid = gridOf(tempo); flow({ at, own: part ? .75 : .55, rest: part ? .16 : .55, fade: .5 }); } else { grid = gridOf(1); start(buffer, { at, loud: .55, fade: .8 }); }
}

/* Playing -------------------------------------------------------------------------------------------------------- */
let run = null, notes = null, beatLong = () => .5, pressed = [], down = new Set(), touches = new Map(), paused = 0, breaks = 0, ending = 0, token = null, moods = null, moodAt = -9, shown = {}, demo = null;
const ahead = () => [2.2, 1.9, 1.55, 1.3, 1.15][level] / keep.track;
async function play() {
  if (!playable()) return; silence(.1); const heard = ready.heards[part], speed = ready.plain ? 1 : tempo; notes = atSpeed(chart(heard, level), speed); if (!notes.notes.length) { tell(T("Hier zit niets in om te spelen.", "There is nothing in here to play.")); return; }
  grid = gridOf(speed); beatLong = t => { let i = 1; while (i < grid.length - 1 && grid[i][1] < t) i += 1; return clamp((grid[i][1] - grid[i - 1][1]) / (grid[i][0] - grid[i - 1][0]), .1, 2.5); };
  run = createRun(notes, { level, beatLong, say: happened }); run.tempo = speed; run.part = part; pressed = Array(notes.lanes).fill(false); down.clear(); touches.clear(); paused = ending = 0; breaks += 1; frozen = -3; shown = {}; moodAt = -9; stage.clear(); tone.frequency.cancelScheduledValues(0); tone.frequency.value = 20000;
  const mineNow = run; go("play"); ctx.resume(); stage.word(any(T(["PERSEN DRAAIEN", "NACHTEDITIE", "SLA TOE"], ["ROLL THE PRESSES", "NIGHT EDITION", "HIT IT"])), { fast: .6, big: 1 });
  if (ready.plain) start(ready.buffer, { wait: 2.4 }); else await flow({ wait: 2.2, own: part ? 1.1 : 1, rest: part ? .82 : 1 }); if (run !== mineNow) return; if (!paused) frozen = null;
  begin(); navigator.wakeLock?.request("screen").then(lock => { if (screen === "play") wake = lock; else lock.release(); }, () => {});
}
const markers = (from, until) => { const marks = grid, out2 = []; let b = Math.ceil((from - marks[0][1]) / beatLong(from) + marks[0][0] - 2); for (let n = 0; n < 40; n += 1, b += 1) { const at = secondOf(marks, b); if (at < from - .02) continue; if (at > until) break; out2.push([at, ((b % 4) + 4) % 4 === 0]); } return out2; };
const beatOf = t => { const marks = grid; let i = 1; while (i < marks.length - 1 && marks[i][1] < t) i += 1; const [a, from] = marks[i - 1], [b, to] = marks[i]; return a + (t - from) * (b - a) / (to - from); };
function happened(kind, info = {}) {
  if (kind === "perfect" || kind === "good" || kind === "lift") { const gold = info.note.gold !== undefined && !info.note.dull; stage.hit(info.lane, info.perfect, gold); heardPart(true); knock(info.perfect ? "hit" : "good"); if (info.perfect) stage.word(T("PERFECT", "PERFECT"), { lane: info.lane, color: "#ffd21f", fast: 3.4 }); else stage.word(info.off < 0 ? T("VROEG", "EARLY") : T("LAAT", "LATE"), { lane: info.lane, fast: 3 }); }
  else if (kind === "miss" || kind === "early" || kind === "late" || kind === "quiet") { if (kind !== "quiet") stage.word(kind === "early" ? T("TE VROEG LOS", "LET GO EARLY") : kind === "late" ? T("LOSLATEN!", "LET GO!") : T("MIS", "MISS"), { lane: info.lane, color: "#e5000f", fast: 2.6 }); dull(); if (info.was >= 20) { stage.word(any(T(["GEWIST", "UIT DE MAAT", "O NEE", "AU"], ["OFF BEAT", "OH NO", "OUCH", "GONE"])), { color: "#e5000f" }); stage.bump(1); knock("miss"); } }
  else if (kind === "empty") { stage.word("×", { lane: info.lane, color: "#e5000f", fast: 4 }); knock("empty"); if (info.was >= 20) { stage.word(T("DAAR ZAT NIKS", "NOTHING THERE"), { color: "#e5000f" }); stage.bump(.6); } }
  else if (kind === "dropped") { heardPart(false); stage.word(T("LOSGELATEN", "DROPPED"), { lane: info.lane, fast: 2.6 }); }
  else if (kind === "spoiled") notes.notes.forEach(note => { if (note.gold === info.gold) note.dull = true; });
  else if (kind === "times") stage.word(`×${info.times}`, { color: "#fff", big: .9, fast: 2.2 });
  else if (kind === "streak") { stage.word(`${info.streak} ${T("OP RIJ", "IN A ROW")}`, { color: "#ffd21f", fast: 1.5 }); stage.blink(.8); }
  else if (kind === "extra") { knock(info.longer ? "gold" : "extra"); stage.blink(info.longer ? .7 : 1.3); if (!info.longer) { stage.word(T("DUBBELE PUNTEN", "DOUBLE POINTS"), { color: "#ffd21f", fast: .9 }); stage.bump(.8); } }
}
function press(lane, ms) { if (screen !== "play" || paused || pressed[lane]) return; pressed[lane] = true; run.press(lane, place(ms)); }
function release(lane, ms) { if (screen !== "play" || !pressed[lane]) return; pressed[lane] = false; if (!paused) run.release(lane, place(ms)); }
function pause() { if (screen !== "play" || paused === 1) return; if (!paused) frozen = place(performance.now()); paused = 1; breaks += 1; ctx.suspend(); doll?.run(false); paintPause(); }
async function resume() {
  if (paused !== 1) return; paused = 2; const own = breaks += 1; menu.replaceChildren(); box.dataset.menu = "";
  for (const n of [3, 2, 1]) { stage.word(String(n), { fast: 1.5, big: 1.5 }); await new Promise(done => setTimeout(done, 600)); if (own !== breaks || screen !== "play") return; }
  await ctx.resume(); if (own !== breaks) return; line = null; frozen = null; paused = 0; doll?.run(true); const now = performance.now(); pressed.forEach((on, lane) => { const key = keep.keys[notes.lanes][lane]; if (on && !down.has(key) && ![...touches.values()].includes(lane)) release(lane, now); });
}
function hud(t) {
  const set = (id, value, how) => { if (shown[id] !== value) { shown[id] = value; how($(id), value); } }, text = (node, value) => { node.textContent = value; }, wide = (node, value) => { node.style.transform = `scaleX(${value})`; };
  set("sl-points", number(run.points() * Math.max(1, run.tempo)), text); set("sl-share", +clamp(run.share / STARS[4], 0, 1).toFixed(3), wide); set("sl-times", `×${run.times * (run.extra > 0 ? 2 : 1)}`, text); set("sl-streak", run.streak > 4 ? `${run.streak} ${T("op rij", "in a row")}` : "", text); set("sl-ten", run.streak >= 30 ? 1 : run.streak % 10 / 10, wide); const long = ready.buffer.duration / run.tempo, rest = Math.ceil(clamp(long - t, 0, long)); set("sl-time", +clamp(t / long, 0, 1).toFixed(3), wide); set("sl-clock", T(`nog ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`, `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")} left`), text);
  if (shown.stars !== run.stars) { if (shown.stars !== undefined && run.stars > shown.stars && run.stars < 6) stage.word("★".repeat(run.stars), { color: "#ffd21f", fast: 1.4 }); shown.stars = run.stars; box.dataset.stars = run.stars; }
  set("sl-extra", run.extra > 0, (node, on) => node.classList.toggle("is-on", on));
  if (run.extra > 0) $("sl-extra").style.setProperty("--left", clamp(run.extra / (32 * beatLong(t)), 0, 1).toFixed(3));
}
// What the one on stage does with it.
const lead = () => {
  if (screen === "pick" || !grid || !music) return grid && music ? { dance: DANCE.step, beat: 0, luck: 0 } : null;
  const t = place(performance.now()), beat = beatOf(t); if (song.odd || calm.matches || beat < 0) return { dance: DANCE.step, beat: Math.max(0, beat), luck: 0 };
  if (screen !== "play" || !run) return { dance: DANCE.step, beat, luck: 0 };
  if (beat - moodAt >= 16 || (moods === "bad") !== (run.crowd < .2)) { moodAt = Math.floor(beat / 8) * 8; const bad = run.crowd < .2; moods = bad ? "bad" : "good"; lead.now = bad ? DANCE.fit : any(run.streak >= 40 || run.extra > 0 ? [DANCE.spin, DANCE.roof, DANCE.kick] : run.streak >= 15 ? [DANCE.roof, DANCE.kick, DANCE.wave] : [DANCE.step, DANCE.wave]); lead.luck = 1 + Math.random() * 40; }
  return { dance: lead.now, beat: beat - moodAt + 8, luck: lead.luck, foam: moods === "bad", jolt: moods === "bad" ? .5 : 0 };
};
function tick(ms) {
  frame = requestAnimationFrame(tick); const seconds = clamp((ms - last) / 1000, 0, .1); last = ms; feed();
  if (screen !== "play") { const t = music && grid ? place(performance.now()) : 0; stage.still({ beat: t > 0 ? beatOf(t) : ms / 700, crowd: screen === "done" && run ? run.crowd : .5, playing: t > 0 }, seconds); }
  if (screen === "play") {
    const t = place(performance.now());
    if (!paused) { if (demo) demo(t); run.update(t, seconds); hud(t); }
    stage.draw({ t, beat: beatOf(t), notes: notes.notes, ahead: ahead(), lanes: notes.lanes, crowd: run.crowd, extra: run.extra, pressed, labels: finger.matches ? null : keep.keys[notes.lanes].map(letter), playing: !paused && t > 0, marks: markers }, paused === 1 ? 0 : seconds);
    if (!paused && run.crowd <= 0 && !song.odd && doll?.gory() && !doll.raided && !calm.matches && !shown.raid) { shown.raid = true; doll.raid(); tell(T("De zaal is er klaar mee.", "The crowd has had enough."), 3000); }
    const after = notes.notes.at(-1), over = Math.max(after.t, after.end || 0) + 1.6; if (!ending && (t > over || t > ready.buffer.duration / run.tempo + .4)) { ending = 1; finish(); }
  }
}

/* The result ------------------------------------------------------------------------------------------------------ */
async function begin() { token = null; if (!app()?.getUser() || run.tempo < 1) return; const mark2 = token = { id: null }; try { const { data, error } = await app().supabase.rpc("slag_start", { p_song: song.path, p_level: level, p_part: part, p_speed: run.tempo }); if (error) throw error; if (token === mark2) mark2.id = data?.run || null; } catch (error) { console.warn("Slagwerk, start:", error); } }
async function finish() {
  const at = { path: song.path, level, part }, was = bestOf(song), result = { tempo: run.tempo, score: Math.round(run.points() * Math.max(1, run.tempo)), stars: run.stars, exact: Math.floor(run.exact * 1000) / 10, perfect: run.perfect, good: run.good, miss: run.miss, streak: run.best, total: run.total, late: run.offs.length > 20 ? [...run.offs].sort((a, b) => a - b)[run.offs.length >> 1] * 1000 : 0 };
  silence(2.2); wake?.release().catch(() => {}); wake = null; const counts = result.tempo >= 1, better = counts && (!was || result.score > was.score); if (better) { (keep.best[at.path] ||= {})[slot()] = { score: result.score, stars: result.stars, exact: result.exact }; store(); }
  go("done"); paintDone(result, was, better); if (doll) { if (result.stars >= 4) doll.dress(outfit, true); else if (!result.stars && !song.odd && doll.gory() && !calm.matches) doll.raid(); }
  if (!token?.id) return; const id = token.id; token = null;
  try { const { data, error } = await app().supabase.rpc("slag_finish", { p_run: id, p_score: result.score, p_stars: result.stars, p_perfect: result.perfect, p_good: result.good, p_miss: result.miss, p_streak: result.streak }); if (error || data?.error) throw error || new Error(data.error); if (better) (mine[at.path] ||= {})[slot(at.level, at.part)] = { score: Math.max(data.best, result.score), stars: data.stars }; if (song?.path === at.path && level === at.level && part === at.part) { await loadBoard(); const node = $("sl-place"); if (node && data.place) node.textContent = T(`Plek ${data.place} op dit nummer`, `Number ${data.place} on this song`); } }
  catch (error) { console.warn("Slagwerk, uitslag:", error); const node = $("sl-place"); if (node) node.textContent = T("Niet op de ranglijst gezet: geen verbinding.", "Not on the leaderboard: no connection."); }
}
async function loadBoard() {
  board = null; paintBoard(); if (!song || !app()?.getUser()) return; const path = song.path, at = level, own = part;
  try { const { data, error } = await app().supabase.rpc("slag_board", { p_song: path, p_level: at, p_part: own }); if (error) throw error; if (song?.path === path && level === at && part === own) { board = data?.top || []; board.mine = data?.mine; paintBoard(); } } catch (error) { console.warn("Slagwerk, ranglijst:", error); if (song?.path === path) { board = "failed"; paintBoard(); } }
}
let stars = null; async function loadMine() { if (!app()?.getUser()) return; try { const { data, error } = await app().supabase.rpc("slag_home"); if (error) throw error; mine = data?.mine || {}; stars = data?.top || []; if (open && screen === "pick") { paintList(); paintSong(); paintBoard(); } } catch (error) { console.warn("Slagwerk, sterren:", error); } }

/* Screens ---------------------------------------------------------------------------------------------------------- */
const button = (text, className, act) => { const node = Object.assign(el("button", className, text), { type: "button" }); node.addEventListener("click", act); return node; };
const starry = n => { const node = el("span", `sl-stars${n > 5 ? " is-gold" : ""}`, "★".repeat(Math.min(5, n)) + "☆".repeat(5 - Math.min(5, n))); node.setAttribute("role", "img"); node.setAttribute("aria-label", n > 5 ? T("5 gouden sterren", "5 gold stars") : T(`${n} van 5 sterren`, `${n} of 5 stars`)); return node; };
function go(next) { screen = next; doll?.run(next === "play" || next === "done"); box.dataset.screen = next; box.dataset.menu = next === "play" ? "" : next; if (next === "play") { menu.replaceChildren(); document.activeElement?.blur(); } $("sl-pause").textContent = "II"; $("sl-pause").setAttribute("aria-label", T("Pauze", "Pause")); }
function paintPick() {
  go("pick"); const left = el("div", "sl-left"), right = el("div", "sl-right"), title = el("h2", "sl-title", "Slagwerk"), find = Object.assign(el("input", "sl-find"), { id: "sl-find", type: "search", placeholder: T("Zoek een nummer", "Find a song"), value: words, autocomplete: "off" }); find.setAttribute("aria-label", find.placeholder);
  find.addEventListener("input", () => { words = find.value; paintList(); }); const how = el("select", "sl-sort"); how.setAttribute("aria-label", T("Volgorde", "Order")); for (const [id, text] of [["best", T("Aanraders eerst", "Best first")], ["easy", T("Licht naar zwaar", "Light to heavy")], ["hard", T("Zwaar naar licht", "Heavy to light")], ["stars", T("Meeste sterren", "Most stars")]]) how.append(Object.assign(el("option", "", text), { value: id, selected: id === sort })); how.addEventListener("change", () => { sort = how.value; paintList(); });
  const row = el("div", "sl-row"); row.append(find, how, button("?", "sl-dice", () => { const list = songs.filter(item => !item.odd); choose(any(list)).then(() => mark(true)); mark(true); })); row.lastChild.setAttribute("aria-label", T("Verras me", "Surprise me")); row.lastChild.title = T("Verras me", "Surprise me");
  const list = el("ul", "sl-list"); list.id = "sl-list"; left.append(title, row, list); const card = el("div", "sl-card"); card.id = "sl-card"; const top = el("div", "sl-board"); top.id = "sl-board"; right.append(card, top); menu.replaceChildren(button(T("Terug", "Back"), "sl-leave", close), left, right); paintList(); paintSong(); paintBoard();
}
const plain = text => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function paintList() {
  const node = $("sl-list"); if (!node) return; const ask = plain(words).split(" ").filter(Boolean), found = songs.filter(item => { const name = plain(item.title); return ask.every(word => name.includes(word)); });
  const heavy = item => ratingsOf(item)?.[level] || 0; if (sort === "easy") found.sort((a, b) => (heavy(a) || 99) - (heavy(b) || 99)); if (sort === "hard") found.sort((a, b) => heavy(b) - heavy(a)); if (sort === "stars") found.sort((a, b) => (bestOf(b)?.score ? bestOf(b).stars : -1) - (bestOf(a)?.score ? bestOf(a).stars : -1));
  node.replaceChildren(...found.map(item => { const li = el("li"), row = button("", "sl-song", () => { choose(item); if (menu.scrollTop) menu.scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); }), best = bestOf(item); row.dataset.path = item.path; row.append(el("b", "", heavy(item) ? one(heavy(item)) : rated(item) ? "–" : "?"), el("strong", "", item.title)); if (best) row.append(starry(best.stars)); li.append(row); return li; })); if (!found.length) node.append(el("li", "sl-none", T("Geen nummer gevonden.", "No song found."))); mark();
}
function mark(show) { for (const row of $("sl-list")?.querySelectorAll(".sl-song") || []) { const on = row.dataset.path === song?.path; row.setAttribute("aria-current", String(on)); if (on && show) { const list = $("sl-list"); list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2 + 20; } } }
function progress() { const node = $("sl-go"); if (!node) return; if (loading) { node.style.setProperty("--part", loading.step === "listen" ? 1 : loading.part.toFixed(2)); node.textContent = loading.step === "listen" ? T("Noten zoeken…", "Finding notes…") : T("Laden…", "Loading…"); } else if (ready?.heards?.[0] && !playable() && ready.heards[part] === undefined) { node.style.setProperty("--part", 1); node.textContent = T("Ontleden…", "Taking it apart…"); } }
function paintSong() {
  const node = $("sl-card"); if (!node || !song) return; const ratings = nowRatings(), focus = document.activeElement?.dataset?.key, gone = p => p > 0 && (ready?.heards?.length > p ? !ready.heards[p] : ready?.plain || rated(song)?.[p] === 0);
  const parts = el("div", "sl-parts"); parts.setAttribute("role", "group"); parts.setAttribute("aria-label", T("Wat speel je", "What do you play"));
  PARTS().forEach((name, p) => { const pick = button(name, "sl-part", () => { if (part === p) return; part = keep.part = p; store(); paintList(); paintSong(); loadBoard(); taste(); }); pick.dataset.key = `part-${p}`; pick.setAttribute("aria-pressed", String(p === part)); pick.disabled = gone(p); if (pick.disabled) pick.title = T(`Geen ${name.toLowerCase()} in dit nummer`, `No ${name.toLowerCase()} in this song`); parts.append(pick); });
  const levels = el("div", "sl-levels"); levels.setAttribute("role", "group"); levels.setAttribute("aria-label", T("Moeilijkheid", "Difficulty"));
  NAMES().forEach((name, i) => { const pick = button("", "sl-level", () => { level = keep.level = i; store(); paintList(); paintSong(); loadBoard(); }), best = bestOf(song, i), bar = el("i"); pick.dataset.key = `level-${i}`; pick.setAttribute("aria-pressed", String(i === level)); bar.style.setProperty("--full", ratings ? ratings[i] / 10 : 0); pick.append(el("strong", "", name), el("b", "", ratings ? one(ratings[i]) : "?"), bar); if (best) pick.append(starry(best.stars)); levels.append(pick); });
  const pace = dial("tempo", "Tempo", .5, 2, tempo, v => { tempo = keep.tempo = v; }, () => { paintSong(); taste(); }, !!ready?.plain), track = trackDial();
  const wrong = ready?.failed ? T("Dit nummer laadt niet. Kies een ander of probeer het zo nog eens.", "This song does not load. Pick another one or try again later.") : ready && !ready.heards[0] ? T("Hier zit geen geluid in om op te spelen.", "There is no sound in here to play to.") : gone(part) ? T(`Geen ${PARTS()[part].toLowerCase()} in dit nummer. Kies een ander deel.`, `No ${PARTS()[part].toLowerCase()} in this song. Pick another part.`) : "";
  const go2 = button(T("Spelen", "Play"), "sl-go", play); go2.id = "sl-go"; go2.dataset.key = "go"; go2.disabled = !playable(); const lanes = LEVELS[level].lanes, keys = el("p", "sl-keys"); if (!finger.matches) keep.keys[lanes].forEach(code => keys.append(el("kbd", "", letter(code)))); if (tempo < 1) keys.append(el("span", "", T("Oefentempo: telt niet voor de ranglijst.", "Practice tempo: does not count for the leaderboard."))); else if (tempo > 1) keys.append(el("span", "", T("Sneller is meer punten.", "Faster is more points.")));
  const best = bestOf(song), heard = ready?.heards?.[0], long = ready?.buffer ? ready.buffer.duration / tempo : 0, facts = el("p", "sl-facts", [heard ? (heard.loose ? T("geen vaste maat", "no fixed beat") : `${Math.round(heard.bpm * tempo)} bpm`) : "", long ? `${Math.floor(long / 60)}:${String(Math.floor(long % 60)).padStart(2, "0")}` : "", best ? T(`jouw beste: ${number(best.score)}`, `your best: ${number(best.score)}`) : ""].filter(Boolean).join(" · "));
  const more = el("div", "sl-more"); more.append(button(T("Hoe werkt het", "How it works"), "sl-small", paintHow), button(T("Toetsen en vertraging", "Keys and delay"), "sl-small", () => paintSet())); node.replaceChildren(el("h3", "", song.title), facts, parts, levels, pace, track, ...(wrong ? [el("p", "sl-wrong", wrong)] : [go2]), ...(keys.childNodes.length ? [keys] : []), more); progress(); if (focus) node.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
}
function paintBoard() {
  const node = $("sl-board"); if (!node) return; const me = app()?.getUser()?.id, list = el("ol"), rows = Array.isArray(board) ? board : []; rows.forEach((entry, i) => { const row = el("li", entry.user_id === me ? "is-me" : ""), face = Object.assign(el("img"), { src: entry.avatar_url || "./assets/icons/profiel.svg", alt: "" }); face.style.objectPosition = entry.avatar_position || "50% 50%"; row.append(el("span", "", i + 1), face, el("strong", "", entry.username || "?"), starry(entry.stars), el("b", "", `${entry.speed > 1 ? `${String(entry.speed).replace(".", english() ? "." : ",")}× ` : ""}${number(entry.score)}`)); list.append(row); });
  const empty = board === "failed" ? T("De ranglijst laadt niet.", "The leaderboard does not load.") : !app()?.getUser() ? T("Log in voor de ranglijst.", "Log in for the leaderboard.") : board === null ? "" : rows.length ? "" : T("Nog niemand. Jij kunt de eerste zijn.", "Nobody yet. You could be first.");
  node.replaceChildren(el("h4", "", `${T("Ranglijst", "Leaderboard")} · ${PARTS()[part]} · ${NAMES()[level]}`), rows.length ? list : el("p", "", empty)); if (board?.mine && !rows.some(entry => entry.user_id === me)) node.append(el("p", "", T(`Jij staat op plek ${board.mine.place} met ${number(board.mine.score)}.`, `You are number ${board.mine.place} with ${number(board.mine.score)}.`)));
  if (stars?.length && screen === "pick") { const all = el("ol"); stars.slice(0, 5).forEach((entry, i) => { const row = el("li", entry.user_id === me ? "is-me" : ""), face = Object.assign(el("img"), { src: entry.avatar_url || "./assets/icons/profiel.svg", alt: "" }); face.style.objectPosition = entry.avatar_position || "50% 50%"; row.append(el("span", "", i + 1), face, el("strong", "", entry.username || "?"), el("b", "", `★ ${number(entry.stars)}`)); all.append(row); }); node.append(el("h4", "", T("Meeste sterren", "Most stars")), all); }
}
// A slider that says how many times: tempo (the song itself, faster is also higher) and trackspeed (only how fast
// the notes come at you).
function dial(key, name, min, max, value, change, after, off = false) {
  const row = el("label", "sl-slide sl-tempo"), says = el("output"), slide = Object.assign(el("input"), { type: "range", min, max, step: .05, value, disabled: off }), show = v => { says.textContent = `${v.toFixed(2).replace(/0$/, "").replace(".", english() ? "." : ",")}×`; };
  slide.dataset.key = key; slide.setAttribute("aria-label", name); show(Number(value)); slide.addEventListener("input", () => { change(Number(slide.value)); show(Number(slide.value)); }); slide.addEventListener("change", () => { store(); after?.(); }); row.append(el("span", "", name), slide, says); return row;
}
const trackDial = () => dial("track", "Trackspeed", .5, 3, keep.track, v => { keep.track = v; });
function paintPause() { box.dataset.menu = "pause"; const card = el("div", "sl-box"); card.append(el("h3", "", T("Pauze", "Paused")), button(T("Verder", "Continue"), "sl-go", resume), trackDial(), button(T("Opnieuw", "Restart"), "sl-small", () => { paused = 0; ctx.resume().then(play); }), button(T("Ander nummer", "Other song"), "sl-small", leaveRun)); menu.replaceChildren(card); card.querySelector(".sl-go").focus(); }
function leaveRun() { silence(.1); paused = 0; breaks += 1; frozen = null; run = null; stage.clear(); $("sl-extra").classList.remove("is-on"); wake?.release().catch(() => {}); wake = null; ctx.resume(); paintPick(); mark(true); loadBoard(); setTimeout(taste, 300); }
function paintDone(result, was, better) {
  const card = el("div", "sl-box sl-done"), clean = !result.miss, word = result.perfect === result.total ? T("Drukfoutloos", "Not one misprint") : clean ? T("Geen noot gemist", "Full combo") : [T("De zaal wil geld terug", "The crowd wants a refund"), T("Het begin is er", "It is a start"), T("Gaat ergens over", "Getting somewhere"), T("Netjes gespeeld", "Nicely played"), T("De zaal staat", "They are on their feet"), T("Voorpaginanieuws", "Front page news"), T("Goud", "Gold")][result.stars];
  const list = el("dl"); for (const [name, value] of [[T("Geraakt", "Hit"), `${String(result.exact).replace(".", english() ? "." : ",")}%`], ["Perfect", result.perfect], [T("Goed", "Good"), result.good], [T("Mis", "Missed"), result.miss], [T("Langste reeks", "Best streak"), `${result.streak} / ${result.total}`]]) { const pair = el("div"); pair.append(el("dt", "", name), el("dd", "", value)); list.append(pair); }
  card.append(el("p", "sl-over", [song.title, PARTS()[part], NAMES()[level], ...(result.tempo !== 1 ? [`${String(result.tempo).replace(".", english() ? "." : ",")}×`] : [])].join(" · ")), el("h3", "", word), starry(result.stars), el("p", "sl-big", number(result.score)), el("p", "sl-new", result.tempo < 1 ? T("Oefenronde: niet op de ranglijst.", "Practice run: not on the leaderboard.") : better ? (was ? T(`Nieuw record: ${number(result.score - was.score)} meer`, `New record: ${number(result.score - was.score)} more`) : T("Je eerste score op dit nummer", "Your first score on this song")) : T(`Je record blijft ${number(was.score)}`, `Your record is still ${number(was.score)}`)), list);
  const place2 = el("p", "sl-place"); place2.id = "sl-place"; card.append(place2);
  // Always early or always late: that is the headphones, not you.
  if (Math.abs(result.late) > 18) { const fix = el("p", "sl-late", T(`Je zit gemiddeld ${Math.abs(Math.round(result.late))} ms te ${result.late > 0 ? "laat" : "vroeg"}. `, `You are ${Math.abs(Math.round(result.late))} ms ${result.late > 0 ? "late" : "early"} on average. `)); fix.append(button(T("Rechttrekken", "Correct it"), "sl-small", event => { keep.offset = clamp(Math.round(keep.offset + result.late), -250, 400); store(); event.currentTarget.replaceWith(T(`Gedaan: ${keep.offset} ms.`, `Done: ${keep.offset} ms.`)); })); card.append(fix); }
  const row = el("div", "sl-more"); row.append(button(T("Nog een keer", "Again"), "sl-go", play), button(T("Ander nummer", "Other song"), "sl-small", leaveRun)); if (level < 4 && result.stars >= 4) row.append(button(T(`Door naar ${NAMES()[level + 1]}`, `On to ${NAMES()[level + 1]}`), "sl-small", () => { level = keep.level = level + 1; store(); loadBoard(); play(); })); card.append(row); const top = el("div", "sl-board"); top.id = "sl-board"; menu.replaceChildren(card, top); paintBoard(); card.querySelector(".sl-go").focus();
}
function paintHow() {
  const card = el("div", "sl-box sl-how"), list = el("ul"); for (const [name, text] of [[T("Raak", "Hit"), T("Druk als de noot op de streep ligt. Binnen 40 milliseconden is perfect.", "Press when the note is on the line. Within 40 milliseconds is perfect.")], [T("Staart", "Tail"), T("Vasthouden tot hij op is.", "Hold on until it runs out.")], [T("Blauwe pijl", "Blue arrow"), T("Laat precies daar los.", "Let go exactly there.")], [T("Reeks", "Streak"), T("Na 10, 20 en 30 op rij telt alles dubbel, driedubbel, vier keer.", "After 10, 20 and 30 in a row everything counts double, triple, four times.")], [T("Goud", "Gold"), T("Raak een heel gouden stuk en alles telt even dubbel. Dat gaat vanzelf.", "Hit a whole golden stretch and everything counts double for a while. It happens by itself.")], [T("Deel", "Part"), T("Kies zang, drums, bas of lead. Mis je een noot, dan valt dat geluid weg tot je weer raak slaat.", "Pick vocals, drums, bass or lead. Miss a note and that sound drops out until you hit one again.")], [T("Tempo", "Tempo"), T("Het nummer zelf: sneller klinkt ook hoger. Onder 1 is oefenen, erboven krijg je meer punten.", "The song itself: faster also sounds higher. Below 1 is practice, above it you get more points.")], ["Trackspeed", T("Alleen hoe snel de noten op je afkomen. De muziek en je punten blijven gelijk.", "Only how fast the notes come at you. The music and your points stay the same.")], [T("Zaal", "Crowd"), T("Speel je slecht, dan loopt de zaal leeg. Ze kunnen ook boos worden.", "Play badly and the hall empties. They can get angry too.")]]) { const li = el("li"); li.append(el("strong", "", name), el("span", "", text)); list.append(li); }
  card.append(el("h3", "", T("Hoe werkt het", "How it works")), list, button(T("Terug", "Back"), "sl-go", () => { paintPick(); mark(true); })); go("sheet"); menu.replaceChildren(card); card.querySelector(".sl-go").focus();
}

/* Keys and delay ------------------------------------------------------------------------------------------------------ */
let asking = null, test = null;
function paintSet(focus) {
  const card = el("div", "sl-box sl-set"), slider = (id, name, min, max, step, value, unit, change) => { const row = el("label", "sl-slide"), show = el("output", "", unit(value)), input = Object.assign(el("input"), { type: "range", min, max, step, value, id }); input.addEventListener("input", () => { change(Number(input.value)); show.textContent = unit(Number(input.value)); store(); }); row.append(el("span", "", name), input, show); return row; };
  const keysOf = (n, name) => { const row = el("div", "sl-bind"); row.append(el("span", "", name)); keep.keys[n].forEach((code, i) => row.append(binder(letter(code), { n, i }))); return row; }, binder = (text, at) => { const node = button(asking && asking.n === at.n && asking.i === at.i ? "…" : text, "sl-key", () => { asking = at; paintSet(); }); node.dataset.at = `${at.n}-${at.i}`; return node; };
  const taps = el("label", "sl-check"), check = Object.assign(el("input"), { type: "checkbox", checked: keep.taps }); check.addEventListener("change", () => { keep.taps = check.checked; store(); }); taps.append(check, el("span", "", T("Tikgeluid bij elke noot", "Tick on every note")));
  const row = el("div", "sl-more"); row.append(button(T("Klaar", "Done"), "sl-go", () => { asking = null; test = null; paintPick(); mark(true); taste(); }), button(T("Meet mijn vertraging", "Measure my delay"), "sl-small", measure), button(T("Alles terug", "Reset all"), "sl-small", () => { Object.assign(keep, { keys: structuredClone(STANDARD.keys), track: STANDARD.track, offset: 0, taps: true }); asking = null; store(); paintSet(); }));
  card.append(el("h3", "", T("Toetsen en vertraging", "Keys and delay")), keysOf(4, T("Vier banen", "Four lanes")), keysOf(5, T("Meester", "Master")), el("p", "sl-ask", asking ? T("Druk op de nieuwe toets.", "Press the new key.") : T("Klik op een toets om hem te veranderen.", "Click a key to change it.")), slider("sl-offset", T("Vertraging van je geluid", "Delay of your sound"), -250, 400, 5, keep.offset, v => `${v} ms`, v => { keep.offset = v; }), taps, row);
  go("sheet"); menu.replaceChildren(card); silence(); (focus && card.querySelector(`[data-at="${focus}"]`) || card.querySelector(asking ? `[data-at="${asking.n}-${asking.i}"]` : ".sl-go")).focus();
}
function bind(code) {
  const { n, i } = asking; asking = null; if (code !== "Escape") {
    const was = keep.keys[n][i], at = keep.keys[n].indexOf(code); if (at >= 0) keep.keys[n][at] = was; keep.keys[n][i] = code; store();
  } paintSet(`${n}-${i}`);
}
// Tap along with sixteen ticks: the middle of how far you are off is the delay of your headphones and hands.
async function measure() {
  audio(); await ctx.resume(); silence(); const every = .6, first = ctx.currentTime + 1.2, card = el("div", "sl-box"), dot = el("b", "sl-beat"), count = el("p", "sl-ask", T("Tik mee met elke tik: een toets, of op het scherm.", "Tap along with every tick: any key, or the screen.")); test = { offs: [], first, every, tap: ms => { const t = heardAt(ms) - first, n = Math.round(t / every); if (n < 2 || n > 17) return; test.offs.push((t - n * every) * 1000); dot.classList.remove("is-hit"); void dot.offsetWidth; dot.classList.add("is-hit"); } }; const own = test; line = null;
  card.append(el("h3", "", T("Tik mee", "Tap along")), dot, count, button(T("Stoppen", "Stop"), "sl-small", () => paintSet())); go("sheet"); menu.replaceChildren(card);
  for (let i = 0; i < 18; i += 1) { const wave = ctx.createOscillator(), gain = ctx.createGain(), t = first + i * every; wave.type = "square"; wave.frequency.value = i % 4 ? 1000 : 1500; gain.gain.setValueAtTime(.16, t); gain.gain.exponentialRampToValueAtTime(.0008, t + .05); wave.connect(gain); gain.connect(out); wave.start(t); wave.stop(t + .06); }
  await new Promise(done => setTimeout(done, (1.2 + 18 * every + .3) * 1000)); if (test !== own || !open) return; test = null; const offs = own.offs.sort((a, b) => a - b), middle = offs[offs.length >> 1], wide = offs.length ? offs[Math.floor(offs.length * .8)] - offs[Math.floor(offs.length * .2)] : 0;
  if (offs.length < 8 || wide > 160) { paintSet(); tell(T("Te weinig of te wisselende tikken. Probeer het nog eens.", "Too few taps, or too uneven. Try again.")); return; } keep.offset = clamp(Math.round(middle / 5) * 5, -250, 400); store(); paintSet(); tell(T(`Gemeten: ${keep.offset} ms.`, `Measured: ${keep.offset} ms.`));
}

/* Input ------------------------------------------------------------------------------------------------------------------ */
document.addEventListener("keydown", event => {
  if (!open) return; if (event.ctrlKey || event.metaKey || event.altKey) return; down.add(event.code);
  if (asking) { event.preventDefault(); event.stopImmediatePropagation(); if (!event.repeat) bind(event.code); return; }
  if (test && event.code !== "Escape" && event.code !== "Tab") { event.preventDefault(); event.stopImmediatePropagation(); if (!event.repeat) test.tap(event.timeStamp); return; }
  if (event.code === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); if (event.repeat) return; if (screen === "play") { if (paused === 1) resume(); else pause(); } else if (screen === "sheet") { test = null; paintPick(); mark(true); } else if (screen === "done") leaveRun(); else close(); return; }
  if (event.code === "Tab") { trap(event); return; } if (screen !== "play" || paused) { event.stopPropagation(); if (paused && event.repeat) event.preventDefault(); return; }
  event.stopImmediatePropagation(); const lane = keep.keys[notes.lanes].indexOf(event.code); if (lane >= 0 || event.code === "Space") event.preventDefault(); if (!event.repeat && lane >= 0) press(lane, event.timeStamp);
}, true);
document.addEventListener("keyup", event => { down.delete(event.code); if (!open || screen !== "play") return; event.stopImmediatePropagation(); const lane = keep.keys[notes.lanes].indexOf(event.code); if (lane >= 0) { event.preventDefault(); release(lane, event.timeStamp); } if (event.code === "Space") event.preventDefault(); }, true);
function trap(event) { const list = [...box.querySelectorAll("button:not([disabled]), input, select")].filter(node => node.offsetParent); if (!list.length) return; const first = list[0], end = list.at(-1); if (event.shiftKey && document.activeElement === first) { event.preventDefault(); end.focus(); } else if (!event.shiftKey && (document.activeElement === end || !box.contains(document.activeElement))) { event.preventDefault(); first.focus(); } }
road.addEventListener("pointerdown", event => { if (screen !== "play" || paused) return; event.preventDefault(); const lane = stage.laneAt(event.clientX); touches.set(event.pointerId, lane); press(lane, event.timeStamp); try { road.setPointerCapture(event.pointerId); } catch { /* the finger is already gone */ } });
["pointerup", "pointercancel"].forEach(type => road.addEventListener(type, event => { const lane = touches.get(event.pointerId); if (lane === undefined) return; touches.delete(event.pointerId); if (![...touches.values()].includes(lane)) release(lane, event.timeStamp); }));
menu.addEventListener("pointerdown", event => { if (test && !event.target.closest("button")) test.tap(event.timeStamp); }); road.addEventListener("contextmenu", event => event.preventDefault());
$("sl-pause").addEventListener("click", pause);
document.addEventListener("visibilitychange", () => { if (open && document.hidden) { pause(); if (screen === "pick") silence(.1); } }); window.addEventListener("blur", () => { if (open) { down.clear(); pause(); } });
window.addEventListener("archive:language-changed", () => { if (open && screen === "pick") paintPick(); }); window.addEventListener("archive:session-ended", () => { mine = {}; stars = board = null; close(); });

/* Going in and out ---------------------------------------------------------------------------------------------------------- */
let outfit = {};
async function bringDoll() {
  try { const [{ createDoll }, { outfitOf }] = await Promise.all([import("../kist/pop.js?v=editie-32"), import("../games/outfits.js?v=editie-32")]); if (!open) return; doll ||= await createDoll($("sl-doll"), $("sl-says"), { safe: true }); const user = app()?.getUser()?.id; if (user) { const now = outfitOf(user, next => { outfit = next || {}; doll.dress(outfit); }); outfit = now || {}; } doll.dress(outfit); const me = app()?.getProfile?.(); doll.portrait(me?.avatar_url, me?.avatar_position); doll.follow(lead); doll.run(open && (screen === "play" || screen === "done")); }
  catch (error) { console.warn("Slagwerk, danser:", error); }
}
export const isOpen = () => open;
let after = () => {}; export const whenClosed = act => { after = act; };
export function openStage() {
  if (open) return; open = true; returnTo = document.activeElement; box.classList.remove("hidden"); document.documentElement.classList.add("sl-open"); window.ArchiveSound?.setMuted(false); window.ArchiveSound?.solo(true); audio(); ctx.resume(); quiet();
  stage ||= createStage($("sl-back"), road, { calm: calm.matches }); songs = library(); words = ""; paintPick(); loadMine(); last = performance.now(); frame = requestAnimationFrame(tick); bringDoll(); $("sl-find").focus({ preventScroll: true });
  if (!songs.length) { tell(T("De muziekbibliotheek is nog niet geladen.", "The music library has not loaded yet.")); return; } const first = songs.find(item => item.path === keep.song) || songs[0]; song = null; choose(first).then(() => mark(true)); mark(true);
}
export function close() {
  if (!open) return; open = false; cancelAnimationFrame(frame); loading?.stop.abort(); loading = null; silence(.1); paused = 0; breaks += 1; frozen = grid = null; run = null; asking = test = null; ready = null; wake?.release().catch(() => {}); wake = null; doll?.run(false); setTimeout(() => { if (!open) ctx?.suspend(); }, 250); worker?.terminate(); worker = null;
  screen = ""; menu.replaceChildren(); box.classList.add("hidden"); document.documentElement.classList.remove("sl-open"); window.ArchiveSound?.solo(false); returnTo?.focus?.({ preventScroll: true }); after();
}
// For the test page only.
export const inner = { keep, get run() { return run; }, get notes() { return notes; }, get ready() { return ready; }, get song() { return song; }, get screen() { return screen; }, get doll() { return doll; }, get ctx() { return ctx; }, place, choose, play, press, release, pause, get music() { return music; }, setPart(p) { part = p; paintSong(); }, setTempo(v) { tempo = v; paintSong(); }, playable, resume, songs: () => songs, demo(by) { demo = by; }, setLevel(l) { level = l; paintSong(); }, get stage() { return stage; }, PERFECT };
