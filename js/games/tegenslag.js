// TEGENSLAG: the full-screen stage. Runs the endless mode and the games in a room.
// The players of the site keep running, but silently: the game has its own music.
import { FIELD, RATE, CHARGE, LIVES, createEndless, createRecorder } from "./tegenslag-engine.js?v=editie-10";
import { createArena, createControls } from "./arena.js?v=editie-10";
import { createParty } from "./party.js?v=editie-10";
import { createRoom, savedRoom, who, portrait } from "./room.js?v=editie-10";
import { noise } from "./noise.js?v=editie-10";
import { createHype } from "./hype.js?v=editie-10";
import { CARDS, WARNING, createHand, createCurses, createMash } from "./sabotage.js?v=editie-10";
import { GEM, createGem, isGem } from "./gem.js?v=editie-10";
import { createTalk, chance, TALK_COUNT } from "./talk.js?v=editie-10";
import { lookOf } from "./cosmetica.js?v=editie-10";
import { outfitOf } from "./outfits.js?v=editie-10";

const $ = id => document.getElementById(id);
const app = () => window.ArchiveApp;
const sound = noise.play;
const number = value => Number(value || 0).toLocaleString(window.ArchiveI18n?.getLanguage() === "en" ? "en-GB" : "nl-NL");
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => new Promise(done => setTimeout(done, ms));

const stage = $("game-stage");
const call = $("gs-call");
let arena = null, controls = null;
let mode = null;             // "endless" or "party"
let session = 0;             // goes up whenever a game is started or left
let loop = 0, last = 0;
let run = null, recorder = null, runId = null, seed = 0, paused = false, best = 0, backlog = 0;
let party = null, room = null, queueTimer = 0;
let returnFocus = null;
let onClosed = () => {};
const hype = createHype();
let talked = "", talkAt = 0; // when the pigeon last came by, and when it comes next
const talk = createTalk({ stage, noise, portrait, onPick: (number, pick) => { if (number > TALK_COUNT) gem.chose(pick); party?.tell(number, pick); } });
const gem = createGem({ noise, ask: body => app().supabase.functions.invoke("gem-game", { body }).then(({ error }) => { if (error) console.warn("GEM:", error); }, () => {}) });

const hand = createHand({ stage, onPlay: card => party?.card(card).then(data => { if (data?.error) hand.paint([], false); }, () => {}) });
const curses = createCurses();
const mash = createMash({ stage, noise, portrait });
let trial = null, doom = []; // endless: the running button mash, and what losing it did

export const TWIST_NAMES = { clean: "Schone druk", narrow: "Smalle kolom", double: "Dubbele druk", fog: "Mist", draft: "Tocht" };

/* Stage ------------------------------------------------------------------------ */
function open(next) {
  session += 1;
  mode = next;
  if (stage.classList.contains("hidden")) returnFocus = document.activeElement;
  stage.classList.remove("hidden");
  stage.dataset.mode = next;
  document.body.classList.add("is-gaming");
  if (!arena) arena = createArena($("gs-canvas"));
  controls?.destroy();
  controls = createControls($("gs-field"), arena, { armButton: $("gs-arm"), onPause: askPause });
  arena.resize();
  arena.clear();
  call.className = "gs-call";
  $("gs-turn").textContent = "";
  noise.open();
  hype.reset();
  talk.reset();
  gem.reset();
  quiet();
  trial = null; doom = [];
  hand.deal([]);
  curses.paint([], 0);
  return session;
}
function screen(name) {
  stage.dataset.screen = name;
  stage.querySelectorAll(".gs-screen").forEach(node => node.classList.toggle("hidden", node.dataset.for !== name));
  controls?.enable(name === "play");
  if (name !== "play") { talk.end(); mash.end(); gem.hide(); curses.paint([], 0); stage.classList.remove("is-trip"); }
  if (name !== "play") requestAnimationFrame(() => stage.querySelector(`.gs-screen[data-for="${name}"] [data-first]`)?.focus({ preventScroll: true }));
}
export async function close() {
  session += 1;
  cancelAnimationFrame(loop);
  clearTimeout(queueTimer);
  const old = party;
  const searching = stage.dataset.screen === "queue";
  party = null; run = null; mode = null; paused = false;
  controls?.destroy(); controls = null;
  stage.classList.add("hidden");
  stage.dataset.screen = "idle";
  talk.end();
  quiet();
  noise.close();
  document.body.classList.remove("is-gaming");
  returnFocus?.focus?.({ preventScroll: true });
  if (old) await old.leave();
  else if (searching) await app().supabase.rpc("party_quick_stop").then(() => {}, () => {});
  onClosed();
}
export const setClosed = handler => { onClosed = handler; };
export const isOpen = () => !!mode;

// One message at a time, on a flat strip that can be read at a glance.
function say(...parts) {
  call.replaceChildren(...parts.map((part, i) => el(i % 2 ? "b" : "span", "", String(part))));
  call.className = "gs-call";
  void call.offsetWidth;
  call.classList.add("is-on");
  $("gs-live").textContent = parts.join(" ");
}

/* The announcer ----------------------------------------------------------------- */
// A torn strip with the face of whoever it is about, the shout, and the voice.
const cut = $("gs-cut");
let lines = [], shouting = 0;
const endlessFace = ours => (ours ? who({ user: app().getUser().id, seat: 1 }) : { name: "Drukpers", face: "./assets/art/bot.svg" });
const faceOf = number => { const place = lineup.find(item => item.seat === number); return place ? { ...who(place), ours: place.ours } : null; };
function strip(text, looks, ours, small) {
  // Long shouts take two lines, broken near the middle.
  const middle = text.length / 2;
  const at = text.length > 12 ? [...text.matchAll(/ /g)].map(match => match.index).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0] : undefined;
  const parts = at ? [text.slice(0, at), text.slice(at + 1)] : [text];
  $("ci-word").replaceChildren(...parts.map(part => el("span", "", part)));
  $("ci-word").style.setProperty("--n", Math.max(5, ...parts.map(part => part.length)));
  $("ci-name").textContent = looks.name;
  $("ci-face").replaceChildren(portrait(looks));
  cut.className = "gs-cut";
  void cut.offsetWidth;
  cut.classList.add("is-on");
  cut.classList.toggle("is-foe", !ours);
  cut.classList.toggle("is-small", !!small || mode === "endless");
}
function shoutNext() {
  const line = lines.shift();
  clearTimeout(shouting);
  shouting = 0;
  if (!line) return;
  let length = line.clip ? noise.speak(line.clip) : .75;
  if (line.effect) sound(line.effect, { volume: line.effect === "boom" ? .8 : .42 });
  if (line.looks) { strip(line.text, line.looks, line.ours, line.small); $("gs-live").textContent = line.text; } else say(line.text);
  length = Math.min(1.5, Math.max(.75, length * .72));
  shouting = setTimeout(() => { cut.className = "gs-cut"; shoutNext(); }, length * 1000);
}
// What just happened is more important than what was still being said.
function shout(...list) { lines = list.filter(Boolean); shoutNext(); }
function quiet() { lines = []; clearTimeout(shouting); shouting = 0; cut.className = "gs-cut"; }

async function countdown(id, until) {
  for (let left = 3; left > 0; left -= 1) {
    if (until) { const pause = until() - left * 700; if (pause > 0) await wait(pause); }
    if (id !== session) return false;
    $("gs-count").textContent = left;
    $("gs-count").classList.remove("is-on"); void $("gs-count").offsetWidth; $("gs-count").classList.add("is-on");
    sound("count");
    if (left === 3) noise.speak("ready");
    if (!until) await wait(620);
  }
  if (until) { const pause = until(); if (pause > 0) await wait(pause); }
  if (id !== session) return false;
  $("gs-count").classList.remove("is-on");
  sound("go");
  noise.speak("fight");
  return true;
}
function meter(charge, armed, need = CHARGE) {
  const bars = $("gs-charge");
  if (bars.children.length !== need) bars.replaceChildren(...Array.from({ length: need }, () => el("i")));
  [...bars.children].forEach((node, i) => node.classList.toggle("is-full", i < charge));
  $("gs-arm").classList.toggle("hidden", !need);
  $("gs-arm").classList.toggle("is-ready", need > 0 && charge >= need);
  $("gs-arm").classList.toggle("is-armed", !!armed);
}
function put(id, value) { const node = $(id); if (node.textContent !== String(value)) { node.textContent = value; node.classList.remove("is-hit"); void node.offsetWidth; node.classList.add("is-hit"); } }
const tell = detail => window.dispatchEvent(new CustomEvent("archive:game-note", { detail }));
// The first games start with a reminder of the controls.
function coach() {
  let seen = 0;
  try { seen = Number(localStorage.getItem("ha-coach")) || 0; localStorage.setItem("ha-coach", seen + 1); } catch { /* private window */ }
  $("gs-coach").classList.toggle("hidden", seen >= 4);
}
const opinion = () => { const word = talk.verdict(); return word ? [["Gerrit vindt je", word]] : []; };
function rows(list) {
  $("gs-rows").replaceChildren(...list.map(([label, value], i) => {
    const row = el("li");
    row.style.setProperty("--i", i);
    row.append(el("span", "", label), el("b", "", String(value)));
    return row;
  }));
}

/* Endless ------------------------------------------------------------------------- */
export async function playEndless(record = 0) {
  const id = open("endless");
  best = record;
  paused = false;
  talkAt = 9 + Math.random() * 8;
  $("gs-me-score").textContent = "0";
  $("gs-edition").textContent = "1";
  $("gs-twists").replaceChildren();
  lives(LIVES);
  meter(0, false);
  screen("play");
  controls.enable(false);
  runId = null;
  seed = Math.floor(Math.random() * 4294967295);
  // The seed comes from the server, so a run can be checked. Without it: practice.
  const ticket = app().supabase.rpc("game_run_start").then(({ data }) => data, () => null);
  const issued = await Promise.race([ticket, wait(2500).then(() => null)]);
  if (id !== session) return;
  if (issued?.id) { runId = issued.id; seed = Number(issued.seed); }
  run = createEndless(seed);
  recorder = createRecorder();
  arena.draw(endlessView(), 0);
  coach();
  if (!await countdown(id)) return;
  $("gs-coach").classList.add("hidden");
  controls.enable(true);
  controls.reset();
  if (!issued?.id) say("Oefenronde: score telt niet mee");
  last = performance.now();
  backlog = 0;
  loop = requestAnimationFrame(tickEndless);
}
function lives(left) {
  $("gs-lives").replaceChildren(...Array.from({ length: LIVES }, (_, i) => el("i", i < left ? "" : "is-gone")));
  $("gs-lives").setAttribute("aria-label", `${left}`);
}
// The mascot of a plate is a 3D model; its picture is only made when somebody wears one.
const mascots = new Map();
function mascotOf(outfit) {
  const id = outfit?.mascotte;
  if (!id) return null;
  if (!mascots.has(id)) {
    mascots.set(id, null);
    import("../kist/plaatjes.js?v=editie-10").then(({ picture }) => picture(id)).then(url => { if (!url) return; const image = new Image(); image.onload = () => mascots.set(id, image); image.src = url; }).catch(error => console.warn("Mascotte:", error));
  }
  return mascots.get(id);
}
function endlessView() {
  const g = run.game, outfit = outfitOf(app().getUser()?.id);
  return {
    me: { y: g.player.y, half: g.half, skin: lookOf(outfit, "plaat"), mascot: mascotOf(outfit) }, foe: { y: g.foe.y, half: g.foe.half },
    balls: g.balls.map(ball => ({ key: ball, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, hot: ball.hot, skin: ball.vx > 0 && lookOf(outfit, "prop"), trail: ball.vx > 0 && lookOf(outfit, "spoor")?.colors, waiting: g.wait > 0 || ball.hold > 0 })),
    incoming: g.wait <= 0 && g.balls.some(ball => ball.vx < 0 && ball.hold <= 0),
    outgoing: g.wait <= 0 && g.balls.every(ball => ball.vx > 0),
    charged: g.charge >= CHARGE, armed: g.armed > 0, fog: g.twists.includes("fog"), draft: g.draft,
    tension: Math.min(1, g.rally / 20), time: performance.now() / 1000,
    hex: Object.fromEntries(doom.map(item => [item.card, item.from]))
  };
}
// Every third edition the press challenges you. It only touches what you see and how you
// steer: the score is still worked out from the same steps.
function challenge() {
  const begins = performance.now() + WARNING + 900;
  trial = { begins, ends: begins + 4000, foe: 19 + Math.min(12, run.game.edition) + Math.floor(Math.random() * 6), won: undefined };
}
function struggle(time) {
  if (!mash.isOn()) {
    if (time < trial.begins - WARNING) return;
    talk.end(); quiet();
    mash.start({ ...trial, mine: [endlessFace(true)], foes: [endlessFace(false)] });
  }
  const mine = mash.count(), foe = Math.floor(trial.foe * Math.max(0, Math.min(1, (time - trial.begins) / 4000)));
  if (trial.won === undefined && time > trial.ends + 250) trial.won = Math.sign(mine - trial.foe);
  mash.frame(time, mine, foe, trial.won);
  if (time < trial.ends + 1900) return;
  mash.end();
  if (trial.won < 0) {
    const others = Object.keys(CARDS).filter(card => card !== "trip");
    doom = ["trip", others[Math.floor(Math.random() * others.length)]].map(card => ({ card, ours: true, from: time, until: time + 9000 }));
    noise.speak("drugs"); sound("warp");
  }
  trial = null;
}
function tickEndless(time) {
  if (!run || paused) return;
  const seconds = Math.min(.1, (time - last) / 1000);
  last = time;
  backlog += seconds * RATE;
  // During a button mash the press stands still, so the run stays exactly replayable.
  if (trial) { backlog = 0; struggle(time); }
  while (backlog >= 1 && !run.game.over && !trial) {
    backlog -= 1;
    const input = controls.read(run.game.player.y);
    recorder.add(input.target, input.arm);
    run.step(input.target, input.arm);
    for (const event of run.game.events) react(event);
  }
  const g = run.game;
  put("gs-me-score", number(g.score));
  meter(g.charge, g.armed > 0);
  doom = doom.filter(item => item.until > time);
  curses.paint(doom, time);
  controls.flip(doom.some(item => item.card === "flip") ? FIELD.h : 0);
  arena.draw(endlessView(), seconds);
  stage.classList.toggle("is-trip", arena.trip() > .3);
  if (g.over) { endEndless(); return; }
  if (g.step / RATE > talkAt && g.wait <= 0 && !talk.isBusy() && !trial) {
    talkAt = g.step / RATE + 24 + Math.random() * 16;
    talk.ask(Math.floor(Math.random() * TALK_COUNT), endlessFace(true));
  }
  loop = requestAnimationFrame(tickEndless);
}
function react(event) {
  if (event.type === "hit" || event.type === "counter") {
    const power = Math.min(1, (event.speed - 520) / 720);
    const rally = run ? run.game.rally : event.rally;
    arena.burst(event.x, event.y, event.type === "counter" ? 2 : .4 + power, event.x < FIELD.w / 2 ? 1 : -1);
    sound("pick", { rate: .85 + power * .5, volume: .5 + power * .3 });
    if (event.type === "counter") {
      sound("crit");
      sound("counter");
      arena.crit(event.x, event.y, 16);
      const looks = run ? { ...endlessFace(true), ours: true } : faceOf(event.seat);
      if (looks) shout({ text: "Tegenslag!", looks, ours: looks.ours, small: true });
    } else if (power > .62 && Math.random() < .4) { sound("crit", { volume: .5, rate: 1.1 }); arena.crit(event.x, event.y, 6); }
    if (event.type === "hit" && rally > 0 && rally % 10 === 0 && !shouting) shout(hype.rally(rally) || { text: `Rally ${rally}` });
  } else if (event.type === "wall") sound("wall");
  else if (event.type === "arm") sound("charge");
  else if (event.type === "card") {
    const { name, sound: noises } = CARDS[event.card], looks = event.seat && faceOf(event.seat);
    sound(...noises);
    if (event.card === "pigeons") [450, 900, 1500].forEach((ms, i) => setTimeout(() => sound("coo", { rate: 1.1 + i * .15 }), ms));
    const confused = event.card === "trip" && event.victim && { text: "What is happening?", clip: "drugs" };
    if (looks) shout({ text: `${name}!`, clip: "sabotage", looks, ours: looks.ours }, confused); else if (confused) noise.speak("drugs");
  }
  else if (event.type === "takeover") say("Een bot neemt het over");
  else if (event.type === "answer") { const looks = faceOf(event.seat); if (looks) talk.heard(event.talk, event.pick, looks); }
  else if (event.type === "miss" || event.type === "point") {
    const ours = event.type === "point";
    sound(event.type);
    arena.burst(ours ? FIELD.w - 20 : 20, event.y ?? FIELD.h / 2, 2, ours ? -1 : 1);
    if (ours) arena.crit(FIELD.w - 60, event.y ?? FIELD.h / 2, 10);
    if (run) lives(run.game.lives);
    const line = ours ? hype.point(event.hot) : hype.miss();
    // The last point belongs to the result.
    if (event.over || (run && run.game.lives <= 0)) return;
    const looks = run ? endlessFace(ours) : faceOf(event.seat) || { name: "", face: "./assets/icons/profiel.svg" };
    const target = event.target - 1;
    const extra = run ? !ours && run.game.lives === 1 && { text: "Last life!", clip: "life" }
      : (event.own === target || event.other === target) && { text: "Match point!", clip: "match" };
    shout({ ...line, looks, ours }, extra);
  }
  else if (event.type === "edition") {
    put("gs-edition", event.number);
    $("gs-twists").replaceChildren(...event.twists.map(name => el("em", "", TWIST_NAMES[name])));
    say("Editie", event.number, ...event.twists.slice(0, 1).map(name => TWIST_NAMES[name]));
    if (event.number % 3 === 0) challenge(); else lines.push({ text: "Level up!", clip: "levelup" });
    sound("stamp");
  }
}
async function endEndless() {
  const id = session;
  const g = run.game;
  const record = g.score > best;
  const payload = { run: runId, steps: g.step, log: recorder.log };
  controls.enable(false);
  sound("miss");
  quiet();
  talk.end();
  stage.classList.add("is-frozen");
  await wait(reduced.matches ? 200 : 750);
  stage.classList.remove("is-frozen");
  if (id !== session) return;
  $("gs-title").textContent = record ? "Voorpagina!" : "Uitgedrukt";
  $("gs-final").textContent = number(g.score);
  $("gs-versus-result").classList.add("hidden");
  rows([["Editie gehaald", g.edition], ["Langste rally", g.bestRally], ["Teruggeslagen", g.hits], ["Beste score", number(Math.max(best, g.score))], ...opinion()]);
  $("gs-record").classList.toggle("hidden", !record);
  $("gs-again").textContent = "Nog een keer";
  $("gs-again").disabled = false;
  $("gs-change").classList.add("hidden");
  $("gs-note").textContent = "";
  screen("result");
  sound(record ? "horn" : "trombone", { volume: .42 });
  noise.speak(record ? "record" : "gameover");
  if (runId) save(payload, record, id);
  else $("gs-note").textContent = "Oefenronde: deze score is niet opgeslagen.";
}
async function save(payload, record, id) {
  const note = $("gs-note");
  note.textContent = "Score wordt nagekeken…";
  $("gs-retry").classList.add("hidden");
  try {
    const { data, error } = await app().supabase.functions.invoke("game-score", { body: payload });
    if (id !== session) return;
    if (error || data?.error) throw error || new Error(data.error);
    best = data.best;
    note.textContent = "Nagekeken en opgeslagen.";
  } catch (error) {
    if (id !== session) return;
    console.warn("Score opslaan:", error);
    note.textContent = "Opslaan is niet gelukt.";
    $("gs-retry").classList.remove("hidden");
    $("gs-retry").onclick = () => save(payload, record, id);
  }
}

/* Pause and leaving ------------------------------------------------------------------ */
const alone = () => !!party && party.view().status === "live" && party.view().humans === 1;
async function askPause() {
  if (stage.dataset.screen !== "play") return;
  if (mode === "endless" && run && !run.game.over) {
    paused = true;
    trial = null;
    cancelAnimationFrame(loop);
    screen("pause");
  } else if (alone()) party.pause(true).catch(() => {});
  else if (mode === "party") leaveParty();
}
async function resume() {
  if (mode === "party") { party.pause(false).catch(() => {}); return; }
  const id = session;
  screen("play");
  controls.enable(false);
  if (!await countdown(id)) return;
  controls.enable(true);
  paused = false;
  last = performance.now();
  backlog = 0;
  loop = requestAnimationFrame(tickEndless);
}
async function leaveParty() {
  const now = party?.view();
  if (now?.status === "live" && now.humans > 1) {
    const question = now.size === 1 ? "Weet je het zeker? Als je nu stopt, wint je tegenstander." : "Weet je het zeker? Een bot neemt je plek over.";
    const sure = window.ArchiveDialog?.ask ? await window.ArchiveDialog.ask(question, { yes: "Stoppen", no: "Doorspelen" }) : window.confirm(question);
    if (!sure) return;
  }
  close();
}
document.addEventListener("visibilitychange", () => { if (document.hidden && (mode === "endless" || alone())) askPause(); });

/* Rooms and quick duels ------------------------------------------------------------------- */
const giveBack = data => app().supabase.rpc(data?.id ? "party_leave" : "party_quick_stop", data?.id ? { p_room: data.id } : undefined).then(() => {}, () => {});
export async function findDuel() {
  const id = open("party");
  screen("queue");
  const started = Date.now();
  const timer = setInterval(() => {
    if (id !== session || stage.dataset.screen !== "queue") { clearInterval(timer); return; }
    const seconds = Math.floor((Date.now() - started) / 1000);
    $("gs-queue-time").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    $("gs-queue-tip").classList.toggle("hidden", seconds < 12);
  }, 500);
  let first = true;
  const ask = async () => {
    if (id !== session) return;
    const { data, error } = await app().supabase.rpc("party_quick", { p_first: first });
    // Left while the answer was on its way: give the place (or the game) back.
    if (id !== session) { giveBack(data); return; }
    $("gs-queue-error").classList.toggle("hidden", !error);
    if (!error) first = false;
    if (data?.id) { sound("note"); enter(data, id); return; }
    queueTimer = setTimeout(ask, 2500);
  };
  ask();
}
// against: put GEM on the other side at once.
export async function openRoom(against = false) {
  const { size, rules } = savedRoom();
  const { data, error } = await app().supabase.rpc("party_open", { p_size: size, p_rules: rules, p_open: false });
  if (error || !data?.id) return "failed";
  let latest = data;
  for (const seat of !against ? [] : size === 2 ? [3, 4] : [3]) {
    const answer = await app().supabase.rpc("party_seat", { p_room: data.id, p_seat: seat, p_bot: GEM });
    if (answer.data?.id) latest = answer.data;
  }
  enter(latest, open("party"));
  return null;
}
export async function joinRoom(args) {
  const { data, error } = await app().supabase.rpc("party_join", args);
  if (error || !data) return "failed";
  if (data.error) return data.error;
  enter(data, open("party"));
  return null;
}

let shown = "";      // round and status on screen
let lineup = [];     // who played, also after somebody has left
function enter(first, id) {
  clearTimeout(queueTimer);
  shown = "";
  talked = "";
  lineup = [];
  const mine = createParty({
    supabase: app().supabase, me: app().getUser().id,
    onState: view => { if (id === session) show(view, id); },
    onEvent: event => {
      if (id !== session) return;
      if (event.type === "offline") { stage.classList.add("is-offline"); return; }
      react(event);
    },
    onGone: why => { if (id !== session) return; tell(why === "removed" ? "Je bent uit de kamer gehaald." : "Deze kamer bestaat niet meer."); close(); }
  });
  party = mine;
  room ||= createRoom({ party: () => party, note: tell });
  room.reset();
  mine.start(first).then(() => { if (id !== session) mine.leave(); });
}
const side = ours => lineup.filter(place => place.ours === ours).sort((a, b) => !!b.me - !!a.me);
function paintNames() {
  [["gs-me-team", true], ["gs-foe-team", false], ["gs-vs-me", true], ["gs-vs-foe", false]].forEach(([target, ours]) => {
    $(target).replaceChildren(...side(ours).map(place => {
      const looks = who(place, paintNames);
      const player = el("span", "gs-player");
      player.dataset.seat = place.seat;
      player.append(portrait(looks), el("strong", "", looks.name));
      return player;
    }));
  });
  stage.dataset.size = lineup.length > 2 ? 2 : 1;
}
function show(view, id) {
  stage.classList.remove("is-offline");
  stage.classList.toggle("is-foe-away", view.away && view.status === "live");
  const key = `${view.round}:${view.status}`;
  const fresh = key !== shown;
  shown = key;
  if (view.status !== "done") {
    const before = JSON.stringify(lineup.map(place => [place.user, place.bot, place.seat]));
    lineup = view.seats;
    if (before !== JSON.stringify(lineup.map(place => [place.user, place.bot, place.seat]))) paintNames();
  }
  if (view.status === "lobby") {
    if (fresh) { cancelAnimationFrame(loop); stage.classList.remove("is-won"); screen("lobby"); }
    room.paint(view);
  }
  if (view.status !== "lobby") { put("gs-me-score", view.score); put("gs-foe-score", view.foeScore); }
  gem.think(view);
  gem.quote(view);
  if (view.status === "live") {
    if (view.paused) { if (stage.dataset.screen !== "pause") { cancelAnimationFrame(loop); screen("pause"); } }
    else if (fresh || stage.dataset.screen === "pause") intro(view, id, fresh);
  }
  if (view.status === "done") {
    if (fresh) finish(view, id);
    const mine = view.seats.find(place => place.me);
    const lonely = view.kind === "quick" && view.humans < 2;
    $("gs-again").disabled = mine.again || lonely;
    $("gs-again").textContent = mine.again ? "Wachten op de rest…" : "Nog een keer";
    $("gs-change").classList.toggle("hidden", !view.host || view.kind !== "custom");
    $("gs-note").textContent = view.reason === "left" ? "Je tegenstander is weggegaan." : lonely ? "Je tegenstander is weg."
      : !mine.again && view.seats.some(place => place.again) ? "Er wil iemand nog een keer!" : "";
  }
}
// Darken, both teams, VS, the field, the countdown. The server gives everybody the same
// starting time, so a late arrival simply skips to where they should be.
async function intro(view, id, fresh) {
  arena.clear();
  meter(view.charge, false, view.need);
  const until = () => party?.view().startsIn ?? 0;
  const still = () => id === session && party?.view().status === "live" && !party.view().paused;
  const start = fresh && view.points === 0;
  if (fresh) hand.deal(view.cards);
  if (start && until() > 3400) {
    stage.classList.remove("is-won");
    hype.reset();
    talk.reset();
    screen("versus");
    sound("tear");
    setTimeout(() => { if (id === session && stage.dataset.screen === "versus") sound("stamp"); }, 900);
    await wait(until() - 2700);
    if (!still()) return;
  }
  screen("play");
  tickParty.y = party.height();
  controls.reset(tickParty.y);
  if (start) coach();
  last = performance.now();
  cancelAnimationFrame(loop);
  loop = requestAnimationFrame(tickParty);
  if ((start || !fresh) && until() > 300) await countdown(id, until);
  $("gs-coach").classList.add("hidden");
}
function tickParty(time) {
  if (!party || stage.dataset.screen !== "play") return;
  const seconds = Math.min(.1, (time - last) / 1000);
  last = time;
  const input = controls.read(tickParty.y);
  const view = party.frame(seconds, input);
  // Reporting the end of a game can close it within the same frame.
  if (!party) return;
  tickParty.y = view.mine;
  view.time = time / 1000;
  const now = party.view();
  meter(now.charge, view.armed, now.need);
  if (now.size === 2) paintTurn(view, now);
  const time4 = party.now();
  hammer(now, time4);
  const suffering = now.hexes.some(hex => !hex.ours);
  hand.paint(now.cards, !suffering && !mash.isOn());
  curses.paint(now.hexes, time4);
  controls.flip(view.hex.flip ? view.mirror : 0);
  // Plates and balls from the boxes. Only looks: the plate stays exactly as long.
  const wears = seat => outfitOf(now.seats.find(place => place.seat === seat)?.user);
  view.plates.forEach(plate => { const outfit = wears(plate.key.seat); plate.skin = lookOf(outfit, "plaat"); plate.mascot = mascotOf(outfit); });
  view.balls.forEach(ball => { const by = view.plates.find(plate => (ball.vx > 0 ? plate.me : !plate.ours)); ball.skin = by && lookOf(wears(by.key.seat), "prop"); ball.trail = by && lookOf(wears(by.key.seat), "spoor")?.colors; });
  arena.draw(view, seconds);
  stage.classList.toggle("is-trip", arena.trip() > .3);
  // Everybody works out the same moment and the same question from the state of the game.
  const key = `${now.id}:${now.round}:${now.points}`;
  if (now.rally >= 2 && talked !== key && !mash.isOn()) {
    talked = key;
    if (!talk.isBusy()) pester(key, now);
  }
  gem.frame(now, time4, !shouting && !talk.isBusy() && !mash.isOn());
  loop = requestAnimationFrame(tickParty);
}
// The button mash between two points, on the clock of the server.
let hammering = { n: 0, at: 0, sent: 0 };
function hammer(now, time) {
  const m = now.mash;
  if (!m || time < m.from - WARNING || time > m.to + 1700) { if (mash.isOn()) mash.end(); return; }
  if (!mash.isOn()) {
    talk.end(); quiet();
    hammering = { n: m.n, at: 0, sent: 0 };
    const faces = ours => side(ours).map(place => who(place));
    mash.start({ begins: m.from, ends: m.to, mine: faces(true), foes: faces(false) });
  }
  const count = mash.count();
  if (count !== hammering.sent && time - hammering.at > 150) { hammering.sent = count; hammering.at = time; party.push(m.n, count); }
  if (time >= m.to) party.hammered(m.n, count);
  mash.frame(time, ...party.pushes(count), m.won);
}
function pester(key, now) {
  // If GEM plays and has something on its mind, the pigeon has to wait.
  const own = chance(`${key}:gem`) < .75 ? gem.talk(now) : null;
  if (!own && chance(key) >= .5) return;
  const number = own ? own.number : Math.floor(chance(`${key}:vraag`) * TALK_COUNT), id = session;
  gem.hide();
  talk.ask(number, faceOf(now.seat) || endlessFace(true), own && { texts: own.texts, face: "./assets/art/gem-los.svg", name: "GEM" });
  // Bots have opinions too.
  for (const place of now.seats) if (place.bot && !(own && isGem(place))) setTimeout(() => {
    if (id === session) talk.heard(number, Math.floor(chance(`${key}:${place.seat}`) * 3), who(place));
  }, 1600 + chance(`${key}:${place.seat}:t`) * 2600);
}
// Two against two: always say whose ball it is.
function paintTurn(view, now) {
  const text = !view.incoming && !view.partner ? "" : view.incoming ? "Jouw beurt" : "Je maat";
  const node = $("gs-turn");
  if (node.textContent !== text) { node.textContent = text; node.classList.toggle("is-mine", view.incoming); }
  if (stage.dataset.turn !== String(view.turn)) {
    stage.dataset.turn = view.turn;
    stage.querySelectorAll(".gs-top .gs-player").forEach(player => player.classList.toggle("is-turn", now.size === 2 && Number(player.dataset.seat) === view.turn));
  }
}
async function finish(view, id) {
  controls?.enable(false);
  // Freeze on the last ball first, then the face of the winner, then the result.
  if (stage.dataset.screen === "play") {
    stage.classList.add("is-frozen");
    talk.end();
    mash.end();
    const winner = view.seats.find(place => place.ours === view.won && (place.user || place.bot)) || lineup.find(place => place.ours === view.won);
    const line = hype.end(view.won, view.foeScore === 0);
    if (view.reason === "left") quiet(); else shout({ ...line, looks: who(winner), ours: view.won });
    await wait(view.reason === "left" ? 400 : 1450);
    stage.classList.remove("is-frozen");
    if (id !== session || !party || party.view().status !== "done") return;
  }
  cancelAnimationFrame(loop);
  $("gs-title").textContent = view.won ? "Gewonnen!" : "Verloren";
  $("gs-final").textContent = `${view.score}–${view.foeScore}`;
  $("gs-versus-result").classList.remove("hidden");
  $("gs-versus-result").textContent = side(false).map(place => who(place).name).join(" & ");
  rows([["Langste rally", view.bestRally], ["Punten", view.points], ...opinion()]);
  $("gs-record").classList.add("hidden");
  $("gs-retry").classList.add("hidden");
  stage.classList.toggle("is-won", view.won);
  screen("result");
  sound(view.won ? "win" : "stamp");
}

/* Buttons --------------------------------------------------------------------------------- */
$("gs-resume").addEventListener("click", resume);
$("gs-restart").addEventListener("click", () => playEndless(best));
$("gs-change").addEventListener("click", () => party?.lobby().catch(() => {}));
$("gs-again").addEventListener("click", () => {
  if (mode === "endless") { stage.classList.remove("is-won"); playEndless(best); return; }
  $("gs-again").disabled = true;
  party?.again().catch(() => { $("gs-again").disabled = false; });
});
$("gs-pause").addEventListener("click", () => {
  if (stage.dataset.screen === "play") askPause(); else if (mode === "party") leaveParty(); else close();
});
stage.querySelectorAll("[data-leave]").forEach(button => button.addEventListener("click", () => (mode === "party" ? leaveParty() : close())));
const paintSwitches = () => { $("gs-sound").setAttribute("aria-pressed", String(noise.isOn())); $("gs-music").setAttribute("aria-pressed", String(noise.isMusicOn())); };
$("gs-sound").addEventListener("click", () => { noise.setOn(!noise.isOn()); paintSwitches(); });
$("gs-music").addEventListener("click", () => { noise.setMusic(!noise.isMusicOn()); paintSwitches(); });
paintSwitches();
window.addEventListener("archive:mute-changed", paintSwitches);
const invite = () => `${location.origin}${location.pathname}?kamer=${$("gs-code").textContent}`;
$("gs-share").addEventListener("click", async () => {
  const url = invite();
  try {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Tegenslag", url }); return; }
    await navigator.clipboard.writeText(url);
    tell("Link gekopieerd. Stuur hem naar je vrienden.");
  } catch (error) { if (error?.name !== "AbortError") tell("Kopiëren lukte niet. Deel de code."); }
});
// Keep the keyboard inside the stage while it is open.
stage.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.target.closest?.("select") && stage.dataset.screen !== "play") { event.preventDefault(); if (stage.dataset.screen === "pause") resume(); else if (mode === "party") leaveParty(); else close(); return; }
  if (event.key !== "Tab") return;
  const list = [...stage.querySelectorAll("button:not([disabled]), input:not([disabled]), select")].filter(node => node.getClientRects().length);
  if (!list.length) return;
  const edge = event.shiftKey ? list[0] : list[list.length - 1];
  if (document.activeElement === edge || !stage.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? list[list.length - 1] : list[0]).focus(); }
});
window.addEventListener("archive:session-ended", () => { if (mode) close(); });
