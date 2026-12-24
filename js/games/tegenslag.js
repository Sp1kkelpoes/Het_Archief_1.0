// TEGENSLAG: the full-screen stage. Runs the endless mode and the online duels.
// Music, radio and watchroom keep playing underneath; nothing here touches them.
import { FIELD, RATE, CHARGE, LIVES, createEndless, createRecorder } from "./tegenslag-engine.js";
import { createArena, createControls } from "./arena.js";
import { createDuel } from "./duel.js";

const $ = id => document.getElementById(id);
const app = () => window.ArchiveApp;
const sound = (name, options) => window.ArchiveSound?.play(name, options);
const number = value => Number(value || 0).toLocaleString(window.ArchiveI18n?.getLanguage() === "en" ? "en-GB" : "nl-NL");
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => new Promise(done => setTimeout(done, ms));

const stage = $("game-stage");
const call = $("gs-call");
let arena = null, controls = null;
let mode = null;             // "endless" or "duel"
let session = 0;             // goes up whenever a game is started or left
let loop = 0, last = 0;
let run = null, recorder = null, runId = null, seed = 0, paused = false, best = 0, backlog = 0;
let duel = null, queueTimer = 0, lobbyTimer = 0, foe = null, foeId = null, lastPoints = -1;
let returnFocus = null;
let onClosed = () => {};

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
  return session;
}
function screen(name) {
  stage.dataset.screen = name;
  stage.querySelectorAll(".gs-screen").forEach(node => node.classList.toggle("hidden", node.dataset.for !== name));
  controls?.enable(name === "play");
  if (name !== "play") requestAnimationFrame(() => stage.querySelector(`.gs-screen[data-for="${name}"] [data-first]`)?.focus({ preventScroll: true }));
}
export async function close() {
  session += 1;
  cancelAnimationFrame(loop);
  clearTimeout(queueTimer);
  clearInterval(lobbyTimer);
  const old = duel;
  const searching = stage.dataset.screen === "queue";
  duel = null; run = null; mode = null; paused = false;
  controls?.destroy(); controls = null;
  stage.classList.add("hidden");
  stage.dataset.screen = "idle";
  document.body.classList.remove("is-gaming");
  returnFocus?.focus?.({ preventScroll: true });
  if (old) await old.leave();
  else if (searching) await app().supabase.rpc("duel_queue_leave").then(() => {}, () => {});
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
async function countdown(id, until) {
  for (let left = 3; left > 0; left -= 1) {
    if (until) { const pause = until() - left * 700; if (pause > 0) await wait(pause); }
    if (id !== session) return false;
    $("gs-count").textContent = left;
    $("gs-count").classList.remove("is-on"); void $("gs-count").offsetWidth; $("gs-count").classList.add("is-on");
    sound("count");
    if (!until) await wait(620);
  }
  if (until) { const pause = until(); if (pause > 0) await wait(pause); }
  if (id !== session) return false;
  $("gs-count").classList.remove("is-on");
  sound("go");
  return true;
}
function meter(charge, armed) {
  $("gs-charge").querySelectorAll("i").forEach((node, i) => node.classList.toggle("is-full", i < charge));
  $("gs-arm").classList.toggle("is-ready", charge >= CHARGE);
  $("gs-arm").classList.toggle("is-armed", !!armed);
}
function put(id, value) { const node = $(id); if (node.textContent !== String(value)) { node.textContent = value; node.classList.remove("is-hit"); void node.offsetWidth; node.classList.add("is-hit"); } }
function face(img, person) {
  img.src = person?.avatar_url || "./assets/icons/profiel.svg";
  img.style.objectPosition = person?.avatar_position || "50% 50%";
}
async function person(id) {
  const { data } = await app().supabase.from("profiles").select("id,username,avatar_url,avatar_position").eq("id", id).maybeSingle();
  return data;
}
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
  if (!await countdown(id)) return;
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
function endlessView() {
  const g = run.game;
  return {
    me: { y: g.player.y, half: g.half }, foe: { y: g.foe.y, half: g.foe.half },
    balls: g.balls.map(ball => ({ key: ball, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, hot: ball.hot, waiting: g.wait > 0 || ball.hold > 0 })),
    incoming: g.wait <= 0 && g.balls.some(ball => ball.vx < 0 && ball.hold <= 0),
    outgoing: g.wait <= 0 && g.balls.every(ball => ball.vx > 0),
    charged: g.charge >= CHARGE, armed: g.armed > 0, fog: g.twists.includes("fog"), draft: g.draft,
    tension: Math.min(1, g.rally / 20), time: g.step / RATE
  };
}
function tickEndless(time) {
  if (!run || paused) return;
  const seconds = Math.min(.1, (time - last) / 1000);
  last = time;
  backlog += seconds * RATE;
  while (backlog >= 1 && !run.game.over) {
    backlog -= 1;
    const input = controls.read(run.game.player.y);
    recorder.add(input.target, input.arm);
    run.step(input.target, input.arm);
    for (const event of run.game.events) react(event);
  }
  const g = run.game;
  put("gs-me-score", number(g.score));
  meter(g.charge, g.armed > 0);
  arena.draw(endlessView(), seconds);
  if (g.over) { endEndless(); return; }
  loop = requestAnimationFrame(tickEndless);
}
function react(event) {
  if (event.type === "hit" || event.type === "counter") {
    const power = Math.min(1, (event.speed - 520) / 720);
    sound(event.type, { power });
    arena.burst(event.x, event.y, event.type === "counter" ? 2 : .4 + power, event.x < FIELD.w / 2 ? 1 : -1);
    if (event.type === "counter") say("Tegenslag!");
    else if (event.mine && run && run.game.rally > 0 && run.game.rally % 10 === 0) say("Rally van", run.game.rally);
  } else if (event.type === "wall") sound("wall");
  else if (event.type === "arm") sound("charge");
  else if (event.type === "miss") { sound("miss"); arena.burst(20, event.y ?? FIELD.h / 2, 2, 1); if (run) { lives(run.game.lives); say("Mis!"); } else say("Punt voor", foe?.username || "?"); }
  else if (event.type === "point") { sound("point"); arena.burst(FIELD.w - 20, event.y ?? FIELD.h / 2, 2, -1); say(event.hot ? "Doorgeslagen!" : "Raak!"); }
  else if (event.type === "edition") {
    put("gs-edition", event.number);
    $("gs-twists").replaceChildren(...event.twists.map(name => el("em", "", TWIST_NAMES[name])));
    say("Editie", event.number, ...event.twists.slice(0, 1).map(name => TWIST_NAMES[name]));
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
  stage.classList.add("is-frozen");
  await wait(reduced.matches ? 200 : 750);
  stage.classList.remove("is-frozen");
  if (id !== session) return;
  $("gs-title").textContent = record ? "Voorpagina!" : "Uitgedrukt";
  $("gs-final").textContent = number(g.score);
  $("gs-versus-result").classList.add("hidden");
  rows([["Editie gehaald", g.edition], ["Langste rally", g.bestRally], ["Teruggeslagen", g.hits], ["Beste score", number(Math.max(best, g.score))]]);
  $("gs-record").classList.toggle("hidden", !record);
  $("gs-again").textContent = "Nog een keer";
  $("gs-again").disabled = false;
  $("gs-note").textContent = "";
  screen("result");
  sound(record ? "win" : "stamp");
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
async function askPause() {
  if (mode === "endless" && run && !run.game.over && stage.dataset.screen === "play") {
    paused = true;
    cancelAnimationFrame(loop);
    screen("pause");
  } else if (mode === "duel") leaveDuel();
}
async function resume() {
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
async function leaveDuel() {
  const live = duel && duel.view().status === "live";
  if (live) {
    const question = "Weet je het zeker? Als je nu stopt, wint je tegenstander.";
    const sure = window.ArchiveDialog?.ask ? await window.ArchiveDialog.ask(question, { yes: "Stoppen", no: "Doorspelen" }) : window.confirm(question);
    if (!sure) return;
  }
  close();
}
document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "endless") askPause(); });

/* Duels --------------------------------------------------------------------------------- */
export async function findDuel() {
  const id = open("duel");
  screen("queue");
  const started = Date.now();
  const timer = setInterval(() => {
    if (id !== session || stage.dataset.screen !== "queue") { clearInterval(timer); return; }
    const seconds = Math.floor((Date.now() - started) / 1000);
    $("gs-queue-time").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    $("gs-queue-tip").classList.toggle("hidden", seconds < 20);
  }, 500);
  let first = true;
  const ask = async () => {
    if (id !== session) return;
    const { data, error } = await app().supabase.rpc(first ? "duel_queue_join" : "duel_queue_wait");
    // Left while the answer was on its way: give the place (or the match) back.
    if (id !== session) { if (data?.id) app().supabase.rpc("duel_leave", { p_match: data.id }).then(() => {}, () => {}); else app().supabase.rpc("duel_queue_leave").then(() => {}, () => {}); return; }
    $("gs-queue-error").classList.toggle("hidden", !error);
    if (!error) first = false;
    if (data?.id) { sound("note"); enter(data, id); return; }
    queueTimer = setTimeout(ask, 2500);
  };
  ask();
}
export async function createRoom() {
  const id = open("duel");
  screen("queue");
  const { data, error } = await app().supabase.rpc("duel_room_create");
  if (id !== session) { if (data?.id) app().supabase.rpc("duel_leave", { p_match: data.id }).then(() => {}, () => {}); return "left"; }
  if (error || !data?.id) { await close(); return "failed"; }
  enter(data, id);
  return null;
}
export async function joinRoom(code) {
  const { data, error } = await app().supabase.rpc("duel_room_join", { p_code: code });
  if (error) return "failed";
  if (data?.error) return data.error;
  enter(data, open("duel"));
  return null;
}
export function resumeDuel(state) { enter(state, open("duel")); }

async function enter(first, id) {
  clearTimeout(queueTimer);
  foe = null; foeId = null; lastPoints = -1;
  duel = createDuel({
    supabase: app().supabase, me: app().getUser().id,
    onState: (view, before) => { if (id === session) show(view, before, id); },
    onEvent: event => {
      if (id !== session) return;
      if (event.type === "offline") { stage.classList.add("is-offline"); return; }
      react(event);
    },
    onGone: () => { if (id === session) close(); }
  });
  person(app().getUser().id).then(mine => {
    [["gs-me-face", "gs-me-name"], ["gs-lobby-me-face", "gs-lobby-me-name"], ["gs-vs-me-face", "gs-vs-me-name"]].forEach(([img, name]) => { face($(img), mine); $(name).textContent = mine?.username || ""; });
  });
  const mine = duel;
  await mine.start(first);
  if (id !== session) mine.leave();
}
let shownStatus = null, shownId = null;
function show(view, before, id) {
  stage.classList.remove("is-offline");
  if (view.foe !== foeId) {
    foeId = view.foe;
    foe = null;
    paintFoe();
    if (foeId) { const wanted = foeId; person(foeId).then(data => { if (wanted === foeId && id === session) { foe = data; paintFoe(); } }); }
  }
  stage.classList.toggle("is-foe-away", !!view.away && view.status !== "done");
  const fresh = shownId !== view.id || shownStatus !== view.status || !["lobby", "versus", "play", "result"].includes(stage.dataset.screen);
  shownId = view.id; shownStatus = view.status;
  if (view.status === "lobby") {
    if (fresh) { lobby(view, id); }
    $("gs-code-box").classList.toggle("hidden", view.kind !== "private" || !!view.foe);
    $("gs-code").textContent = view.code || "";
    $("gs-lobby-me").classList.toggle("is-ready", view.ready);
    $("gs-lobby-foe").classList.toggle("is-ready", view.foeReady);
    $("gs-lobby-foe").classList.toggle("is-empty", !view.foe);
    $("gs-ready").disabled = !view.foe;
    $("gs-ready").textContent = view.ready ? "Toch niet klaar" : "Ik ben klaar";
    $("gs-ready").setAttribute("aria-pressed", String(view.ready));
    $("gs-lobby-title").textContent = view.foe ? "Tegenstander gevonden" : "Wachten op je tegenstander";
  }
  if (view.status === "live") {
    $("gs-me-score").textContent = view.score;
    $("gs-foe-score").textContent = view.foeScore;
    if (fresh) intro(view, id);
    if (lastPoints >= 0 && view.points !== lastPoints) $(view.event === `point${view.side}` ? "gs-me-score" : "gs-foe-score").classList.add("is-hit");
    lastPoints = view.points;
  }
  if (view.status === "done") {
    if (fresh) finish(view, id);
    $("gs-again").disabled = view.again || view.reason === "left";
    $("gs-again").textContent = view.again ? "Wachten op antwoord…" : view.foeAgain ? "Revanche aannemen" : "Revanche";
    if (view.reason !== "left") $("gs-note").textContent = view.event === `gone${3 - view.side}` ? "Je tegenstander is weg." : view.foeAgain && !view.again ? "Je tegenstander wil revanche!" : "";
    if (view.event === `gone${3 - view.side}`) $("gs-again").disabled = true;
  }
  if (view.status === "abandoned") { window.dispatchEvent(new CustomEvent("archive:game-note", { detail: "Het duel is afgebroken." })); close(); }
}
function paintFoe() {
  ["gs-foe-name", "gs-lobby-foe-name", "gs-vs-foe-name"].forEach(name => { $(name).textContent = foe?.username || (foeId ? "…" : ""); });
  ["gs-foe-face", "gs-lobby-foe-face", "gs-vs-foe-face"].forEach(img => face($(img), foe));
}
function lobby(view, id) {
  cancelAnimationFrame(loop);
  screen("lobby");
  clearInterval(lobbyTimer);
  const limit = $("gs-lobby-limit");
  limit.classList.toggle("hidden", view.kind !== "public");
  if (view.kind !== "public") return;
  // A public opponent should not wait for somebody who walked away.
  const end = Date.now() + 25000;
  lobbyTimer = setInterval(() => {
    if (id !== session || stage.dataset.screen !== "lobby") { clearInterval(lobbyTimer); return; }
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    $("gs-lobby-left").textContent = left;
    if (!left) { clearInterval(lobbyTimer); window.dispatchEvent(new CustomEvent("archive:game-note", { detail: "Niet iedereen was op tijd klaar." })); close(); }
  }, 250);
}
// Darken, red shapes, both players, VS, the field, the countdown. The server gives both
// players the same starting time, so a late arrival simply skips to where they should be.
async function intro(view, id) {
  clearInterval(lobbyTimer);
  arena.clear();
  meter(view.charge, false);
  const until = () => (duel ? duel.view().startsIn : 0);
  if (view.points === 0 && until() > 3400) {
    screen("versus");
    sound("tear");
    setTimeout(() => { if (id === session && stage.dataset.screen === "versus") sound("stamp"); }, 900);
    await wait(until() - 2700);
    if (id !== session || !duel || duel.view().status !== "live") return;
  }
  screen("play");
  controls.reset();
  last = performance.now();
  cancelAnimationFrame(loop);
  loop = requestAnimationFrame(tickDuel);
  if (view.points === 0 && until() > 300) countdown(id, until);
}
function tickDuel(time) {
  if (!duel || stage.dataset.screen !== "play") return;
  const seconds = Math.min(.1, (time - last) / 1000);
  last = time;
  const input = controls.read(tickDuel.y ?? FIELD.h / 2);
  const view = duel.frame(seconds, input);
  tickDuel.y = view.me.y;
  view.time = time / 1000;
  meter(duel.view().charge, view.armed);
  arena.draw(view, seconds);
  loop = requestAnimationFrame(tickDuel);
}
async function finish(view, id) {
  controls?.enable(false);
  // Freeze on the last ball first, then the result.
  if (stage.dataset.screen === "play") {
    stage.classList.add("is-frozen");
    await wait(reduced.matches ? 200 : 850);
    stage.classList.remove("is-frozen");
    if (id !== session) return;
  }
  cancelAnimationFrame(loop);
  $("gs-title").textContent = view.won ? "Gewonnen!" : "Verloren";
  $("gs-final").textContent = `${view.score}–${view.foeScore}`;
  $("gs-versus-result").classList.remove("hidden");
  $("gs-versus-result").textContent = foe?.username || "";
  rows([["Langste rally", view.bestRally], ["Punten", view.points]]);
  $("gs-record").classList.add("hidden");
  $("gs-retry").classList.add("hidden");
  $("gs-note").textContent = view.reason === "left" ? (view.won ? "Je tegenstander is weggegaan." : "Je was te lang weg.") : "";
  stage.classList.toggle("is-won", view.won);
  screen("result");
  sound(view.won ? "win" : "stamp");
}

/* Buttons --------------------------------------------------------------------------------- */
$("gs-resume").addEventListener("click", resume);
$("gs-restart").addEventListener("click", () => playEndless(best));
$("gs-again").addEventListener("click", () => {
  if (mode === "endless") { stage.classList.remove("is-won"); playEndless(best); return; }
  $("gs-again").disabled = true;
  duel?.again().catch(() => { $("gs-again").disabled = false; });
});
$("gs-ready").addEventListener("click", () => {
  const button = $("gs-ready");
  const value = button.getAttribute("aria-pressed") !== "true";
  button.disabled = true;
  duel?.ready(value).catch(() => {}).finally(() => { button.disabled = false; });
});
$("gs-pause").addEventListener("click", () => {
  if (stage.dataset.screen === "play") askPause(); else if (mode === "duel") leaveDuel(); else close();
});
stage.querySelectorAll("[data-leave]").forEach(button => button.addEventListener("click", () => (mode === "duel" ? leaveDuel() : close())));
$("gs-sound").addEventListener("click", () => {
  window.ArchiveSound?.set(!window.ArchiveSound.isOn());
  $("gs-sound").setAttribute("aria-pressed", String(!!window.ArchiveSound?.isOn()));
});
$("gs-sound").setAttribute("aria-pressed", String(!!window.ArchiveSound?.isOn()));
const invite = () => `${location.origin}${location.pathname}?duel=${$("gs-code").textContent}`;
$("gs-share").addEventListener("click", async () => {
  const url = invite();
  try {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Tegenslag", url }); return; }
    await navigator.clipboard.writeText(url);
    window.dispatchEvent(new CustomEvent("archive:game-note", { detail: "Uitnodiging gekopieerd." }));
  } catch (error) { if (error?.name !== "AbortError") window.dispatchEvent(new CustomEvent("archive:game-note", { detail: "Kopiëren lukte niet. Deel de code." })); }
});
// Keep the keyboard inside the stage while it is open.
stage.addEventListener("keydown", event => {
  if (event.key === "Escape" && stage.dataset.screen !== "play") { event.preventDefault(); if (stage.dataset.screen === "pause") resume(); else if (mode === "duel") leaveDuel(); else close(); return; }
  if (event.key !== "Tab") return;
  const list = [...stage.querySelectorAll("button:not([disabled]), input")].filter(node => node.getClientRects().length);
  if (!list.length) return;
  const edge = event.shiftKey ? list[0] : list[list.length - 1];
  if (document.activeElement === edge || !stage.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? list[list.length - 1] : list[0]).focus(); }
});
window.addEventListener("archive:session-ended", () => { if (mode) close(); });
