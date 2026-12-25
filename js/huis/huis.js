// House Games: the page around the games. It keeps the credits, the stake, the list of what
// everybody plays, the ranks and the proof. The games themselves: spellen.js and samen.js.
// Everything is decided in the database (supabase/huis.sql); credits are play money.
import { ITEM } from "../games/cosmetica.js?v=editie-25";
import { el, amount, nameOf, formatOf, modeNames } from "../kist/show.js?v=editie-25";
import { boxName, defs } from "../kist/boxen.js?v=editie-25";
import { TABLES, upgradeChance, levelOf, wagerFor } from "./regels.js?v=editie-25";
import { outcome, hash, round as roundOf, box as boxOf } from "./eerlijk.js?v=editie-25";
import { ITEMS } from "../games/cosmetica.js?v=editie-25";
import { plinko, keno, toren, mijnen, blackjack, upgrade } from "./spellen.js?v=editie-25";
import { crash, rad } from "./samen.js?v=editie-25";

const $ = id => document.getElementById(id);
const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en", lang = () => (english() ? "en-GB" : "nl-NL");
const t = text => window.ArchiveI18n?.say?.(text) ?? text;
const rpc = async (name, args) => { const { data, error } = await app().supabase.rpc(name, args); if (error) console.warn(name, error); return error || !data ? { error: "failed" } : data; };
const still = window.matchMedia("(prefers-reduced-motion: reduce)"), calm = () => still.matches;
const sound = (name, options) => window.ArchiveSound?.play(name, { force: true, ...options });
const me = () => app()?.getUser()?.id;
const nobody = () => app().nobody;
const reads = () => { try { return JSON.parse(localStorage.getItem("ha-huis") || "{}"); } catch { return {}; } };
const keep = change => { try { localStorage.setItem("ha-huis", JSON.stringify({ ...reads(), ...change })); } catch { /* private window */ } };
const number = (value, least = 0, most = 2) => Number(value).toLocaleString(lang(), { minimumFractionDigits: least, maximumFractionDigits: most });
const button = (className, text, work) => { const node = Object.assign(el("button", className, text), { type: "button" }); if (work) node.addEventListener("click", work); return node; };
const PROBLEMS = { poor: "Niet genoeg credits.", invalid: "Dat kan niet. Zet minstens 1 credit in.", too_late: "Te laat, deze ronde is al begonnen.", late_out: "Te laat, hij was al weg.", already: "Je doet al mee.", not_yours: "Dat heb je niet (meer).", not_found: "Dit spel is al afgelopen.", running: "Je was hier nog mee bezig.", failed: "De verbinding hapert. Probeer het nog eens." };

/* The games -------------------------------------------------------------------------------- */
const ICONS = {
  crash: "M2 21 9 19Q16 16 18 7L14 8 20 1 23 9 20 7Q18 19 10 22L3 24Z", rad: "M12 1 21 5 23 13 18 21 9 23 2 17 1 8 6 2ZM12 6 7 8 5 13 9 18 15 18 19 13 17 8ZM11 8H14V12L17 14 15 16 11 13Z",
  plinko: "M11 1H14V4H11ZM7 7H10V10H7ZM15 7H18V10H15ZM3 13H6V16H3ZM11 13H14V16H11ZM19 13H22V16H19ZM1 19H8L7 23H2ZM9 19H16L15 23H10ZM17 19H23V23H18Z", keno: "M1 2 7 1V7L1 8ZM9 1H15V7H9ZM17 1 23 2V8L17 7ZM1 10H7V15H1ZM9 9 16 8 17 16 8 17ZM18 10H23V15H18ZM1 17 7 18V23H2ZM9 19H15V23H9ZM17 18 23 17V23H17Z",
  blackjack: "M2 4 13 1 16 18 5 21ZM15 6 22 8 18 23 9 21.500 17 19.500ZM8 7 5.500 11.500 9 15 12 10.500Z", toren: "M6 23 8 9 5 8V2H9V4H11V1H14V4H16V2H20V8L16 9 19 23H14V17H10V23Z", mijnen: "M10 5H14L15 8 19 6 18 10 22 12 19 15 21 19 16 19 14 23 11 20 7 22 7 18 2 17 5 13 2 9 7 9 7 5 10 8ZM13 4 17 0 18 2 15 5Z", upgrade: "M12 0 23 11 17 12V17H7V12L1 11ZM7 19H17V23H7Z"
};
const GAMES = { crash: [crash, "Crash", "Samen", "Stap uit voordat de duif wordt neergeschoten."], rad: [rad, "Het Rad", "Samen", "Rood of wit keer 2, de ster keer 14."], plinko: [plinko, "Plinko", "", "Laat een bal vallen. De rand betaalt het meest."], keno: [keno, "Keno", "", "Kies tot tien nummers. Er worden er tien getrokken."], blackjack: [blackjack, "Blackjack", "", "Kom dichter bij 21 dan de bank."], toren: [toren, "Drakentoren", "", "Klim zo hoog als je durft. Eén fout en je valt."], mijnen: [mijnen, "Mijnen", "", "Elk veilig vak maakt je buit groter."], upgrade: [upgrade, "Upgrade", "", "Ruil credits of spullen voor iets beters."] };
const tables = {};
let current = null, active = false, board = null, timer = 0, credits = 0, hidden = 0, open = 0, shown = null, held = [], stuff = {}, battles = { battles: [], live: [] };

/* The wallet ----------------------------------------------------------------------------------- */
// hide: what was won but cannot be seen yet, because the ball is still falling.
function purse(value, hide = 0, quiet) {
  if (value != null) credits = value;
  hidden += hide || 0; paintPurse(quiet);
  let done = !hide;
  return () => { if (!done) { done = true; hidden -= hide; } paintPurse(); };
}
function paintPurse(quiet) {
  const now = credits - hidden, node = $("hg-credits"), from = shown;
  if (from === now) return;
  shown = now;
  if (!quiet) window.dispatchEvent(new CustomEvent("archive:credits", { detail: { credits: now, from: "huis" } }));
  if (from == null || calm() || !active) { node.textContent = amount(now); return; }
  const start = performance.now(), step = time => { if (shown !== now) return; const k = Math.min(1, (time - start) / 420); node.textContent = amount(Math.round(from + (now - from) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  node.classList.remove("is-up", "is-down"); void node.offsetWidth; node.classList.add(now > from ? "is-up" : "is-down");
}
window.addEventListener("archive:credits", ({ detail }) => { if (detail.from !== "huis") { credits = detail.credits; paintPurse(true); } });

/* Effects ------------------------------------------------------------------------------------------ */
const scrapbook = el("div", "hg-scraps k-raw"); scrapbook.setAttribute("aria-hidden", "true"); document.body.append(scrapbook);
function scraps(from, color = "#fff", count = 24) {
  if (calm() || !from?.isConnected) return;
  const box = from.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
  for (let i = 0; i < count; i += 1) {
    const node = el("i", "kx-scrap"), angle = Math.random() * 6.283, far = 90 + Math.random() * 360, size = 7 + Math.random() * 20;
    Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size * (.5 + Math.random())}px`, background: [color, "#fff", "#050505"][i % 3] });
    scrapbook.append(node);
    node.animate([{ transform: "translate(-50%, -50%)" }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far - 80}px) rotate(${Math.random() * 900 - 450}deg)`, offset: .6 }, { transform: `translate(${Math.cos(angle) * far * 1.1}px, ${Math.sin(angle) * far + 240}px) rotate(${Math.random() * 1200 - 600}deg) scale(.3)`, opacity: 0 }], { duration: 850 + Math.random() * 650, easing: "cubic-bezier(.1, .7, .4, 1)" }).finished.then(() => node.remove(), () => node.remove());
  }
}
function jolt(power = 1) { if (!calm()) $("hg-stage").animate(Array.from({ length: 9 }, (_, i) => ({ transform: i === 8 ? "none" : `translate(${(Math.random() - .5) * 26 * power}px, ${(Math.random() - .5) * 20 * power}px) rotate(${(Math.random() - .5) * 1.6 * power}deg)` })), { duration: 330 }); }
function shout(text, level) {
  const node = el("div", `kx-word is-high is-r${level}`); node.style.setProperty("--n", Math.max(7, text.length));
  [...text].forEach((letter, i) => { const item = el("i", letter === " " ? "is-gap" : i % 4 === 1 ? "is-box" : "", letter); item.style.setProperty("--i", i); item.style.setProperty("--r", `${(i * 47 % 17) - 8}deg`); node.append(item); });
  $("hg-fx").append(node); setTimeout(() => node.remove(), 1500);
}
// What a bet brought in. small: only a number that floats up.
function result(id, { bet, pay = 0, times = 0 }, { small = false, quiet = false, word = "" } = {}) {
  if (id !== current || !active) return;
  const won = pay > bet, node = el("div", `hg-result k-raw${won ? " is-won" : ""}${small ? " is-small" : ""}`), profit = pay - bet;
  node.append(el("b", "", won ? `${number(times)}×` : ""), el("strong", "", `${profit < 0 ? "−" : "+"}${amount(Math.abs(profit))}`)); if (word) node.append(el("span", "", word));
  $("hg-fx").querySelectorAll(".hg-result").forEach((old, i, all) => { if (!small || i < all.length - 3) old.remove(); });
  $("hg-fx").append(node); setTimeout(() => node.remove(), small ? 1000 : 1700);
  $("hg-live").textContent = `${profit < 0 ? t("Verloren") : t("Gewonnen")}: ${amount(Math.abs(profit))} credits`;
  if (quiet) return;
  if (!won) { if (!pay) sound("miss"); return; }
  sound(times >= 5 ? "win" : "point");
  if (times >= 2) scraps($("hg-stage"), "#ffb300", Math.min(70, 12 + times * 3));
  if (times >= 10) { const level = times >= 100 ? 6 : times >= 25 ? 5 : 4; shout(t(["Knaller!", "Gestoord!", "Absurd!"][level - 4]), level); jolt(level / 4); }
}

// The answer is in, but the page keeps quiet about it until the game calls show().
function later(data, pay) {
  open += 1; const free = purse(data.credits, pay); let told = false;
  data.show = () => { if (told) return; told = true; open -= 1; free(); release(); };
  return data;
}

/* What a game gets to work with -------------------------------------------------------------------- */
const say = text => app().toast(t(text)), problem = code => say(PROBLEMS[code] || PROBLEMS.failed);
const bet = () => { const value = Math.trunc(Number($("hg-bet").value)); return value >= 1 && Number.isSafeInteger(value) ? value : 0; };
function setBet(value, quiet) { const next = Math.max(1, Math.min(9e15, Math.trunc(value) || 1)); $("hg-bet").value = next; keep({ bet: next }); if (!quiet) tables[current]?.changed?.(); }
function desk(id) {
  const autos = [];
  const name = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const main = (text, work) => button("ks-button hg-main k-raw", t(text), work);
  return {
    t, lang, rpc, say, problem, sound: (...args) => { if (active && id === current) sound(...args); }, calm, me, nobody: nobody(), bet, setBet, purse, scraps, jolt: power => { if (active && id === current) jolt(power); }, name, main, plain: (text, work) => button("ks-button is-plain", text, work),
    times: (value, bare, least = 0) => `${number(value, least)}${bare ? "" : "×"}`, percent: part => `${number(part * 100, 0, part < .01 ? 3 : 1)}%`,
    picks(values, value, choose, title, under) { const row = el("div", "k-picks"); row.append(...values.map(one => { const node = button("k-pick", "", () => { sound("move"); choose(one); }); node.append(el("strong", "", String(title(one)))); if (under) node.append(el("small", "k-raw", under(one))); node.setAttribute("aria-pressed", String(one === value)); return node; })); return row; },
    async play(kind, opt, worth) {
      const sum = worth && opt.item ? worth : bet();
      if (!sum) { problem("invalid"); return null; }
      if (!opt.item && sum > credits - hidden) { problem("poor"); return null; }
      open += 1; sound("coin");
      const data = await rpc("huis_play", { p_kind: kind, p_bet: sum, p_opt: opt });
      if (data.error) { open -= 1; problem(data.error); if (data.error === "running") tables[id].resume?.(data); else if (data.error === "failed") load(); return null; }
      open -= 1;
      return later(data, opt.target ? 0 : data.pay || 0);
    },
    later,
    outcome: (answer, how) => result(id, answer, how),
    hold(on) { if (on) held = [...new Set([...held, id])]; else held = held.filter(one => one !== id); lock(); },
    betting(on) { $("hg-stake").classList.toggle("hidden", !on); },
    things: () => stuff, gained(item, count = 1) { stuff[item] = (stuff[item] || 0) + count; if (stuff[item] < 1) delete stuff[item]; window.dispatchEvent(new Event("archive:kist-changed")); },
    // Plays on by itself until you stop it, leave, or run out.
    auto(play, gap) {
      const node = button("ks-button is-plain hg-auto", "Auto"); let on = false;
      const stop = () => { on = false; node.setAttribute("aria-pressed", "false"); node.textContent = "Auto"; }; autos.push(stop);
      node.setAttribute("aria-pressed", "false");
      node.addEventListener("click", async () => { if (on) return stop(); on = true; node.setAttribute("aria-pressed", "true"); node.textContent = "Stop"; while (on && await play()) await new Promise(done => setTimeout(done, gap)); if (on) stop(); });
      return node;
    },
    prove, stop() { autos.forEach(call => call()); }
  };
}
function lock() { const on = held.includes(current); $("hg-stake").querySelectorAll("input, button").forEach(node => { node.disabled = on; }); }
const desks = {};
function show(id, info) {
  if (!GAMES[id]) id = "crash";
  if (id !== current) {
    desks[current]?.stop(); tables[current]?.hide(); $("hg-fx").replaceChildren(); $("hg-stake").classList.remove("hidden");
    current = id; keep({ game: id });
    if (!tables[id]) { desks[id] = desk(id); tables[id] = GAMES[id][0](desks[id]); if (board?.games?.[id]) tables[id].resume?.(board.games[id]); }
    const game = tables[id];
    $("hg-stage").replaceChildren(game.stage, $("hg-fx")); $("hg-options").replaceChildren(game.options); $("hg-actions").replaceChildren(...game.actions);
    $("hg-title").textContent = GAMES[id][1]; $("hg-about").textContent = GAMES[id][3]; $("hg-table").dataset.game = id;
    $("hg-games").querySelectorAll("button").forEach(node => { const on = node.dataset.game === id; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest", inline: "center" }); });
    if (active) game.show();
    lock();
  }
  if (info) tables[id].copy?.(info);
}
$("hg-games").replaceChildren(...Object.entries(GAMES).map(([id, [, name, tag]]) => {
  const node = button("hg-game", "", () => show(id)); node.dataset.game = id;
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${ICONS[id]}"/></svg>`; node.append(el("strong", "", name)); if (tag) node.append(el("small", "", tag));
  return node;
}));

/* The stake ------------------------------------------------------------------------------------------- */
$("hg-chips").replaceChildren(...[["+10", v => v + 10], ["+100", v => v + 100], ["+1000", v => v + 1000], ["½", v => v / 2], ["2×", v => v * 2], ["Max", () => credits - hidden]].map(([name, change]) => button("hg-chip k-raw", name, () => { sound("move"); setBet(change(bet() || 0)); })));
$("hg-bet").addEventListener("change", () => setBet(Number($("hg-bet").value)));
$("hg-bet").addEventListener("input", () => tables[current]?.changed?.());
setBet(reads().bet || 10, true);

/* What everybody plays ----------------------------------------------------------------------------------- */
let feed = "feed", waiting = [];
const how = ({ kind, info = {} }) => {
  const word = { laag: "laag", midden: "midden", hoog: "hoog" }[info.risk];
  if (kind === "plinko") return `${info.rows} ${t("rijen")}, ${t(word)}`;
  if (kind === "keno") return `${info.picks?.length} ${t("nummers")}, ${t(word)}`;
  if (kind === "toren") return t(info.level); if (kind === "mijnen") return `${info.mines} ${t("mijnen")}`;
  if (kind === "upgrade") return nameOf(info.target); if (kind === "rad") return t(info.pick);
  return "";
};
function face(one) { const node = Object.assign(el("img"), { src: one.face || nobody(), alt: "" }); if (one.position) node.style.objectPosition = one.position; return node; }
const badge = level => { const node = el("i", "hg-level k-raw", level); node.title = `Level ${level}`; node.dataset.rank = Math.min(5, Math.floor(level / 10)); return node; };
function line(one) {
  const row = el("li", one.pay > one.bet ? "is-won" : ""), who = el("div", "hg-who"), what = el("div", "hg-what"), profit = one.pay - one.bet, copy = button("k-drop", "Doe na", () => { show(one.kind, one.info || {}); setBet(one.bet); $("hg-table").scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" }); });
  row.dataset.id = one.id;
  who.append(face(one), el("strong", "k-raw", one.name || "?"), badge(one.level));
  what.append(el("strong", "", GAMES[one.kind]?.[1] || one.kind), el("small", "k-raw", how(one)));
  row.append(who, what, el("span", "k-raw", amount(one.bet)), el("span", "k-raw", one.bet ? `${number(one.pay / one.bet)}×` : ""), el("b", "k-raw", `${profit < 0 ? "−" : "+"}${amount(Math.abs(profit))}`), copy);
  return row;
}
function paintFeed() {
  $("hg-feeds").querySelectorAll("button").forEach(node => node.setAttribute("aria-pressed", String(node.dataset.feed === feed)));
  $("hg-feed").replaceChildren(...board[feed].map(line)); $("hg-feed-none").classList.toggle("hidden", board[feed].length > 0);
}
function add(one) {
  if (!board || board.feed.some(old => old.id === one.id)) return;
  const mine = one.user === me();
  board.feed = [one, ...board.feed].slice(0, 24);
  if (mine) { board.mine = [one, ...board.mine].slice(0, 24); board.today += one.pay - one.bet; const before = levelOf(board.wager); board.wager += one.bet; paintLevel(); if (levelOf(board.wager) > before) { app().toast(`Level ${levelOf(board.wager)}! ${t("Je beloning ligt klaar bij Rewards.")}`); sound("win"); } }
  if (one.pay > one.bet) board.top = [one, ...board.top].sort((a, b) => b.pay - b.bet - (a.pay - a.bet)).slice(0, 8);
  if (feed === "feed" || (feed === "mine" && mine)) { const node = line(one); node.classList.add("is-new"); $("hg-feed").prepend(node); while ($("hg-feed").children.length > 24) $("hg-feed").lastChild.remove(); $("hg-feed-none").classList.add("hidden"); } else if (feed === "top") paintFeed();
}
// Your own bet is only told once you have seen how it ended.
function release() { if (!open) waiting.splice(0).forEach(add); }
window.addEventListener("archive:huis", ({ detail: { event, payload } }) => { if (event !== "bet" || !active) return; if (payload.user === me() && open) waiting.push(payload); else add(payload); });
$("hg-feeds").addEventListener("click", event => { const node = event.target.closest("[data-feed]"); if (node && board) { feed = node.dataset.feed; paintFeed(); } });

function paintLevel() {
  const level = levelOf(board.wager), from = wagerFor(level), to = wagerFor(level + 1);
  $("hg-level").textContent = level; $("hg-level-bar").style.setProperty("--part", (board.wager - from) / (to - from));
  $("hg-level-text").textContent = `${amount(board.wager)} / ${amount(to)}`; $("hg-claim").classList.toggle("hidden", level <= board.claimed);
  $("hg-today").textContent = `${board.today < 0 ? "−" : "+"}${amount(Math.abs(board.today))}`; $("hg-today").classList.toggle("is-minus", board.today < 0);
}
function paintSide() {
  $("hg-ranks").replaceChildren(...board.ranks.map((one, i) => { const row = el("li"); row.append(el("b", "hg-place k-raw", i + 1), face(one), el("strong", "k-raw", one.name || "?"), badge(one.level), el("span", "k-raw", amount(one.wager))); return row; }));
  $("hg-ranks-none").classList.toggle("hidden", board.ranks.length > 0);
  const row = (b, text, name, work) => { const node = el("li"), faces = el("div", "k-faces"), about = el("div"); faces.append(...b.users.filter(Boolean).slice(0, 4).map(id => face(b.people[id] || {}))); about.append(el("strong", "k-raw", `${formatOf(b)} · ${amount(b.price)}`), el("small", "k-raw", `${b.boxes.length} ${t(b.boxes.length === 1 ? "box" : "boxen")} · ${modeNames(b.modes)}`)); node.append(faces, about); if (text) node.append(el("i", "k-live", text)); node.append(button("k-drop", name, work)); return node; };
  const list = [...battles.battles.map(b => row(b, "Open", "Meedoen", () => { document.querySelector('.nav-link[data-view="rewards"]').click(); setTimeout(() => $("kt-battles").click(), 260); })), ...battles.live.map(b => row(b, b.now - b.started < 40000 ? "Live" : "", b.now - b.started < 40000 ? "Kijk" : "Terugkijken", () => window.dispatchEvent(new CustomEvent("archive:battle-watch", { detail: { id: b.id, live: b.now - b.started < 40000 } }))))];
  $("hg-battles").replaceChildren(...list); $("hg-battles-none").classList.toggle("hidden", list.length > 0);
}
$("hg-claim").addEventListener("click", () => document.querySelector('.nav-link[data-view="rewards"]').click());

/* Fair play ------------------------------------------------------------------------------------------------- */
const proof = $("hg-proof");
const fact = (name, value) => { const row = el("div", "hg-fact"); row.append(el("span", "", name), el("code", "k-raw", value)); return row; };
const verdict = (good, text) => el("p", `hg-verdict k-raw ${good ? "is-true" : "is-false"}`, `${good ? "✓" : "✗"} ${text}`);
async function redo(one, old) {
  const { kind, info = {}, bet: sum, pay } = one, got = await outcome(kind, old.server, old.client, one.nonce, info), paid = times => Math.floor(sum * times + 1e-6);
  if (kind === "plinko") return [paid(TABLES.plinko[`${info.risk}-${info.rows}`][got.slot]) === pay, `${t("vak")} ${got.slot + 1}`];
  if (kind === "keno") { const hits = got.draw.filter(n => info.picks.includes(n)).length; return [paid(TABLES.keno[`${info.risk}-${info.picks.length}`][hits]) === pay, got.draw.join(" ")]; }
  if (kind === "upgrade") { const value = ITEM[info.target].value; return [(got.roll < upgradeChance(sum, value) ? value : 0) === pay, `${number(got.roll * 100, 0, 2)}`]; }
  if (kind === "mijnen") return [null, got.hide.map(n => n + 1).join(" ")];
  if (kind === "toren") return [null, got.hide.map(row => row.map(n => n + 1).join("+")).join(" ")];
  return [null, got.deck.slice(0, 10).map(n => ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"][n % 13]).join(" ")];
}
async function openProof() {
  if (!proof.open) proof.showModal();
  const seed = await rpc("kist_seed"), box = $("hg-proof-body");
  if (seed.error) { box.replaceChildren(el("p", "", PROBLEMS.failed)); return; }
  const input = Object.assign(el("input"), { type: "text", maxLength: 32, id: "hg-client", value: seed.client, autocomplete: "off", spellcheck: false }), label = Object.assign(el("label", "", "Jouw seed (verander hem gerust)"), { htmlFor: "hg-client" });
  const fresh = button("ks-button", "Nieuwe seeds", async () => { const data = await rpc("kist_seed_new", { p_client: input.value }); if (data.error) return say(data.error === "running" ? "Maak eerst je toren, mijnen of blackjack af." : PROBLEMS.failed); sound("stamp"); openProof(); });
  const olds = await Promise.all(seed.old.map(async (old, i) => {
    const node = el("details", "hg-old"), sum = el("summary", "k-raw", `${new Date(old.at).toLocaleString(lang(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${old.nonce} ${t("trekkingen")}`), body = el("div");
    node.append(sum, fact("Server-seed", old.server), fact("Jouw seed", old.client), verdict(await hash(old.server) === old.hash, t("De server-seed past bij de hash die je vooraf zag.")), body);
    node.addEventListener("toggle", async () => {
      if (!node.open || body.childElementCount) return;
      const [fair, past] = await Promise.all([rpc("huis_board"), rpc("kist_history")]);
      const rows = [...(fair.mine || []).filter(one => one.hash === old.hash).map(async one => { const [good, text] = await redo(one, old); return [good, `#${one.nonce} ${t(GAMES[one.kind][1])}: ${text}`]; }),
        ...(Array.isArray(past) ? past : []).filter(one => one.hash === old.hash && defs[one.box]).map(async one => { const got = await boxOf(defs[one.box], old.server, old.client, one.nonce, one.got.length, ITEMS); return [got.join() === one.got.map(x => x.id).join(), `#${one.nonce} ${one.name || boxName(one.box)}: ${got.map(nameOf).join(", ")}`]; })];
      const done = await Promise.all(rows);
      body.replaceChildren(...(done.length ? done.map(([good, text]) => (good == null ? el("p", "hg-verdict k-raw", `• ${text}`) : verdict(good, text))) : [el("p", "", "Hier horen geen recente inzetten meer bij.")]));
    });
    if (!i) node.open = false;
    return node;
  }));
  const go = el("div", "k-go"); go.append(fresh);
  box.replaceChildren(el("p", "", "Voor je speelt ligt de uitkomst al vast: de hash hieronder is het bewijs. Neem je nieuwe seeds, dan wordt de oude server-seed zichtbaar en kun je alles narekenen."), fact("Hash van de server-seed", seed.hash), label, input, fact("Volgende trekking", `#${seed.nonce}`), go, el("h3", "", "Eerdere seeds"), ...(olds.length ? olds : [el("p", "muted", "Nog geen. Neem nieuwe seeds om de huidige te controleren.")]));
}
// A round of crash or the wheel, worked out again in this browser.
async function prove(kind, one) {
  proof.showModal();
  const mine = await roundOf(kind, one.seed, one.id), code = await hash(one.seed);
  $("hg-proof-body").replaceChildren(el("h3", "", GAMES[kind][1]), fact("Ronde", `#${one.n}`), fact("Server-seed", one.seed), fact("Hash vooraf", code), fact("Ronde-id", one.id), verdict(mine === Number(one.result), `${t("Nagerekend")}: ${kind === "crash" ? `${number(mine, 2)}×` : mine || "★"}`), el("p", "muted", "De hash stond al vast voordat iemand kon inzetten."));
}
$("hg-fair").addEventListener("click", openProof);
$("hg-proof-close").addEventListener("click", () => proof.close());
proof.addEventListener("click", event => { if (event.target === proof) proof.close(); });

/* The page ----------------------------------------------------------------------------------------------------- */
async function load() {
  if (!me()) return;
  const [data, kist] = await Promise.all([rpc("huis_board"), rpc("kist_board")]);
  if (data.error) { $("hg-status").textContent = t("House Games kon niet worden geladen."); return; }
  $("hg-status").textContent = "";
  const first = !board; board = data; if (!open) purse(data.credits, 0, !first);
  if (!kist.error) { stuff = kist.counts || {}; battles = kist; }
  paintLevel(); paintSide(); paintFeed();
  if (first) for (const [id, view] of Object.entries(data.games)) tables[id]?.resume?.(view);
  tables[current]?.changed?.();
}
function start() {
  if (active) return;
  active = true; $("hg-credits").textContent = amount(shown || 0);
  if (!current) show(reads().game || "crash"); else tables[current].show();
  load(); timer = setInterval(async () => { if (document.hidden) return; const kist = await rpc("kist_board"); if (!kist.error && board) { battles = kist; stuff = kist.counts || stuff; paintSide(); } }, 15000);
}
function stop() { if (!active) return; active = false; clearInterval(timer); desks[current]?.stop(); tables[current]?.hide(); scrapbook.replaceChildren(); }
window.addEventListener("archive:view-changed", event => (event.detail.view === "house" ? start() : stop()));
window.addEventListener("archive:session-ended", () => { stop(); board = null; shown = null; hidden = 0; open = 0; waiting = []; held = []; stuff = {}; current = null; for (const id of Object.keys(tables)) { tables[id].hide(); delete tables[id]; } $("hg-stage").replaceChildren($("hg-fx")); });
// Another language: the games are put on the table again, and what was running goes on.
document.addEventListener("click", event => {
  if (!event.target.closest("#language-toggle") || !current) return;
  setTimeout(() => { const id = current; for (const one of Object.keys(tables)) { desks[one].stop(); tables[one].hide(); delete tables[one]; } held = []; current = null; show(id); if (active) { board = null; load(); } }, 0);
});
