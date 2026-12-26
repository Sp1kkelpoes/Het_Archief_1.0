// Football: the full-screen stage. The room, the controls, the score bar and the 3D field
// come together here. Rules live in voetbal-engine.js, the network in voetbal-net.js.
import { PHASE, KINDS, MEN, EYE, POCKET, LOADS, OVERHEAD, skyAt, blowOf, planeX, LAWS, SORT, bodyOf, PLACES, PITCH, FUEL, RATE, STAT, GUNS, pack as press, shotOf, dirOf, teamOf, isKeeper, taking, minute, elapsed, owner, robbable, drawn, lodged, TOSS, flicked, heft, inReach, AWAY, SIREN, BUILT, craneAt } from "./voetbal-engine.js?v=editie-30";
import { createFootball, levelsOf } from "./voetbal-net.js?v=editie-30";
import { createField } from "./voetbal-veld.js?v=editie-30";
import { loadThree } from "./speler.js?v=editie-30";
import { loadBodies } from "./lijf.js?v=editie-30";
import { outfitOf } from "./outfits.js?v=editie-30";
import { who, portrait } from "./room.js?v=editie-30";
import { settings, paintSettings, stopAsking, isListening, codeOf, actionsOf, keyName, nameOfKey, ARMS, DANCES, nextLook, say } from "./voetbal-instel.js?v=editie-30";
import { COMPS, roundName } from "./voetbal-bond.js?v=editie-30";
import { noise } from "./noise.js?v=editie-30";
import { createVoices, ownScene } from "./voetbal-stem.js?v=editie-30";
import { createLedger, writePaper, printPaper } from "./voetbal-krant.js?v=editie-30";
import { HOUSE, NAMES, rosterOf } from "./voetbal-namen.js?v=editie-30";
import { createOddities, ODD } from "./voetbal-gek.js?v=editie-30";
import { crest, clubs as allClubs } from "./clubs.js?v=editie-30";
import { createPockets } from "./voetbal-zakken.js?v=editie-30";
import { graphics, createPace, keep } from "./voetbal-apparaat.js?v=editie-30";

const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const say2 = (nl, en) => (english() ? en : nl);
const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), coarse = window.matchMedia("(pointer: coarse)");
const wait = ms => new Promise(done => setTimeout(done, ms));
const tell = detail => window.dispatchEvent(new CustomEvent("archive:game-note", { detail }));
// Songs from the site's own library, with how long they take and from which second: part of the
// file name is enough. Спокойная ночь starts after four minutes, where it gets good.
// Heartbeat Heartbreak, L'Amour Toujours, Beneath the Mask, Весна, Hollow Purple, Спокойная ночь,
// When the Moon's Reaching Out Stars, Soviet Connections, L'Amour Toujours on the organ, cachalot, Iwatodai Dorm.
const SONGS = [["Heartbeat-Heartbreak", 135, 0, -13.8], ["DAgostino---LAmour", 241, 0, -10.4], ["mEpsyvKCV3k", 278, 0, -17.7], ["Rhythm-Is-A-Dancer", 222, 0, -11.1], ["JQl-xfER3RU", 268, 0, -11.7], ["BURN-THIS-SHIT-DOWN-House-Remix", 192, 0, -9.2], ["Hollow-Purple", 232, 0, -10.9], ["Persona-4---Specialist", 139, 0, -14.7], ["Better-Off-Alone", 175, 0, -10.9], ["ночь.mp3", 142, 240, -17.0], ["Xsy9K2pDxNQ", 165, 0, -10.5], ["r2dbCHxKLJ0", 208, 0, -12.0], ["Stereo-love", 184, 0, -11.5], ["FEN-Tavatli-Techno", 209, 0, -8.6], ["Soviet-connections", 171, 0, -12.2], ["Boom-boom-boom-boom", 171, 0, -10.1], ["Organ Version", 310, 0, -16.8], ["You-Could-Be-The-One", 141, 0, -10.2], ["Lamour-Toujours-x-Hardtekk", 145, 0, -6.2], ["cachalot", 120, 0, -7.1], ["Free-Your-Mind", 201, 0, -9.8], ["Rhythm-Of-The-Night", 267, 0, -17.2], ["49I8Q2o5mVs", 150, 0, -11.4], ["Modjo", 221, 0, -10.3], ["FEN-CHASE-B", 276, 0, -10.4], ["Do-To-Me-House", 145, 0, -12.8], ["Pax-Grand-Theft-Auto", 112, 0, -11.9], ["Nightcore---18-English", 175, 0, -8.1], ["DJ Gollum", 207, 0, -11.7]];

// What the two sides are called. A club brings its own name.
const TEAMS = [null, HOUSE[1].name, HOUSE[2].name], SHORT = [null, HOUSE[1].short, HOUSE[2].short];
const ROLES = [["Keeper", "Goalkeeper"], ["Linksback", "Left back"], ["Verdediger", "Centre back"], ["Verdediger", "Centre back"], ["Rechtsback", "Right back"], ["Middenvelder", "Midfielder"], ["Middenvelder", "Midfielder"], ["Middenvelder", "Midfielder"], ["Linksbuiten", "Left winger"], ["Spits", "Striker"], ["Rechtsbuiten", "Right winger"]];
const RULES = [
  { key: "plain", label: "Stijl", options: [[0, "Chaos"], [1, "Gewoon"]] },
  { key: "mode", label: "Wedstrijd", options: [["match", "Normaal"], ["pens", "Strafschoppen"], ["both", "Beide"]] },
  { key: "minutes", label: "Speeltijd", options: [[2, "2 min"], [4, "4 min"], [6, "6 min"], [10, "10 min"]] },
  { key: "ref", label: "Overtredingen", options: [[0, "Uit"], [1, "Normaal"], [2, "Streng"]] },
  { key: "fill1", label: "Niveau thuis", options: [] }, { key: "fill2", label: "Niveau uit", options: [] },
  { key: "tv", label: "Voetbalzender", options: [[0, "Alleen als iedereen erbij mag"], [1, "Altijd te zien"]] },
  { key: "extra", label: "Spelregels", many: true, options: [["offside", "Buitenspel"], ["overtime", "Verlenging bij gelijk"]] },
  { key: "chaos", label: "Gekke dingen", many: true, options: ODD }
];
const FILLS = [[1, "Makkelijk"], [2, "Normaal"], [3, "Goed"], [4, "Top"], [5, "GEM"], [6, "Gemengd"]];
RULES.forEach(rule => { if (rule.key.startsWith("fill")) rule.options = FILLS; });
const STANDARD = { plain: false, tv: false, overtime: false, mode: "both", minutes: 4, ref: 1, offside: true, ...Object.fromEntries(ODD.map(([key]) => [key, true])) }, KEEP = Object.keys(STANDARD);
const SAVED = "ha-voetbal";
const stored = () => { try { return JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { return {}; } };
export const saved = () => { const data = stored(), rules = { ...STANDARD }; KEEP.forEach(key => { if (data.rules?.[key] !== undefined) rules[key] = data.rules[key]; }); if (rules.ref > 2) rules.ref = 1; return { rules, fill: Array.isArray(data.fill) && data.fill.length === 2 ? data.fill : [2, 2], see: ["open", "club", "code"].includes(data.see) ? data.see : "open", spot: data.spot >= 1 && data.spot <= 10 ? data.spot : 9 }; };
export const remember = change => { try { localStorage.setItem(SAVED, JSON.stringify({ ...saved(), ...change })); } catch { /* private window */ } };

/* The stage ------------------------------------------------------------------------------------ */
document.body.insertAdjacentHTML("beforeend", `
<div id="sv-stage" class="game-stage sv-stage hidden" role="dialog" aria-modal="true" aria-label="Voetbal" data-screen="idle" data-mode="voetbal">
  <div id="sv-field" class="gs-field sv-field">
    <div id="sv-canvas" class="gs-canvas"></div>
    <div id="sv-says" class="sv-says" aria-hidden="true"></div>
    <div id="sv-glass" class="sv-glass" aria-hidden="true"></div>
    <div id="sv-end" class="sv-end" aria-hidden="true"><p></p><small></small></div>
    <div class="sv-bug"><span class="sv-side is-home"><i></i><b class="k-raw">${SHORT[1]}</b></span><b id="sv-score">0 – 0</b><span class="sv-side is-away"><b class="k-raw">${SHORT[2]}</b><i></i></span><span id="sv-time">00:00</span></div>
    <p id="sv-line" class="sv-line" role="status"></p>
    <p id="sv-law" class="sv-law"></p>
    <figure class="sv-goalcam" aria-hidden="true"><canvas id="sv-goalcam" width="384" height="216"></canvas><figcaption>Doelcamera</figcaption></figure>
    <div id="sv-banner" class="sv-banner" aria-hidden="true"><i class="sb-mark"></i><div><strong></strong><span></span></div></div>
    <div id="sv-again-tag" class="sv-replay">Herhaling</div>
    <p id="sv-hint" class="sv-hint" role="status"></p>
    <div class="sv-me"><b id="sv-number">9</b><div><strong id="sv-name"></strong><small id="sv-role"></small></div><p id="sv-hp" class="sv-vital is-hp"><em>HP</em><b>100</b><span><s></s><i></i></span></p><p id="sv-fuel" class="sv-vital is-fuel"><em>Stamina</em><b>100</b><span><i></i></span></p></div>
    <p id="sv-pocket" class="sv-pocket" aria-hidden="true"></p>
    <p id="sv-wanted" class="sv-wanted hidden" aria-hidden="true"><b></b><i></i><i></i><i></i><i></i><i></i></p>
    <div id="sv-gun" class="sv-gun" aria-hidden="true"><strong></strong><b></b><i></i></div>
    <figure class="sv-radar" aria-hidden="true"><canvas id="sv-radar" width="336" height="216"></canvas><figcaption id="sv-ball"></figcaption></figure>
    <div id="sv-sky" class="sv-sky hidden" aria-hidden="true">
      <i class="sk-blade"></i><i class="sk-blade"></i>
      <header><svg viewBox="0 0 100 90"><path d="M50 3 97 87H3Z" fill="#f6f3ec" stroke="#050505" stroke-width="5"/><path d="M22 60Q50 28 78 60 50 88 22 60Z" fill="#050505"/><circle cx="50" cy="59" r="11" fill="#e5000f"/><circle cx="54" cy="55" r="3.5" fill="#fff"/></svg><h2><b></b><b></b></h2></header>
      <p class="sk-time"><b></b><span></span></p>
      <div class="sk-aim"><svg viewBox="-60 -60 120 120"><path d="M0-52 45 26H-45Z" fill="none" stroke="#050505" stroke-width="8"/><path d="M0-52 45 26H-45Z" fill="none" stroke="#fff" stroke-width="4"/><path d="M-9 0H9M0-9V9" stroke="#e5000f" stroke-width="4"/></svg><i></i></div>
      <ol></ol><p class="sk-left"></p><p class="sk-help"></p>
    </div>
    <div id="sv-wheel" class="sv-wheel hidden" aria-hidden="true"><b></b></div>
    <div id="sv-dances" class="sv-wheel sv-dances hidden" aria-hidden="true"><b></b></div>
    <div id="sv-pockets" class="sv-wheel sv-dances hidden" aria-hidden="true"><b></b></div>
    <div id="sv-scope" class="sv-scope" aria-hidden="true"><i></i></div>
    <i id="sv-seek" class="sv-seek" aria-hidden="true"></i>
    <div id="sv-cross" class="sv-cross" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>
    <ul id="sv-keys" class="sv-keys" aria-hidden="true"></ul>
    <div id="sv-stick" class="sv-stick" aria-hidden="true"><i></i></div>
    <div id="sv-pad" class="sv-pad"><button type="button" data-act="lob">Hoog</button><button type="button" data-act="shoot">Schot</button><button type="button" data-act="sprint">Sprint</button><button type="button" data-act="pass">Pass</button><button type="button" data-act="jump">Spring</button><button type="button" data-act="slap">Slap</button><button id="sv-more" type="button" aria-expanded="false">Meer</button><span id="sv-extra" class="sv-extra"><button type="button" data-act="use">Neem</button><button type="button" data-act="poop">Poep</button><button type="button" data-act="puke">Kots</button><button type="button" data-do="pee">Plas</button><button type="button" data-do="pocket">Zakken</button><button type="button" data-act="reset">Reset</button></span></div>
    <p id="sv-lost" class="gs-warning sv-lost" role="status">Even wachten op de anderen…</p>
  </div>
  <div class="gs-tools sv-tools">
    <button id="sv-gear" type="button" aria-label="Instellingen" title="Instellingen"><i class="ico" data-ico="instellingen" aria-hidden="true"></i></button>
    <button id="sv-full" type="button" aria-label="Volledig scherm" title="Volledig scherm"><i class="ico" data-ico="volledig-scherm" aria-hidden="true"></i></button>
    <button id="sv-sound" type="button" aria-label="Spelgeluid" title="Spelgeluid"><i class="ico" data-ico="volume" aria-hidden="true"></i></button>
    <button id="sv-music" type="button" aria-label="Spelmuziek" title="Spelmuziek"><i class="ico" data-ico="muziekbibliotheek" aria-hidden="true"></i></button>
    <button id="sv-next" type="button" aria-label="Volgend nummer" title="Volgend nummer"><i class="ico" data-ico="next" aria-hidden="true"></i></button>
    <button id="sv-close" type="button" aria-label="Menu" title="Menu"><i class="ico" data-ico="sluiten" aria-hidden="true"></i></button>
  </div>
  <div id="sv-dried" class="sv-dried" aria-hidden="true"></div>
  <section class="gs-screen hidden" data-for="loading"><h2 class="gs-title">Voetbal</h2><p id="sv-loading" class="gs-lead" role="status">Het stadion wordt opgebouwd…</p><div class="gs-actions"><button class="secondary" type="button" data-leave data-first>Weggaan</button></div></section>
  <section class="gs-screen gs-room hidden sv-menu" data-for="pause">
    <header class="sv-set-head"><h2 id="sv-menu-title">Pauze</h2><button id="sv-resume" class="primary" type="button" data-first>Verder spelen</button></header>
    <div class="sv-menu-top"><p class="rm-code"><small>Code</small> <b class="sv-code"></b></p><button class="secondary" type="button" data-share>Link kopiëren</button><div class="sv-see"></div><button class="secondary" type="button" data-call>Club oproepen</button></div>
    <ul id="sv-crowd" class="sv-people"></ul>
    <div class="sv-menu-do"><button id="sv-reset" class="secondary" type="button">Nieuw lijf</button><button id="sv-switch" class="secondary" type="button">Van ploeg wisselen</button><button id="sv-setup" class="secondary" type="button">Instellingen</button><button class="secondary" type="button" data-leave>Stoppen</button></div>
    <dl id="sv-help" class="sv-help"></dl>
  </section>
  <section class="gs-screen gs-room hidden sv-settings" data-for="settings"><header class="sv-set-head"><h2>Instellingen</h2><button id="sv-back" class="primary" type="button" data-first>Terug</button></header><p class="gs-tip">Ctrl met W sluit in de browser een tabblad. Speel op volledig scherm, dan gebeurt dat niet.</p><div id="sv-panel" class="sv-panel"></div></section>
  <section class="gs-screen gs-room hidden" data-for="lobby">
    <header class="rm-head"><p class="rm-code"><small>Code</small> <b class="sv-code"></b></p><button class="secondary" type="button" data-share>Link kopiëren</button><div class="sv-see"></div><button class="secondary" type="button" data-call>Club oproepen</button></header>
    <div class="sv-names"><strong class="k-raw"></strong><span>Kies je plek</span><strong class="k-raw"></strong></div>
    <div id="sv-board" class="sv-board" role="group" aria-label="Opstelling"></div>
    <ul id="sv-people" class="sv-people"></ul>
    <form id="sv-rules" class="rm-rules"></form>
    <footer class="rm-foot"><p id="sv-note" class="gs-tip" role="status"></p><button class="secondary" type="button" data-leave>Weggaan</button><button id="sv-start" class="primary" type="button" data-first>Aftrappen</button></footer>
  </section>
  <section class="gs-screen gs-result hidden" data-for="result">
    <h2 id="sv-title" class="gs-title">Gewonnen</h2>
    <div class="sv-final"><strong class="k-raw"></strong><b id="sv-final">0 – 0</b><strong class="k-raw"></strong><small id="sv-final-more"></small></div>
    <div class="sv-report"><ul id="sv-story" class="sv-story"></ul><table id="sv-stats" class="sv-stats"><tbody></tbody></table></div>
    <p id="sv-after" class="gs-tip" role="status"></p>
    <div id="sv-paper"></div>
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
  if (name !== "settings") stopAsking();
  if (name === "pause") paintHelp();
  if (name === "play") return;
  voices.hush(); letLoose(); letGo(); shutWheels(); touch.x = touch.z = 0; PAD.forEach(what => { touch[what] = false; });
  noise.stand(0);
  requestAnimationFrame(() => stage.querySelector(`.gs-screen[data-for="${name}"] [data-first]`)?.focus({ preventScroll: true }));
}
// The voices stay on top, but the music is there all match long.
const loudness = () => (settings.look.music / 10) ** 1.25 * .95;
function open() {
  session += 1;
  if (stage.classList.contains("hidden")) returnFocus = document.activeElement;
  stage.classList.remove("hidden");
  document.body.classList.add("is-gaming");
  noise.open(SONGS, false, title => comment(`♪ ${title}`, 3200), { volume: loudness(), sunk: .5 });
  shown = "";
  screen("loading");
  return session;
}
export async function close() {
  session += 1;
  cancelAnimationFrame(loop);
  const old = net;
  pockets.close(); stage.classList.remove("is-trip", "is-rush"); net = null; endScene = null; voices.open(false); dried.replaceChildren(); glass.replaceChildren();
  hushed();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  screen("idle");
  stage.classList.add("hidden");
  field?.free(); field = null; photos = null;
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
let roster = [...NAMES];
function nameOf(i, g) {
  if (i < 0) return "";
  const s = g ? seatAt(g, i) : -1;
  return (s >= 0 && people[s]?.name) || roster[i];
}
function teamUp(view) {
  roster = rosterOf(view.clubs, { stars: view.rules.stars, here: new Set(people.filter(Boolean).map(person => person.name)) });
  [1, 2].forEach(team => {
    const club = view.clubs?.[team - 1]; TEAMS[team] = club?.name || HOUSE[team].name; SHORT[team] = club?.short || HOUSE[team].short;
    stage.querySelectorAll(".sv-names, .sv-final").forEach(box => { box.querySelectorAll("strong")[team - 1].textContent = TEAMS[team]; });
    stage.querySelectorAll(".sv-side b")[team - 1].textContent = SHORT[team];
  });
  field?.setClubs(view.clubs);
  // Two shirts that look alike: the visitors turn theirs round, as they do on the pitch.
  const [home, away] = view.clubs || [], parts = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), here = home?.c1 || "#c8102e", there = away?.c1 || "#f4f4f1", alike = away && Math.hypot(...parts(here).map((n, i) => n - parts(there)[i])) < 95;
  for (const [side, color] of [["home", here], ["away", alike ? away.c2 : there]]) {
    const n = parseInt(color.slice(1), 16), light = (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 150;
    $("sv-board").style.setProperty(`--${side}`, color); $("sv-board").style.setProperty(`--${side}-ink`, light ? "#111725" : "#fff");
  }
}
const CREW = [null, ["de knokploeg", "the heavies"], ["een hooligan", "a hooligan"], ["de ambulance", "the medics"], ["de scheidsrechter", "the referee"], null, ["het Front voor de Vierkante Bal", "the Front for the Square Ball"], ["een schaduwagent", "a shadow agent"], ["de knokploeg", "the heavies"], ["een streaker", "a streaker"]];
// Anybody on the pitch, also who does not play football.
const anybody = (i, g) => (i === -2 ? say2("het busje", "the van") : i < 0 ? "" : i < MEN ? nameOf(i, g) : say2(...(CREW[bodyOf(g, i).kind] || ["iemand", "somebody"])));
const any = list => list[Math.floor(Math.random() * list.length)];
const upper = text => text.charAt(0).toUpperCase() + text.slice(1);
function gather(view) {
  levels = levelsOf(view.fill);
  people = view.seats.map(place => {
    if (!place.user) return null;
    const again = () => { if (net) { gather(net.view()); if (net.view().status === "lobby") lobby(net.view()); } };
    return { ...who({ user: place.user }, again), outfit: outfitOf(place.user, again) };
  });
  teamUp(view);
  // Somebody walked in, or left, while you were playing.
  const now = view.seats.map(place => place.user || ""), was = company.id === view.id && view.status === "live" ? company.list : now;
  now.forEach((user, i) => { if (user && user !== view.me && !was.includes(user)) setTimeout(() => { comment(say2(`${people[i]?.name || "?"} doet mee`, `${people[i]?.name || "?"} joins in`), 3200); noise.play("stamp"); }, 600); });
  company = { id: view.id, list: now };
}
let company = { id: "", list: [] };

/* Controls ------------------------------------------------------------------------------------------ */
const PAD = ["pass", "shoot", "lob", "sprint", "jump", "slap", "use", "poop", "puke", "reset"];
const down = new Set(), touch = { x: 0, z: 0, pass: false, shoot: false, lob: false, sprint: false, jump: false, slap: false, use: false, poop: false, puke: false, reset: false, id: null, ox: 0, oy: 0 };
// Where the mouse is, and until when it still decides the direction after letting go.
const mouse = { x: 0, y: 0, there: false, until: 0, moved: 0, turned: 0 };
// What you carry. Typing 666 opens the cupboard, and closes it again.
const cupboard = { open: false, gun: 0, last: 1, typed: [], kills: 0, lock: -1, dance: 0, since: 0, still: new Set(), auto: { 1: true }, toss: false };
const modesOf = gun => (GUNS[gun]?.modes ? cupboard.auto[gun] ? "Auto" : "Semi" : TOSS[gun] ? cupboard.toss ? say2("Gooien", "Throw") : say2("Slaan", "Slash") : "");
let mode = "support";
// A quick click can be over before the game looks: it counts for a few ticks at least.
const lately = new Map(), isDown = code => down.has(code) || performance.now() - (lately.get(code) ?? -1e9) < 60;
const letGo = () => { down.clear(); lately.clear(); };
const playing = () => stage.dataset.screen === "play";
function draw(gun) {
  cupboard.gun = gun; cupboard.dance = 0; if (gun) cupboard.last = gun; else cupboard.lock = -1;
  noise.play(gun ? "reload" : "studs");
}
const unarmed = () => { const rules = net?.view().rules; return !!rules && (rules.plain || !rules.guns && !rules.sky); };
function secret(code) {
  if (code !== "Digit6" && code !== "Numpad6") { cupboard.typed = []; return false; }
  const now = performance.now();
  cupboard.typed = [...cupboard.typed.filter(at => now - at < 2500), now];
  if (cupboard.typed.length < 3) return false;
  cupboard.typed = [];
  if (unarmed()) { comment(say2("Geen wapens in deze wedstrijd", "No weapons in this match")); return true; }
  cupboard.open = !cupboard.gun; draw(cupboard.gun ? 0 : cupboard.last);
  if (cupboard.open) banner({ title: "666", more: say2(`${keyName("fire")} vuurt · ${keyName("reload")} herlaadt · ${keyName("wheel")} vasthouden: kies je wapen · ${keyName("holster")} doet weg`, `${keyName("fire")} fires · ${keyName("reload")} reloads · hold ${keyName("wheel")}: pick a weapon · ${keyName("holster")} puts away`), kind: "arms" });
  return true;
}
// Things that happen once per press.
function once(action) {
  if (aloft() && !["settings", "full"].includes(action)) { const n = /^gun[1-4]$/.test(action) ? Number(action.slice(3)) : action === "next" ? sky.load % 4 + 1 : 0; if (n) pickLoad(n); return; }
  if (action === "settings") { openSettings(); return; }
  if (action === "full") { fullscreen(); return; }
  if (action === "view") { const name = nextLook("view"); if (closeUp()) grab(); else letLoose(); comment(`${say2("Camera", "Camera")}: ${name}`, 1600); return; }
  if (action === "jump" && pockets.tap()) return;
  if (action === "dance") { if (!wheels.wheel.open() && !wheels.pocket.open()) wheels.dance.spin(!wheels.dance.open()); return; }
  if (action === "pocket") { if (!wheels.wheel.open() && !wheels.dance.open()) wheels.pocket.spin(!wheels.pocket.open()); return; }
  if (action === "pee") { pockets.pee(); return; }
  if (!cupboard.open) return;
  if (action === "mode") { const { gun } = cupboard; if (!modesOf(gun)) return; if (TOSS[gun]) cupboard.toss = !cupboard.toss; else cupboard.auto[gun] = !cupboard.auto[gun]; legend = ""; noise.play("dry"); comment(`${say(ARMS[gun - 1])}: ${modesOf(gun)}`, 1300); return; }
  // The wheel takes hold of whoever stands there. Only when nobody does, it is for aiming.
  if (action === "lock") { const g = net?.game(), me = g?.pick[net.view().seat - 1]; if (g && !(g.men[me]?.grip || inReach(g, me, grown() ? eyes.yaw : null) >= 0)) lockOn(); }
  else if (action === "holster") draw(cupboard.gun ? 0 : cupboard.last);
  else if (action === "next") draw(cupboard.gun % ARMS.length + 1);
  else if (action === "wheel") { if (!wheels.dance.open() && !wheels.pocket.open()) wheels.wheel.spin(!wheels.wheel.open()); }
  else if (/^gun\d+$/.test(action) && cupboard.gun !== Number(action.slice(3))) draw(Number(action.slice(3)));
}
function pressDown(code) {
  const actions = actionsOf(code);
  if (!down.has(code)) { down.add(code); lately.set(code, performance.now()); actions.forEach(once); if (actions.includes("left") || actions.includes("right")) mouse.turned = performance.now(); }
  return actions.length > 0;
}
document.addEventListener("keydown", event => {
  if (!playing() || event.metaKey) return;
  if (event.code === "Escape") { event.preventDefault(); if (!event.repeat) askPause(); return; }
  const code = codeOf(event);
  if (!event.repeat && secret(code)) { down.add(code); event.preventDefault(); return; }
  // Also with Ctrl held down: that is the slide. A focused button must not hear the space bar.
  if (pressDown(code)) { event.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); }
});
function letUp(code) { if (down.delete(code)) actionsOf(code).forEach(what => wheels[what]?.release()); }
document.addEventListener("keyup", event => { const code = codeOf(event); letUp(code); if (playing() && code === "AltLeft") event.preventDefault(); });
window.addEventListener("blur", () => { letGo(); shutWheels(); });
// The browser tells with every mouse event which buttons are down. That is the only truth: a
// button that was let go outside the window, or whose event never came, does not stay down.
const HELD = [1, 4, 2, 8, 16];                        // the bit of button 0, 1, 2, 3 and 4
function mouseNow(event) {
  if (event.pointerType && event.pointerType !== "mouse") return;
  const held = !!document.pointerLockElement;
  if (event.movementX || event.movementY || event.type === "pointerdown") {
    // With the mouse caught there is no cursor: then it moves by itself, for the wheels and a penalty.
    if (held) { mouse.x = Math.max(0, Math.min(innerWidth, mouse.x + event.movementX)); mouse.y = Math.max(0, Math.min(innerHeight, mouse.y + event.movementY)); } else { mouse.x = event.clientX; mouse.y = event.clientY; }
    if (event.type !== "pointerdown") turnHead(event.movementX, event.movementY);
    mouse.moved = performance.now(); mouse.there = true; }
  const mine = playing() && (event.target === document || !!event.target.closest?.("#sv-field") && !event.target.closest("button, a"));
  HELD.forEach((bit, i) => {
    const code = `Mouse${i}`;
    if (!(event.buttons & bit)) { if (down.has(code)) { letUp(code); mouse.until = performance.now() + 380; } } else if (mine && !down.has(code) && (event.type === "pointerdown" || event.type === "pointermove" && event.button === i)) {
      if (wheels.wheel.click() || wheels.dance.click() || wheels.pocket.click()) return;
      // The first click only catches the mouse.
      if (event.type === "pointerdown" && closeUp() && !held && !eyes.free) { grab(); return; }
      document.activeElement?.blur?.(); pressDown(code);
    }
  });
}
["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(type => document.addEventListener(type, mouseNow));
// No text selection, no scrolling with the middle button, no going back with a side button.
$("sv-field").addEventListener("mousedown", event => { if (playing()) event.preventDefault(); });
["mouseup", "auxclick"].forEach(type => document.addEventListener(type, event => { if (playing() && event.button > 0) event.preventDefault(); }));
$("sv-field").addEventListener("contextmenu", event => event.preventDefault());
$("sv-field").addEventListener("wheel", event => { if (event.ctrlKey && playing()) event.preventDefault(); if (aloft()) { if (Math.abs(event.deltaY) > 3 && performance.now() - (mouse.wheel || 0) > 160) { mouse.wheel = performance.now(); pickLoad((sky.load + (event.deltaY > 0 ? 0 : 2)) % 4 + 1); } return; } if (playing() && cupboard.gun && Math.abs(event.deltaY) > 3 && performance.now() - (mouse.wheel || 0) > 160) { mouse.wheel = performance.now(); draw((cupboard.gun + (event.deltaY > 0 ? 0 : ARMS.length - 2)) % ARMS.length + 1); } }, { passive: false });

/* Looking around ------------------------------------------------------------------------------------- */
// In your own eyes, or over your own shoulder, the mouse turns your head. yaw: which way over the
// pitch, pitch: up or down. free: this browser does not want to catch the mouse, then it works without.
const eyes = { yaw: 0, pitch: -.06, half: "", free: false, bound: false, spot: -1, loose: -1e9, no: 0 }, SPEED = { slow: .0013, mid: .0023, fast: .0038 };
const closeUp = () => settings.look.view !== "tv" && !coarse.matches;
const grown = () => closeUp() && field?.shot() === 4;
function turnHead(x, y) {
  if (playing() && aloft() && (document.pointerLockElement || eyes.free) && Math.abs(x) < 700 && Math.abs(y) < 700) {
    // Up there the mouse pushes the mark over the pitch.
    const g = net.game(), { yaw } = skyLook(g), k = SPEED[settings.look.turn] * 34, c = Math.cos(yaw), s = Math.sin(yaw); mark(sky.x + (-s * x - c * y) * k, sky.z + (c * x - s * y) * k); return;
  }
  if (!playing() || !grown() || spinning() || (!document.pointerLockElement && !eyes.free) || Math.abs(x) > 700 || Math.abs(y) > 700) return;
  const fast = SPEED[settings.look.turn] * Math.min(1, field.lens() / 62);
  if (cupboard.lock < 0) { eyes.yaw += x * fast; eyes.pitch = Math.max(-1.2, Math.min(1.1, eyes.pitch - y * fast)); }
}
function grab() {
  if (!playing() || document.pointerLockElement || eyes.free) return;
  mouse.x = innerWidth / 2; mouse.y = innerHeight / 2;
  // A browser refuses for a second after Escape. That is not a no for ever: the next click tries again.
  const failed = () => { if (!playing() || performance.now() - eyes.loose < 1800) return; eyes.no += 1; if (eyes.no > 1) eyes.free = true; };
  try { $("sv-field").requestPointerLock()?.catch?.(failed); } catch { failed(); }
}
const letLoose = () => { if (document.pointerLockElement) { eyes.bound = false; document.exitPointerLock(); } };
document.addEventListener("pointerlockchange", () => {
  const lost = eyes.bound && !document.pointerLockElement;
  eyes.bound = !!document.pointerLockElement; if (eyes.bound) eyes.no = 0; else eyes.loose = performance.now();
  // Escape lets the mouse go: that is a pause.
  if (lost && playing()) askPause();
});
// Look at the other goal at the kick-off, and into the pitch when you take something.
function faceUp(g, me) {
  const m = g.men[me]; if (!m) return;
  const key = `${g.half}${g.so.on ? g.set.team : ""}${me}`, dir = dirOf(g, teamOf(me)), mine = taking(g, me) ? `${g.set.kind}${g.set.x}${g.set.z}` : "";
  if (key !== eyes.half) { eyes.half = key; eyes.yaw = dir > 0 ? 0 : Math.PI; eyes.pitch = -.06; }
  if (mine !== eyes.spot) { eyes.spot = mine; if (mine) { const kind = KINDS[g.set.kind], x = kind === "corner" ? dir * (PITCH.x - 9) : kind === "throw" ? m.x + dir * 7 : dir * PITCH.x; eyes.yaw = Math.atan2(-m.z * (kind === "corner" ? .9 : 1), x - m.x); eyes.pitch = -.04; } }
}

/* The thing in the sky ------------------------------------------------------------------------------- */
// While you are up there: where your mark is on the pitch, and what falls when you click.
const sky = { x: 0, z: 0, load: 1, on: false, late: 0 };
const PAYLOADS = [
  ["Knokploeg", "Heavies", '<path d="M4 34Q32-10 60 34 53 27 46 34 39 27 32 34 25 27 18 34 11 27 4 34Z"/><path d="M5 34 30 54M18 34 31 52M46 34 33 52M59 34 34 54" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="51" r="4"/><path d="M26 56H38L36 64H28Z"/>'],
  ["Nitraatbom", "Nitrate bomb", '<path d="M32 64Q14 44 18 24L24 14H40L46 24Q50 44 32 64Z"/><path d="M14 2 24 12H40L50 2V16L40 20H24L14 16Z"/><path d="M19 32H45" stroke="var(--back)" stroke-width="5"/>'],
  ["Vuurwerk", "Fireworks", '<path d="M32 0 37 20 54 8 43 25 64 30 43 36 55 54 37 42 32 64 27 42 9 54 21 36 0 30 21 25 10 8 27 20Z"/><circle cx="32" cy="31" r="6" fill="var(--back)"/>'],
  ["Rookbom", "Smoke bomb", '<path d="M14 52Q0 50 3 38 5 28 16 29 17 12 33 13 46 13 48 27 62 26 62 40 61 52 48 52Z"/><path d="M12 60H52M20 43Q26 34 34 41 40 46 46 39" fill="none" stroke="var(--back)" stroke-width="4"/>']
];
const aloft = () => { const g = net?.game(); return !!g && g.skyT > 0 && g.skyBy >= 0 && g.skyBy === g.pick[net.view().seat - 1]; };
const mark = (x, z) => { sky.x = Math.max(-PITCH.edgeX, Math.min(PITCH.edgeX, x)); sky.z = Math.max(-PITCH.edgeZ, Math.min(PITCH.edgeZ, z)); };
const lineTo = (g, x, z) => { const at = skyAt(g.skyT); return { yaw: Math.atan2(z - at.z, x - at.x), tilt: -Math.atan2(at.y, Math.hypot(x - at.x, z - at.z)) }; };
// With the mouse caught the picture follows the mark. Without, it stays on the middle and the mark follows the mouse.
const caught = () => !!document.pointerLockElement || eyes.free, skyLook = g => (caught() ? lineTo(g, sky.x * .8, sky.z * .8) : lineTo(g, 0, 0));
function pickLoad(n) { if (sky.load === n) return; sky.load = n; noise.play("dry"); paintSky(net.game(), true); }
function paintSky(g, always = false) {
  const on = playing() && aloft(), box = $("sv-sky"), now = performance.now();
  if (on !== sky.on) {
    sky.on = on; box.classList.toggle("hidden", !on); stage.classList.toggle("is-sky", on);
    if (on) { const own = g.men[g.skyBy], side = own.x > 25 ? -1 : own.x < -25 ? 1 : dirOf(g, teamOf(g.skyBy)); mark(own.x + side * 18, own.z * .6); shutWheels(); sky.load = 1; always = true; } else if (cupboard.gun === EYE) draw(0);
  }
  if (!on) return;
  if (!caught() && mouse.there) { const at = field.pick(mouse.x, mouse.y, 0); if (at) mark(at.x, at.z); }
  const spot = field.project(sky.x, 0, sky.z), frame = fieldBox(), aim = box.querySelector(".sk-aim"); aim.style.translate = `${Math.round(spot.x - frame.left)}px ${Math.round(spot.y - frame.top)}px`; aim.classList.toggle("is-ready", !g.skyWait && g.skyLeft > 0);
  if (now > drone) { drone = now + 300; noise.play("motorVan", { power: .22 }); }
  if (!always && now - sky.late < 120) return;
  sky.late = now;
  const [title, time, left, help] = [box.querySelector("h2"), box.querySelector(".sk-time"), box.querySelector(".sk-left"), box.querySelector(".sk-help")], cards = box.querySelector("ol"), set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  set(title.children[0], "Illuminati"); set(title.children[1], say2("Luchtaanval", "Airstrike"));
  set(time.children[0], String(Math.max(0, Math.ceil((OVERHEAD - g.skyT) / RATE)))); set(time.children[1], say2("seconden", "seconds"));
  if (cards.children.length !== 4) cards.innerHTML = PAYLOADS.map(([, , art]) => `<li><kbd></kbd><svg viewBox="0 0 64 66" fill="currentColor">${art}</svg><strong></strong></li>`).join("");
  [...cards.children].forEach((card, i) => { card.classList.toggle("is-on", i + 1 === sky.load); set(card.children[0], keyName(`gun${i + 1}`)); set(card.children[2], say2(...PAYLOADS[i])); });
  if (left.children.length !== LOADS) left.replaceChildren(...Array.from({ length: LOADS }, () => el("i")));
  [...left.children].forEach((pip, i) => pip.classList.toggle("is-gone", i >= g.skyLeft));
  set(help, say2(`Muis mikt · ${keyName("fire")} laat vallen · ${keyName("reload")} hangt op`, `Mouse aims · ${keyName("fire")} drops · ${keyName("reload")} hangs up`));
}

/* Wheels: hold the key, point at one, let go ----------------------------------------------------------- */
// key: the action that opens it. icon(i) draws one, none: what the middle means, pick(n) gets 1 or more.
function createWheel(box, { list, icon, none, pick }) {
  const items = list.map((name, i) => { const item = el("div", "sv-arm"), q = (i / list.length - .25) * Math.PI * 2; item.style.left = `${50 + Math.cos(q) * 37}%`; item.style.top = `${50 + Math.sin(q) * 37}%`; return item; });
  box.append(...items); box.style.setProperty("--slice", `${360 / list.length}deg`);
  let choice = 0;
  const open = () => !box.classList.contains("hidden");
  function point() {
    if (!open()) return;
    const at = box.getBoundingClientRect(), x = mouse.x - at.left - at.width / 2, y = mouse.y - at.top - at.height / 2, n = list.length;
    choice = !moved || Math.hypot(x, y) < at.width * .13 ? 0 : (Math.round((Math.atan2(y, x) / (Math.PI * 2) + .25) * n) % n + n) % n + 1;
    items.forEach((item, i) => item.classList.toggle("is-on", i + 1 === choice));
    box.firstElementChild.textContent = choice ? say(list[choice - 1]) : say2(...none);
  }
  document.addEventListener("pointermove", point);
  let since = 0, moved = false;
  document.addEventListener("pointermove", event => { if (event.movementX || event.movementY) moved = true; }, true);
  return {
    open,
    // A short tap leaves it open: then a click picks one. Holding on and letting go works too.
    release() { if (open() && (choice || performance.now() - since > 300)) this.spin(false); },
    click() { if (!open()) return false; moved = true; point(); this.spin(false); return true; },
    spin(yes, cancel = false) {
      if (yes === open()) return;
      if (yes) { since = performance.now(); moved = false; if (document.pointerLockElement) { mouse.x = innerWidth / 2; mouse.y = innerHeight / 2; } items.forEach((item, i) => icon(item, i)); box.classList.remove("hidden"); point(); noise.play("dry"); return; }
      box.classList.add("hidden");
      if (!cancel) pick(choice);
    }
  };
}
let photos = null;
const pockets = createPockets({ field: $("sv-field"), plate: stage.querySelector(".sv-me"), play: (what, options) => noise.play(what, options), say: say2, key: keyName, name: i => anybody(i, net.game()), level: part => noise.setLevel(loudness() * part), muted: () => !!window.ArchiveSound?.isMuted() });
// An order from the pockets goes along with whatever else is pressed.
const pack = input => { const order = pockets.current(); return press(order ? { ...input, order, dance: 0 } : input); };
const wheels = {
  wheel: createWheel($("sv-wheel"), { list: ARMS, none: ["Wapen weg", "Holster"], pick: n => { if (n !== cupboard.gun) draw(n); }, icon: (item, i) => { if (!item.children.length) { photos ||= Object.values(field.pictures()); item.append(photos[i], el("small")); } item.lastElementChild.textContent = keyName(`gun${i + 1}`); } }),
  dance: createWheel($("sv-dances"), { list: DANCES, none: ["Kies een dansje", "Pick a dance"], pick: n => { if (n) { cupboard.dance = n; cupboard.since = performance.now(); cupboard.still = new Set(down); } }, icon: (item, i) => { if (!item.children.length) item.append(el("b")); item.firstElementChild.textContent = say(DANCES[i]); } }),
  pocket: createWheel($("sv-pockets"), { list: pockets.LIST, none: ["Je zakken", "Your pockets"], pick: n => pockets.pick(n), icon: (item, i) => { const g = net.game(), m = g.men[g.pick[net.view().seat - 1]]; if (!item.children.length) item.append(el("b"), el("small")); item.firstElementChild.textContent = say(pockets.LIST[i]); const n = m ? pockets.countOf(m, i) : -1; item.lastElementChild.textContent = n >= 0 ? String(n) : ""; item.classList.toggle("is-empty", !m || !pockets.usable(g, m, i)); } })
};
const spinning = () => wheels.wheel.open() || wheels.dance.open() || wheels.pocket.open();
const shutWheels = () => { wheels.wheel.spin(false, true); wheels.dance.spin(false, true); wheels.pocket.spin(false, true); };

/* The crosshair, and holding on to somebody --------------------------------------------------------- */
const cross = $("sv-cross");
let gap = 0, wounds = 0, shotAt = -1e9, hitAt = -1e9;
const alive = (g, k) => g.men[k]?.on && g.men[k].hp > 0;
// The nearest one on the screen; the other side counts first.
function nearestTo(g, me, x, y) {
  let best = -1, least = 1e9;
  g.men.forEach((m, k) => { if (k === me || !alive(g, k)) return; const at = field.project(m.x, 1.1, m.z), d = Math.hypot(at.x - x, at.y - y) * (teamOf(k) === teamOf(me) ? 3 : 1); if (at.seen && d < least) { least = d; best = k; } });
  return best;
}
function lockOn() {
  const g = net?.game(), me = g?.pick[net.view().seat - 1];
  if (!cupboard.gun || !field || !g) return;
  if (cupboard.lock >= 0) { cupboard.lock = -1; return; }
  cupboard.lock = nearestTo(g, me, mouse.x, mouse.y); if (cupboard.lock >= 0) noise.play("dry");
}
// Who you hold on to. When he is out it jumps to whoever is closest.
function heldOn(g, me) {
  if (cupboard.lock < 0) return null;
  if (!alive(g, cupboard.lock)) { const at = g.men[cupboard.lock], spot = field.project(at.x, 1.1, at.z); cupboard.lock = nearestTo(g, me, spot.x, spot.y); }
  return cupboard.lock >= 0 ? g.men[cupboard.lock] : null;
}
function paintCross(g, me, seconds) {
  const m = g.men[me], gun = GUNS[m?.gun], on = playing() && !!gun && gun.kind !== "call" && !m.down && !spinning() && (mouse.there || cupboard.lock >= 0 || grown()), now = performance.now(), near = grown();
  // Without a weapon a small dot shows where a kick will go.
  const dot = near && !on && playing() && !!m && !m.down && !spinning() && !m.dance;
  // Through the sights of the weapon itself there is no crosshair, only the mark of a hit.
  const down = on && near && field.first() && field.aiming() > .5 && gun.kind !== "blade" && m.gun !== 3 && m.gun !== 8; cross.classList.toggle("is-sights", down); $("sv-scope").classList.toggle("is-on", on && field.scope());
  cross.classList.toggle("is-on", on || dot);
  if (dot) { const box = fieldBox(); cross.dataset.kind = "dot"; cross.classList.remove("is-over", "is-locked", "is-hit"); cross.style.translate = `${Math.round(box.width / 2)}px ${Math.round(box.height / 2)}px`; }
  const sum = g.men.reduce((all, o, k) => all + (k === me || !o.on ? 0 : o.hp), 0);
  if (sum < wounds && now - shotAt < (gun?.kind === "throw" || gun?.kind === "rocket" ? 2600 : 260)) hitAt = now;
  wounds = sum;
  if (!on) return;
  const held = heldOn(g, me), box = fieldBox(), at = near ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : held ? field.project(held.x, held.down ? .4 : 1.15, held.z) : { x: mouse.x, y: mouse.y };
  // As wide as the bullets really go: the spread of the engine, in pixels on this screen.
  const far = near ? box.height / 2 / Math.tan(field.lens() * Math.PI / 360) : 420, wild = gun.kind === "cone" ? .17 : gun.kind === "ray" ? gun.wide * (Math.hypot(m.vx, m.vz) > 6 ? 1.7 : 1) * (eyes.ads ? .28 : 1) : 0;
  const push = Math.max(0, 1 - (now - shotAt) / 160) * (gun.push > 5 ? 14 : 5);
  gap += (Math.max(5, Math.min(170, wild * far)) + push - gap) * Math.min(1, seconds * 16);
  const over = held || near ? held || eyes.over >= 0 : g.men.some((o, k) => { if (k === me || !alive(g, k)) return false; const p = field.project(o.x, 1.1, o.z); return Math.hypot(p.x - at.x, p.y - at.y) < 34; });
  const friend = near && eyes.over >= 0 && eyes.over < MEN && teamOf(eyes.over) === teamOf(me); cross.classList.toggle("is-friend", friend); cross.classList.toggle("is-empty", !!m.load || !!gun.clip && !m.ammo); cross.style.setProperty("--load", m.load ? (1 - m.load / gun.load).toFixed(2) : 1);
  cross.dataset.kind = gun.kind === "blade" ? "blade" : gun.through ? "scope" : gun.kind;
  cross.style.translate = `${Math.round(at.x - box.left)}px ${Math.round(at.y - box.top)}px`; cross.style.setProperty("--gap", `${gap.toFixed(1)}px`);
  cross.classList.toggle("is-over", !!over); cross.classList.toggle("is-locked", !!held); cross.classList.toggle("is-hit", now - hitAt < 170);
}

/* Blood on the glass -------------------------------------------------------------------------------- */
const glass = $("sv-glass");
let stains = null;
// Six different stains, drawn once: ragged blots with threads and mist, thick and dark at the rim.
function stain() {
  const c = el("canvas"); c.width = c.height = 220; const p = c.getContext("2d"), r = () => Math.random() + Math.random() - 1;
  const blot = (x, y, size) => {
    const n = 22, wave = Array.from({ length: n }, () => 1 + r() * .2), at = k => { const q = k / n * Math.PI * 2, d = size * wave[k % n]; return [x + Math.cos(q) * d, y + Math.sin(q) * d]; };
    p.beginPath(); for (let k = 0; k <= n; k += 1) { const a = at(k), b = at(k + 1); p.quadraticCurveTo(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    const ink = p.createRadialGradient(x - size * .2, y - size * .25, 0, x, y, size * 1.2); ink.addColorStop(0, "rgba(110, 2, 8, .86)"); ink.addColorStop(.7, "rgba(80, 0, 6, .93)"); ink.addColorStop(1, "rgba(28, 0, 2, .95)"); p.fillStyle = ink; p.fill();
  };
  const way = Math.random() * 6.28, main = 13 + Math.random() * 17; blot(110, 110, main);
  for (let i = 0; i < 9; i += 1) { const q = way + r() * 1.5, d = main * (.9 + Math.random() * 2.3), size = 1.2 + Math.random() ** 2 * 7; blot(110 + Math.cos(q) * d, 110 + Math.sin(q) * d, size); if (i < 2) { p.strokeStyle = "rgba(66, 0, 6, .8)"; p.lineWidth = 1 + size * .4; p.beginPath(); p.moveTo(110, 110); p.lineTo(110 + Math.cos(q) * d, 110 + Math.sin(q) * d); p.stroke(); } }
  p.fillStyle = "rgba(82, 0, 7, .8)"; for (let i = 0; i < 90; i += 1) { const q = way + r() * 2.4, d = main + Math.random() ** .7 * 78; p.beginPath(); p.arc(110 + Math.cos(q) * d, 110 + Math.sin(q) * d, .4 + Math.random() ** 3 * 1.9, 0, 7); p.fill(); }
  return c.toDataURL();
}
function splash(many) {
  const gore = settings.look.gore;
  if (!gore || document.hidden) return;
  stains ||= Array.from({ length: 6 }, stain);
  for (let i = 0; i < many * (.4 + gore / 7); i += 1) {
    if (glass.children.length > 6 + gore * 3) glass.firstElementChild.remove();
    // More towards the edges: you still have to see what you are doing.
    const drop = el("i"), size = 60 + Math.random() ** 2 * (110 + gore * 16), q = Math.random() * 6.28, d = 26 + Math.random() * 30;
    drop.style.cssText = `left:${50 + Math.cos(q) * d}%;top:${46 + Math.sin(q) * d}%;width:${size}px;height:${size}px;background:url(${stains[Math.floor(Math.random() * 6)]}) 50% / contain no-repeat;--fat:${size * .022}px;--run:${size * .5}px;animation-duration:${3 + Math.random() * 3}s`;
    drop.addEventListener("animationend", () => drop.remove()); glass.append(drop);
  }
  // Some of it never comes off: it sticks to the score, the menus and the result.
  if (Math.random() < many * .09) dry();
}
const dried = $("sv-dried");
function dry() {
  stains ||= Array.from({ length: 6 }, stain);
  if (dried.children.length > 5 + settings.look.gore * 2) return;
  const spot = el("i"), size = 90 + Math.random() ** 2 * 260, side = Math.random(), low = Math.random() * 100;
  spot.style.cssText = `left:${side < .35 ? Math.random() * 9 : side < .7 ? 91 + Math.random() * 9 : low}%;top:${side < .7 ? low : side < .85 ? Math.random() * 7 : 93 + Math.random() * 7}%;width:${size}px;height:${size}px;rotate:${Math.random() * 360}deg;background:url(${stains[Math.floor(Math.random() * 6)]}) 50% / contain no-repeat`; dried.append(spot);
}

/* Full screen: there the browser lets go of Ctrl + W -------------------------------------------- */
async function fullscreen() {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen({ navigationUI: "hide" }); } catch { tell("Volledig scherm lukt niet in deze browser."); }
}
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement && net) navigator.keyboard?.lock?.(["Escape", "KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE", "KeyF", "KeyR", "KeyT", "KeyN", "Space", "Tab"]).catch(() => {});
  else navigator.keyboard?.unlock?.();
});
// Ctrl + W in a window cannot be stopped, but the browser will ask first.
window.addEventListener("beforeunload", event => { if (net?.view().status === "live" && (playing() || stage.dataset.screen === "pause")) event.preventDefault(); });
const stick = $("sv-stick");
$("sv-field").addEventListener("pointerdown", event => {
  if (event.pointerType === "mouse" || event.target.closest("button, a") || touch.id !== null) return;
  touch.id = event.pointerId; touch.ox = event.clientX; touch.oy = event.clientY;
  const box = fieldBox();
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
$("sv-pad").querySelectorAll("[data-do]").forEach(button => button.addEventListener("click", () => once(button.dataset.do)));
const pad = Object.fromEntries([...$("sv-pad").querySelectorAll("[data-act]")].map(button => [button.dataset.act, button]));
Object.entries(pad).forEach(([what, button]) => {
  const off = () => { touch[what] = false; button.classList.remove("is-down"); };
  button.addEventListener("pointerdown", event => { event.preventDefault(); touch[what] = true; button.classList.add("is-down"); try { button.setPointerCapture(event.pointerId); } catch { /* the finger is already gone */ } });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => button.addEventListener(type, off));
  button.addEventListener("contextmenu", event => event.preventDefault());
});
$("sv-more").addEventListener("click", event => event.currentTarget.setAttribute("aria-expanded", String($("sv-extra").classList.toggle("is-on"))));
// A new body, also asked for from the menu: held down for a moment, then the match has seen it.
let renew = 0;
// On a phone the same two buttons tackle and slide when the other side has the ball.
const thumb = { tackle: "shoot", slide: "lob" };
const penaltyView = g => KINDS[g.set.kind] === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot);
const STOPS = ["up", "down", "left", "right", "hit", "pass", "shoot", "lob", "tackle", "slide", "fire", "reload", "jump", "slap", "grab", "use", "poop", "puke", "reset"];
let struck = "", hauling = false, aimed = null, danced = -1, health = 100;
function read(g) {
  const spot = penaltyView(g), armed = playing() && cupboard.gun, near = grown() && (!spot || !!armed), live = playing() && !spinning(), borrowed = armed ? [...settings.keys.fire, ...settings.keys.reload, ...((near && GUNS[armed].kind !== "blade") || TOSS[armed] ? settings.keys.ads : [])] : [], me = g.men[g.pick[net.view().seat - 1]];
  // With a gun in your hands the key that fires does not kick as well.
  const key = what => live && settings.keys[what].some(code => code && isDown(code) && (["fire", "reload", "ads"].includes(what) || !borrowed.includes(code)));
  const thumbs = what => { const defend = mode === "defend"; return defend && (what === "shoot" || what === "lob") ? false : thumb[what] ? defend && touch[thumb[what]] : touch[what]; };
  if (me && aloft()) { const { yaw, tilt } = lineTo(g, sky.x, sky.z); aimed = null; eyes.ads = false; return pack({ gun: sky.load, fire: key("fire"), reload: key("reload"), aim: yaw, tilt }); }
  // With somebody in your hands the left button throws and the right one charges. What you still hold afterwards does nothing.
  if (me?.grip) {
    hauling = true; struck = "-"; const c = Math.cos(eyes.yaw), s = Math.sin(eyes.yaw); let x = (key("right") - key("left")) || touch.x, z = (key("down") - key("up")) || touch.z; const size = Math.hypot(x, z); if (size > 1) { x /= size; z /= size; }
    aimed = null; eyes.ads = false; let tilt;
    if (near) { faceUp(g, g.pick[net.view().seat - 1]); [x, z] = [-c * z - s * x, -s * z + c * x]; aimed = eyes.yaw; tilt = eyes.pitch + .12; mouse.until = performance.now() + 380; }
    else if (live && mouse.there && !coarse.matches && field && settings.look.aim === "mouse") { const at = field.pick(mouse.x, mouse.y, .2); if (at) aimed = Math.atan2(at.z - me.z, at.x - me.x); }
    return pack({ x, z, sprint: key("sprint") || touch.sprint, jump: key("jump") || touch.jump, grab: key("grab") || touch.slap, fire: key("hit") || key("fire") || touch.pass, ads: key("shoot") || key("ads") || touch.shoot, gun: armed || 0, aim: aimed ?? undefined, tilt });
  }
  if (hauling && !["hit", "fire", "shoot", "ads"].some(key) && !touch.pass && !touch.shoot && !touch.slap) hauling = false;
  // The left button hits. With the ball at your feet it passes, and at a penalty it shoots. It stays what it was while you hold it.
  if (hauling) struck = "-"; else if (!key("hit") || struck === "-") struck = ""; else if (!struck) struck = spot ? "shoot" : mode === "ball" || (me && taking(g, g.pick[net.view().seat - 1])) ? "pass" : "lob";
  const on = what => (hauling && ["shoot", "pass", "slap"].includes(what) ? false : key(what) || !!thumbs(what)) || struck === what, seize = coarse.matches && !!me && inReach(g, g.pick[net.view().seat - 1]) >= 0;
  let x = (key("right") - key("left")) || touch.x, z = (key("down") - key("up")) || touch.z;
  const size = Math.hypot(x, z), now = performance.now();
  if (size > 1) { x /= size; z /= size; }
  aimed = null; let tilt; eyes.ads = !hauling && near && !!armed && armed !== EYE && GUNS[armed].kind !== "blade" && key("ads");
  const toss = !hauling && armed && !!TOSS[armed] && (key("ads") || cupboard.toss && key("fire"));
  if (near && me) {
    faceUp(g, g.pick[net.view().seat - 1]);
    // Forward is where you look.
    const c = Math.cos(eyes.yaw), s = Math.sin(eyes.yaw); [x, z] = [-c * z - s * x, -s * z + c * x];
    if (["pass", "shoot", "lob", "tackle", "slide", "grab"].some(on)) mouse.until = now + 380;
  }
  const pointing = live && settings.look.aim === "mouse" && mouse.there && !coarse.matches && field;
  // From behind the ball, left and right are the two corners of the goal.
  if (spot && armed) {
    // A gun at a penalty: shoot where you look, and kick with whatever key the gun does not use.
    const mine = g.set.by === g.pick[net.view().seat - 1], side = key("right") - key("left") || touch.x;
    if (near && me) {
      const at = field.sight(g, g.pick[net.view().seat - 1]); eyes.over = at?.over ?? -1; aimed = at ? at.angle : eyes.yaw; tilt = at ? at.tilt : eyes.pitch;
      if (mine) { const off = Math.atan2(Math.sin(eyes.yaw - (g.set.dir > 0 ? 0 : Math.PI)), Math.cos(eyes.yaw - (g.set.dir > 0 ? 0 : Math.PI))) * g.set.dir; x = 0; z = side ? side * g.set.dir * .92 : Math.max(-1, Math.min(1, (me.z + Math.tan(Math.max(-1, Math.min(1, off))) * PITCH.spot) / (PITCH.goal - .42))); }
    } else if (me && field) {
      const at = field.pick(mouse.x, mouse.y, 0, g.set.dir * PITCH.x); z = side * g.set.dir * .92; x = 0;
      if (at) { aimed = Math.atan2(at.z - me.z, at.x - me.x); tilt = Math.atan2(Math.max(.1, at.y) - 1.55, Math.hypot(at.x - me.x, at.z - me.z)); if (!side) z = Math.max(-1, Math.min(1, at.z / (PITCH.goal - .42))); }
    }
  } else if (spot) {
    z = (key("right") - key("left") || touch.x) * g.set.dir * .92; x = 0;
    if (!z && pointing && mouse.moved > mouse.turned) { const at = field.pick(mouse.x, mouse.y, 0, g.set.dir * PITCH.x); if (at) z = Math.max(-1, Math.min(1, at.z / (PITCH.goal - .42))); }
  } else if (near && me) {
    const at = armed ? field.sight(g, g.pick[net.view().seat - 1]) : null; eyes.over = at?.over ?? -1;
    if (armed || now < mouse.until) { aimed = at ? at.angle : eyes.yaw; tilt = at ? at.tilt : Math.max(0, eyes.pitch); }
  } else if (pointing && me && (armed || now < mouse.until || [...down].some(code => code.startsWith("Mouse")))) {
    const at = field.pick(mouse.x, mouse.y, armed ? 1.2 : .2), from = !armed && Math.hypot(g.ball.x - me.x, g.ball.z - me.z) < 2.5 ? g.ball : me;
    if (at && Math.hypot(at.x - from.x, at.z - from.z) > .4) aimed = Math.atan2(at.z - from.z, at.x - from.x);
  }
  // Holding on to somebody: a rocket goes to where he will be.
  const held = armed && me && !spot ? heldOn(g, g.pick[net.view().seat - 1]) : null;
  if (held) { const gun = GUNS[armed], late = gun.kind === "rocket" || gun.kind === "throw" ? Math.hypot(held.x - me.x, held.z - me.z) / (gun.kind === "rocket" ? 27 : 12) : 0; aimed = Math.atan2(held.z + held.vz * late - me.z, held.x + held.vx * late - me.x); if (near) { let turn = aimed - eyes.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); eyes.yaw += turn * .3; eyes.pitch += (-.03 - eyes.pitch) * .2; tilt = Math.atan2((held.down ? .3 : 1.2) + (held.y || 0) - 1.55, Math.hypot(held.x - me.x, held.z - me.z)); } }
  if (armed && !hauling && (key("fire") || toss)) { shotAt = now; field.skip(); }
  if (cupboard.dance) {
    // Keys you were still holding when you picked it do not stop the dance, a new one does.
    cupboard.still.forEach(code => { if (!down.has(code)) cupboard.still.delete(code); });
    if (![...down, ...[...lately.keys()].filter(isDown)].some(code => !cupboard.still.has(code) && actionsOf(code).some(what => STOPS.includes(what))) && !touch.x && !touch.z && !PAD.some(what => touch[what])) return pack({ dance: cupboard.dance });
    cupboard.dance = 0;
  }
  return pack({ x, z, pass: on("pass"), shoot: on("shoot"), lob: on("lob"), sprint: on("sprint"), tackle: on("tackle"), slide: on("slide"), jump: on("jump"), slap: on("slap") && !(seize && touch.slap), grab: key("grab") || seize && touch.slap, bare: key("bare"), van: key("van"), use: key("use") || touch.use || pockets.sips(), poop: key("poop") || touch.poop, puke: key("puke") || touch.puke, reset: key("reset") || touch.reset || now < renew, fire: armed && key("fire") && !toss && !hauling, reload: armed && key("reload"), gun: armed || 0, aim: aimed ?? undefined, tilt, ads: toss || eyes.ads && !!armed, semi: !!GUNS[armed]?.modes && !cupboard.auto[armed] });
}

/* What happens in the match ------------------------------------------------------------------------- */
let roar = 0, warned = 0, dying = -1, faint = 0;
const LAW = [null, ["Doelpunten tellen dubbel", "Goals count double"], ["Reuzenbal", "Giant ball"], ["Maanzwaartekracht", "Moon gravity"], ["IJsvloer", "Ice rink"], ["Corner is strafschop", "A corner is a penalty"], ["Hete bal: hij ontploft", "Hot ball: it blows up"]];
const ledger = createLedger();
// The same in numbers, for the newspaper: minute, what, who, by whom, with which weapon.
let story = [];
function chronicle(type, by, value, g) {
  if (by < 0 || by >= MEN || !["dead", "revived", "grave", "kaboom", "cuffed", "goal", "own", "red"].includes(type)) return;
  const own = type === "goal" && teamOf(by) !== value; story.push([Math.max(1, minute(g)), own ? "own" : type, by, type === "dead" || type === "revived" ? (value >= -2 && value < MEN && value !== by ? value : -1) : -1, type === "dead" && value >= 0 ? Math.min(13, bodyOf(g, value)?.gun || 0) : 0]);
}
// What is worth telling: first what happens least.
const WORTH = { kaboom: 5, grave: 4, revived: 4, cuffed: 3, red: 3, limb: 2, dead: 2, goal: 1, own: 4 };
function factsOf(view) {
  const g = net.game(), all = [...story, ...ledger.list().filter(item => item.kind === "limb").map(item => [item.minute, "limb", item.who, -1, 0])], told = all.sort((a, b) => WORTH[b[1]] - WORTH[a[1]]).slice(0, 14).sort((a, b) => a[0] - b[0]);
  return { round: view.round, counts: ledger.counts(), told, names: Array.from({ length: MEN }, (_, i) => nameOf(i, g)) };
}
// Gemini writes the paper while you look at the score; until then there is the one from this browser.
async function printing(view, id) {
  const { supabase } = app(), body = { room: view.id, facts: factsOf(view) }, waits = view.runs ? [0, 9000, 14000, 20000] : [9000, 9000, 14000];
  for (const [n, ms] of waits.entries()) {
    await wait(ms); if (id !== session || net?.view().round !== view.round || net.view().status !== "done") return;
    if (view.runs || n) await supabase.functions.invoke("voetbal-krant", { body }).catch(() => {});
    const { data } = await supabase.rpc("voetbal_paper", { p_room: view.id, p_round: view.round }); if (id !== session || net?.view().round !== view.round || net.view().status !== "done") return;
    if (data?.body) { $("sv-paper").replaceChildren(printPaper(data)); return; }
  }
}
const voices = createVoices($("sv-says"), { duck: noise.duck, allowed: () => noise.isOn() && !window.ArchiveSound?.isMuted(), place: i => { const g = net?.game(); if (!g || !field || !playing() || i < 0) return null; const m = bodyOf(g, i); return m?.on ? field.project(m.x, (m.down || m.hp <= 0 ? .75 : 2.25) + (m.y || 0), m.z) : null; } });
// Everything that has nothing to do with football: what you hear, who screams, and what the paper writes about it.
function chaos(type, by, value, g, me) {
  const sound = noise.play, gory = settings.look.gore > 0, m = by >= 0 ? bodyOf(g, by) : null, own = g.men[me], d = m && own ? Math.hypot(m.x - own.x, m.z - own.z) : 25, loud = Math.max(.15, 1 - d / 40), now = Math.max(1, minute(g)), close2 = d < 26;
  if (type === "wheel") { if (by === me) pockets.spin(!!value); return; }
  if (type === "taxi" && by === me) pockets.ride();
  if (type !== "cough" && odd(type, by, value, { d, me, g })) return;
  const other = type === "boot" || type === "stamp" ? blowOf(value).who : value, talk = (i, kind, more) => { const b = i >= 0 ? bodyOf(g, i) : null; return b && own ? voices.speak(i, kind, { d: Math.hypot(b.x - own.x, b.z - own.z), ...more }) : false; };
  if (type === "boot") { const { power, fist } = blowOf(value); ledger.add("boot"); if (close2) { sound(power < .3 || fist ? "punch" : "boot", { power }); if (fist && power > .5) sound("boot", { power }); if (power > .5 && gory) { sound("crack"); if (other === me || by === me) splash(3); } if (Math.random() < .5) talk(other, "pain", { important: power > .5 ? 1 : 0 }); else if (Math.random() < .4) talk(by, "hit"); } }
  else if (type === "stamp") { const { power } = blowOf(value), o = bodyOf(g, other); ledger.add("stamp"); if (close2) { sound("stampOn", { power }); if (gory && (o.hp < -40 || power > .5)) { sound(o.hp < -150 ? "burstOpen" : "rip"); } if (by === me && gory) splash(1.4 + power * 3); if (o.hp > 0) talk(other, "beg", { important: 1, names: { who: anybody(by, g) } }); else if (Math.random() < .3) talk(by, "kill"); } }
  else if (type === "crack") { ledger.add("crack", { victim: anybody(by, g), minute: now }); if (close2) { sound("crack"); if (Math.random() < .6) { sound("scream", { power: loud, high: .8 + by % 5 * .12 }); talk(by, "pain", { important: 1 }); } } if (by === me) { splash(4); comment(value > 2 ? say2("Je been is gebroken. Je hinkt verder.", "Your leg is broken. You limp on.") : say2("Je arm is gebroken", "Your arm is broken"), 2600); } }
  else if (type === "cannon") { if (close2) { sound("boot", { power: 1 }); sound("crack"); talk(by, "pain", { important: 1 }); } comment(say2(`${anybody(by, g)} vangt een kanonskogel op`, `${anybody(by, g)} stops a cannonball`)); }
  else if (type === "beg") { ledger.add("beg"); if (close2) { sound("sob", { power: loud }); sound("groan", { power: loud }); } talk(by, "beg", { important: 1, names: { who: anybody(value, g) || say2("jij daar", "you there") } }); }
  else if (type === "dead") {
    const killer = value >= 0 ? bodyOf(g, value) : null; if (by < MEN) ledger.add("dead", { victim: nameOf(by, g), by: value >= 0 && value !== by ? upper(anybody(value, g)) : "", gun: killer?.gun || 0, number: by % 11 + 1, minute: now, sort: g.nuke >= SIREN && g.nuke < SIREN + 90 ? "nuke" : g.crater > 0 && g.crater < 90 ? "bomb" : value === -2 ? "van" : m.fit !== undefined && fits.has(by) ? "fit" : "" });
    if (close2 && gory) { sound("rip"); sound("spurt"); if (GUNS[killer?.gun]?.push > 5 || Math.random() < .4) sound("burstOpen"); if (Math.random() < .6) sound("scream", { power: loud, high: .75 + by % 6 * .11 }); }
    if (killer && value !== by && value < MEN && seatAt(g, value) < 0 && close2 && Math.random() < .35 && gossip(g, me, ["moord"], value)) sound("laugh", { power: loud });
    else if (killer && value !== by && Math.random() < .75) { if (talk(value, killer.kind === SORT.thug ? "thug" : killer.kind === SORT.fan ? "fan" : killer.kind === SORT.front ? "front" : killer.kind === SORT.shade ? "shade" : killer.pull ? "sad" : "kill", { important: 1 }) && !killer.kind) sound("laugh", { power: loud }); }
    if (by === me) { dying = me; splash(12); }
  }
  else if (type === "pull") {
    ledger.add(value === POCKET ? "pull" : "snap"); sound("knife", { power: loud * .5 }); if (value !== POCKET) sound("sob", { power: loud });
    if (d < 30) { talk(by, value === POCKET ? "pocket" : "sad", { important: 1 }); const who = anybody(by, g); comment(value === POCKET ? say2(`${who} trekt een zielig zakmesje`, `${who} pulls a sad little pocket knife`) : value === 9 ? say2(`${who} trekt huilend een groot mes`, `${who} pulls a big knife, in tears`) : say2(`${who} trekt huilend een vuurwapen`, `${who} pulls a gun, in tears`), 2400); }
  }
  else if (type === "brawl") { ledger.add("brawl"); sound("ooh"); roar = Math.max(roar, .9); banner({ title: say2("Knokpartij", "Punch-up"), more: say2(`${anybody(by, g)} vliegt ${anybody(value, g)} aan`, `${anybody(by, g)} goes for ${anybody(value, g)}`), kind: "arms" }); if (seatAt(g, by) < 0) talk(by, "thug", { important: 1 }); }
  else if (type === "yeet") { ledger.add("yeet"); if (close2) sound("whoosh"); sound("ooh"); talk(by, "pain", { important: 1 }); comment(say2(`${anybody(by, g)} wordt het stadion uit geschopt`, `${anybody(by, g)} gets kicked out of the stadium`), 2000); }
  else if (type === "mourn") { if (d < 26) { sound("sob", { power: loud }); talk(by, "mourn", { important: 1, names: { who: anybody(value, g) } }); } }
  else if (type === "throat") { ledger.add("throat"); sound("knife", { power: loud }); if (close2) { sound("choke", { power: loud }); sound("rip", { power: loud }); } comment(say2(`${anybody(value, g)} snijdt ${anybody(by, g)} de keel door`, `${anybody(value, g)} cuts ${anybody(by, g)}’s throat`), 2800); talk(by, "gargle", { important: 2 }); if (by === me || value === me) splash(7); }
  else if (type === "shade") { ledger.add("shade"); sound("riot"); sound("ooh"); banner({ title: say2("Schaduwagenten", "Shadow agents"), more: say2("Ze slaan iedereen, dat is wel zo eerlijk", "They hit everybody, which is only fair"), kind: "arms", long: true }); }
  else if (type === "sky") { ledger.add("sky"); sound("lawUp"); sound("ooh"); roar = Math.max(roar, .9); if (by !== me) banner({ title: "Illuminati", more: say2(`${anybody(by, g)} heeft de driehoek gebeld. Kijk omhoog.`, `${anybody(by, g)} called the triangle. Look up.`), kind: "arms", long: true }); }
  else if (type === "skyend") { if (by === me) comment(say2("De driehoek is weer weg", "The triangle is gone again"), 1800); }
  else if (type === "release") { sound("whoosh"); if (value === 1) { ledger.add("para"); sound("riot"); talk(by, "thug"); } if (by === me) comment(say2(["", "Knokploeg onderweg", "Nitraat onderweg", "Vuurwerk onderweg", "Rook onderweg"][value], ["", "Heavies on their way", "Nitrate on its way", "Fireworks on their way", "Smoke on its way"][value]), 1200); }
  else if (type === "engaged") { if (by === me) { sound("dry"); comment(value ? say2(`De Illuminati nemen over ${value} seconden weer op`, `The Illuminati pick up again in ${value} seconds`) : say2("In gesprek", "Engaged"), 1600); } }
  else if (type === "nitrate") { sound("blast"); sound("rip"); if (Math.random() < .5) sound("scream", { power: .5 }); }
  else if (type === "pyro") { sound("blast", { power: .4 }); sound("chirp"); }
  else if (type === "smoke") sound("fuse");
  else if (type === "cough") { if (close2) sound("choke", { power: loud * .6 }); }
  else if (type === "plane") { ledger.add("plane"); sound("crowd"); roar = .8; banner({ title: say2("Verse wissels", "Fresh subs"), more: say2("Het vliegtuig dropt nieuwe spelers", "The plane drops new players"), kind: "arms", long: true }); }
  else if (type === "drop") { sound("ball", { power: .4 * loud }); if (Math.random() < .5) talk(by, "drop", { important: 1 }); }
  else if (type === "jump") { if (by === me || d < 8) sound("whoosh"); }
  else if (type === "gasp") { if (by === me) { sound("gasp"); comment(say2("Buiten adem", "Out of breath"), 1200); } }
  else if (type === "drive") { if (value) { sound("horn"); sound("skid"); talk(by, "wheel", { important: 1 }); } if (by === me && value) comment(say2(`Rijden maar! ${keyName("van")} is uitstappen.`, `Drive! ${keyName("van")} gets you out.`), 3200); else if (value) comment(say2(`${anybody(by, g)} zit achter het stuur`, `${anybody(by, g)} is behind the wheel`)); }
  else if (type === "bare") { if (value === 1) { sound("rip"); comment(say2(`${anybody(by, g)} trekt het shirt uit`, `${anybody(by, g)} takes off the shirt`), 1700); } else ledger.add(value ? "bare" : "dressed"); if (value > 1) { sound("ooh"); roar = Math.max(roar, .8); talk(by, "bare", { important: 1 }); comment(say2(`${anybody(by, g)} rent in onderbroek over het veld`, `${anybody(by, g)} is streaking in heart-print pants`)); } }
  else if (type === "van") { ledger.add("van"); sound("horn"); sound("skid"); if (value > 30) { sound("riot"); roar = 1; } banner({ title: say2(`Knokploeg: ${value} man`, `The heavies: ${value} men`), more: by >= 0 ? say2(`${anybody(by, g)} heeft gebeld. Ze komen voor ${TEAMS[teamOf(by) === 1 ? 2 : 1]}.`, `${anybody(by, g)} made the call. They are after ${TEAMS[teamOf(by) === 1 ? 2 : 1]}.`) : say2("Het busje rijdt het veld op", "The van drives onto the pitch"), kind: "arms" }); }
  else if (type === "busy") { if (by === me) { sound("dry"); comment(g.bus.t ? say2(`Ze zijn er al. ${keyName("van")} ${keyName("van")} is zelf rijden`, `They are already here. ${keyName("van")} ${keyName("van")} to drive`) : say2(`Knokploeg is over ${value} seconden weer vrij`, `The heavies are free again in ${value} seconds`), 1800); } }
  else if (type === "invasion") { ledger.add("invasion"); sound("riot"); roar = 1; banner({ title: say2("Bestorming", "Pitch invasion"), more: by ? say2("Ze willen de scheidsrechter", "They want the referee") : say2(`De hooligans komen voor ${TEAMS[value]}`, `The hooligans are after ${TEAMS[value]}`), team: value, kind: "arms", long: true }); }
  else if (type === "hurl") { if (Math.random() < .6) sound(value === 2 ? "fuse" : value === 5 ? "chirp" : "whoosh"); }
  else if (type === "stuck") { sound("knife", { power: loud }); talk(by, "pain", { important: 1 }); if (by === me) splash(4); }
  else if (type === "lit") { sound("fireUp"); talk(by, "burn", { important: 1 }); }
  else if (type === "collapse") { ledger.add("collapse"); sound("thud", { power: 1 }); sound("ooh"); comment(say2(`${anybody(by, g)} zakt zomaar in elkaar. De ambulance komt!`, `${anybody(by, g)} just collapses. The medics are coming!`), 3400); talk(by, "pain"); }
  else if (type === "heart") { if (d < 30) sound("heart", { power: loud }); comment(say2(`${anybody(by, g)} grijpt naar zijn borst`, `${anybody(by, g)} clutches his chest`), 2200); talk(by, "heart", { important: 2 }); }
  else if (type === "shake") { fits.add(by); ledger.add("collapse"); if (close2) sound("choke"); sound("ooh"); comment(say2(`${anybody(by, g)} ligt te schokken, met schuim op zijn mond`, `${anybody(by, g)} is jerking on the grass, foaming at the mouth`), 3000); talk(by, "foam", { important: 2 }); }
  else if (type === "better") { fits.delete(by); comment(say2(`${anybody(by, g)} veegt zijn mond af en speelt door`, `${anybody(by, g)} wipes his mouth and plays on`), 2400); talk(by, "better", { important: 2 }); }
  else if (type === "raid") { ledger.add("invasion"); sound("riot"); roar = Math.max(roar, .8); comment(say2(`${by} hooligans met zwaarden springen over de boarding!`, `${by} hooligans with swords jump the boards!`), 2800); }
  else if (type === "saved") { sound("crowd"); roar = .8; comment(say2(`${anybody(by, g)} staat weer op! Gered!`, `${anybody(by, g)} is up again! Saved!`), 2600); talk(by, "saved", { important: 2 }); }
  else if (type === "seize") { fits.add(by); if (close2) sound("choke"); comment(say2(`O nee. ${anybody(by, g)} verstijft en schuimbekt.`, `Oh no. ${anybody(by, g)} goes stiff and foams at the mouth.`), 3200); }
  else if (type === "front") { ledger.add("front"); sound("riot"); sound("ooh"); roar = 1; banner({ title: say2("Terreuraanval", "Terror attack"), more: say2("Het Front voor de Vierkante Bal eist hoekige ballen", "The Front for the Square Ball demands corners on every ball"), kind: "arms", long: true }); }
  else if (type === "behead") { ledger.add("behead"); if (close2) sound("rip", { power: loud }); comment(say2(`${anybody(by, g)} is een kop kleiner`, `${anybody(by, g)} is a head shorter`), 2600); if (value >= 0) talk(value, bodyOf(g, value).kind === SORT.fan ? "fan" : "front", { important: 1 }); if (by === me) splash(8); }
  else if (type === "pole") { ledger.add("pole"); sound("fireUp"); sound("crowd"); sound("riot"); roar = 1; banner({ title: say2("De scheids brandt", "The ref is burning"), more: say2("Vanaf nu fluit niemand meer", "Nobody blows a whistle from now on"), kind: "arms", long: true }); }
  else if (type === "law") { if (value) ledger.add("law"); sound("lawUp"); if (value) banner({ title: say2(...LAW[value]), more: say2("Nieuwe spelregel", "New rule"), kind: "arms" }); }
  else if (type === "goal" && by >= 0) { if (seatAt(g, by) >= 0 || !gossip(g, me, ["doelpunt"], by)) talk(by, "goal", { important: 1 }); }
  else if ((type === "foul" || type === "yellow" || type === "red") && g.mob.at(-1).on) talk(g.mob.length + MEN - 1, "ref", { important: 1 });
}
const fits = new Set();
const odd = createOddities({
  play: (name, options) => noise.play(name, options), line: comment, banner, roar: value => { roar = Math.max(roar, value); }, splash: many => splash(many), key: keyName, team: side => TEAMS[side],
  log: kind => ledger.add(kind), name: i => anybody(i, net.game()), say: (i, kind) => { const g = net.game(), b = i >= 0 && bodyOf(g, i), own = g.men[g.pick[net.view().seat - 1]]; if (b && own) voices.speak(i, kind, { d: Math.hypot(b.x - own.x, b.z - own.z), important: 1 }); }
});
/* They talk to each other. Gemini writes the conversations, a handful at a time; who has them depends on
   what happens around you. */
let written = [], begged = -1e9;
const TALKS = ["maten", "rivalen", "sterven", "moord", "hoofd", "knokploeg", "hooligans", "dokters", "scheids", "doelpunt"];
function hear(talk) {
  if (!Array.isArray(talk)) return;
  const fresh = talk.filter(item => TALKS.includes(item?.kind) && Array.isArray(item.lines)).map(item => ({ kind: item.kind, gemini: true, lines: item.lines.filter(line => Array.isArray(line) && line.length === 3 && typeof line[1] === "string" && typeof line[2] === "string").slice(0, 6).map(([who, nl, en]) => [who === 1 ? 1 : 0, nl.slice(0, 120), en.slice(0, 120)]) })).filter(item => item.lines.length > 1);
  // What is about now goes before what is left from a while ago.
  written = [...fresh.sort(() => Math.random() - .5), ...written].slice(0, 18);
}
function order(now, g, time) {
  if (!now.runs || settings.look.voices === "off" || time - begged < 60000 || g.phase === PHASE.over) return;
  begged = time; const n = ledger.counts(), limbs = ledger.list().filter(item => item.kind === "limb").length;
  app().supabase.functions.invoke("voetbal-praat", { body: { room: now.id, facts: { dead: n.dead || 0, broken: n.crack || 0, limbs, law: g.law, van: !!n.van, riot: !!n.invasion, pole: !!n.pole, bare: !!n.bare, fit: !!n.collapse, knife: !!n.pull, own: now.log.some(item => item[1] === "own") } } }).then(({ error }) => { if (error) console.warn("GEM:", error); }, () => {});
}
// Finds two people for a conversation close to you. first: somebody it should begin with.
function gossip(g, me, kinds = null, first = -1) {
  const own = g.men[me]; if (!own || voices.talking()) return false;
  const far = i => { const m = bodyOf(g, i), a = net?.game().men[me]; return m && a ? Math.hypot(m.x - a.x, m.z - a.z) : 99; }, all = [...g.men, ...g.mob].map((m, i) => ({ m, i, d: far(i), person: i < MEN && seatAt(g, i) >= 0 })).filter(({ m, d }) => m.on && m.hp > 0 && d < 20), stands = all.filter(({ m, person }) => !m.down && !m.fit && !m.burn && !person);
  const pairs = [], near = (a, list, most = 11) => list.filter(b => b.i !== a.i && Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z) < most).sort((x, y) => Math.hypot(a.m.x - x.m.x, a.m.z - x.m.z) - Math.hypot(a.m.x - y.m.x, a.m.z - y.m.z))[0], add = (kind, a, b) => { if (a && b && (first < 0 || a.i === first)) pairs.push([kind, a.i, b.i, (a.d + b.d) / 2]); };
  const men = stands.filter(({ i }) => i < MEN), kind = k => stands.filter(({ m }) => m.kind === k && k);
  all.filter(({ m, i, person }) => i < MEN && !person && m.down && m.hp < 50).forEach(a => add("sterven", a, near(a, men)));
  men.forEach(a => { add("maten", a, near(a, men.filter(b => teamOf(b.i) === teamOf(a.i)), 14)); add("rivalen", a, near(a, men.filter(b => teamOf(b.i) !== teamOf(a.i)), 9)); add("schelden", a, near(a, men, 9)); if (first === a.i) { add("moord", a, near(a, men, 16)); add("doelpunt", a, near(a, men.filter(b => teamOf(b.i) === teamOf(a.i)), 22)); } });
  [[SORT.thug, "knokploeg"], [SORT.fan, "hooligans"], [SORT.medic, "dokters"], [SORT.front, "front"]].forEach(([k, name]) => kind(k).forEach(a => add(name, a, near(a, kind(k), 16)))); kind(SORT.ref).forEach(a => add("scheids", a, near(a, men, 14)));
  if (first < 0) pairs.push(["hoofd", me, me, 6]);
  const list = pairs.filter(([k]) => !kinds || kinds.includes(k)); if (!list.length) return false;
  // Something Gemini wrote goes first; the rarer the situation, the better.
  const rank = ["front", "schelden", "knokploeg", "hooligans", "dokters", "scheids", "sterven", "moord", "doelpunt"], score = ([k, , , d]) => (written.some(item => item.kind === k) ? 0 : 14) + (rank.includes(k) ? 0 : 7) + d * .5 + Math.random() * 12;
  const [chosen, a, b] = list.map(item => [score(item), item]).sort((x, y) => x[0] - y[0])[0][1], at = written.findIndex(item => item.kind === chosen), talk = at >= 0 ? written.splice(at, 1)[0] : ownScene([chosen]); if (!talk) return false;
  voices.converse(talk, [a, b], { inner: chosen === "hoofd", names: [upper(anybody(a, g)), upper(anybody(b, g))], far, left: i => { const m = net?.game() && bodyOf(net.game(), i); return !!m?.on && m.hp > 0; } });
  if (a !== b) field?.talk(a, b, talk.lines.reduce((sum, [, nl]) => sum + 900 + nl.length * 62, 0));
  return true;
}
// Now and then somebody says something, or hears something. You hear your own two voices best.
let drone = 0, nextTalk = 0, whisper = 0, sore = [], nextOuch = 0;
// Whoever gets hurt has something to say about it, and it is never his own fault.
function ouch(g, me, time) {
  const own = g.men[me], all = [...g.men, ...g.mob]; let worst = -1, most = 6;
  all.forEach((m, i) => { const was = sore[i], lost = was && was.on && m.on && m.hp > 0 ? was.hp - m.hp + (m.down > 20 && was.down < 5 ? 12 : 0) : 0, d = own ? Math.hypot(m.x - own.x, m.z - own.z) : 99; if (lost - d * .4 > most && d < 24 && !m.fit) { most = lost - d * .4; worst = i; } });
  sore = all.map(m => ({ on: m.on, hp: m.hp, down: m.down }));
  if (worst < 0 || time < nextOuch) return;
  const m = all[worst], d = Math.hypot(m.x - own.x, m.z - own.z);
  if (voices.speak(worst, any(["plot", "plot", "plot", "curse", "blurt", "pain"]), { d, important: d < 9 ? 2 : 1 })) { nextOuch = time + 2600; nextTalk = Math.max(nextTalk, time + 2600); }
}
function mutter(g, me, time) {
  if (time < nextTalk || g.phase === PHASE.over) return;
  nextTalk = time + 1300 + Math.random() * 1900;
  const own = g.men[me]; if (!own || voices.talking()) return;
  if (Math.random() < .8 && gossip(g, me)) { nextTalk = time + 2500; return; }
  const list = [...g.men, ...g.mob].map((m, i) => [Math.hypot(m.x - own.x, m.z - own.z), m, i]).filter(([d, m]) => m.on && m.hp > 0 && d < 17), hurt = list.filter(([, m]) => m.down && m.bleed && m.hp < 45);
  if (hurt.length && Math.random() < .7) { const [d, m, i] = hurt[Math.floor(Math.random() * hurt.length)]; voices.speak(i, m.burn ? "burn" : "beg", { d, names: { who: nameOf(me, g) } }); noise.play(Math.random() < .5 ? "sob" : "groan", { power: Math.max(.2, 1 - d / 17) }); return; }
  if (Math.random() < .42) { whisper = whisper === 1 ? 2 : 1; voices.speak(me, "head", { inner: whisper }); return; }
  // GEM is the worst of them all.
  const loud = list.filter(([, m, i]) => i !== me && !m.fit), mad = loud.filter(([, , i]) => i < MEN && levels[i] === 5), from = mad.length && Math.random() < .7 ? mad : loud; if (!from.length) return;
  const [d, m, i] = from[Math.floor(Math.random() * from.length)]; voices.speak(i, m.burn ? "burn" : m.kind ? [, "thug", "fan", "medic", "ref", , "front", "shade"][m.kind] : any(["talk", "blurt", "blurt", "dry", "dry", "curse"]), { d });
}
let rattled = { tick: -999, part: 0 };
function react({ type, by, value, game: g }) {
  if (type === "offline") { stage.classList.add("is-offline"); return; }
  if (type === "takeover" && !g) { comment(say2("Jij draait nu de wedstrijd", "You are running the match now")); return; }
  if (!g) return;
  field?.react(type, by, value, g);
  const view = net.view(), sound = noise.play, me = g.pick[view.seat - 1], time = g.so.on ? "" : `${minute(g)}'`, name = by >= MEN || by < 0 ? upper(anybody(by, g)) : nameOf(by, g);
  chaos(type, by, value, g, me);
  const to = side => say2(`voor ${TEAMS[side]}`, `to ${TEAMS[side]}`);
  if (type === "pass") sound("ball", { power: .12 });
  else if (type === "lob" || type === "cross") sound("ball", { power: .45 });
  else if (type === "shot" || type === "blast") { sound("ball", { power: .3 + value / 140 }); roar = Math.max(roar, .55); }
  else if (type === "header") sound("ball", { power: .2 });
  else if (type === "bounce") sound("bounce", { power: Math.min(1, value / 14) });
  else if (type === "post") { if (rattled.tick > g.tick - 9) return; rattled = { tick: g.tick, part: by }; sound("post", { power: Math.min(1, value / 30) }); sound("ooh"); comment(by === 2 ? say2("Op de lat!", "Off the bar!") : say2("Op de paal!", "Off the post!")); }
  else if (type === "net") sound("net", { power: Math.min(1, value % 1000 / 280) * (value >= 1000 ? .45 : 1) });
  else if (type === "clang") { sound("clang"); sound("ooh"); comment(say2(`${name} rent vol tegen de paal`, `${name} runs flat into the post`), 1800); }
  else if (type === "steal") { sound("studs"); sound("ooh"); roar = Math.max(roar, .6); comment(by === me ? say2("Gestolen! Rennen!", "Stolen! Run!") : say2(`${name} steelt de bal bij ${upper(anybody(value, g))}`, `${name} steals the ball from ${upper(anybody(value, g))}`), 2000); }
  else if (type === "loose") comment(say2("De nemer ligt eruit. De bal is van iedereen!", "The taker is down. The ball is anybody’s!"), 2400);
  else if (type === "toss") sound("whoosh");
  else if (type === "grab" || type === "letgo" || type === "wriggle") {
    const own = g.men[me], m = g.men[by], close = own && Math.hypot(m.x - own.x, m.z - own.z) < 24; if (!close) return;
    sound("studs"); if (type === "grab") { sound("punch"); flights.delete(value); if (bodyOf(g, value).hp > 0) voices.speak(value, "held", { d: Math.hypot(m.x - own.x, m.z - own.z), important: 1 }); }
    if (value === me && type === "grab") comment(say2(`${name} sleept je mee. Ram op ${keyName("jump")}!`, `${name} is dragging you off. Mash ${keyName("jump")}!`), 2600);
    else if (type === "wriggle") comment(value === me ? say2("Los!", "Free!") : say2(`${upper(anybody(value, g))} rukt zich los`, `${upper(anybody(value, g))} breaks free`), 1500);
  }
  else if (type === "hurled") { const k = Math.floor(value / 1000), power = value % 1000 / 100, o = bodyOf(g, k), own = g.men[me], d = own ? Math.hypot(o.x - own.x, o.z - own.z) : 30; if (d < 34) { sound("whoosh"); if (power > .5) sound("boot", { power }); } if (power > .6) sound("ooh"); flights.set(k, { by, x: o.x, z: o.z }); if (o.hp > 0 && d < 34) voices.speak(k, "flung", { d, important: 1 }); }
  else if (type === "splat") { const o = bodyOf(g, by), own = g.men[me], d = own ? Math.hypot(o.x - own.x, o.z - own.z) : 30, from = flights.get(by); if (d < 40) { sound("thud", { power: 1 }); sound("smash", { power: Math.min(1, value / 260) }); if (value > 110 && settings.look.gore) sound("crack"); } if (from) { flights.delete(by); const far = Math.hypot(o.x - from.x, o.z - from.z); if (from.by === me && far > 3) comment(say2(`${upper(anybody(by, g))}: ${far.toFixed(1).replace(".", ",")} meter ver`, `${upper(anybody(by, g))}: ${far.toFixed(1)} metres`), 2200); } }
  else if (type === "bowl") { sound("punch"); sound("ooh"); }
  else if (type === "lodge") { const at = lodged(value), own = g.men[me]; if (own && Math.hypot(at.x - own.x, at.z - own.z) < 30) sound("thunk", { power: .7 }); }
  else if (type === "smash") { if (by === me || Math.hypot(g.men[by].x - g.men[me].x, g.men[by].z - g.men[me].z) < 16) sound("smash", { power: value / 100 }); }
  else if (type === "save") { sound("glove"); if (value > 14) { sound("ooh"); comment(say2(`Redding van ${name}`, `Saved by ${name}`)); } }
  else if (type === "catch") sound("glove");
  else if (type === "slide" || type === "tackle") sound("studs");
  else if (type === "knock") { sound("thud", { power: 1 }); sound("punch"); }
  else if (type === "bump") sound("thud", { power: .3 });
  else if (type === "jab") { if (by === me) sound("studs"); }
  else if (type === "gun") { const m = bodyOf(g, by), own = g.men[me], far = own ? Math.hypot(m.x - own.x, m.z - own.z) : 20; const gun = GUNS[shotOf(value).gun]; sound(gun?.blunt ? "bonk" : gun?.name === "axe" ? "chop" : gun?.name === "zakmes" ? "knife" : gun?.name || "ak", { power: by === me ? 1 : Math.max(.3, 1 - far / 60) }); }
  else if (type === "boom") { sound("blast"); sound("rip"); }
  else if (type === "bang") { sound("blast", { power: .5 }); sound("chirp"); }
  else if (type === "dead") {
    if (settings.look.gore) { sound("splat"); const own = g.men[me], out = g.men[by], far = own && out ? Math.hypot(own.x - out.x, own.z - out.z) : 99; if (far < 6 && by !== me) splash(6 - far); }
    if (value === me && by !== me) { cupboard.kills += 1; comment(say2(`${name} is dood (${cupboard.kills})`, `${name} is dead (${cupboard.kills})`), 1500); }
    else if (by === me) { const why = value === -2 ? say2("Het busje rijdt over je heen", "The van runs you over") : value < 0 ? say2("Je bloedt dood", "You bleed to death") : value === me ? say2("Je blaast jezelf op", "You blow yourself up") : say2(`${upper(anybody(value, g))} maakt je dood`, `${upper(anybody(value, g))} kills you`); comment(why, 2600); }
  }
  else if (type === "become") { if (value === dying || by === me) { dying = -1; eyes.half = ""; banner({ title: say2(`Je bent nu ${name}`, `You are now ${name}`), more: say2("Dood is dood. Je speelt verder in een ander lijf.", "Dead is dead. You go on in another body."), kind: "arms" }); } }
  else if (type === "wiped") { roar = 1; if (value) banner({ title: say2("Uitgemoord", "Wiped out"), more: TEAMS[value], team: value, kind: "arms", long: true }); else banner({ title: say2("Iedereen is dood", "Everybody is dead"), more: "", kind: "arms", long: true }); }
  else if (type === "call") { if (by === me) comment(say2("Je vraagt om de bal", "You call for the ball"), 900); }
  else if (type === "throw") comment(say2("Uit. Inschop ", "Out. Kick-in ") + to(value));
  else if (type === "corner") { sound("whistle", { short: true }); comment(say2("Corner ", "Corner ") + to(value)); }
  else if (type === "goalkick") comment(say2("Doeltrap ", "Goal kick ") + to(value));
  else if (type === "offside") { sound("whistle"); comment(say2(`Buitenspel: ${name}`, `Offside: ${name}`), 2800); }
  else if (type === "foul") { sound("whistle"); comment(say2(`Overtreding van ${name}`, `Foul by ${name}`), 2800); }
  else if (type === "penalty") { sound("whistle"); roar = .9; banner({ title: say2("Strafschop", "Penalty"), more: TEAMS[value], team: value }); }
  else if (type === "yellow" || type === "red") banner({ title: type === "yellow" ? say2("Gele kaart", "Yellow card") : value === 2 ? say2("Tweede geel: rood", "Second yellow: red") : say2("Rode kaart", "Red card"), more: `${name} · ${TEAMS[teamOf(by)]} ${time}`, kind: type, team: teamOf(by) });
  else if (type === "goal") {
    const own = by >= 0 && teamOf(by) !== value;
    // How it went in: how fast, and by which way.
    const fast = Math.round(Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz) * 3.6), wood = g.tick - rattled.tick < 45, high = g.ball.y > 1.7, wide = Math.abs(g.ball.z) > 2.5;
    const how = wood ? rattled.part === 2 ? say2("Onderkant lat", "In off the bar") : say2("Via de paal", "In off the post") : high && wide ? say2("In de kruising", "Top corner") : high ? say2("Onder de lat", "Under the bar") : fast > 95 ? say2("Snoeihard", "A rocket") : wide ? say2("In de hoek", "In the corner") : "";
    sound("crowd"); roar = 1;
    banner({ title: own ? say2("Eigen doelpunt", "Own goal") : say2("Doelpunt", "Goal"), more: `${how ? `${how}, ` : ""}${fast} ${say2("km/u", "km/h")} · ${name} ${time} · ${TEAMS[value]}`, kind: "goal", team: value, long: true });
  } else if (type === "scored" || type === "missed") { sound(type === "scored" ? "crowd" : "ooh"); roar = .8; banner({ title: type === "scored" ? say2("Raak", "Scored") : say2("Gemist", "Missed"), more: `${name} · ${TEAMS[value]}`, team: value }); }
  else if (type === "half") { sound("whistle", { long: true }); banner({ title: g.half > 2 ? say2("Wisselen van kant", "Change ends") : say2("Rust", "Half time"), more: `${TEAMS[1]} ${g.s1} – ${g.s2} ${TEAMS[2]}`, long: true }); }
  else if (type === "draw") { sound("whistle", { long: true }); banner({ title: say2("Gelijkspel", "All square"), more: g.half === 2 && g.rules.overtime ? say2("Verlenging: twee keer een kwartier", "Extra time: two quarters of an hour") : say2("Strafschoppen beslissen", "Penalties will decide"), long: true }); }
  else if (type === "shootout") banner({ title: say2("Strafschoppen", "Penalty shoot-out"), more: say2("Om de beurt schieten en keepen", "Take turns to shoot and to save") });
  else if (type === "over") { sound("whistle", { long: true }); roar = .8; banner({ title: say2("Einde wedstrijd", "Full time"), more: `${TEAMS[1]} ${g.s1} – ${g.s2} ${TEAMS[2]}`, long: true }); }
}

// Who is in the air, and where he left the ground.
const flights = new Map();
// Where the ball is when it is not in the picture.
const seek = $("sv-seek");
function seekBall(g, me) {
  const m = g.men[me], at = grown() && m && !(owner(g) === me) ? field.project(g.ball.x, g.ball.y, g.ball.z) : null, on = !!at && !at.seen;
  seek.classList.toggle("is-on", on); if (!on) return;
  const turn = Math.atan2(g.ball.z - m.z, g.ball.x - m.x) - eyes.yaw, box = fieldBox(), x = Math.sin(turn), y = -Math.cos(turn);
  seek.style.translate = `${Math.round(box.width / 2 + x * box.width * .4)}px ${Math.round(box.height / 2 + y * box.height * .36)}px`; seek.style.rotate = `${turn}rad`;
}

/* Every frame ----------------------------------------------------------------------------------------- */
const put = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
// What is wrong with you, and what you can do about it.
function trouble(g, me) {
  const m = g.men[me], mash = coarse.matches ? say2("Spring", "Jump") : keyName("jump"), seconds = ticks => Math.max(1, Math.ceil(ticks / RATE)); if (!m) return "";
  if (m.gone) return say2("Je bent ontvoerd. Het kartel brengt je zo terug, minus wat onderdelen.", "You have been kidnapped. The cartel will bring you back soon, minus some parts.");
  if (m.rise) return say2("Je wordt opgehaald.", "You are being collected.");
  if (m.hp <= 0) return "";
  if (m.hung) return say2(`Je hangt op je kop aan de lat. Ram op ${mash}!`, `You are hanging upside down from the crossbar. Mash ${mash}!`);
  if (m.wheeze) return say2(`Astma. Ram op ${mash} voor je puffer!`, `Asthma. Mash ${mash} for your inhaler!`);
  if (g.nuke > 0 && g.nuke < SIREN) return say2(`Kernbom over ${seconds(SIREN - g.nuke)} s. Ren weg van de rode cirkel!`, `Nuclear bomb in ${seconds(SIREN - g.nuke)} s. Run from the red circle!`);
  if (g.prize === me + 1) return say2("Het kartel zit achter je aan. Rennen en bochten maken!", "The cartel is after you. Run, and turn a lot!");
  if (g.meat === me + 1) return say2("De hele ploeg wil jouw hart. Rennen!", "The whole team wants your heart. Run!");
  if (m.sting) return say2("Je bent allergisch. Dit komt niet goed.", "You are allergic. This will not end well.");
  if (m.roll) return say2("Je rolt van de pijn", "You are rolling in pain");
  if (m.belly) return say2("Diarree. Je haalt het niet.", "Diarrhoea. You will not make it.");
  return "";
}
function hint(g, me) {
  const bad = trouble(g, me); if (bad) return bad;
  const shoot = coarse.matches ? say2("Schot", "Shoot") : keyName("shoot"), pass = coarse.matches ? "Pass" : keyName("hit"), high = coarse.matches ? say2("Hoog", "High") : keyName("lob"), kind = KINDS[g.set.kind];
  if (penaltyView(g) && g.phase === PHASE.set) {
    if (cupboard.gun) { const kick = [...settings.keys.shoot, ...settings.keys.pass, ...settings.keys.lob].find(code => code && ![...settings.keys.fire, ...settings.keys.reload, ...settings.keys.ads].includes(code)); return g.set.by === me ? say2(`${keyName("fire")} vuurt. Trap de bal met ${nameOfKey(kick)}.`, `${keyName("fire")} fires. Kick the ball with ${nameOfKey(kick)}.`) : say2(`${keyName("fire")} vuurt.`, `${keyName("fire")} fires.`); }
    if (g.set.by === me) return say2(`Richt met de muis of links en rechts. Houd ${shoot} vast voor hoogte en laat los.`, `Aim with the mouse or left and right. Hold ${shoot} for height and let go.`);
    if (isKeeper(me)) return say2("Jij staat op doel. Houd links of rechts vast om te duiken.", "You are in goal. Hold left or right to dive.");
  }
  if (robbable(g, me) && Math.hypot(g.men[me].x - g.ball.x, g.men[me].z - g.ball.z) < 15) return coarse.matches ? say2("Steel de bal: loop erheen en tackle.", "Steal the ball: walk up and tackle.") : say2(`Steel de bal met ${keyName("tackle")} of ${keyName("slide")}. Of ruim de nemer op.`, `Steal the ball with ${keyName("tackle")} or ${keyName("slide")}. Or get rid of the taker.`);
  if (!taking(g, me) && g.data > 240 && g.data < BUILT) return say2(`Over ${Math.ceil((BUILT - g.data) / RATE)} s is dit een datacenter. Schiet de bal hoog in een kraan.`, `In ${Math.ceil((BUILT - g.data) / RATE)} s this is a data centre. Kick the ball high into a crane.`);
  if (!taking(g, me)) return "";
  if (kind === "throw") return say2(`Jouw inschop. Loop weg met de bal, of trap hem hard: ${shoot} of ${pass}.`, `Your kick-in. Walk off with the ball, or kick it hard: ${shoot} or ${pass}.`);
  if (kind === "corner") return say2(`Jouw corner. Loop weg met de bal, of houd ${high} vast voor een voorzet.`, `Your corner. Walk off with the ball, or hold ${high} to cross.`);
  if (kind === "free") return say2(`Jouw vrije trap. Loop weg met de bal, of schiet met ${shoot}.`, `Your free kick. Walk off with the ball, or shoot with ${shoot}.`);
  if (kind === "goalkick") return say2("Jouw doeltrap. Loop weg met de bal, of trap hem weg.", "Your goal kick. Walk off with the ball, or kick it away.");
  return say2("Jouw aftrap. Loop weg met de bal.", "Your kick-off. Walk off with the ball.");
}
// What the buttons do right now depends on who has the ball.
let legend = "";
function paintKeys(g, me) {
  const holder = owner(g), state = holder === me || g.to === me ? "ball" : holder >= 0 && teamOf(holder) !== teamOf(me) ? "defend" : "support", rest = g.rules.bus ? Math.ceil(g.called / RATE) : 0, own = g.men[me], fresh = own ? Math.ceil(own.fresh / RATE / 5) * 5 : 0, pocket = own ? `${own.beer ? `${say2("Bier", "Beer")} ${own.beer}` : ""}${own.beer && own.weed ? " · " : ""}${own.weed ? `${say2("Joint", "Joint")} ${own.weed}` : ""}${own.pill ? ` · ${say2("Pil", "Pill")} ${own.pill}` : ""}${own.powder ? ` · ${say2("Poeder", "Powder")} ${own.powder}` : ""}`.replace(/^ · /, "") : "", key = `${own?.need > 480}${pocket}${fresh}${g.rules.plain}${state}${g.bus.by === me}${rest}${!!g.bus.t}${english()}${cupboard.gun}${!!g.men[me]?.grip}${coarse.matches && inReach(g, me) >= 0}${settings.look.view}${JSON.stringify(settings.keys)}`;
  mode = state;
  if (key === legend) return;
  legend = key; put("sv-pocket", pocket); pad.use.classList.toggle("is-idle", !pocket);
  const word = { ball: [["Pass", "Pass"], ["Schieten", "Shoot"], ["Hoge bal", "High ball"]], defend: [null, ["Tackle", "Tackle"], ["Sliding", "Slide"]], support: [["Vraag de bal", "Call for it"], ["Schoppen", "Kick"], ["Stoten", "Punch"]] }[state], words = word.map(text => text && say2(...text));
  const carrying = !!g.men[me]?.grip, both = keyName("lock") === keyName("grab");
  const list = carrying ? [["shoot", say2("Worp opladen (vasthouden)", "Charge the throw (hold)")], ["hit", say2("Gooien", "Throw")], ["grab", say2("Loslaten", "Let go")], ["sprint", say2("Rennen", "Sprint")]]
    : cupboard.gun === EYE
    ? [["fire", say2("Luchtaanval bellen", "Call the airstrike")], ["wheel", say2("Wapenwiel", "Weapon wheel")], ["holster", say2("Wapen weg", "Holster")]]
    : cupboard.gun
    ? [["fire", GUNS[cupboard.gun].kind === "blade" ? cupboard.toss && TOSS[cupboard.gun] ? say2("Gooien, vasthouden is harder", "Throw, hold for power") : say2("Slaan, vasthouden is harder", "Swing, hold for power") : say2("Vuren", "Fire")], ...(TOSS[cupboard.gun] ? [["ads", cupboard.gun === 9 ? say2("Gooien, vasthouden is harder", "Throw, hold for power") : say2("Vasthouden en gooien", "Hold and throw")]] : closeUp() && GUNS[cupboard.gun].kind !== "blade" ? [["ads", say2("Richten", "Aim")]] : []), ["mode", GUNS[cupboard.gun].modes ? say2("Semi of auto", "Semi or auto") : TOSS[cupboard.gun] ? say2("Slaan of gooien", "Slash or throw") : ""], ["reload", GUNS[cupboard.gun].clip ? say2("Herladen", "Reload") : ""], ["wheel", say2("Wapenwiel", "Weapon wheel")], ["grab", both ? say2("Oppakken, of doel vasthouden", "Grab, or lock on") : say2("Oppakken", "Grab")], ["lock", both ? "" : say2("Doel vasthouden", "Lock on")], ["holster", say2("Wapen weg", "Holster")]]
    : g.bus.by === me ? [["up", say2("Rijden", "Drive")], ["sprint", say2("Plankgas", "Floor it")], ["van", say2("Uitstappen", "Get out")]]
    : [["shoot", state === "ball" ? words[1] : say2("Schoppen", "Kick")], ["hit", state === "ball" ? words[0] : say2("Slaan", "Punch")], ["pass", state === "support" ? words[0] : ""], ["lob", state === "ball" ? words[2] : ""], ["tackle", state === "ball" ? "" : say2("Tackle", "Tackle")], ["slide", state === "ball" ? say2("Sliding met de bal", "Slide with the ball") : say2("Sliding", "Slide")], ["grab", say2("Iemand oppakken", "Grab somebody")], ["sprint", say2("Rennen", "Sprint")], ["jump", say2("Springen", "Jump")], ["slap", say2("Slap", "Go limp")], ["bare", say2("Streaken", "Streak")], ["van", !g.rules.bus ? "" : rest ? say2(`Knokploeg over ${rest} s`, `Heavies in ${rest} s`) : say2("Knokploeg bellen", "Call the heavies"), 1, rest], ["van", g.rules.bus && (!rest || g.bus.t) ? say2("Zelf de bus rijden", "Drive the van") : "", 2],
      ["use", own?.beer ? say2("Bier drinken", "Drink a beer") : own?.weed ? say2("Joint roken", "Smoke a joint") : ""], ["pocket", say2("Zakken (vasthouden)", "Pockets (hold)")], ["pee", g.rules.runs && own?.need > 480 ? say2("Plassen", "Pee") : ""], ["poop", say2("Poepen (vasthouden)", "Poo (hold)")], ["puke", say2("Kotsen (vasthouden)", "Throw up (hold)")], ["reset", fresh ? say2(`Nieuw lijf over ${fresh} s`, `New body in ${fresh} s`) : say2("Nieuw lijf", "New body"), 1, fresh]];
  $("sv-keys").replaceChildren(...list.flatMap(([id, text, times = 1, wait = 0]) => { if (!text) return []; const row = el("li", wait ? "is-waiting" : ""); row.append(el("kbd", "", Array(times).fill(keyName(id)).join(" ")), el("span", "", text)); return [row]; }));
  stage.style.setProperty("--sv-keys", `${$("sv-keys").offsetHeight || 180}px`);
  [["pass", words[0], "Pass"], ["shoot", words[1], say2("Schot", "Shoot")], ["lob", words[2], say2("Hoog", "High")]].forEach(([what, text, rest]) => { pad[what].textContent = text || rest; pad[what].classList.toggle("is-idle", !text); });
  if (carrying) { pad.pass.textContent = say2("Gooi", "Throw"); pad.shoot.textContent = say2("Laden", "Charge"); pad.pass.classList.remove("is-idle"); pad.shoot.classList.remove("is-idle"); pad.lob.classList.add("is-idle"); }
  pad.slap.textContent = carrying ? say2("Los", "Let go") : inReach(g, me) >= 0 ? say2("Pak", "Grab") : say2("Slap", "Limp");
}
function paintHelp() {
  const rows = [[[keyName("up"), keyName("left"), keyName("down"), keyName("right")].join(" "), say2("Lopen", "Move")], [keyName("sprint"), say2("Rennen", "Sprint")], [keyName("shoot"), say2("Schieten en schoppen: vasthouden is harder", "Shoot and kick: hold for power")], [keyName("hit"), say2("Slaan: vasthouden is harder. Met de bal: pass", "Punch: hold for power. With the ball: pass")], [keyName("pass"), say2("Pass, of vraag om de bal", "Pass, or call for the ball")], [keyName("lob"), say2("Hoge bal of voorzet", "High ball or cross")], [keyName("tackle"), say2("Tackle", "Tackle")], [keyName("slide"), say2("Sliding, ook met de bal aan je voet. Vasthouden: doorglijden", "Slide, with the ball at your foot too. Hold to keep sliding")], [keyName("grab"), say2(`Oppakken en slepen, ook doden. ${keyName("shoot")} vasthouden laadt de worp, ${keyName("hit")} gooit. Nog eens is loslaten`, `Grab and drag, the dead too. Hold ${keyName("shoot")} to charge, ${keyName("hit")} throws. Press again to let go`)], [keyName("jump"), say2("Springen. Trap in de lucht voor een vliegende schop", "Jump. Kick in the air for a flying kick")], [keyName("slap"), say2("Slap over het veld (vasthouden)", "Go limp and flop along (hold)")], [keyName("bare"), say2("Streaken: eerst het shirt, dan de broek", "Streak: first the shirt, then the shorts")], ...(net?.view().rules.bus && !net.view().rules.plain ? [[keyName("van"), say2("Knokploeg bellen", "Call the heavies")], [`${keyName("van")} ${keyName("van")}`, say2("Dubbel drukken: zelf de bus het veld op rijden. Nog eens is uitstappen", "Press twice: drive the van onto the pitch yourself. Once more to get out")]] : []), ...(unarmed() ? [] : [[keyName("mode"), say2("Met een wapen: semi of auto. Met mes of katana: slaan of gooien", "With a weapon: semi or auto. With a knife or katana: slash or throw")]]),
    [keyName("use"), say2("Drinken of roken wat je van het veld raapt", "Drink or smoke what you pick up from the pitch")], [keyName("pocket"), say2("Zakken: drank, joint, pil, poeder, insuline, kroeg en taxi", "Pockets: drink, joint, pill, powder, insulin, pub and taxi")], [keyName("pee"), say2("Plassen", "Pee")], [keyName("jump"), say2("Reanimeren: druk op de maat, elke keer wordt het blok smaller", "Bring somebody round: press on the beat, the block shrinks every time")], [`${keyName("poop")} ${keyName("puke")}`, say2("Poepen en kotsen (vasthouden). Anderen glijden erin uit", "Poo and throw up (hold). Others slip in it")], [keyName("reset"), say2("Nieuw lijf: alles zit er weer aan", "New body: everything attached again")], [keyName("view"), say2("Camera: schouder, eigen ogen of televisie", "Camera: shoulder, first person or television")]];
  $("sv-help").replaceChildren(...rows.map(([key, text]) => { const row = el("div"), term = el("dt"); term.append(el("kbd", "", key)); row.append(term, el("dd", "", text)); return row; }));
}
// Health and breath: a number and a slanted bar. White is what you just lost.
function vital(id, part, out = false) {
  const node = $(id), k = Math.max(0, Math.min(1, part)), text = String(Math.ceil(k * 100)); if (node.children[1].textContent !== text) node.children[1].textContent = text;
  node.style.setProperty("--part", k.toFixed(3)); node.classList.toggle("is-low", k < .26 || out); node.classList.toggle("is-half", k >= .26 && k < .51);
}
// Weapon, shots left and how far the new magazine is.
function paintGun(m) {
  const box = $("sv-gun"), gun = GUNS[m?.gun], [name, shots, bar] = box.children;
  box.classList.toggle("is-on", !!gun || !!m?.grip);
  if (m) { vital("sv-hp", m.hp / 100); vital("sv-fuel", m.fuel / FUEL, m.fuel < 0); }
  if (m?.grip) {
    const power = heft(m), full = power >= 1; if (full && !box.classList.contains("is-full")) noise.play("cocked"); box.classList.add("is-winding"); box.classList.toggle("is-full", full); box.classList.remove("is-loading");
    const title = upper(anybody(m.grip - 1, net.game())), text = `${Math.round(power * 100)}%`; if (name.textContent !== title) name.textContent = title; if (shots.textContent !== text) shots.textContent = text; bar.style.scale = `${power.toFixed(2)} 1`; return;
  }
  if (!gun) return;
  if (gun.kind === "call") {
    const g = net.game(), rest = Math.ceil(g.skyCool / RATE), full = 60; name.textContent = say(ARMS[EYE - 1]); shots.textContent = g.skyT ? say2("Bezet", "Engaged") : rest ? `${rest} s` : say2("Klaar", "Ready"); bar.style.scale = `${g.skyT ? 0 : Math.max(0, 1 - rest / full).toFixed(2)} 1`; box.classList.toggle("is-loading", !!g.skyT || rest > 0); return;
  }
  const text = m.load ? say2("Herladen", "Reloading") : gun.clip ? `${m.ammo} / ${gun.clip}` : "∞", way = modesOf(m.gun), title = `${say(ARMS[m.gun - 1])}${way ? ` · ${way}` : ""}`, back = gun.kind === "blade" && m.wind > 5 ? drawn(m) : m.wind < -4 ? flicked(m) : -1;
  if (back >= 1 && !box.classList.contains("is-full")) noise.play("cocked"); box.classList.toggle("is-winding", back >= 0); box.classList.toggle("is-full", back >= 1);
  if (name.textContent !== title) name.textContent = title;
  if (shots.textContent !== text) shots.textContent = text;
  bar.style.scale = `${(back >= 0 ? back : m.load ? 1 - m.load / gun.load : gun.clip ? m.ammo / gun.clip : 1).toFixed(2)} 1`;
  box.classList.toggle("is-loading", m.load > 0);
}
// Who stands where, for the names above their heads.
const tagsOf = g => g.men.map((m, i) => ({ name: nameOf(i, g), tag: seatAt(g, i) >= 0 ? "PLAYER" : levels[i] === 5 && !isKeeper(i) ? "GEM" : "BOT" }));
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
    // A cross for the dead.
    if (m.hp <= 0) { c.lineWidth = 3; c.strokeStyle = colorOf(teamOf(i)); c.beginPath(); c.moveTo(x(m.x) - 5, z(m.z) - 5); c.lineTo(x(m.x) + 5, z(m.z) + 5); c.moveTo(x(m.x) + 5, z(m.z) - 5); c.lineTo(x(m.x) - 5, z(m.z) + 5); c.stroke(); return; }
    c.beginPath(); c.arc(x(m.x), z(m.z), i === me ? 9 : 7, 0, 7);
    c.fillStyle = colorOf(teamOf(i)); c.fill(); c.lineWidth = i === me ? 4 : 2; c.strokeStyle = i === me ? "#ffe14d" : person ? "#fff" : "rgba(0, 0, 0, .75)"; c.stroke();
  });
  g.mob.forEach(m => { if (!m.on || m.hp <= 0) return; c.fillStyle = m.kind === SORT.ref ? "#ffe14d" : m.kind === SORT.medic ? "#7fd4ff" : m.kind === SORT.front ? "#b06bff" : m.kind === SORT.shade ? "#000" : "#ff3b3b"; c.fillRect(x(m.x) - 4, z(m.z) - 4, 8, 8); });
  if (g.bus.t) { c.fillStyle = "#ff3b3b"; c.fillRect(x(g.bus.x) - 11, z(g.bus.z) - 5, 22, 10); }
  if (g.cartel > 0 && (g.cartel < AWAY || g.cartel >= 1500)) { c.fillStyle = "#000"; c.strokeStyle = "#ffe14d"; c.lineWidth = 2; c.fillRect(x(g.kx / 100) - 10, z(g.kz / 100) - 6, 20, 12); c.strokeRect(x(g.kx / 100) - 10, z(g.kz / 100) - 6, 20, 12); }
  if (g.bees > 0) { c.fillStyle = "#ffb800"; for (let k = 0; k < 7; k += 1) c.fillRect(x(g.bx / 100) + Math.cos(k * 2.4) * k * 1.6 - 2, z(g.bz / 100) + Math.sin(k * 2.4) * k * 1.6 - 2, 4, 4); }
  if (g.nuke > 0 && g.nuke < SIREN) { c.strokeStyle = g.nuke % 30 < 15 ? "#ff2020" : "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(x(g.nukeX / 10), z(g.nukeZ / 10), 24, 0, 7); c.stroke(); }
  if (g.data > 0 && g.data < BUILT) for (let n = 0; n < 4; n += 1) { const at = craneAt(n); c.fillStyle = "#ffb800"; c.beginPath(); c.moveTo(x(at.x), z(at.z) - 8); c.lineTo(x(at.x) + 7, z(at.z) + 6); c.lineTo(x(at.x) - 7, z(at.z) + 6); c.fill(); }
  c.beginPath(); c.arc(x(g.ball.x), z(g.ball.z), 5, 0, 7); c.fillStyle = "#fff"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#000"; c.stroke();
}
function clockOf(g) {
  if (g.so.on) return say2("STRAF", "PENS");
  const all = Math.floor(elapsed(g) * 60);
  return `${String(Math.floor(all / 60)).padStart(2, "0")}:${String(all % 60).padStart(2, "0")}`;
}
// Where the match is on the page. Asking the browser costs a layout, so not in every frame.
let boxWas = null, boxSeen = -1e9;
function fieldBox() { const now = performance.now(); if (!boxWas || now - boxSeen > 250) { boxSeen = now; boxWas = $("sv-field").getBoundingClientRect(); } return boxWas; }
window.addEventListener("resize", () => { boxSeen = -1e9; });
// How much this computer can take: see voetbal-apparaat.js.
let pace = null;
function relook() { const look = graphics(settings.look); field?.setLook(look); field?.monitor(look.goalcam === "off" ? null : $("sv-goalcam")); }
function lighter(tier) { relook(); if (tier !== "full") comment(say2("Beeld aangepast aan je apparaat, zodat het soepel blijft.", "Picture adjusted to your device, to keep it smooth."), 3600); }
let slow = 0, tags = [], hunted = 0, plateWas = 0; const plate = stage.querySelector(".sv-me");
function tick(time) {
  // With friends the match goes on behind the settings.
  if (!net || !field || !(playing() || (["settings", "pause"].includes(stage.dataset.screen) && net.view().status === "live" && !net.view().paused))) return;
  const seconds = Math.min(.1, (time - last) / 1000), before = net.game();
  last = time; if (settings.look.quality === "auto" && !document.hidden && document.hasFocus()) pace?.tick(seconds);
  const frame = net.frame(seconds, before ? read(before) : undefined), g = frame.game;
  if (!net) return;
  const now = net.view(), me = g.pick[frame.seat], { again } = field.draw(frame, seconds, people, tags = time - slow > 90 || !tags.length ? tagsOf(g) : tags, aimed, closeUp() ? { view: settings.look.view, yaw: eyes.yaw, tilt: eyes.pitch, ads: !!eyes.ads, busy: performance.now() - shotAt < 500, sky: aloft() ? skyLook(before || net.game()) : null } : { view: "tv", sky: aloft() ? skyLook(before || net.game()) : null }); paintSky(g);
  voices.update(); ouch(g, me, time); mutter(g, me, time); order(now, g, time);
  if (g.plane > 0 && time > drone) { drone = time + 300; noise.play("motorVan", { power: Math.max(.15, 1 - Math.abs(planeX(g.plane) - (g.men[me]?.x || 0)) / 110) }); }
  hum(g, me, time);
  if (g.bus.t && time > faint) { faint = time + 330; const own = g.men[me], d = own ? Math.hypot(g.bus.x - own.x, g.bus.z - own.z) : 30; if (d < 45 && Math.hypot(g.bus.vx, g.bus.vz) > .5) noise.play("motorVan", { power: Math.max(.1, 1 - d / 45) }); }
  seekBall(g, me);
  paintGun(g.men[me]); paintCross(g, me, seconds);
  const mine2 = g.men[me], stars = pockets.wanted(g, mine2); pockets.meters(g, mine2, seconds); if (playing()) pockets.pump(g, mine2); else pockets.stop();
  stage.classList.toggle("is-trip", mine2?.trip > 0 && mine2.hp > 0); stage.classList.toggle("is-rush", mine2?.rush > 0 && mine2.hp > 0);
  if (stars !== hunted) { hunted = stars; const sign = $("sv-wanted"); sign.classList.toggle("hidden", !stars); sign.firstElementChild.textContent = say2("Gezocht", "Wanted"); sign.querySelectorAll("i").forEach((star, i) => star.classList.toggle("is-on", i < stars)); }
  const step = g.men[me]?.dance ? Math.floor((performance.now() - cupboard.since) / 238) : -1;
  if (step !== danced) { danced = step; if (step >= 0) noise.play("beat", { step }); }
  if (g.men[me]) { const { hp } = g.men[me]; if (hp < health && hp > -1) splash(hp > 0 ? health - hp > 2 ? 3 : .5 : 9); health = hp; }
  stage.classList.toggle("is-armed", cupboard.gun > 0); stage.classList.toggle("is-near", grown());
  put("sv-score", g.so.on ? `${g.so.a} – ${g.so.b}` : `${g.s1} – ${g.s2}`);
  put("sv-time", clockOf(g));
  put("sv-law", g.law ? say2(...LAW[g.law]) : ""); $("sv-law").classList.toggle("is-on", g.law > 0 && !again);
  put("sv-hint", again ? "" : hint(g, me));
  stage.classList.toggle("is-replay", again);
  stage.classList.toggle("is-stale", frame.stale);
  stage.classList.toggle("is-spot", penaltyView(g) || (g.so.on > 0 && g.so.n > 0));
  if (time - slow > 90) {
    slow = time; ledger.watch(g, i => nameOf(i, g), Math.max(1, minute(g)));
    // Flies you only hear when you stand next to it.
    if (Math.random() < .12) { const own = g.men[me]; if (own && g.men.some(m => m.hp <= 0 && m.down <= 1 && Math.hypot(m.x - own.x, m.z - own.z) < 3.5)) noise.play("flies"); }
    paintRadar(g, me); paintKeys(g, me); const tall = plate.offsetHeight; if (tall !== plateWas) { plateWas = tall; stage.style.setProperty("--sv-plate", `${tall}px`); }
    const holder = owner(g);
    put("sv-ball", holder >= 0 ? `${holder % 11 + 1} ${nameOf(holder, g)}` : "");
    if (me >= 0) { put("sv-number", String(me % 11 + 1)); put("sv-name", nameOf(me, g)); put("sv-role", say2(...ROLES[me % 11])); }
    for (const side of [1, 2]) stage.style.setProperty(side === 1 ? "--home" : "--away", colorOf(side));
    roar = Math.max(0, roar - .02);
    noise.stand(penaltyView(g) ? .12 : Math.max(roar, .24 + (Math.abs(g.ball.x) > 30 ? .16 : 0)));
    coach(now, time, g);
  }
  loop = requestAnimationFrame(tick);
}
// What keeps making a noise as long as it is there.
let humming = 0;
function hum(g, me, time) {
  if (time < humming) return; humming = time + 380; const own = g.men[me]; if (!own) return;
  const near = (x, z, far) => Math.max(0, 1 - Math.hypot(x - own.x, z - own.z) / far), play = (name, power) => { if (power > .06) noise.play(name, { power }); };
  if (g.bees > 0) play("buzz", near(g.bx / 100, g.bz / 100, 30));
  if (g.cartel > 0 && (g.cartel < AWAY || g.cartel >= 1500)) play("motorVan", near(g.kx / 100, g.kz / 100, 50));
  if (g.drones > 0) play("drone", .5);
  if (g.nuke > 0 && g.nuke < SIREN && g.nuke % 60 < 24) play("monitor", 1);
  if (g.data > 0 && g.data < BUILT && Math.random() < .3) play("clang", .3);
}
// GEM coaches the men it plays: now and then new tactics, and one line from the touchline.
function coach(now, time, g) {
  if (now.asker) {
    const key = [now.round, g.s1 + g.s2 + g.so.a + g.so.b, now.log.length, Math.floor(now.minute / 15)].join();
    if (key !== asked.key && time - asked.at > 14500) { asked = { key, at: time }; think(now); }
  }
  const { gem } = now;
  if (g.phase === PHASE.play && gem?.n > heardGem && gem.nl && time - warned > 4000) { heardGem = gem.n; warned = time; comment(`GEM: ${say2(gem.nl, gem.en)}`, 5200); const i = levels.findIndex((level, k) => level === 5 && !isKeeper(k) && g.men[k].hp > 0); if (i >= 0) voices.speak(i, "talk", { text: say2(gem.nl, gem.en), important: 2 }); }
}
function think(now) {
  app().supabase.functions.invoke("voetbal-gem", { body: { room: now.id } }).then(({ error }) => { if (error) console.warn("GEM:", error); }, () => {});
}

/* The state of the room -------------------------------------------------------------------------------- */
let menu = false;
async function show(view, id) {
  stage.classList.remove("is-offline");
  gather(view);
  const key = `${view.round}:${view.status}`, fresh = key !== shown;
  shown = key;
  if (view.status === "lobby") { if (fresh) { cancelAnimationFrame(loop); hushed(); screen("lobby"); } lobby(view); return; }
  if (view.status === "live") {
    if (view.paused) { if (!["pause", "settings"].includes(stage.dataset.screen)) { cancelAnimationFrame(loop); screen("pause"); } if (stage.dataset.screen === "pause") paintMenu(view); return; }
    if (fresh) { heardGem = 0; written = []; begged = -1e9; asked = { key: "", at: -1e9 }; legend = ""; roar = 0; tags = []; Object.assign(cupboard, { open: false, gun: 0, typed: [], kills: 0, lock: -1, dance: 0 }); hushed(); ledger.clear(); story = []; fits.clear(); dying = -1; dried.replaceChildren(); voices.choose(settings.look.voices); voices.open(true); await play(id, true); } else if (stage.dataset.screen === "pause") {
      // With others the menu stays open and the match goes on behind it. When they leave, it waits for you.
      if (view.humans === 1) { if (menu) { menu = false; net.pause(true); } else await play(id); return; }
      if (!menu) { menu = true; last = performance.now(); cancelAnimationFrame(loop); loop = requestAnimationFrame(tick); } paintMenu(view);
    }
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
      const [THREE, human] = await Promise.all([loadThree(), loadBodies()]);
      if (id !== session) return;
      const canvas = el("canvas", "gs-canvas");
      $("sv-canvas").replaceChildren(canvas);
      field = createField(canvas, THREE, human, { calm: calm.matches, look: graphics(settings.look) }); field.monitor(graphics(settings.look).goalcam === "off" ? null : $("sv-goalcam")); pace = createPace({ change: tier => { keep(); lighter(tier); } }); field.setClubs(net?.view().clubs);
    } catch (error) {
      console.warn("Voetbalveld:", error);
      if (id === session) $("sv-loading").textContent = say2("Dit apparaat kan het 3D-veld niet tonen.", "This device cannot show the 3D pitch.");
      return;
    }
  }
  if (id !== session || net?.view().status !== "live") return;
  screen("play");
  if (first) { eyes.half = ""; eyes.spot = -1; }
  if (closeUp()) comment(say2("Klik om rond te kijken", "Click to look around"), 2600);
  if (first) { noise.play("whistle", { short: true }); comment(`${TEAMS[1]} – ${TEAMS[2]}`, 2600); }
  field.resize();
  last = performance.now();
  cancelAnimationFrame(loop);
  loop = requestAnimationFrame(tick);
}
// The end of the day: four people with brooms. Any key or click goes on.
let endScene = null;
const SCENE = { in: ["De opruimploeg is er.", "The cleaners have arrived."], sweep: ["“Dit is geen gras meer.”", "“This isn’t grass any more.”"], odd: ["“Hoorde jij dat ook?”", "“Did you hear that?”"], end: ["Er was geen geld voor getuigen.", "There was no budget for witnesses."] };
function cleaners(id) {
  const g = net.game();
  if (!field || !g || calm.matches || !settings.look.gore || document.hidden) return Promise.resolve();
  const scene = endScene = field.epilogue(g), box = $("sv-end"), [words, skip] = box.children; words.textContent = ""; skip.textContent = say2("Klik om over te slaan", "Click to skip"); box.className = "sv-end is-on"; stage.classList.add("is-scene");
  return new Promise(done => {
    let before2 = performance.now(), out = false, since = before2; const stop = () => { if (performance.now() - since > 500) out = true; };
    const over = () => { endScene = null; box.className = "sv-end"; box.style.removeProperty("--dark"); stage.classList.remove("is-scene"); document.removeEventListener("pointerdown", stop, true); document.removeEventListener("keydown", stop, true); done(); };
    document.addEventListener("pointerdown", stop, true); document.addEventListener("keydown", stop, true);
    function next(time) {
      if (out || id !== session || endScene !== scene || !field) { over(); return; }
      const step = scene.step(Math.min(.05, Math.max(0, (time - before2) / 1000))); before2 = time;
      step.heard.forEach(([name]) => { noise.play(name); if (name === "splat") { splash(4); noise.play("rip"); noise.play("spurt"); } }); step.say.forEach(key => { words.textContent = say2(...SCENE[key]); words.classList.remove("is-new"); void words.offsetWidth; words.classList.add("is-new"); });
      box.classList.toggle("is-slow", step.slow); box.style.setProperty("--dark", step.dark);
      if (step.done) over(); else requestAnimationFrame(next);
    }
    requestAnimationFrame(next);
  });
}
async function finish(view, id) {
  if (stage.dataset.screen === "play") {
    await wait(2600);
    if (id !== session || net?.view().status !== "done") return;
    cancelAnimationFrame(loop); hushed();
    await cleaners(id);
    if (id !== session || net?.view().status !== "done") return;
  }
  cancelAnimationFrame(loop);
  hushed();
  const g = net.game();
  $("sv-paper").replaceChildren(writePaper(ledger, { teams: [TEAMS[1], TEAMS[2]], score: `${view.s1} – ${view.s2}` })); if (view.rules.mode !== "pens") printing(view, id);
  $("sv-title").textContent = view.draw ? say2("Gelijkspel", "A draw") : view.won ? say2("Gewonnen", "You won") : say2("Verloren", "You lost");
  stage.classList.toggle("is-won", !!view.won);
  $("sv-final").textContent = `${view.s1} – ${view.s2}`;
  $("sv-final-more").textContent = view.p1 + view.p2 ? `${say2("Strafschoppen", "Penalties")} ${view.p1} – ${view.p2}` : "";
  // Goals and cards, with the names of whoever played there.
  const person = i => view.seats.find(place => place.user && (place.team - 1) * 11 + place.spot === i), named = i => (person(i) && people[person(i).seat - 1]?.name) || roster[i] || "";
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
  $("sv-change").classList.toggle("hidden", !view.host || !!view.match); $("sv-again").classList.toggle("hidden", !!view.match);
  $("sv-after").textContent = !mine.again && view.seats.some(place => place.again) ? say2("Er wil iemand nog een keer!", "Somebody wants another match!") : quote || (view.match ? say2(`Deze uitslag telt voor de ${say2(...COMPS[view.match.comp])}.`, `This result counts for the ${say2(...COMPS[view.match.comp])}.`) : "");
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
// The long list goes by whole at once too.
{
  const box = form.querySelector('[data-rule="chaos"]'), all = el("div", "sv-all");
  [[true, "Alles aan"], [false, "Alles uit"]].forEach(([value, text]) => { const button = Object.assign(el("button", "rm-small", text), { type: "button" }); button.addEventListener("click", () => { box.querySelectorAll("input:not(:disabled)").forEach(input => { input.checked = value; }); send(); }); all.append(button); });
  box.querySelector(".rm-choices").prepend(all);
}
// Which clubs play. Without one the two teams of the house do.
const picks = [1, 2].map(team => {
  const select = el("select", "rm-select k-raw"), set = el("fieldset", "rm-rule"); set.dataset.rule = `club${team}`; select.setAttribute("aria-label", `Club ${team}`);
  const box = el("div", "rm-choices"); box.append(select); set.append(el("legend", "", team === 1 ? "Club thuis" : "Club uit"), box); form.querySelector(`[data-rule="fill1"]`).before(set); select.addEventListener("change", () => send()); return select;
});
function listClubs(view) {
  const list = allClubs.known(); if (!list) allClubs.load().then(() => { if (net) listClubs(net.view()); }, () => {});
  picks.forEach((select, i) => {
    const now = view.clubs?.[i], all = [...(list || [])]; if (now && !all.some(club => club.id === now.id)) all.unshift(now);
    select.replaceChildren(new Option(HOUSE[i + 1], ""), ...all.filter(club => club.id !== view.clubs?.[1 - i]?.id).map(club => new Option(club.name, club.id))); select.value = now?.id || "";
  });
}
const run = promise => Promise.resolve(promise).then(() => {}, () => tell("Geen verbinding. Probeer het opnieuw."));
function send(see = net.view().see) {
  const picked = key => form.querySelector(`[name="sv-${key}"]:checked`)?.value, odds = Object.fromEntries([...form.querySelectorAll('[name="sv-chaos"]')].map(input => [input.value, input.checked]));
  const rules = { plain: picked("plain") === "1", tv: picked("tv") === "1", mode: picked("mode"), minutes: Number(picked("minutes")), ref: Number(picked("ref")), ...Object.fromEntries(["offside", "overtime"].map(key => [key, form.querySelector(`[name="sv-extra"][value="${key}"]`).checked])), ...odds }, fill = [Number(picked("fill1")), Number(picked("fill2"))];
  remember({ rules, fill, see });
  run(net?.setup(rules, fill, picks.map(select => select.value || null), see));
}
form.addEventListener("change", event => { if (event.target.name) send(); });
// Who may come in: everybody, your club, or only whoever has the code. Also while you play.
const SEE = [["open", "Openbaar"], ["club", "Mijn club"], ["code", "Alleen met code"]];
stage.querySelectorAll(".sv-see").forEach((box, k) => {
  const choices = el("div", "rm-choices"); choices.setAttribute("role", "radiogroup"); choices.setAttribute("aria-label", "Wie mag meedoen");
  SEE.forEach(([value, text]) => { const label = el("label"), input = Object.assign(document.createElement("input"), { type: "radio", name: `sv-see${k}`, value }); input.addEventListener("change", () => { remember({ see: value }); run(net?.see(value)); }); label.append(input, el("span", "", text)); choices.append(label); });
  box.append(choices);
});
function paintDoor(view) {
  const club = allClubs.mine(); if (club === undefined) allClubs.load().then(() => { if (net) paintDoor(net.view()); }, () => {});
  stage.querySelectorAll(".sv-see").forEach(node => node.classList.toggle("hidden", !!view.match));
  stage.querySelectorAll(".sv-code").forEach(node => { node.textContent = view.code || ""; });
  stage.querySelectorAll(".sv-see input").forEach(input => { input.checked = input.value === view.see; input.disabled = !view.host || input.value === "club" && !club; });
  stage.querySelectorAll("[data-call]").forEach(node => node.classList.toggle("hidden", !view.host || !club));
}
stage.querySelectorAll("[data-call]").forEach(button => button.addEventListener("click", async () => {
  button.disabled = true;
  try { const data = await net.call(); tell(data?.error === "wait" ? "Je club is net al opgeroepen. Wacht drie minuten." : data?.error ? "Je zit niet in een club." : "Je clubgenoten krijgen een melding."); } catch { tell("Geen verbinding. Probeer het opnieuw."); } finally { button.disabled = false; }
}));
// The people in this match. In the menu and in the dressing room.
function paintPeople(box, view, more) {
  box.replaceChildren(...view.seats.filter(place => place.user).map(place => {
    const item = el("li", place.me ? "is-me" : ""), looks = people[place.seat - 1], text = el("div");
    text.append(el("strong", "k-raw", looks.name), el("small", "", more(place)));
    item.append(portrait(looks), text);
    if (view.host && !place.me) { const button = Object.assign(el("button", "rm-small", say2("Verwijderen", "Remove")), { type: "button" }); button.addEventListener("click", () => run(net.kick(place.seat))); item.append(button); }
    return item;
  }));
}
function paintMenu(view) {
  paintDoor(view); paintPeople($("sv-crowd"), view, place => `${say2(...ROLES[place.spot])} · ${TEAMS[place.team]}`);
  $("sv-menu-title").textContent = view.humans > 1 ? "Menu" : say2("Pauze", "Paused");
  $("sv-switch").textContent = say2(`Naar ${TEAMS[3 - view.team]}`, `Go to ${TEAMS[3 - view.team]}`); $("sv-switch").classList.toggle("hidden", !!view.match); $("sv-switch").disabled = view.seats.filter(place => place.user && place.team !== view.team).length >= 4;
}
$("sv-reset").addEventListener("click", () => { renew = performance.now() + 400; resume(); });
$("sv-switch").addEventListener("click", event => { const button = event.currentTarget; button.disabled = true; run(net?.side(3 - net.view().team).then(() => { eyes.half = ""; resume(); })); });
$("sv-start").addEventListener("click", event => { const button = event.currentTarget; button.disabled = true; run(net?.begin().then(data => { if (data?.error === "too_late") tell(say2("Te laat: deze wedstrijd was van gisteren.", "Too late: this match was yesterday's.")); })).finally(() => { button.disabled = false; }); });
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
  paintDoor(view); if (!view.match) listClubs(view); form.classList.toggle("hidden", !!view.match);
  [...board.children].forEach((button, i) => {
    const team = teamOf(i), place = view.seats.find(item => item.user && item.team === team && item.spot === i % 11), full = view.team !== team && view.seats.filter(item => item.user && item.team === team).length >= 4;
    const looks = place && people[place.seat - 1], role = say2(...ROLES[i % 11]);
    button.classList.toggle("is-taken", !!place); button.classList.toggle("is-me", !!place?.me);
    button.disabled = isKeeper(i) || !!place || full;
    button.replaceChildren(looks ? portrait(looks) : el("b", "", i % 11 + 1), ...(looks ? [el("span", "k-raw", place.me ? say2("Jij", "You") : looks.name)] : []));
    button.title = `${role}${looks ? `: ${looks.name}` : ""}`; button.setAttribute("aria-label", `${TEAMS[team]}, ${button.title}`);
  });
  paintPeople($("sv-people"), view, place => `${say2(...ROLES[place.spot])} · ${TEAMS[place.team]}`);
  const values = { ...view.rules, plain: Number(!!view.rules.plain), tv: Number(!!view.rules.tv), fill1: view.fill[0], fill2: view.fill[1] };
  form.querySelectorAll("input").forEach(input => { const key = input.name.slice(3); if (key === "chaos") input.disabled = !!view.rules.plain && !!ODD.find(([id]) => id === input.value)?.[2]; input.checked = key === "extra" || key === "chaos" ? !!view.rules[input.value] : String(values[key]) === input.value; });
  form.querySelectorAll("fieldset").forEach(set => { set.disabled = !view.host; });
  $("sv-start").classList.toggle("hidden", !view.host);
  $("sv-note").textContent = view.match ? `${say2(...COMPS[view.match.comp])}, ${roundName(view.match.comp, view.match.round).toLowerCase()}. ${say2("De bond bepaalt de regels, en weglopen is 0 – 3.", "The federation sets the rules, and walking off makes it 0 – 3.")}` : view.host ? say2("Deel de code: tot acht mensen kunnen meedoen. De computer speelt de rest.", "Share the code: up to eight people can play. The computer plays the others.") : say2("Wachten tot de maker van de kamer aftrapt.", "Waiting for the host to kick off.");
}
function enter(first, id) {
  // The field is fetched while everybody is still choosing.
  loadThree().catch(() => {}); loadBodies().catch(() => {});
  const mine = createFootball({
    supabase: app().supabase, me: app().getUser().id,
    onState: view => { if (id === session) show(view, id); },
    onEvent: event => { if (id !== session || !net) return; if (event.game) chronicle(event.type, event.by, event.value, event.game); react(event); },
    onTalk: hear,
    onGone: why => { if (id !== session) return; tell(why === "removed" ? "Je bent uit de wedstrijd gehaald." : "Deze kamer bestaat niet meer."); close(); }
  });
  net = mine;
  mine.start(first);
  // Back to your favourite place, unless somebody is already there.
  const view = mine.view(), { spot } = saved();
  return view.status === "lobby" && view.seats[view.seat - 1].spot !== spot ? mine.spot(spot).catch(() => {}) : Promise.resolve();
}
export async function openPitch(change = {}) {
  const { rules, fill, see } = saved();
  const { data, error } = await app().supabase.rpc("voetbal_open", { p_rules: { ...rules, ...change.rules }, p_fill: change.fill || fill, p_open: false, p_clubs: change.clubs || null, p_see: change.see || see });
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

// Today's match of your club in the competition. Its rules and teams are fixed.
export async function playFixture(id) {
  const { data, error } = await app().supabase.rpc("voetbal_fixture_play", { p_fixture: id });
  if (error || !data) return "failed";
  if (data.error) return data.error;
  enter(data, open());
  return null;
}

/* Settings ----------------------------------------------------------------------------------------------- */
let before = "play";
function openSettings() {
  if (!net || stage.dataset.screen === "settings" || stage.dataset.screen === "loading") return;
  before = stage.dataset.screen;
  if (playing() && net.view().humans === 1) askPause();
  paintSettings($("sv-panel"), { onLook: look => { noise.setLevel(loudness()); voices.choose(look.voices); relook(); pace?.fresh(); if (field && net?.view().paused) field.draw(net.frame(0), 0, people, tags); }, onKeys: () => { legend = ""; } });
  screen("settings");
}
function closeSettings() {
  const { status, paused } = net?.view() || {};
  if (status === "live" && !paused) { play(session); return; }
  // Straight back onto the pitch for whoever came from there.
  if (before === "play" && status === "live") { screen("pause"); resume(); return; }
  screen(before === "play" ? "pause" : before);
}
$("sv-gear").addEventListener("click", () => (stage.dataset.screen === "settings" ? closeSettings() : openSettings()));
$("sv-setup").addEventListener("click", openSettings);
$("sv-back").addEventListener("click", closeSettings);
$("sv-full").addEventListener("click", () => fullscreen());

/* Buttons ----------------------------------------------------------------------------------------------- */
function askPause() {
  if (stage.dataset.screen !== "play" || !net) return;
  if (net.view().humans === 1) { menu = false; net.pause(true); return; }
  menu = true; screen("pause"); paintMenu(net.view());
}
async function leave() {
  const view = net?.view();
  if (view?.status === "live" && (view.humans > 1 || view.match)) {
    const question = view.match && view.humans === 1 ? say2("Weet je het zeker? Weglopen is 0 – 3 verlies.", "Are you sure? Walking off is a 0 – 3 defeat.") : "Weet je het zeker? De computer neemt je plek over.";
    const sure = window.ArchiveDialog?.ask ? await window.ArchiveDialog.ask(question, { yes: "Stoppen", no: "Doorspelen" }) : window.confirm(question);
    if (!sure) return;
  }
  close();
}
function resume() { if (!net) return; if (net.view().paused) { menu = false; net.pause(false); } else { menu = false; play(session); } }
$("sv-resume").addEventListener("click", resume);
$("sv-close").addEventListener("click", () => (stage.dataset.screen === "play" ? askPause() : stage.dataset.screen === "settings" ? closeSettings() : stage.dataset.screen === "pause" ? resume() : leave()));
$("sv-again").addEventListener("click", () => { $("sv-again").disabled = true; net?.again().catch(() => { $("sv-again").disabled = false; }); });
$("sv-change").addEventListener("click", () => run(net?.lobby()));
stage.querySelectorAll("[data-leave]").forEach(button => button.addEventListener("click", leave));
document.addEventListener("visibilitychange", () => { if (!document.hidden || !net) return; noise.stand(0); if (net.view().humans === 1) askPause(); });
const paintSwitches = () => { $("sv-sound").setAttribute("aria-pressed", String(noise.isOn())); $("sv-music").setAttribute("aria-pressed", String(noise.isMusicOn())); };
$("sv-sound").addEventListener("click", () => { noise.setOn(!noise.isOn()); if (!noise.isOn()) noise.stand(0); paintSwitches(); });
$("sv-music").addEventListener("click", () => { noise.setMusic(!noise.isMusicOn()); paintSwitches(); });
$("sv-next").addEventListener("click", () => { noise.next(); paintSwitches(); });
window.addEventListener("archive:mute-changed", paintSwitches);
paintSwitches();
stage.querySelectorAll("[data-share]").forEach(button => button.addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}?voetbal=${net?.view().code || ""}`;
  try {
    if (navigator.share && coarse.matches) { await navigator.share({ title: say2("Voetbal", "Football"), url }); return; }
    await navigator.clipboard.writeText(url);
    tell("Link gekopieerd. Stuur hem naar je vrienden.");
  } catch (error) { if (error?.name !== "AbortError") tell("Kopiëren lukte niet. Deel de code."); }
}));
stage.addEventListener("keydown", event => {
  if (isListening()) return;
  if (event.key === "Escape" && stage.dataset.screen !== "play") { event.preventDefault(); event.stopPropagation(); if (event.repeat) return; if (stage.dataset.screen === "settings") closeSettings(); else if (stage.dataset.screen === "pause") resume(); else leave(); return; }
  // During the match Tab is a key like any other.
  if (event.key !== "Tab" || playing()) return;
  const list = [...stage.querySelectorAll("button:not([disabled]), input:not([disabled]), a[href]")].filter(node => node.getClientRects().length);
  if (!list.length) return;
  const edge = event.shiftKey ? list[0] : list[list.length - 1];
  if (document.activeElement === edge || !stage.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? list[list.length - 1] : list[0]).focus(); }
});
window.addEventListener("archive:session-ended", () => { if (net) close(); });
