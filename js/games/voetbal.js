// SCHIZO VOETBAL: the full-screen stage. The room, the controls, the shouting and the 3D
// field come together here. Rules live in voetbal-engine.js, the network in voetbal-net.js.
import { PHASE, KINDS, CARDS, ARTICLES, pack, teamOf, isKeeper, dirOf, taking, hexed, minute, owner } from "./voetbal-engine.js?v=editie-8";
import { createFootball, levelsOf } from "./voetbal-net.js?v=editie-8";
import { createField } from "./voetbal-veld.js?v=editie-8";
import { loadThree } from "./poppetje.js?v=editie-8";
import { ITEM } from "./cosmetica.js?v=editie-8";
import { outfitOf } from "./outfits.js?v=editie-8";
import { who, portrait } from "./room.js?v=editie-8";
import { noise } from "./noise.js?v=editie-8";
import { createHype } from "./hype.js?v=editie-8";
import { createTalk, TALK_COUNT } from "./talk.js?v=editie-8";

const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const t = text => window.ArchiveI18n?.say?.(text) ?? text;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => new Promise(done => setTimeout(done, ms));
const tell = detail => window.dispatchEvent(new CustomEvent("archive:game-note", { detail }));
// "Heartbeat, Heartbreak", from the site's own library.
const SONG = "Heartbeat-Heartbreak";

// Nobody knows who hired them.
const NAMES = ["Kees Kier", "Henk Rotonde", "Sjaak Nietje", "Ome Paal", "Bram Bijsluiter", "Dirk Drempel", "Rinus Roest", "Piet Pauze", "Ton Tochtstrip", "Wim Wasknijper", "Cor Kruispunt",
  "Gijs Gordijn", "Bas Broodrooster", "Loek Lekbak", "Joop Jaloezie", "Arie Afzuigkap", "Freek Fietspomp", "Nico Nachtkastje", "Teun Tegelzet", "Huub Heggenschaar", "Leo Lampenkap", "Rob Rookmelder"];
const TEAMS = [null, "Real Gerrit", "FC Nietje"];
const CARD = {
  maan: ["Maanlanding", "M14 2a10 10 0 1 0 8 14A8 8 0 0 1 14 2Zm5 2 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"], reus: ["Reuzenbal", "M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 6 4 3-1.500 5h-5L8 10l4-3Z"], glad: ["IJsbaan", "M2 17h15l3-3 2 1-3 5H2v-3ZM5 3h6v7l7 3v2H5V3Z"],
  magneet: ["Magneetvoeten", "M3 2h6v10a3 3 0 0 0 6 0V2h6v10a9 9 0 0 1-18 0V2Zm0 3v3h6V5H3Zm12 0v3h6V5h-6Z"], flip: ["Omgekeerd", "M7 2 1 9h4v13h4V9h4L7 2Zm10 20 6-7h-4V2h-4v13h-4l6 7Z"], duiven: ["Duivenplaag", "M2 7 9 9l2-5 4 5 3-3 4 3-4 2-2 6-6 2-3 3-1-4-5 1 3-4-2-8Z"],
  doel: ["Gapend doel", "M1 4h22v17h-3V7H4v14H1V4Zm6 6h3v3H7v-3Zm7 0h3v3h-3v-3Zm-7 6h3v3H7v-3Zm7 0h3v3h-3v-3Z"], pers: ["Drukpers", "M8 1h8v8h5l-9 9-9-9h5V1ZM2 20h20v3H2v-3Z"], trip: ["Trip", "M12 2a10 10 0 1 1-9.600 7.200l3.900 1.100A6 6 0 1 0 12 6a4.500 4.500 0 1 0 4.500 4.800l-3.600-.4A1.200 1.200 0 1 1 12 9.500V2Z"],
  omkoop: ["Omgekochte scheids", "M5 2h14v20H5V2Zm4 4v3h6V6H9Zm0 6v2h6v-2H9Z"], shirts: ["Shirtruil", "m8 2 4 2 4-2 7 5-3 5-2-1v11H6V11l-2 1-3-5 7-5Z"]
};
const WIKI = {
  jaldabaoth: ["Jaldabaoth", "Yaldabaoth", "De joker is getrokken. Alles tegelijk.", "The joker was drawn. Everything at once."], munnekezijl: ["Munnekezijl", "Munnekezijl", "De sluis staat open. Het veld is nat.", "The sluice is open. The pitch is wet."],
  stadsduif: ["Stadsduif", "Feral pigeon", "Ze komen voor het brood.", "They came for the bread."], zwaartekracht: ["Zwaartekracht", "Gravity", "Even uitverkocht.", "Temporarily out of stock."], olifanten: ["Olifanten", "Elephant", "De bal heeft zich vergist.", "The ball got confused."],
  magnetisme: ["Magnetisme", "Magnetism", "Iedereen trekt nu aan de bal.", "Everybody attracts the ball now."], ijs: ["IJs (water)", "Ice", "Niet likken aan de middenstip.", "Do not lick the centre spot."], nietapparaat: ["Nietapparaat", "Stapler", "Kijk uit, boven je.", "Look out, above you."], demiurg: ["Demiurg", "Demiurge", "De maker van dit veld wil even iets zeggen.", "The maker of this pitch would like a word."]
};
const RULES = [
  { key: "mode", label: "Wedstrijd", options: [["match", "Normaal"], ["pens", "Penalty's"], ["both", "Beide"]] },
  { key: "minutes", label: "Speeltijd", options: [[2, "2 min"], [4, "4 min"], [6, "6 min"], [10, "10 min"]] },
  { key: "ref", label: "Scheidsrechter", options: [[0, "Blind"], [1, "Normaal"], [2, "Streng"], [3, "Hoort stemmen"]] },
  { key: "ball", label: "Bal", options: [[1, "Normaal"], [2, "Strandbal"], [3, "Bowlingbal"]] },
  { key: "gravity", label: "Zwaartekracht", options: [[1, "Aarde"], [2, "Maan"]] },
  { key: "fill1", label: "Rest van Team 1", options: [] }, { key: "fill2", label: "Rest van Team 2", options: [] },
  { key: "extra", label: "Extra", many: true, options: [["offside", "Buitenspel"], ["cards", "Sabotage"], ["wiki", "Joker"]] }
];
const FILLS = [[1, "Slappe bots"], [2, "Bots"], [3, "Goede bots"], [4, "Topbots"], [5, "GEM"], [6, "Gemengd"]];
RULES.forEach(rule => { if (rule.key.startsWith("fill")) rule.options = FILLS; });
const STANDARD = { mode: "both", minutes: 4, ref: 1, ball: 1, gravity: 1, offside: true, cards: true, wiki: true };
const SAVED = "ha-voetbal";
const saved = () => { try { const data = JSON.parse(localStorage.getItem(SAVED)); return { rules: { ...STANDARD, ...data.rules }, fill: Array.isArray(data.fill) && data.fill.length === 2 ? data.fill : [2, 2] }; } catch { return { rules: { ...STANDARD }, fill: [2, 2] }; } };
const remember = (rules, fill) => { try { localStorage.setItem(SAVED, JSON.stringify({ rules, fill })); } catch { /* private window */ } };

/* The stage ------------------------------------------------------------------------------------ */
document.body.insertAdjacentHTML("beforeend", `
<div id="sv-stage" class="game-stage sv-stage hidden" role="dialog" aria-modal="true" aria-label="Schizo Voetbal" data-screen="idle" data-mode="voetbal">
  <div class="gs-top">
    <div class="gs-side gs-me"><span id="sv-me-team" class="gs-team"></span><b id="sv-me-score">0</b></div>
    <div class="gs-mid sv-clock"><b id="sv-minute">1'</b><span id="sv-part"></span></div>
    <div class="gs-side gs-foe"><b id="sv-foe-score">0</b><span id="sv-foe-team" class="gs-team"></span></div>
    <div class="gs-tools">
      <button id="sv-sound" type="button" aria-label="Spelgeluid" title="Spelgeluid"><i class="ico" data-ico="volume" aria-hidden="true"></i></button>
      <button id="sv-music" type="button" aria-label="Spelmuziek" title="Spelmuziek"><i class="ico" data-ico="muziekbibliotheek" aria-hidden="true"></i></button>
      <button id="sv-close" type="button" aria-label="Pauze of stoppen" title="Pauze of stoppen"><i class="ico" data-ico="sluiten" aria-hidden="true"></i></button>
    </div>
  </div>
  <div id="sv-field" class="gs-field sv-field">
    <div id="sv-canvas" class="gs-canvas"></div>
    <div id="sv-lines" class="sv-lines" aria-hidden="true"></div>
    <div id="sv-birds" class="sv-birds" aria-hidden="true"></div>
    <ul id="sv-hex" class="gs-hex" aria-live="polite"></ul>
    <div id="sv-pens" class="sv-pens hidden" aria-hidden="true"></div>
    <p id="sv-hint" class="sv-hint" role="status"></p>
    <div id="sv-cut" class="sv-cut" aria-hidden="true"><div class="sc-back"></div><div class="sc-eyes"></div><div class="sc-face"></div><div class="sc-card"></div><b class="sc-word"></b><span class="sc-name"></span></div>
    <article id="sv-wiki" class="sv-wiki hidden"><header><b>WIKIPEDIA</b><em id="sw-kind"></em></header><h3 id="sw-title"></h3><img id="sw-image" alt="" class="hidden"><p id="sw-text"></p><footer><span id="sw-note"></span> <a id="sw-link" target="_blank" rel="noopener">Wikipedia, CC BY-SA 4.0</a></footer></article>
    <div id="sv-stick" class="sv-stick" aria-hidden="true"><i></i></div>
    <div class="sv-pad"><button id="sv-slide" type="button">Sliding</button><button id="sv-kick" type="button">Schop</button></div>
    <p id="sv-lost" class="gs-warning sv-lost" role="status">Even wachten op de anderen…</p>
  </div>
  <div class="gs-bottom">
    <p class="gs-hint sv-keys"><kbd>WASD</kbd> <span>lopen</span> <kbd>Spatie</kbd> <span>tik: pass · vasthouden: schot</span> <kbd>Shift</kbd> <span>sliding</span></p>
    <div id="sv-cards" class="gs-cards" role="group" aria-label="Sabotagekaarten"></div>
  </div>
  <section class="gs-screen hidden" data-for="loading"><h2 class="gs-title">Gras maaien</h2><p id="sv-loading" class="gs-lead" role="status">Het veld wordt opgebouwd…</p><div class="gs-actions"><button class="secondary" type="button" data-leave data-first>Weggaan</button></div></section>
  <section class="gs-screen hidden" data-for="pause"><h2 class="gs-title">Pauze</h2><div class="gs-actions"><button id="sv-resume" class="primary" type="button" data-first>Verder spelen</button><button class="secondary" type="button" data-leave>Stoppen</button></div></section>
  <section class="gs-screen gs-room hidden" data-for="lobby">
    <header class="rm-head"><p class="rm-code"><small>Code</small> <b id="sv-code"></b></p><button id="sv-share" class="secondary" type="button">Link kopiëren</button><label class="rm-open"><input id="sv-open" type="checkbox"><span>Iedereen mag binnenlopen</span></label></header>
    <div class="rm-teams"><div><h3>Real Gerrit</h3><ol id="sv-team-1"></ol></div><b class="rm-vs" aria-hidden="true">VS</b><div class="is-foe"><h3>FC Nietje</h3><ol id="sv-team-2"></ol></div></div>
    <form id="sv-rules" class="rm-rules"></form>
    <footer class="rm-foot"><p id="sv-note" class="gs-tip" role="status"></p><button class="secondary" type="button" data-leave>Weggaan</button><button id="sv-start" class="primary" type="button" data-first>Aftrappen</button></footer>
  </section>
  <section class="gs-screen gs-result hidden" data-for="result">
    <h2 id="sv-title" class="gs-title">Gewonnen!</h2><p class="gs-final"><b id="sv-final">0–0</b><small id="sv-final-more"></small></p>
    <ul id="sv-story" class="gs-rows sv-story"></ul>
    <blockquote id="sv-quote" class="gs-quote hidden"><img src="assets/art/gem.svg?v=editie-8" alt="GEM"><p></p></blockquote>
    <p id="sv-after" class="gs-tip" role="status"></p>
    <div class="gs-actions"><button id="sv-again" class="primary" type="button" data-first>Nog een keer</button><button id="sv-change" class="secondary hidden" type="button">Regels of teams wijzigen</button><button id="sv-report" class="secondary" type="button">Schizo-verslag laten schrijven</button><button class="secondary" type="button" data-leave>Stoppen</button></div>
  </section>
  <p id="sv-live" class="gs-live" aria-live="polite"></p>
</div>`);
const $ = id => document.getElementById(id);
const stage = $("sv-stage");
const BORROWED = ["gs-talk", "gs-gem", "gs-cut", "gs-call"];       // shared with TEGENSLAG

let field = null, net = null, session = 0, loop = 0, last = 0, shown = "", returnFocus = null, onClosed = () => {};
let people = Array(8).fill(null), levels = [], story = [], talkAt = 0, pestered = 0, said = null, asked = { key: "", at: -1e9 }, heardGem = 0, wikiTimer = 0, gemTimer = 0;
const hype = createHype();
const talk = createTalk({ stage, noise, portrait, onPick: (number, pick) => { if (number > TALK_COUNT) said = pick; net?.tell(number, pick); } });

function screen(name) {
  stage.dataset.screen = name;
  stage.querySelectorAll(".gs-screen").forEach(node => node.classList.toggle("hidden", node.dataset.for !== name));
  if (name !== "play") { talk.end(); $("gs-gem").classList.remove("is-on"); keys.clear(); touch.x = touch.z = 0; touch.kick = touch.slide = false; stage.classList.remove("is-trip"); requestAnimationFrame(() => stage.querySelector(`.gs-screen[data-for="${name}"] [data-first]`)?.focus({ preventScroll: true })); }
}
function open() {
  session += 1;
  if (stage.classList.contains("hidden")) returnFocus = document.activeElement;
  $("sv-field").append(...BORROWED.map($));
  $("gs-cut").className = "gs-cut"; $("gs-call").className = "gs-call";
  stage.classList.remove("hidden");
  document.body.classList.add("is-gaming");
  noise.open(SONG);
  hype.reset(); talk.reset();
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
  talk.end();
  screen("idle");
  stage.classList.add("hidden");
  const home = document.querySelector("#gs-field");
  home.append(...BORROWED.map($));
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

/* Shouting ------------------------------------------------------------------------------------------ */
let lines = [], shouting = 0;
function say(...parts) {
  const call = $("gs-call");
  call.replaceChildren(...parts.map((part, i) => el(i % 2 ? "b" : "span", "", String(part))));
  call.className = "gs-call"; void call.offsetWidth; call.classList.add("is-on");
  $("sv-live").textContent = parts.join(" ");
}
// One cut-in: goal, yellow, red, card, joker. Every kind has its own way of taking over.
const cut = $("sv-cut");
function cutin({ kind, text, looks, ours, card }) {
  text = t(text);
  const word = cut.querySelector(".sc-word"), words = text.split(" "), rows = words.length > 1 && text.length > 11 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [text];
  // Letters of different sizes, as if somebody cut them out of a paper.
  word.replaceChildren(...rows.map(row => { const line = el("span"); line.append(...[...row].map((letter, i) => { const node = el("i", letter === " " ? "is-gap" : i * 7 % 5 === 0 ? "is-box" : "", letter); node.style.setProperty("--i", i); node.style.setProperty("--r", `${(i * 47 % 13) - 6}deg`); return node; })); return line; }));
  word.style.setProperty("--n", Math.max(5, ...rows.map(row => row.length)));
  cut.querySelector(".sc-name").textContent = looks?.name || "";
  cut.querySelector(".sc-face").replaceChildren(...(looks ? [portrait(looks)] : []));
  cut.querySelector(".sc-eyes").replaceChildren(...(looks ? [portrait(looks)] : []));
  cut.querySelector(".sc-card").innerHTML = card ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${CARD[card][1]}"/></svg>` : "";
  cut.className = "sv-cut"; void cut.offsetWidth;
  cut.classList.add("is-on", `is-${kind}`); cut.classList.toggle("is-foe", !ours);
  $("sv-live").textContent = `${text} ${looks?.name || ""}`;
}
function next() {
  const line = lines.shift();
  clearTimeout(shouting); shouting = 0;
  if (!line) { cut.className = "sv-cut"; return; }
  let length = line.clip ? noise.speak(line.clip) : .8;
  if (line.effect) noise.play(line.effect, { volume: line.effect === "boom" ? .8 : .42 });
  if (line.kind) cutin(line); else say(line.text);
  length = Math.min(2, Math.max(line.kind ? 1.25 : .8, length * .75));
  shouting = setTimeout(next, length * 1000);
}
function shout(...list) { lines = list.filter(Boolean); next(); }
function hushed() { lines = []; clearTimeout(shouting); clearTimeout(wikiTimer); clearTimeout(gemTimer); shouting = 0; cut.className = "sv-cut"; $("sv-wiki").classList.add("hidden"); }

/* Who is who ------------------------------------------------------------------------------------------- */
const GEMFACE = "./assets/art/gem.svg?v=editie-8";
const isGemMan = i => levels[i] === 5;
function looksOf(i, g) {
  const s = g ? g.pick.findIndex((man, seat) => man === i && g.people[seat]) : -1;
  if (s >= 0 && people[s]) return people[s];
  return { name: isGemMan(i) ? `GEM · ${NAMES[i]}` : NAMES[i], face: isGemMan(i) ? GEMFACE : "./assets/art/bot.svg" };
}
const seatLooks = s => people[s] || { name: `Trainer ${TEAMS[s < 4 ? 1 : 2]}`, face: levels[s < 4 ? 9 : 20] === 5 ? GEMFACE : "./assets/art/bot.svg" };
function gather(view) {
  levels = levelsOf(view.fill);
  people = view.seats.map(place => {
    if (!place.user) return null;
    const looks = who({ user: place.user }, () => { if (net) { gather(net.view()); names(net.view()); } }), outfit = outfitOf(place.user, () => { if (net) gather(net.view()); });
    return { ...looks, outfit, trail: ITEM[outfit?.spoor]?.look.colors };
  });
}
function names(view) {
  [["sv-me-team", view.team], ["sv-foe-team", 3 - view.team]].forEach(([target, team]) => {
    const here = view.seats.filter(place => place.team === team && place.user).sort((a, b) => !!b.me - !!a.me);
    const list = here.length ? here.map(place => people[place.seat - 1]) : [{ name: TEAMS[team], face: levels[team === 1 ? 9 : 20] === 5 ? GEMFACE : "./assets/art/bot.svg" }];
    $(target).replaceChildren(...list.slice(0, 4).map((looks, i) => { const node = el("span", "gs-player"); node.append(portrait(looks)); if (i === 0) node.append(el("strong", "", looks.name + (list.length > 1 ? ` +${list.length - 1}` : ""))); return node; }));
  });
}

/* Controls ------------------------------------------------------------------------------------------------ */
const keys = new Set(), touch = { x: 0, z: 0, kick: false, slide: false, id: null, ox: 0, oy: 0 };
const KEY = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "kick", ShiftLeft: "slide", ShiftRight: "slide", KeyF: "slide" };
document.addEventListener("keydown", event => {
  if (stage.dataset.screen !== "play" || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "Escape") { event.preventDefault(); askPause(); return; }
  if (event.code === "KeyQ" || event.code === "KeyE") { event.preventDefault(); if (!event.repeat) playCard(event.code === "KeyQ" ? 1 : 2); return; }
  const action = KEY[event.code];
  // A focused button in the top bar must not be pressed by the space bar.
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
[["sv-kick", "kick"], ["sv-slide", "slide"]].forEach(([id, what]) => {
  const button = $(id), off = () => { touch[what] = false; button.classList.remove("is-down"); };
  button.addEventListener("pointerdown", event => { event.preventDefault(); button.setPointerCapture?.(event.pointerId); touch[what] = true; button.classList.add("is-down"); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => button.addEventListener(type, off));
  button.addEventListener("contextmenu", event => event.preventDefault());
});
const penaltyView = g => KINDS[g.set.kind] === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot);
function read(g) {
  let x = (keys.has("right") - keys.has("left")) || touch.x, z = (keys.has("down") - keys.has("up")) || touch.z;
  const size = Math.hypot(x, z);
  if (size > 1) { x /= size; z /= size; }
  // From behind the ball, left and right are the two corners of the goal.
  if (penaltyView(g)) { z = (keys.has("right") - keys.has("left") || touch.x) * g.set.dir * .92; x = 0; }
  return pack({ x, z, kick: keys.has("kick") || touch.kick, slide: keys.has("slide") || touch.slide });
}

/* Cards in your hand ------------------------------------------------------------------------------------------ */
let hand = "";
function playCard(slot) {
  const g = net?.game();
  if (!g || g.phase !== PHASE.play || !g.hand[(net.view().seat - 1) * 2 + slot - 1]) return;
  net.card(slot);
}
function paintHand(g, seat) {
  const list = [g.hand[seat * 2], g.hand[seat * 2 + 1]], key = `${list}${g.phase === PHASE.play}`;
  if (key === hand) return;
  hand = key;
  $("sv-cards").replaceChildren(...list.flatMap((card, i) => {
    if (!card) return [];
    const button = Object.assign(el("button", "sb-card"), { type: "button", disabled: g.phase !== PHASE.play }), [name, path] = CARD[CARDS[card]], icon = el("i", "sb-icon");
    icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;
    button.append(el("kbd", "", i ? "E" : "Q"), icon, el("span", "", name));
    button.addEventListener("pointerdown", event => { event.preventDefault(); playCard(i + 1); });
    button.addEventListener("click", () => playCard(i + 1));
    return [button];
  }));
}
let cursed = "";
function paintHex(g, team) {
  const list = CARDS.flatMap((card, i) => (card ? [1, 2].flatMap(side => (g.hex[i * 2 + side - 1] > g.tick ? [{ card, side, until: g.hex[i * 2 + side - 1] }] : [])) : []));
  const key = list.map(item => item.card + item.side + item.until).join();
  if (key === cursed) return;
  cursed = key;
  $("sv-hex").replaceChildren(...list.slice(0, 5).map(item => {
    // The magnet helps whoever has it; everything else is a nuisance.
    const node = el("li", (item.side === team) !== (item.card === "magneet") ? "is-ours" : ""), time = el("em"), icon = el("i", "sb-icon");
    icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${CARD[item.card][1]}"/></svg>`;
    time.style.animationDuration = `${(item.until - g.tick) / 60}s`;
    node.append(icon, el("span", "", CARD[item.card][0]), time);
    return node;
  }));
  const birds = hexed(g, "duiven", team);
  if (birds !== !!$("sv-birds").children.length) $("sv-birds").replaceChildren(...(birds ? Array.from({ length: calm.matches ? 4 : 13 }, (_, i) => { const bird = Object.assign(el("img"), { src: "./assets/art/duif.svg?v=editie-8", alt: "" }); bird.style.cssText = `--y:${(i * 37) % 84}%;--t:${2 + (i * 7 % 5) * .5}s;--d:${-(i * 13 % 10) * .4}s;--s:${.7 + (i * 11 % 7) * .16}`; return bird; }) : []));
}

/* Out of Wikipedia ---------------------------------------------------------------------------------------------- */
const pages = new Map();
async function page(name) {
  const lang = english() ? "en" : "nl", title = WIKI[name][english() ? 1 : 0], key = lang + title;
  if (!pages.has(key)) pages.set(key, fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, { signal: AbortSignal.timeout(4000) })
    .then(answer => { if (!answer.ok) throw new Error(answer.status); return answer.json(); }).catch(() => { pages.delete(key); return null; }));
  return pages.get(key);
}
async function article(which) {
  const name = ARTICLES[which], id = session, joker = which === 1;
  if (!WIKI[name]) return;
  const [nl, en, lineNl, lineEn] = WIKI[name], title = english() ? en : nl, box = $("sv-wiki"), found = await page(name);
  if (id !== session || stage.dataset.screen !== "play") return;
  $("sw-kind").textContent = joker ? "JOKER" : english() ? "SPECIAL CARD" : "SPECIALE KAART";
  $("sw-title").textContent = found?.title || title;
  $("sw-text").textContent = found?.extract?.slice(0, joker ? 520 : 260).replace(/\s\S*$/, "…") || (english() ? lineEn : lineNl);
  $("sw-note").textContent = english() ? lineEn : lineNl;
  const image = $("sw-image"), source = found?.thumbnail?.source;
  image.classList.toggle("hidden", !source);
  if (source?.startsWith("https://upload.wikimedia.org/")) image.src = source; else image.classList.add("hidden");
  $("sw-link").href = `https://${english() ? "en" : "nl"}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
  box.className = `sv-wiki${joker ? " is-joker" : ""}`; void box.offsetWidth; box.classList.add("is-on");
  noise.play("stamp"); if (joker) noise.play("warp");
  clearTimeout(wikiTimer);
  wikiTimer = setTimeout(() => box.classList.add("hidden"), joker ? 9000 : 5200);
}

/* What happens in the match ----------------------------------------------------------------------------------------- */
function react({ type, by, value, game: g, talk: number, pick, seat }) {
  if (type === "offline") { stage.classList.add("is-offline"); return; }
  if (type === "takeover") { say("Jij draait nu de wedstrijd"); return; }
  if (type === "answer") { if (people[seat - 1]) talk.heard(number, pick, people[seat - 1]); return; }
  if (!g) return;
  field?.react(type, by, value, g);
  const team = net.view().team, ours = i => teamOf(i) === team, sound = noise.play, when = g.so.on ? "" : `${minute(g)}'`;
  if (type === "kick" || type === "lob") sound("hit", { power: .2 });
  else if (type === "shot" || type === "blast" || type === "volley") { sound("hit", { power: value / 100 }); sound("pick", { rate: .7 + value / 200, volume: .7 }); if (type !== "shot") { sound("crit", { volume: .5 }); speedlines(); } } else if (type === "bounce") sound("wall");
  else if (type === "post") { sound("counter"); if (!shouting) say("Op de paal!"); } else if (type === "save") { sound("wall"); if (value > 14 && !shouting) say("Gered!"); } else if (type === "slide") sound("move"); else if (type === "knock") sound("scratch", { volume: .35, rate: 1.4 }); else if (type === "crate") { sound("charge"); if (seat4(g, by)) say("Nieuwe kaart", CARD[CARDS[value]][0]); } else if (type === "press") sound("boom");
  else if (["start", "throw", "corner", "goalkick"].includes(type)) { sound("whistle", { short: true }); if (type === "corner") say("Corner", TEAMS[value]); } else if (type === "offside") { sound("whistle"); say("Buitenspel!"); } else if (type === "foul") sound("whistle");
  else if (type === "penalty") shout({ text: "Strafschop!", kind: "red", looks: looksOf(by, g), ours: value === team, clip: "ready", effect: "horn" });
  else if (type === "yellow" || type === "red") {
    const looks = looksOf(by, g), text = type === "yellow" ? "Geel!" : value === 2 ? "Twee keer geel!" : "Rood!";
    story.push([when, type === "yellow" ? "Gele kaart" : "Rode kaart", looks.name, type]);
    sound(type === "red" ? "trombone" : "stamp");
    shout({ text, kind: type, looks, ours: ours(by), clip: type === "red" ? (ours(by) ? "cry" : "humiliation") : null });
  } else if (type === "goal") {
    const own = by >= 0 && teamOf(by) !== value, looks = by >= 0 ? looksOf(by, g) : { name: "Niemand", face: "./assets/art/bot.svg" }, mine = value === team;
    story.push([when, own ? "Eigen doelpunt" : "Doelpunt", looks.name, "goal", value]);
    sound("crowd"); sound("net"); hype.reset; const line = mine ? hype.point(false) : hype.miss();
    shout({ text: own ? "Eigen goal!" : "Goal!", kind: "goal", looks, ours: mine, effect: "horn" }, { ...line, kind: "goal", looks, ours: mine });
  } else if (type === "scored" || type === "missed") {
    const mine = value === team, good = (type === "scored") === mine;
    sound(type === "scored" ? "crowd" : "miss");
    shout({ text: type === "scored" ? "Raak!" : "Mis!", kind: "goal", looks: looksOf(by, g), ours: mine, clip: good ? "boom" : "oof", effect: good ? "horn" : "trombone" });
  } else if (type === "card") {
    const card = CARDS[value], mine = (by < 4 ? 1 : 2) === team;
    sound({ duiven: "coo", trip: "warp", maan: "warp", pers: "charge" }[card] || "scratch");
    if (["duiven"].includes(card)) [450, 900].forEach(ms => setTimeout(() => sound("coo", { rate: 1.2 }), ms));
    shout({ text: CARD[card][0], kind: "card", card, looks: seatLooks(by), ours: mine, clip: "sabotage" }, card === "trip" && !mine && { text: "What is happening?", clip: "drugs" });
  } else if (type === "wiki") { story.push([when, value === 1 ? "JOKER" : "Wikipedia", WIKI[ARTICLES[value]]?.[english() ? 1 : 0] || "?", "wiki"]); sound(value === 1 ? "boom" : "scratch"); if (value === 1) shout({ text: "Joker!", kind: "joker", looks: { name: "Jaldabaoth", face: "./assets/art/oog.svg" }, ours: false, clip: "godlike", effect: "boom" }); article(value); } else if (type === "half") { sound("whistle", { long: true }); say("Rust", `${mineOf(g, team)}–${mineOf(g, 3 - team)}`); } else if (type === "draw") { sound("whistle", { long: true }); say("Gelijk: penalty's!"); } else if (type === "shootout") shout({ text: "Penalty's!", kind: "red", looks: seatLooks(net.view().seat - 1), ours: true, clip: "match", effect: "horn" });
  else if (type === "over") sound("whistle", { long: true });
}
const seat4 = (g, s) => s === net.view().seat - 1;
const mineOf = (g, team) => (team === 1 ? g.s1 : g.s2);
let linesTimer = 0;
function speedlines() { const node = $("sv-lines"); if (calm.matches) return; node.classList.remove("is-on"); void node.offsetWidth; node.classList.add("is-on"); clearTimeout(linesTimer); linesTimer = setTimeout(() => node.classList.remove("is-on"), 420); }

/* Every frame --------------------------------------------------------------------------------------------------------- */
const put = (id, value) => { const node = $(id); if (node.textContent !== String(value)) { node.textContent = value; node.classList.remove("is-hit"); void node.offsetWidth; node.classList.add("is-hit"); } };
function hint(g, seat) {
  const me = g.pick[seat], coarse = window.matchMedia("(pointer: coarse)").matches, kick = coarse ? "Schop" : "Spatie";
  if (penaltyView(g) && g.phase === PHASE.set) {
    if (g.set.by === me) return english() ? `Hold left or right, hold ${kick === "Spatie" ? "space" : "Kick"}, let go. Too long goes over.` : `Houd links of rechts vast, houd ${kick} vast, laat los. Te lang gaat over.`;
    if (isKeeper(me)) return english() ? "You are in goal! Hold left or right to dive." : "Jij staat op doel! Houd links of rechts vast om te duiken.";
  }
  if (g.phase === PHASE.set && taking(g, me)) return english() ? "Your ball. Aim, tap to pass, hold for a long ball." : "Jouw bal. Richt, tik om te passen, houd vast voor ver.";
  return "";
}
function paintPens(g, team) {
  const box = $("sv-pens");
  box.classList.toggle("hidden", !g.so.on);
  if (g.so.on) { const key = `${mineOf({ s1: g.so.a, s2: g.so.b }, team)}–${mineOf({ s1: g.so.a, s2: g.so.b }, 3 - team)}`; if (box.textContent !== key) box.textContent = key; }
}
function tick(time) {
  if (!net || !field || stage.dataset.screen !== "play") return;
  const seconds = Math.min(.1, (time - last) / 1000), before = net.game();
  last = time;
  const frame = net.frame(seconds, read(before)), g = frame.game, now = net.view();
  if (!net) return;
  field.draw(frame, seconds, people, i => isGemMan(i));
  const { team } = now;
  put("sv-me-score", mineOf(g, team)); put("sv-foe-score", mineOf(g, 3 - team));
  const clock = g.so.on ? "PEN" : `${minute(g)}'`; if ($("sv-minute").textContent !== clock) $("sv-minute").textContent = clock;
  const part = g.so.on ? "" : dirOf(g, team) > 0 ? "Jij speelt →" : "← Jij speelt"; if ($("sv-part").textContent !== part) $("sv-part").textContent = part;
  const text = hint(g, frame.seat); if ($("sv-hint").textContent !== text) $("sv-hint").textContent = text;
  paintHand(g, frame.seat); paintHex(g, team); paintPens(g, team);
  stage.classList.toggle("is-trip", hexed(g, "trip", team));
  stage.classList.toggle("is-stale", frame.stale);
  stage.classList.toggle("is-spot", penaltyView(g));
  chatter(g, now, time);
  loop = requestAnimationFrame(tick);
}
// Gerrit and GEM talk when there is time for it, never during a penalty.
function chatter(g, now, time) {
  const gem = now.gem, busy = shouting || talk.isBusy() || !$("sv-wiki").classList.contains("hidden");
  if (now.asker) {
    const key = [now.round, g.s1 + g.s2 + g.so.a + g.so.b, now.log.length, Math.floor(now.minute / 15)].join();
    if (key !== asked.key && time - asked.at > 14500) { asked = { key, at: time }; think(now); }
  }
  if (g.phase !== PHASE.play || busy || g.clock < 600) return;
  if (gem?.n && gem.n > heardGem && gem.nl) {
    heardGem = gem.n;
    const line = english() ? gem.en : gem.nl, box = $("gs-gem");
    if (gem.talk && Math.random() < .6) { const words = english() ? gem.talk.en : gem.talk.nl; talk.ask(gem.n, people[now.seat - 1], { texts: [words.slice(0, 4), words.slice(4)], face: "./assets/art/gem-los.svg", name: "GEM" }); talkAt = time + 26000; return; }
    $("gm-words").textContent = line; $("sv-live").textContent = `GEM: ${line}`;
    box.classList.remove("is-on"); box.classList.toggle("is-ours", now.fill[now.team - 1] >= 5); void box.offsetWidth; box.classList.add("is-on");
    noise.play("note", { rate: .7, volume: .5 });
    clearTimeout(gemTimer); gemTimer = setTimeout(() => box.classList.remove("is-on"), 1800 + Math.min(2800, line.length * 45));
    return;
  }
  const holder = owner(g);
  if (time > talkAt && holder !== g.pick[now.seat - 1]) { talkAt = time + 34000 + Math.random() * 22000; pestered += 1; if (pestered > 1 || g.clock < 60 * 60) talk.ask(Math.floor(Math.random() * TALK_COUNT), people[now.seat - 1]); }
}
function think(now) {
  app().supabase.functions.invoke("voetbal-gem", { body: { room: now.id, said } }).then(({ error }) => { if (error) console.warn("GEM:", error); }, () => {});
  said = null;
}

/* The state of the room --------------------------------------------------------------------------------------------------- */
async function show(view, id) {
  stage.classList.remove("is-offline");
  gather(view);
  const key = `${view.round}:${view.status}`, fresh = key !== shown;
  shown = key;
  if (view.status === "lobby") { if (fresh) { cancelAnimationFrame(loop); hushed(); screen("lobby"); } lobby(view); return; }
  names(view);
  if (view.status === "live") {
    if (view.paused) { if (stage.dataset.screen !== "pause") { cancelAnimationFrame(loop); screen("pause"); } return; }
    if (fresh) { story = []; hype.reset(); talk.reset(); heardGem = 0; asked = { key: "", at: -1e9 }; said = null; pestered = 0; talkAt = performance.now() + 25000; hand = cursed = ""; hushed(); $("sv-quote").classList.add("hidden"); await play(id); } else if (stage.dataset.screen === "pause") await play(id);
    return;
  }
  if (fresh) finish(view, id);
  result(view);
}
async function play(id) {
  if (!field) {
    screen("loading");
    $("sv-loading").textContent = "Het veld wordt opgebouwd…";
    try {
      const THREE = await loadThree();
      if (id !== session) return;
      const canvas = el("canvas", "gs-canvas");
      $("sv-canvas").replaceChildren(canvas);
      field = createField(canvas, THREE, { calm: calm.matches });
    } catch (error) {
      console.warn("Voetbalveld:", error);
      if (id === session) $("sv-loading").textContent = "Dit apparaat kan het 3D-veld niet tonen.";
      return;
    }
  }
  if (id !== session || net?.view().status !== "live") return;
  screen("play");
  field.resize();
  last = performance.now();
  cancelAnimationFrame(loop);
  loop = requestAnimationFrame(tick);
}
async function finish(view, id) {
  if (stage.dataset.screen === "play") {
    talk.end();
    const line = view.draw ? { text: "Gelijkspel" } : hype.end(view.won, mineOf(view, 3 - view.team) === 0);
    shout({ ...line, kind: "goal", looks: seatLooks(view.seat - 1), ours: !!view.won });
    await wait(1700);
    if (id !== session || net?.view().status !== "done") return;
  }
  cancelAnimationFrame(loop);
  hushed();
  $("sv-title").textContent = view.draw ? "Gelijkspel" : view.won ? "Gewonnen!" : "Verloren";
  stage.classList.toggle("is-won", !!view.won);
  $("sv-final").textContent = `${mineOf(view, view.team)}–${mineOf(view, 3 - view.team)}`;
  const pens = { s1: view.p1, s2: view.p2 };
  $("sv-final-more").textContent = view.p1 + view.p2 ? `Penalty's: ${mineOf(pens, view.team)}–${mineOf(pens, 3 - view.team)}` : TEAMS[3 - view.team];
  $("sv-story").replaceChildren(...story.slice(-9).map(([when, what, name, kind], i) => { const row = el("li", `is-${kind}`); row.style.setProperty("--i", i); row.append(el("span", "", what), el("b", "", `${when} ${name}`.trim())); return row; }));
  $("sv-report").disabled = false;
  screen("result");
  noise.play(view.won ? "win" : "stamp");
  if (view.asker) think(view);
}
function result(view) {
  const mine = view.seats[view.seat - 1];
  $("sv-again").disabled = mine.again;
  $("sv-again").textContent = mine.again ? "Wachten op de rest…" : "Nog een keer";
  $("sv-change").classList.toggle("hidden", !view.host);
  $("sv-after").textContent = !mine.again && view.seats.some(place => place.again) ? "Er wil iemand nog een keer!" : "";
  const said4 = view.gem?.nl && view.gem.n > heardGem;
  if (said4) { $("sv-quote").classList.remove("hidden"); $("sv-quote").querySelector("p").textContent = english() ? view.gem.en : view.gem.nl; }
}

/* The room --------------------------------------------------------------------------------------------------------------------- */
const form = $("sv-rules");
form.replaceChildren(...RULES.map(rule => {
  const set = el("fieldset", "rm-rule"), choices = el("div", "rm-choices");
  set.dataset.rule = rule.key;
  rule.options.forEach(([value, text]) => { const label = el("label"); label.append(Object.assign(document.createElement("input"), { type: rule.many ? "checkbox" : "radio", name: `sv-${rule.key}`, value }), el("span", "", text)); choices.append(label); });
  set.append(el("legend", "", rule.label), choices);
  return set;
}));
const run = promise => promise?.then(() => {}, () => tell("Geen verbinding. Probeer het opnieuw."));
function send(isOpen = $("sv-open").checked) {
  const picked = key => form.querySelector(`[name="sv-${key}"]:checked`)?.value, on = value => form.querySelector(`[name="sv-extra"][value="${value}"]`).checked;
  const rules = { mode: picked("mode"), minutes: Number(picked("minutes")), ref: Number(picked("ref")), ball: Number(picked("ball")), gravity: Number(picked("gravity")), offside: on("offside"), cards: on("cards"), wiki: on("wiki") }, fill = [Number(picked("fill1")), Number(picked("fill2"))];
  remember(rules, fill);
  run(net?.setup(rules, fill, isOpen));
}
form.addEventListener("change", () => send());
$("sv-open").addEventListener("change", () => send());
$("sv-start").addEventListener("click", event => { const button = event.currentTarget; button.disabled = true; run(net?.begin()).finally(() => { button.disabled = false; }); });
function lobby(view) {
  $("sv-code").textContent = view.code || "";
  $("sv-open").checked = view.open; $("sv-open").disabled = !view.host;
  [1, 2].forEach(team => {
    const here = view.seats.filter(place => place.team === team && place.user), list = here.map(place => {
      const item = el("li", `rm-seat${place.me ? " is-me" : ""}`), looks = people[place.seat - 1], text = el("div", "rm-who");
      text.append(el("strong", "is-name", looks.name), el("small", "", place.me ? "Jij" : place.host ? "Maakte de kamer" : "Speler"));
      item.append(portrait(looks), text);
      if (view.host && !place.me) { const button = Object.assign(el("button", "rm-small", "Verwijderen"), { type: "button" }); button.addEventListener("click", () => run(net.kick(place.seat))); item.append(button); }
      return item;
    });
    const rest = el("li", "rm-seat is-fill"), fill = view.fill[team - 1], text = el("div", "rm-who"), count = 11 - here.length;
    text.append(el("strong", "", english() ? `${count} × ${{ 1: "weak bots", 2: "bots", 3: "good bots", 4: "top bots", 5: "GEM", 6: "GEM and bots" }[fill]}` : `${count} × ${{ 1: "slappe bot", 2: "bot", 3: "goede bot", 4: "topbot", 5: "GEM", 6: "GEM en bots" }[fill]}`));
    rest.append(portrait({ face: fill >= 5 ? GEMFACE : "./assets/art/bot.svg" }), text);
    if (view.team !== team && here.length < 4) { const button = Object.assign(el("button", "rm-small", "Hier spelen"), { type: "button" }); button.addEventListener("click", () => run(net.side(team))); rest.append(button); }
    $(`sv-team-${team}`).replaceChildren(...list, rest);
  });
  const values = { ...view.rules, fill1: view.fill[0], fill2: view.fill[1] };
  form.querySelectorAll("input").forEach(input => { const key = input.name.slice(3); input.checked = key === "extra" ? !!view.rules[input.value] : String(values[key]) === input.value; });
  form.querySelectorAll("fieldset").forEach(set => { set.disabled = !view.host; });
  $("sv-start").classList.toggle("hidden", !view.host);
  $("sv-note").textContent = view.host ? "Elf tegen elf. Deel de code: tot acht mensen kunnen meedoen." : "Wachten tot de maker van de kamer aftrapt.";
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
}
export async function openPitch(change = {}) {
  const { rules, fill } = saved();
  const { data, error } = await app().supabase.rpc("voetbal_open", { p_rules: { ...rules, ...change.rules }, p_fill: change.fill || fill, p_open: false });
  if (error || !data?.id) return "failed";
  enter(data, open());
  if (change.start) run(net.begin());
  return null;
}
export async function joinPitch(args) {
  const { data, error } = await app().supabase.rpc("voetbal_join", args);
  if (error || !data) return "failed";
  if (data.error) return data.error;
  enter(data, open());
  return null;
}

/* Buttons --------------------------------------------------------------------------------------------------------------------------- */
function askPause() {
  if (stage.dataset.screen !== "play" || !net) return;
  if (net.view().humans === 1) net.pause(true); else leave();
}
async function leave() {
  const view = net?.view();
  if (view?.status === "live" && view.humans > 1) {
    const question = "Weet je het zeker? Een bot neemt je plek over.";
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
document.addEventListener("visibilitychange", () => { if (document.hidden && net?.view().humans === 1) askPause(); });
const paintSwitches = () => { $("sv-sound").setAttribute("aria-pressed", String(noise.isOn())); $("sv-music").setAttribute("aria-pressed", String(noise.isMusicOn())); };
$("sv-sound").addEventListener("click", () => { noise.setOn(!noise.isOn()); paintSwitches(); });
$("sv-music").addEventListener("click", () => { noise.setMusic(!noise.isMusicOn()); paintSwitches(); });
window.addEventListener("archive:mute-changed", paintSwitches);
paintSwitches();
$("sv-share").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}?voetbal=${$("sv-code").textContent}`;
  try {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Schizo Voetbal", url }); return; }
    await navigator.clipboard.writeText(url);
    tell("Link gekopieerd. Stuur hem naar je vrienden.");
  } catch (error) { if (error?.name !== "AbortError") tell("Kopiëren lukte niet. Deel de code."); }
});
// The strange report of what really happened; it ends up between the others on the Games page.
$("sv-report").addEventListener("click", () => {
  const view = net?.view();
  if (!view) return;
  $("sv-report").disabled = true;
  const goals = story.filter(item => item[3] === "goal").slice(0, 2).map(([when, , name]) => `${when} ${name}`).join(", ");
  const odd = story.filter(item => item[3] !== "goal").at(-1);
  window.dispatchEvent(new CustomEvent("archive:schizo-order", { detail: { match: `${TEAMS[1]} ${view.s1}-${view.s2} ${TEAMS[2]}${goals ? ` (${goals})` : ""}`.slice(0, 80), decade: "heden", obsession: (odd ? `${odd[1]}: ${odd[2]}` : "de nietmachine").slice(0, 60), length: "kort" } }));
  $("sv-after").textContent = "Het verslag wordt geschreven. Je vindt het straks bij Games.";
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
