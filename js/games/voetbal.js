// Football: the full-screen stage. The room, the controls, the score bar and the 3D field
// come together here. Rules live in voetbal-engine.js, the network in voetbal-net.js.
import { PHASE, KINDS, PLACES, PITCH, FUEL, RATE, STAT, pack, teamOf, isKeeper, taking, minute, owner } from "./voetbal-engine.js?v=editie-9";
import { createFootball, levelsOf } from "./voetbal-net.js?v=editie-9";
import { createField } from "./voetbal-veld.js?v=editie-9";
import { loadThree } from "./speler.js?v=editie-9";
import { outfitOf } from "./outfits.js?v=editie-9";
import { who, portrait } from "./room.js?v=editie-9";
import { noise } from "./noise.js?v=editie-9";

const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const say2 = (nl, en) => (english() ? en : nl);
const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), coarse = window.matchMedia("(pointer: coarse)");
const wait = ms => new Promise(done => setTimeout(done, ms));
const tell = detail => window.dispatchEvent(new CustomEvent("archive:game-note", { detail }));
// "Heartbeat, Heartbreak", from the site's own library.
const SONG = "Heartbeat-Heartbreak";

const TEAMS = [null, "Archief FC", "Sporting Noord"], SHORT = [null, "ARC", "SPN"];
const NAMES = ["Van Dalen", "Bakker", "De Wit", "Mulder", "Janssen", "Visser", "Hendriks", "El Amrani", "Vermeer", "Okafor", "Smit",
  "Brouwer", "Kuipers", "Van Leeuwen", "Dekker", "Postma", "Yildiz", "Hoekstra", "Maas", "Silva", "Verhoeven", "Mensah"];
const ROLES = [["Keeper", "Goalkeeper"], ["Linksback", "Left back"], ["Verdediger", "Centre back"], ["Verdediger", "Centre back"], ["Rechtsback", "Right back"], ["Middenvelder", "Midfielder"], ["Middenvelder", "Midfielder"], ["Middenvelder", "Midfielder"], ["Linksbuiten", "Left winger"], ["Spits", "Striker"], ["Rechtsbuiten", "Right winger"]];
const RULES = [
  { key: "mode", label: "Wedstrijd", options: [["match", "Normaal"], ["pens", "Strafschoppen"], ["both", "Beide"]] },
  { key: "minutes", label: "Speeltijd", options: [[2, "2 min"], [4, "4 min"], [6, "6 min"], [10, "10 min"]] },
  { key: "ref", label: "Overtredingen", options: [[0, "Uit"], [1, "Normaal"], [2, "Streng"]] },
  { key: "extra", label: "Buitenspel", many: true, options: [["offside", "Aan"]] },
  { key: "fill1", label: TEAMS[1], options: [] }, { key: "fill2", label: TEAMS[2], options: [] }
];
const FILLS = [[1, "Makkelijk"], [2, "Normaal"], [3, "Goed"], [4, "Top"], [5, "GEM"], [6, "Gemengd"]];
RULES.forEach(rule => { if (rule.key.startsWith("fill")) rule.options = FILLS; });
const STANDARD = { mode: "both", minutes: 4, ref: 1, offside: true }, KEEP = Object.keys(STANDARD);
const SAVED = "ha-voetbal";
const stored = () => { try { return JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { return {}; } };
const saved = () => { const data = stored(), rules = { ...STANDARD }; KEEP.forEach(key => { if (data.rules?.[key] !== undefined) rules[key] = data.rules[key]; }); if (rules.ref > 2) rules.ref = 1; return { rules, fill: Array.isArray(data.fill) && data.fill.length === 2 ? data.fill : [2, 2], spot: data.spot >= 1 && data.spot <= 10 ? data.spot : 9 }; };
const remember = change => { try { localStorage.setItem(SAVED, JSON.stringify({ ...saved(), ...change })); } catch { /* private window */ } };

/* The stage ------------------------------------------------------------------------------------ */
document.body.insertAdjacentHTML("beforeend", `
<div id="sv-stage" class="game-stage sv-stage hidden" role="dialog" aria-modal="true" aria-label="Voetbal" data-screen="idle" data-mode="voetbal">
  <div id="sv-field" class="gs-field sv-field">
    <div id="sv-canvas" class="gs-canvas"></div>
    <div class="sv-bug"><span class="sv-side is-home"><i></i><b>${SHORT[1]}</b></span><b id="sv-score">0 – 0</b><span class="sv-side is-away"><b>${SHORT[2]}</b><i></i></span><span id="sv-time">00:00</span></div>
    <p id="sv-line" class="sv-line" role="status"></p>
    <div id="sv-banner" class="sv-banner" aria-hidden="true"><i class="sb-mark"></i><div><strong></strong><span></span></div></div>
    <div id="sv-again-tag" class="sv-replay">Herhaling</div>
    <p id="sv-hint" class="sv-hint" role="status"></p>
    <div class="sv-me"><b id="sv-number">9</b><div><strong id="sv-name"></strong><small id="sv-role"></small><span class="sv-fuel"><i id="sv-fuel"></i></span></div></div>
    <figure class="sv-radar" aria-hidden="true"><canvas id="sv-radar" width="336" height="216"></canvas><figcaption id="sv-ball"></figcaption></figure>
    <ul id="sv-keys" class="sv-keys" aria-hidden="true"></ul>
    <div id="sv-stick" class="sv-stick" aria-hidden="true"><i></i></div>
    <div id="sv-pad" class="sv-pad"><button type="button" data-act="lob">Hoog</button><button type="button" data-act="shoot">Schot</button><button type="button" data-act="sprint">Sprint</button><button type="button" data-act="pass">Pass</button></div>
    <p id="sv-lost" class="gs-warning sv-lost" role="status">Even wachten op de anderen…</p>
  </div>
  <div class="gs-tools sv-tools">
    <button id="sv-sound" type="button" aria-label="Spelgeluid" title="Spelgeluid"><i class="ico" data-ico="volume" aria-hidden="true"></i></button>
    <button id="sv-music" type="button" aria-label="Spelmuziek" title="Spelmuziek"><i class="ico" data-ico="muziekbibliotheek" aria-hidden="true"></i></button>
    <button id="sv-close" type="button" aria-label="Pauze of stoppen" title="Pauze of stoppen"><i class="ico" data-ico="sluiten" aria-hidden="true"></i></button>
  </div>
  <section class="gs-screen hidden" data-for="loading"><h2 class="gs-title">Voetbal</h2><p id="sv-loading" class="gs-lead" role="status">Het stadion wordt opgebouwd…</p><div class="gs-actions"><button class="secondary" type="button" data-leave data-first>Weggaan</button></div></section>
  <section class="gs-screen hidden" data-for="pause"><h2 class="gs-title">Pauze</h2>
    <dl class="sv-help"><div><dt><kbd>WASD</kbd></dt><dd>Lopen, ook met de pijltjes</dd></div><div><dt><kbd>Shift</kbd></dt><dd>Sprinten</dd></div><div><dt><kbd>Spatie</kbd></dt><dd>Pass, of vraag om de bal</dd></div><div><dt><kbd>E</kbd></dt><dd>Schieten, of tackelen</dd></div><div><dt><kbd>Q</kbd></dt><dd>Hoge bal of voorzet, of sliding</dd></div></dl>
    <div class="gs-actions"><button id="sv-resume" class="primary" type="button" data-first>Verder spelen</button><button class="secondary" type="button" data-leave>Stoppen</button></div></section>
  <section class="gs-screen gs-room hidden" data-for="lobby">
    <header class="rm-head"><p class="rm-code"><small>Code</small> <b id="sv-code"></b></p><button id="sv-share" class="secondary" type="button">Link kopiëren</button><label class="rm-open"><input id="sv-open" type="checkbox"><span>Iedereen mag binnenlopen</span></label></header>
    <div class="sv-names"><strong>${TEAMS[1]}</strong><span>Kies je plek</span><strong>${TEAMS[2]}</strong></div>
    <div id="sv-board" class="sv-board" role="group" aria-label="Opstelling"></div>
    <ul id="sv-people" class="sv-people"></ul>
    <form id="sv-rules" class="rm-rules"></form>
    <footer class="rm-foot"><p id="sv-note" class="gs-tip" role="status"></p><button class="secondary" type="button" data-leave>Weggaan</button><button id="sv-start" class="primary" type="button" data-first>Aftrappen</button></footer>
  </section>
  <section class="gs-screen gs-result hidden" data-for="result">
    <h2 id="sv-title" class="gs-title">Gewonnen</h2>
    <div class="sv-final"><strong>${TEAMS[1]}</strong><b id="sv-final">0 – 0</b><strong>${TEAMS[2]}</strong><small id="sv-final-more"></small></div>
    <div class="sv-report"><ul id="sv-story" class="sv-story"></ul><table id="sv-stats" class="sv-stats"><tbody></tbody></table></div>
    <p id="sv-after" class="gs-tip" role="status"></p>
    <div class="gs-actions"><button id="sv-again" class="primary" type="button" data-first>Nog een keer</button><button id="sv-change" class="secondary hidden" type="button">Regels of teams wijzigen</button><button class="secondary" type="button" data-leave>Stoppen</button></div>
  </section>
  <p id="sv-live" class="gs-live" aria-live="polite"></p>
</div>`);
const $ = id => document.getElementById(id);
const stage = $("sv-stage");
let field = null, net = null, session = 0, loop = 0, last = 0, shown = "", returnFocus = null, onClosed = () => {};
let people = Array(8).fill(null), levels = [], asked = { key: "", at: -1e9 }, heardGem = 0;

function screen(name) {
  stage.dataset.screen = name;
  stage.querySelectorAll(".gs-screen").forEach(node => node.classList.toggle("hidden", node.dataset.for !== name));
  if (name === "play") return;
  keys.clear(); touch.x = touch.z = 0; ACTIONS.forEach(what => { touch[what] = false; });
  noise.stand(0);
  requestAnimationFrame(() => stage.querySelector(`.gs-screen[data-for="${name}"] [data-first]`)?.focus({ preventScroll: true }));
}
function open() {
  session += 1;
  if (stage.classList.contains("hidden")) returnFocus = document.activeElement;
  stage.classList.remove("hidden");
  document.body.classList.add("is-gaming");
  noise.open(SONG, false);
  shown = "";
  screen("loading");
  return session;
}
export async function close() {
  session += 1;
  cancelAnimationFrame(loop);
  const old = net;
  net = null;
  hushed();
  screen("idle");
  stage.classList.add("hidden");
  field?.free(); field = null;
  $("sv-canvas").replaceChildren();
  noise.close();
  document.body.classList.remove("is-gaming");
  returnFocus?.focus?.({ preventScroll: true });
  if (old) await old.leave();
  onClosed();
}
export const setClosed = handler => { onClosed = handler; };
export const isOpen = () => !!net;

/* What the screen tells you -------------------------------------------------------------------- */
let banners = [], bannerTimer = 0, lineTimer = 0;
const colorOf = team => field?.kits()[team].shirt.colors[0] || (team === 1 ? "#c8102e" : "#f4f4f1");
function nextBanner() {
  const item = banners.shift(), box = $("sv-banner");
  clearTimeout(bannerTimer); bannerTimer = 0;
  box.className = "sv-banner";
  if (!item) return;
  const [title, more] = box.querySelectorAll("strong, span");
  title.textContent = item.title; more.textContent = item.more || "";
  box.style.setProperty("--team", item.team ? colorOf(item.team) : "#fff");
  void box.offsetWidth;
  box.classList.add("is-on", `is-${item.kind || "info"}`);
  $("sv-live").textContent = `${item.title} ${item.more || ""}`;
  bannerTimer = setTimeout(nextBanner, item.long ? 3400 : 2300);
}
function banner(item) { banners.push(item); if (!bannerTimer) nextBanner(); }
function comment(text, ms = 2300) {
  const node = $("sv-line");
  node.textContent = text; node.classList.add("is-on");
  clearTimeout(lineTimer);
  lineTimer = setTimeout(() => node.classList.remove("is-on"), ms);
}
function hushed() { banners = []; clearTimeout(bannerTimer); clearTimeout(lineTimer); bannerTimer = 0; $("sv-banner").className = "sv-banner"; $("sv-line").classList.remove("is-on"); }

/* Who is who ------------------------------------------------------------------------------------- */
const seatAt = (g, i) => g.pick.findIndex((man, s) => man === i && g.people[s]);
function nameOf(i, g) {
  if (i < 0) return "";
  const s = g ? seatAt(g, i) : -1;
  return (s >= 0 && people[s]?.name) || NAMES[i];
}
function gather(view) {
  levels = levelsOf(view.fill);
  people = view.seats.map(place => {
    if (!place.user) return null;
    const again = () => { if (net) { gather(net.view()); if (net.view().status === "lobby") lobby(net.view()); } };
    return { ...who({ user: place.user }, again), outfit: outfitOf(place.user, again) };
  });
}

/* Controls ------------------------------------------------------------------------------------------ */
const ACTIONS = ["pass", "shoot", "lob", "sprint"];
const keys = new Set(), touch = { x: 0, z: 0, pass: false, shoot: false, lob: false, sprint: false, id: null, ox: 0, oy: 0 };
const KEY = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "pass", KeyJ: "pass", KeyE: "shoot", KeyK: "shoot", KeyQ: "lob", KeyL: "lob", ShiftLeft: "sprint", ShiftRight: "sprint" };
document.addEventListener("keydown", event => {
  if (stage.dataset.screen !== "play" || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "Escape") { event.preventDefault(); askPause(); return; }
  const action = KEY[event.code];
  // A focused button in the corner must not be pressed by the space bar.
  if (action) { event.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); keys.add(action); }
});
document.addEventListener("keyup", event => { const action = KEY[event.code]; if (action) keys.delete(action); });
window.addEventListener("blur", () => keys.clear());
const stick = $("sv-stick");
$("sv-field").addEventListener("pointerdown", event => {
  if (event.pointerType === "mouse" || event.target.closest("button, a") || touch.id !== null) return;
  touch.id = event.pointerId; touch.ox = event.clientX; touch.oy = event.clientY;
  const box = $("sv-field").getBoundingClientRect();
  stick.style.left = `${event.clientX - box.left}px`; stick.style.top = `${event.clientY - box.top}px`;
  stick.classList.add("is-on");
});
document.addEventListener("pointermove", event => {
  if (event.pointerId !== touch.id) return;
  const dx = event.clientX - touch.ox, dy = event.clientY - touch.oy, d = Math.hypot(dx, dy), part = Math.min(1, d / 48);
  touch.x = d > 7 ? dx / d * part : 0; touch.z = d > 7 ? dy / d * part : 0;
  stick.firstElementChild.style.translate = `${touch.x * 48}px ${touch.z * 48}px`;
});
const lift = event => { if (event.pointerId !== touch.id) return; touch.id = null; touch.x = touch.z = 0; stick.classList.remove("is-on"); stick.firstElementChild.style.translate = "0 0"; };
document.addEventListener("pointerup", lift); document.addEventListener("pointercancel", lift);
const pad = Object.fromEntries([...$("sv-pad").children].map(button => [button.dataset.act, button]));
Object.entries(pad).forEach(([what, button]) => {
  const off = () => { touch[what] = false; button.classList.remove("is-down"); };
  button.addEventListener("pointerdown", event => { event.preventDefault(); touch[what] = true; button.classList.add("is-down"); try { button.setPointerCapture(event.pointerId); } catch { /* the finger is already gone */ } });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => button.addEventListener(type, off));
  button.addEventListener("contextmenu", event => event.preventDefault());
});
const penaltyView = g => KINDS[g.set.kind] === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot);
function read(g) {
  let x = (keys.has("right") - keys.has("left")) || touch.x, z = (keys.has("down") - keys.has("up")) || touch.z;
  const size = Math.hypot(x, z), on = what => keys.has(what) || touch[what];
  if (size > 1) { x /= size; z /= size; }
  // From behind the ball, left and right are the two corners of the goal.
  if (penaltyView(g)) { z = (keys.has("right") - keys.has("left") || touch.x) * g.set.dir * .92; x = 0; }
  return pack({ x, z, pass: on("pass"), shoot: on("shoot"), lob: on("lob"), sprint: on("sprint") });
}

/* What happens in the match ------------------------------------------------------------------------- */
let roar = 0, warned = 0;
function react({ type, by, value, game: g }) {
  if (type === "offline") { stage.classList.add("is-offline"); return; }
  if (type === "takeover") { comment(say2("Jij draait nu de wedstrijd", "You are running the match now")); return; }
  if (!g) return;
  field?.react(type, by, value, g);
  const view = net.view(), sound = noise.play, me = g.pick[view.seat - 1], time = g.so.on ? "" : `${minute(g)}'`, name = nameOf(by, g);
  const to = side => say2(`voor ${TEAMS[side]}`, `to ${TEAMS[side]}`);
  if (type === "pass") sound("ball", { power: .12 });
  else if (type === "lob" || type === "cross") sound("ball", { power: .45 });
  else if (type === "shot" || type === "blast") { sound("ball", { power: .3 + value / 140 }); roar = Math.max(roar, .55); }
  else if (type === "header") sound("ball", { power: .2 });
  else if (type === "bounce") sound("bounce", { power: Math.min(1, value / 14) });
  else if (type === "post") { sound("post"); sound("ooh"); comment(say2("Op de paal!", "Off the post!")); }
  else if (type === "save") { sound("glove"); if (value > 14) { sound("ooh"); comment(say2(`Redding van ${name}`, `Saved by ${name}`)); } }
  else if (type === "catch") sound("glove");
  else if (type === "slide" || type === "tackle") sound("studs");
  else if (type === "knock") sound("bounce", { power: 1 });
  else if (type === "call") { if (by === me) comment(say2("Je vraagt om de bal", "You call for the ball"), 900); }
  else if (type === "throw") comment(say2("Inworp ", "Throw-in ") + to(value));
  else if (type === "corner") { sound("whistle", { short: true }); comment(say2("Corner ", "Corner ") + to(value)); }
  else if (type === "goalkick") comment(say2("Doeltrap ", "Goal kick ") + to(value));
  else if (type === "offside") { sound("whistle"); comment(say2(`Buitenspel: ${name}`, `Offside: ${name}`), 2800); }
  else if (type === "foul") { sound("whistle"); comment(say2(`Overtreding van ${name}`, `Foul by ${name}`), 2800); }
  else if (type === "penalty") { sound("whistle"); roar = .9; banner({ title: say2("Strafschop", "Penalty"), more: TEAMS[value], team: value }); }
  else if (type === "yellow" || type === "red") banner({ title: type === "yellow" ? say2("Gele kaart", "Yellow card") : value === 2 ? say2("Tweede geel: rood", "Second yellow: red") : say2("Rode kaart", "Red card"), more: `${name} · ${TEAMS[teamOf(by)]} ${time}`, kind: type, team: teamOf(by) });
  else if (type === "goal") {
    const own = by >= 0 && teamOf(by) !== value;
    sound("net"); sound("crowd"); roar = 1;
    banner({ title: own ? say2("Eigen doelpunt", "Own goal") : say2("Doelpunt", "Goal"), more: `${name} ${time} · ${TEAMS[value]}`, kind: "goal", team: value, long: true });
  } else if (type === "scored" || type === "missed") { sound(type === "scored" ? "net" : "ooh"); if (type === "scored") sound("crowd"); roar = .8; banner({ title: type === "scored" ? say2("Raak", "Scored") : say2("Gemist", "Missed"), more: `${name} · ${TEAMS[value]}`, team: value }); }
  else if (type === "half") { sound("whistle", { long: true }); banner({ title: say2("Rust", "Half time"), more: `${TEAMS[1]} ${g.s1} – ${g.s2} ${TEAMS[2]}`, long: true }); }
  else if (type === "draw") { sound("whistle", { long: true }); banner({ title: say2("Gelijkspel", "All square"), more: say2("Strafschoppen beslissen", "Penalties will decide"), long: true }); }
  else if (type === "shootout") banner({ title: say2("Strafschoppen", "Penalty shoot-out"), more: say2("Om de beurt schieten en keepen", "Take turns to shoot and to save") });
  else if (type === "over") { sound("whistle", { long: true }); roar = .8; banner({ title: say2("Einde wedstrijd", "Full time"), more: `${TEAMS[1]} ${g.s1} – ${g.s2} ${TEAMS[2]}`, long: true }); }
}

/* Every frame ----------------------------------------------------------------------------------------- */
const put = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
function hint(g, me) {
  const shoot = coarse.matches ? say2("Schot", "Shoot") : "E", pass = coarse.matches ? "Pass" : say2("Spatie", "Space"), high = coarse.matches ? say2("Hoog", "High") : "Q", kind = KINDS[g.set.kind];
  if (penaltyView(g) && g.phase === PHASE.set) {
    if (g.set.by === me) return say2(`Richt met links en rechts. Houd ${shoot} vast voor hoogte en laat los.`, `Aim with left and right. Hold ${shoot} for height and let go.`);
    if (isKeeper(me)) return say2("Jij staat op doel. Houd links of rechts vast om te duiken.", "You are in goal. Hold left or right to dive.");
  }
  if (!taking(g, me)) return "";
  if (kind === "throw") return say2(`Jouw inworp. Richt en druk ${pass}.`, `Your throw. Aim and press ${pass}.`);
  if (kind === "corner") return say2(`Jouw corner. Houd ${high} vast voor een voorzet.`, `Your corner. Hold ${high} to cross.`);
  if (kind === "free") return say2(`Jouw vrije trap. ${pass} is kort, ${high} is hoog, ${shoot} is schieten.`, `Your free kick. ${pass} is short, ${high} is high, ${shoot} shoots.`);
  return say2(`Jouw aftrap. Richt en druk ${pass}.`, `Your kick-off. Aim and press ${pass}.`);
}
// What the buttons do right now depends on who has the ball.
let legend = "";
function paintKeys(g, me) {
  const holder = owner(g), state = holder === me || g.to === me ? "ball" : holder >= 0 && teamOf(holder) !== teamOf(me) ? "defend" : "support", key = `${state}${english()}`;
  if (key === legend) return;
  legend = key;
  const words = { ball: [["Pass", "Pass"], ["Schot", "Shoot"], ["Hoge bal", "High ball"]], defend: [null, ["Tackle", "Tackle"], ["Sliding", "Slide"]], support: [["Vraag de bal", "Call for it"], null, null] }[state].map(word => word && say2(...word));
  const list = [[say2("Spatie", "Space"), words[0]], ["E", words[1]], ["Q", words[2]], ["Shift", "Sprint"]];
  $("sv-keys").replaceChildren(...list.flatMap(([name, text]) => { if (!text) return []; const row = el("li"); row.append(el("kbd", "", name), el("span", "", text)); return [row]; }));
  [["pass", words[0], "Pass"], ["shoot", words[1], say2("Schot", "Shoot")], ["lob", words[2], say2("Hoog", "High")]].forEach(([what, text, rest]) => { pad[what].textContent = text || rest; pad[what].classList.toggle("is-idle", !text); });
}
const radar = $("sv-radar").getContext("2d");
function paintRadar(g, me) {
  const c = radar, w = 336, h = 216, x = v => w / 2 + v / PITCH.x * (w / 2 - 12), z = v => h / 2 + v / PITCH.z * (h / 2 - 12);
  c.clearRect(0, 0, w, h);
  c.strokeStyle = "rgba(255, 255, 255, .5)"; c.lineWidth = 2;
  c.strokeRect(12, 12, w - 24, h - 24);
  c.beginPath(); c.moveTo(w / 2, 12); c.lineTo(w / 2, h - 12); c.stroke();
  c.beginPath(); c.arc(w / 2, h / 2, 28, 0, 7); c.stroke();
  for (const s of [-1, 1]) c.strokeRect(s < 0 ? 12 : x(PITCH.x - PITCH.box), z(-PITCH.boxZ), x(PITCH.x) - x(PITCH.x - PITCH.box), z(PITCH.boxZ) - z(-PITCH.boxZ));
  g.men.forEach((m, i) => {
    if (!m.on) return;
    const person = seatAt(g, i) >= 0;
    c.beginPath(); c.arc(x(m.x), z(m.z), i === me ? 9 : 7, 0, 7);
    c.fillStyle = colorOf(teamOf(i)); c.fill(); c.lineWidth = i === me ? 4 : 2; c.strokeStyle = i === me ? "#ffe14d" : person ? "#fff" : "rgba(0, 0, 0, .75)"; c.stroke();
  });
  c.beginPath(); c.arc(x(g.ball.x), z(g.ball.z), 5, 0, 7); c.fillStyle = "#fff"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#000"; c.stroke();
}
function clockOf(g) {
  if (g.so.on) return say2("STRAF", "PENS");
  const part = 1 - g.clock / (g.rules.minutes * 30 * RATE), all = Math.floor(((g.half - 1) + Math.min(1, part)) * 45 * 60);
  return `${String(Math.floor(all / 60)).padStart(2, "0")}:${String(all % 60).padStart(2, "0")}`;
}
let slow = 0;
function tick(time) {
  if (!net || !field || stage.dataset.screen !== "play") return;
  const seconds = Math.min(.1, (time - last) / 1000), before = net.game();
  last = time;
  const frame = net.frame(seconds, read(before)), g = frame.game;
  if (!net) return;
  const now = net.view(), me = g.pick[frame.seat], { again } = field.draw(frame, seconds, people);
  put("sv-score", g.so.on ? `${g.so.a} – ${g.so.b}` : `${g.s1} – ${g.s2}`);
  put("sv-time", clockOf(g));
  put("sv-hint", again ? "" : hint(g, me));
  stage.classList.toggle("is-replay", again);
  stage.classList.toggle("is-stale", frame.stale);
  stage.classList.toggle("is-spot", penaltyView(g) || (g.so.on > 0 && g.so.n > 0));
  if (time - slow > 90) {
    slow = time;
    paintRadar(g, me); paintKeys(g, me);
    const holder = owner(g);
    put("sv-ball", holder >= 0 ? `${holder % 11 + 1} ${nameOf(holder, g)}` : "");
    if (me >= 0) { put("sv-number", String(me % 11 + 1)); put("sv-name", nameOf(me, g)); put("sv-role", say2(...ROLES[me % 11])); }
    const fuel = me >= 0 ? g.men[me].fuel / FUEL : 1;
    $("sv-fuel").style.scale = `${Math.max(0, fuel).toFixed(2)} 1`; $("sv-fuel").classList.toggle("is-low", fuel < .25);
    for (const side of [1, 2]) stage.style.setProperty(side === 1 ? "--home" : "--away", colorOf(side));
    roar = Math.max(0, roar - .02);
    noise.stand(penaltyView(g) ? .12 : Math.max(roar, .24 + (Math.abs(g.ball.x) > 30 ? .16 : 0)));
    coach(now, time, g);
  }
  loop = requestAnimationFrame(tick);
}
// GEM coaches the men it plays: now and then new tactics, and one line from the touchline.
function coach(now, time, g) {
  if (now.asker) {
    const key = [now.round, g.s1 + g.s2 + g.so.a + g.so.b, now.log.length, Math.floor(now.minute / 15)].join();
    if (key !== asked.key && time - asked.at > 14500) { asked = { key, at: time }; think(now); }
  }
  const { gem } = now;
  if (g.phase === PHASE.play && gem?.n > heardGem && gem.nl && time - warned > 4000) { heardGem = gem.n; warned = time; comment(`GEM: ${say2(gem.nl, gem.en)}`, 5200); }
}
function think(now) {
  app().supabase.functions.invoke("voetbal-gem", { body: { room: now.id } }).then(({ error }) => { if (error) console.warn("GEM:", error); }, () => {});
}

/* The state of the room -------------------------------------------------------------------------------- */
async function show(view, id) {
  stage.classList.remove("is-offline");
  gather(view);
  const key = `${view.round}:${view.status}`, fresh = key !== shown;
  shown = key;
  if (view.status === "lobby") { if (fresh) { cancelAnimationFrame(loop); hushed(); screen("lobby"); } lobby(view); return; }
  if (view.status === "live") {
    if (view.paused) { if (stage.dataset.screen !== "pause") { cancelAnimationFrame(loop); screen("pause"); } return; }
    if (fresh) { heardGem = 0; asked = { key: "", at: -1e9 }; legend = ""; roar = 0; hushed(); await play(id, true); } else if (stage.dataset.screen === "pause") await play(id);
    return;
  }
  if (fresh) finish(view, id);
  result(view);
}
async function play(id, first) {
  if (!field) {
    screen("loading");
    $("sv-loading").textContent = say2("Het stadion wordt opgebouwd…", "Building the stadium…");
    try {
      const THREE = await loadThree();
      if (id !== session) return;
      const canvas = el("canvas", "gs-canvas");
      $("sv-canvas").replaceChildren(canvas);
      field = createField(canvas, THREE, { calm: calm.matches });
    } catch (error) {
      console.warn("Voetbalveld:", error);
      if (id === session) $("sv-loading").textContent = say2("Dit apparaat kan het 3D-veld niet tonen.", "This device cannot show the 3D pitch.");
      return;
    }
  }
  if (id !== session || net?.view().status !== "live") return;
  screen("play");
  if (first) { noise.play("whistle", { short: true }); comment(`${TEAMS[1]} – ${TEAMS[2]}`, 2600); }
  field.resize();
  last = performance.now();
  cancelAnimationFrame(loop);
  loop = requestAnimationFrame(tick);
}
async function finish(view, id) {
  if (stage.dataset.screen === "play") {
    await wait(2600);
    if (id !== session || net?.view().status !== "done") return;
  }
  cancelAnimationFrame(loop);
  hushed();
  const g = net.game();
  $("sv-title").textContent = view.draw ? say2("Gelijkspel", "A draw") : view.won ? say2("Gewonnen", "You won") : say2("Verloren", "You lost");
  stage.classList.toggle("is-won", !!view.won);
  $("sv-final").textContent = `${view.s1} – ${view.s2}`;
  $("sv-final-more").textContent = view.p1 + view.p2 ? `${say2("Strafschoppen", "Penalties")} ${view.p1} – ${view.p2}` : "";
  // Goals and cards, with the names of whoever played there.
  const person = i => view.seats.find(place => place.user && (place.team - 1) * 11 + place.spot === i), named = i => (person(i) && people[person(i).seat - 1]?.name) || NAMES[i] || "";
  const words = { goal: say2("Doelpunt", "Goal"), own: say2("Eigen doelpunt", "Own goal"), yellow: say2("Gele kaart", "Yellow card"), red: say2("Rode kaart", "Red card") };
  $("sv-story").replaceChildren(...view.log.filter(([, what]) => words[what]).slice(-12).map(([when, what, by, value]) => {
    const row = el("li", `is-${what}${(what === "goal" || what === "own" ? value : teamOf(by)) === 2 ? " is-away" : ""}`);
    row.append(el("b", "", `${when}'`), el("i", "sb-mark"), el("span", "", what === "own" ? `${named(by)} (${words.own.toLowerCase()})` : named(by)));
    row.title = words[what];
    return row;
  }));
  if (!$("sv-story").children.length) $("sv-story").append(el("li", "is-none", say2("Geen doelpunten", "No goals")));
  const stat = (team, key) => g?.stat[(team - 1) * STAT.length + STAT.indexOf(key)] || 0, share = key => { const a = stat(1, key), b = stat(2, key), all = a + b || 1; return [Math.round(a / all * 100), 100 - Math.round(a / all * 100)]; }, percent = team => Math.round(stat(team, "good") / Math.max(1, stat(team, "passes")) * 100);
  const rows = [[say2("Balbezit", "Possession"), ...share("time").map(n => `${n}%`)], ...[["shots", "Schoten", "Shots"], ["target", "Op doel", "On target"]].map(([key, nl, en]) => [say2(nl, en), stat(1, key), stat(2, key)]), [say2("Passes aangekomen", "Pass accuracy"), `${percent(1)}%`, `${percent(2)}%`], ...[["tackles", "Ballen veroverd", "Tackles won"], ["corners", "Corners", "Corners"], ["fouls", "Overtredingen", "Fouls"]].map(([key, nl, en]) => [say2(nl, en), stat(1, key), stat(2, key)])];
  $("sv-stats").classList.toggle("hidden", view.rules.mode === "pens");
  $("sv-stats").tBodies[0].replaceChildren(...rows.map(([label, a, b]) => { const row = el("tr"); row.append(el("td", "", a), Object.assign(el("th", "", label), { scope: "row" }), el("td", "", b)); return row; }));
  screen("result");
  noise.play(view.won ? "win" : "stamp");
  if (view.asker) think(view);
}
function result(view) {
  const mine = view.seats[view.seat - 1], quote = view.gem?.nl && view.gem.n > heardGem ? `GEM: ${say2(view.gem.nl, view.gem.en)}` : "";
  $("sv-again").disabled = mine.again;
  $("sv-again").textContent = mine.again ? say2("Wachten op de rest…", "Waiting for the others…") : say2("Nog een keer", "Play again");
  $("sv-change").classList.toggle("hidden", !view.host);
  $("sv-after").textContent = !mine.again && view.seats.some(place => place.again) ? say2("Er wil iemand nog een keer!", "Somebody wants another match!") : quote;
}

/* The room --------------------------------------------------------------------------------------------- */
const form = $("sv-rules");
form.replaceChildren(...RULES.map(rule => {
  const set = el("fieldset", "rm-rule"), choices = el("div", "rm-choices");
  set.dataset.rule = rule.key;
  rule.options.forEach(([value, text]) => { const label = el("label"); label.append(Object.assign(document.createElement("input"), { type: rule.many ? "checkbox" : "radio", name: `sv-${rule.key}`, value }), el("span", "", text)); choices.append(label); });
  set.append(el("legend", "", rule.label), choices);
  return set;
}));
const run = promise => Promise.resolve(promise).then(() => {}, () => tell("Geen verbinding. Probeer het opnieuw."));
function send(isOpen = $("sv-open").checked) {
  const picked = key => form.querySelector(`[name="sv-${key}"]:checked`)?.value;
  const rules = { mode: picked("mode"), minutes: Number(picked("minutes")), ref: Number(picked("ref")), offside: form.querySelector('[name="sv-extra"]').checked }, fill = [Number(picked("fill1")), Number(picked("fill2"))];
  remember({ rules, fill });
  run(net?.setup(rules, fill, isOpen));
}
form.addEventListener("change", () => send());
$("sv-open").addEventListener("change", () => send());
$("sv-start").addEventListener("click", event => { const button = event.currentTarget; button.disabled = true; run(net?.begin()).finally(() => { button.disabled = false; }); });
async function sit(team, spot) {
  remember({ spot });
  if (net.view().team !== team) await net.side(team);
  await net.spot(spot);
}
// Both teams on one pitch. Every free shirt is a button.
const board = $("sv-board");
board.append(...Array.from({ length: 22 }, (_, i) => {
  const [x, z] = PLACES[i % 11], home = i < 11, button = Object.assign(el("button", `sv-shirt${home ? "" : " is-away"}`), { type: "button" }), across = isKeeper(i) ? 4.5 : 27 + x * 26;
  button.style.left = `${home ? across : 100 - across}%`; button.style.top = `${50 + (home ? z : -z) * 48}%`;
  button.addEventListener("click", () => run(sit(home ? 1 : 2, i % 11)));
  return button;
}));
function lobby(view) {
  $("sv-code").textContent = view.code || "";
  $("sv-open").checked = view.open; $("sv-open").disabled = !view.host;
  [...board.children].forEach((button, i) => {
    const team = teamOf(i), place = view.seats.find(item => item.user && item.team === team && item.spot === i % 11), full = view.team !== team && view.seats.filter(item => item.user && item.team === team).length >= 4;
    const looks = place && people[place.seat - 1], role = say2(...ROLES[i % 11]);
    button.classList.toggle("is-taken", !!place); button.classList.toggle("is-me", !!place?.me);
    button.disabled = isKeeper(i) || !!place || full;
    button.replaceChildren(looks ? portrait(looks) : el("b", "", i % 11 + 1), ...(looks ? [el("span", "", place.me ? say2("Jij", "You") : looks.name)] : []));
    button.title = `${role}${looks ? `: ${looks.name}` : ""}`; button.setAttribute("aria-label", `${TEAMS[team]}, ${button.title}`);
  });
  $("sv-people").replaceChildren(...view.seats.filter(place => place.user).map(place => {
    const item = el("li", place.me ? "is-me" : ""), looks = people[place.seat - 1], text = el("div");
    text.append(el("strong", "", looks.name), el("small", "", `${say2(...ROLES[place.spot])} · ${TEAMS[place.team]}`));
    item.append(portrait(looks), text);
    if (view.host && !place.me) { const button = Object.assign(el("button", "rm-small", say2("Verwijderen", "Remove")), { type: "button" }); button.addEventListener("click", () => run(net.kick(place.seat))); item.append(button); }
    return item;
  }));
  const values = { ...view.rules, fill1: view.fill[0], fill2: view.fill[1] };
  form.querySelectorAll("input").forEach(input => { const key = input.name.slice(3); input.checked = key === "extra" ? !!view.rules[input.value] : String(values[key]) === input.value; });
  form.querySelectorAll("fieldset").forEach(set => { set.disabled = !view.host; });
  $("sv-start").classList.toggle("hidden", !view.host);
  $("sv-note").textContent = view.host ? say2("Deel de code: tot acht mensen kunnen meedoen. De computer speelt de rest.", "Share the code: up to eight people can play. The computer plays the others.") : say2("Wachten tot de maker van de kamer aftrapt.", "Waiting for the host to kick off.");
}
function enter(first, id) {
  // The field is fetched while everybody is still choosing.
  loadThree().catch(() => {});
  const mine = createFootball({
    supabase: app().supabase, me: app().getUser().id,
    onState: view => { if (id === session) show(view, id); },
    onEvent: event => { if (id === session && net) react(event); },
    onGone: why => { if (id !== session) return; tell(why === "removed" ? "Je bent uit de kamer gehaald." : "Deze kamer bestaat niet meer."); close(); }
  });
  net = mine;
  mine.start(first);
  // Back to your favourite place, unless somebody is already there.
  const view = mine.view(), { spot } = saved();
  return view.status === "lobby" && view.seats[view.seat - 1].spot !== spot ? mine.spot(spot).catch(() => {}) : Promise.resolve();
}
export async function openPitch(change = {}) {
  const { rules, fill } = saved();
  const { data, error } = await app().supabase.rpc("voetbal_open", { p_rules: { ...rules, ...change.rules }, p_fill: change.fill || fill, p_open: false });
  if (error || !data?.id) return "failed";
  const settled = enter(data, open()), mine = net;
  if (change.start) run(settled.then(() => mine.begin()));
  return null;
}
export async function joinPitch(args) {
  const { data, error } = await app().supabase.rpc("voetbal_join", args);
  if (error || !data) return "failed";
  if (data.error) return data.error;
  enter(data, open());
  return null;
}

/* Buttons ----------------------------------------------------------------------------------------------- */
function askPause() {
  if (stage.dataset.screen !== "play" || !net) return;
  if (net.view().humans === 1) net.pause(true); else leave();
}
async function leave() {
  const view = net?.view();
  if (view?.status === "live" && view.humans > 1) {
    const question = "Weet je het zeker? De computer neemt je plek over.";
    const sure = window.ArchiveDialog?.ask ? await window.ArchiveDialog.ask(question, { yes: "Stoppen", no: "Doorspelen" }) : window.confirm(question);
    if (!sure) return;
  }
  close();
}
$("sv-resume").addEventListener("click", () => net?.pause(false));
$("sv-close").addEventListener("click", () => (stage.dataset.screen === "play" ? askPause() : leave()));
$("sv-again").addEventListener("click", () => { $("sv-again").disabled = true; net?.again().catch(() => { $("sv-again").disabled = false; }); });
$("sv-change").addEventListener("click", () => run(net?.lobby()));
stage.querySelectorAll("[data-leave]").forEach(button => button.addEventListener("click", leave));
document.addEventListener("visibilitychange", () => { if (!document.hidden || !net) return; noise.stand(0); if (net.view().humans === 1) askPause(); });
const paintSwitches = () => { $("sv-sound").setAttribute("aria-pressed", String(noise.isOn())); $("sv-music").setAttribute("aria-pressed", String(noise.isMusicOn())); };
$("sv-sound").addEventListener("click", () => { noise.setOn(!noise.isOn()); if (!noise.isOn()) noise.stand(0); paintSwitches(); });
$("sv-music").addEventListener("click", () => { noise.setMusic(!noise.isMusicOn()); paintSwitches(); });
window.addEventListener("archive:mute-changed", paintSwitches);
paintSwitches();
$("sv-share").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}?voetbal=${$("sv-code").textContent}`;
  try {
    if (navigator.share && coarse.matches) { await navigator.share({ title: say2("Voetbal", "Football"), url }); return; }
    await navigator.clipboard.writeText(url);
    tell("Link gekopieerd. Stuur hem naar je vrienden.");
  } catch (error) { if (error?.name !== "AbortError") tell("Kopiëren lukte niet. Deel de code."); }
});
stage.addEventListener("keydown", event => {
  if (event.key === "Escape" && stage.dataset.screen !== "play") { event.preventDefault(); event.stopPropagation(); if (stage.dataset.screen === "pause") net?.pause(false); else leave(); return; }
  if (event.key !== "Tab") return;
  const list = [...stage.querySelectorAll("button:not([disabled]), input:not([disabled]), a[href]")].filter(node => node.getClientRects().length);
  if (!list.length) return;
  const edge = event.shiftKey ? list[0] : list[list.length - 1];
  if (document.activeElement === edge || !stage.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? list[list.length - 1] : list[0]).focus(); }
});
window.addEventListener("archive:session-ended", () => { if (net) close(); });
