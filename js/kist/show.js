// The stage on which boxes are opened and battles are shown. What comes out was decided by
// the database before anything here starts to turn; this only makes a spectacle of it.
import { ITEMS, ITEM, RARITY } from "../games/cosmetica.js?v=editie-22";
import { image, picture } from "./plaatjes.js?v=editie-22";
import { looksOf, boxName, boxArt, contents, define, defs } from "./boxen.js?v=editie-22";
import * as fair from "../huis/eerlijk.js?v=editie-22";

const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const t = text => window.ArchiveI18n?.say?.(text) ?? text;
export const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
export const nameOf = id => (english() ? ITEM[id]?.en : ITEM[id]?.nl) || id;
export const rarityOf = id => RARITY[ITEM[id].rarity][english() ? "en" : "nl"];
export const amount = value => Number(value || 0).toLocaleString(english() ? "en-GB" : "nl-NL");
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => new Promise(done => setTimeout(done, Math.max(0, ms)));
const sound = (name, options) => window.ArchiveSound?.play(name, { force: true, ...options });
const BOTS = ["Inkt", "Snipper", "Stempel", "Rol", "Nietje", "Kladblok", "Perforator", "Gerrit"];

document.body.insertAdjacentHTML("beforeend", `<section id="kist-stage" class="kist-stage hidden" role="dialog" aria-modal="true" aria-label="Boxen" tabindex="-1">
  <header class="ks-top"><div><h2 id="ks-title" class="ks-title k-raw"></h2><p id="ks-modes" class="ks-modes k-raw"></p></div><ol id="ks-rounds" class="ks-rounds" aria-hidden="true"></ol><button id="ks-close" class="ks-close" type="button" aria-label="Sluiten">×</button></header>
  <div id="ks-main" class="ks-main"></div><p id="ks-live" class="gs-live" aria-live="polite"></p><footer id="ks-foot" class="ks-foot"></footer><div id="ks-fx" class="ks-fx k-raw" aria-hidden="true"></div></section>`);
const $ = id => document.getElementById(id), stage = $("kist-stage"), main = $("ks-main"), foot = $("ks-foot"), fx = $("ks-fx");
let session = 0, closed = () => {}, before = null, battle = null, channel = null, timer = 0, playing = false;
export const setClosed = call => { closed = call; };
export const isOpen = () => !stage.classList.contains("hidden");

function enter(title) {
  session += 1;
  if (!isOpen()) before = document.activeElement;
  stage.className = "kist-stage";
  $("ks-title").textContent = title; $("ks-modes").textContent = ""; $("ks-rounds").replaceChildren(); $("ks-live").textContent = "";
  main.replaceChildren(); foot.replaceChildren(); fx.replaceChildren();
  document.documentElement.classList.add("kist-open");
  stage.focus({ preventScroll: true });
  return session;
}
export function close() {
  if (!isOpen()) return;
  session += 1; playing = false; unwatch(); battle = null;
  stage.classList.add("hidden");
  document.documentElement.classList.remove("kist-open");
  before?.focus?.({ preventScroll: true });
  closed();
}
$("ks-close").addEventListener("click", close);
stage.addEventListener("keydown", event => {
  if (event.key === "Escape") { event.stopPropagation(); close(); }
  if (event.key === "Tab") {
    const all = [...stage.querySelectorAll("button:not(:disabled), input")], first = all[0], end = all.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); end?.focus(); } else if (!event.shiftKey && document.activeElement === end) { event.preventDefault(); first?.focus(); }
  }
});
window.addEventListener("archive:session-ended", close);
const button = (text, work, className = "ks-button") => { const node = Object.assign(el("button", className, text), { type: "button" }); node.addEventListener("click", work); return node; };

/* Effects ------------------------------------------------------------------------------------ */
// A word in loose letters, like a cut-out threat letter.
function shout(text, className = "", life = 1500) {
  const node = el("div", `kx-word ${className}`);
  node.style.setProperty("--n", Math.max(5, text.length));
  [...text].forEach((letter, i) => { const item = el("i", letter === " " ? "is-gap" : i % 4 === 1 ? "is-box" : "", letter); item.style.setProperty("--i", i); item.style.setProperty("--r", `${(i * 47 % 17) - 8}deg`); node.append(item); });
  fx.append(node);
  setTimeout(() => node.remove(), life);
}
// Paper flies out of a place on the screen: white, black, and the colour of the find.
function scraps(from, color = "#fff", count = 26) {
  if (calm.matches) return;
  const box = from.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
  for (let i = 0; i < count; i += 1) {
    const node = el("i", "kx-scrap"), angle = Math.random() * 6.283, far = 120 + Math.random() * 420, size = 8 + Math.random() * 22;
    Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size * (.5 + Math.random())}px`, background: [color, "#fff", "#050505"][i % 3] });
    fx.append(node);
    node.animate([{ transform: "translate(-50%, -50%) scale(1)" }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far - 80}px) rotate(${Math.random() * 900 - 450}deg)`, offset: .6 }, { transform: `translate(${Math.cos(angle) * far * 1.1}px, ${Math.sin(angle) * far + 260}px) rotate(${Math.random() * 1200 - 600}deg) scale(.3)`, opacity: 0 }],
      { duration: 900 + Math.random() * 700, easing: "cubic-bezier(.1, .7, .4, 1)" }).finished.then(() => node.remove(), () => node.remove());
  }
}
function jolt(power = 1) {
  if (calm.matches) return;
  main.animate(Array.from({ length: 9 }, (_, i) => ({ transform: i === 8 ? "none" : `translate(${(Math.random() - .5) * 26 * power}px, ${(Math.random() - .5) * 20 * power}px) rotate(${(Math.random() - .5) * 1.6 * power}deg)` })), { duration: 340 });
}
function flash(color = "#fff") { if (!calm.matches) { const node = el("div", "kx-flash"); node.style.background = color; fx.append(node); setTimeout(() => node.remove(), 260); } }
function celebrate(target, id) {
  const { rarity } = ITEM[id], color = RARITY[rarity].color;
  if (rarity >= 3) scraps(target, color, rarity * 9);
  if (rarity >= 4) { jolt(rarity / 4); flash(color); shout(`${rarityOf(id)}!`, `is-r${rarity}`); }
  if (rarity === 6 && !calm.matches) { stage.classList.add("is-mad"); setTimeout(() => stage.classList.remove("is-mad"), 3200); }
  sound(rarity >= 5 ? "win" : rarity >= 3 ? "point" : "stamp");
}

/* Reels -------------------------------------------------------------------------------------- */
// What flies past is drawn with the real odds: nothing is made to look like "almost".
function passing(box) {
  const inside = box.inside ||= contents(box, ITEMS);
  let roll = Math.random();
  for (const [item, part] of inside) if ((roll -= part) < 0) return item.id;
  return inside.at(-1)[0].id;
}
export function card(id, className = "", lazy = false) {
  const item = ITEM[id], node = el("div", `k-card ${className}`);
  node.style.setProperty("--rare", RARITY[item.rarity].color);
  node.dataset.rarity = item.rarity;
  node.append(image(id, "", lazy), el("strong", "k-raw", nameOf(id)), el("small", "k-raw", amount(item.value)));
  return node;
}
const goldCard = () => { const node = el("div", "k-card is-gold"); node.append(el("b", "", "?"), el("strong", "k-raw", t("Goud")), el("small", "k-raw", "•••")); return node; };
// wide: one long reel from right to left. Otherwise a narrow one, from top to bottom.
function createReel(wide) {
  const node = el("div", `k-reel${wide ? " is-wide" : ""}`), strip = el("div", "k-strip"), side = wide ? "width" : "height", move = v => (wide ? `translateX(${v}px)` : `translateY(${v}px)`), about = wide ? 38 : 16;
  node.append(strip, el("i", "k-needle"));
  async function turn(cells, ms, after) {
    strip.replaceChildren(...cells);
    const step = cells[0].getBoundingClientRect()[side] || 1, high = node.getBoundingClientRect()[side], stop = -(step * (cells.length - after - .5) - high / 2);
    strip.style.transform = move(stop);
    if (ms < 250 || calm.matches) return;
    await strip.animate([{ transform: move(0) }, { transform: move(stop) }], { duration: ms, easing: "cubic-bezier(.12, .75, .18, 1)" }).finished.catch(() => {});
  }
  return {
    node,
    idle(box) { strip.replaceChildren(...Array.from({ length: wide ? 14 : 5 }, () => card(passing(box)))); strip.style.transform = ""; },
    // gold: first a golden card; what is behind it follows in a second turn.
    async spin(id, box, ms, gold) {
      const fill = n => Array.from({ length: n }, () => card(passing(box)));
      node.classList.remove("is-out", "is-gold"); node.style.removeProperty("--rare");
      await turn([...fill(about), gold ? goldCard() : card(id, "is-it"), ...fill(wide ? 9 : 2)], ms, wide ? 9 : 2);
      if (gold) node.classList.add("is-gold");
    },
    async golden(id, box, ms) {
      const pool = contents(box, ITEMS).map(([item]) => item).filter(item => item.rarity >= 5);
      const fill = n => Array.from({ length: n }, () => card(pool[Math.floor(Math.random() * pool.length)].id));
      await turn([...fill(about), card(id, "is-it"), ...fill(wide ? 9 : 2)], ms, wide ? 9 : 2);
    },
    land(id) { node.classList.add("is-out"); node.style.setProperty("--rare", RARITY[ITEM[id].rarity].color); }
  };
}
function ticks(ms, id) { if (calm.matches || ms < 400) return; for (let i = 0; i < 22; i += 1) setTimeout(() => { if (id === session) sound("move"); }, ms * (1 - (1 - i / 22) ** .42) * .92); }

/* Opening ------------------------------------------------------------------------------------- */
// The page of one box: the reel, how many, and everything that can be in it with its chance.
// ask(count) opens it on the server and gives { got, back, credits } or { error }.
const newKey = () => crypto.randomUUID();
const percent = value => `${value.toLocaleString(english() ? "en-GB" : "nl-NL", { maximumSignificantDigits: 2 })}%`;
export function showBox(box, credits, ask, done) {
  const id = enter(boxName(box.id)), still = () => id === session, state = { count: 1, fast: false, credits, busy: false };
  stage.classList.add("is-open", "is-box");
  const page = el("div", "k-page"), row = el("div", "k-reels"), found = el("ul", "k-found k-raw"), goods = el("ul", "k-goods");
  goods.append(...contents(box, ITEMS).map(([item, part]) => { const line = el("li"), node = card(item.id); node.lastChild.textContent = percent(part * 100); line.append(node); return line; }));
  page.append(row, found, el("h3", "k-goods-title", "Dit kan erin zitten"), goods);
  main.append(page);
  let reels = [];
  function lay() {
    reels = Array.from({ length: state.count }, () => createReel(state.count === 1));
    row.className = `k-reels${state.count === 1 ? " is-one" : ""}`; row.style.setProperty("--n", state.count);
    row.replaceChildren(...reels.map(reel => reel.node));
    reels.forEach(reel => reel.idle(box));
  }
  const counts = el("div", "k-counts"), wallet = el("p", "k-cash k-raw"), open = button("", spin, "ks-button k-raw"), fast = button("Snel", () => { state.fast = !state.fast; paint(); }, "ks-button is-plain k-toggle");
  counts.setAttribute("role", "group"); counts.setAttribute("aria-label", t("Hoeveel?"));
  counts.append(...[1, 2, 3, 4, 5].map(n => button(`${n}×`, () => { state.count = n; found.replaceChildren(); lay(); paint(); }, "k-raw")));
  foot.replaceChildren(wallet, counts, fast, open);
  function paint() {
    const cost = box.price * state.count;
    [...counts.children].forEach((node, i) => { node.setAttribute("aria-pressed", String(i + 1 === state.count)); node.disabled = state.busy; });
    fast.setAttribute("aria-pressed", String(state.fast)); fast.disabled = state.busy;
    wallet.textContent = `${amount(state.credits)} credits`;
    open.textContent = `${t("Openen")} · ${amount(cost)}`; open.disabled = state.busy || state.credits < cost;
    if (!state.busy && state.credits < cost) wallet.append(el("small", "", t(PROBLEMS.poor)));
  }
  async function spin() {
    if (state.busy) return;
    state.busy = true; found.replaceChildren(); paint(); lay();
    page.scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
    sound("tear");
    const answer = await ask(state.count);
    if (!answer?.got) { note(answer?.error); if (still()) { state.busy = false; paint(); } done(null); return; }
    answer.got.forEach(item => picture(item.id, true));
    if (!still()) { done(answer); return; }
    state.credits -= box.price * state.count; wallet.textContent = `${amount(state.credits)} credits`;
    const golds = answer.got.map(item => ITEM[item.id].rarity >= 5), long = state.fast ? 700 : state.count === 1 ? 5200 : 3000;
    ticks(long, id);
    await Promise.all(answer.got.map(async (item, i) => {
      await reels[i].spin(item.id, box, long + i * (state.fast ? 60 : 320), golds[i]);
      if (still() && !golds[i]) { reels[i].land(item.id); celebrate(reels[i].node, item.id); }
    }));
    if (still() && golds.some(Boolean)) {
      sound("go"); shout(t("Goud!"), "is-r5", 1200); await wait(state.fast ? 300 : 900);
      if (still()) {
        ticks(long * .8, id);
        await Promise.all(answer.got.map(async (item, i) => { if (golds[i]) { await reels[i].golden(item.id, box, long * .8); if (still()) { reels[i].land(item.id); celebrate(reels[i].node, item.id); } } }));
      }
    }
    done(answer);
    if (!still()) return;
    const sums = answer.got.reduce((n, item) => n + ITEM[item.id].value, 0), all = answer.got.length > 1 ? button(`${t("Alles verkopen")} · +${amount(sums)}`, () => sell([...lines.keys()]), "ks-button is-plain k-raw") : null, lines = new Map();
    // What you win is yours. Whoever would rather have credits sells it right here.
    const sell = async list => {
      const fresh = list.filter(line => !lines.get(line).sold); if (!fresh.length) return;
      fresh.forEach(line => { lines.get(line).sold = true; line.querySelector("button").disabled = true; });
      const items = {}; fresh.forEach(line => { const { id: item } = lines.get(line); items[item] = (items[item] || 0) + 1; });
      const { data, error } = await app().supabase.rpc("kist_sell", { p_items: items, p_key: newKey() });
      if (error || data?.error) { note(data?.error || "failed"); fresh.forEach(line => { lines.get(line).sold = false; line.querySelector("button").disabled = false; }); return; }
      sound("point"); fresh.forEach(line => { line.classList.add("is-sold"); line.querySelector("button").textContent = `+${amount(ITEM[lines.get(line).id].value)}`; });
      if ([...lines.values()].every(line => line.sold)) all?.remove();
      done({ credits: data.credits }); if (still()) { state.credits = data.credits; paint(); }
    };
    found.replaceChildren(...answer.got.map(item => { const line = el("li"), out = button(`${t("Verkoop")} +${amount(ITEM[item.id].value)}`, () => sell([line]), "k-sell k-raw"); line.style.setProperty("--rare", RARITY[ITEM[item.id].rarity].color); line.append(el("b", "", nameOf(item.id)), el("span", "", item.twice ? t("had je al") : t("nieuw")), out); lines.set(line, { id: item.id }); return line; }), ...(all ? [all] : []));
    $("ks-live").textContent = answer.got.map(item => `${nameOf(item.id)}, ${rarityOf(item.id)}`).join(". ");
    state.credits = answer.credits; state.busy = false; paint();
    open.focus({ preventScroll: true });
  }
  lay(); paint();
  open.focus({ preventScroll: true });
}
export const PROBLEMS = { poor: "Niet genoeg credits.", busy: "Je zit al in een battle.", not_found: "Deze battle bestaat niet meer.", too_late: "Deze battle is al vol of begonnen.", too_many: "Te veel pogingen. Wacht een minuut.", invalid: "Dat kan niet.", not_yours: "Dat heb je niet (meer).", too_much: "Zoveel heb je niet gewonnen.", full: "Je hebt al twaalf eigen boxen. Haal er eerst een weg.", running: "Maak eerst je lopende spel af.", already: "Dat heb je al gedaan.", failed: "Geen verbinding. Probeer het zo nog eens." };
export const note = problem => window.dispatchEvent(new CustomEvent("archive:game-note", { detail: PROBLEMS[problem] || PROBLEMS.failed }));

/* Battles --------------------------------------------------------------------------------------- */
export const modeNames = ({ crazy, terminal, group, finale, fast }) => [crazy && "Crazy", terminal && "Terminal", group && t("Groep"), finale === "coinflip" && t("Muntje"), finale === "jackpot" && "Jackpot", finale === "reaper" && "Reaper", fast && t("Snel")].filter(Boolean).join(" + ") || t("Hoogste wint");
export const formatOf = ({ sides, size }) => Array(sides).fill(size).join(" vs ");
const seatOf = (b, i) => {
  const user = b.users[i], person = b.people[user];
  // A bot keeps its name during the battle, but not every battle has the same bots.
  if (b.bots[i]) return { name: BOTS[(parseInt(b.id.slice(0, 4), 16) + i) % BOTS.length], face: "./assets/art/bot.svg", bot: true };
  return user ? { name: person?.name || "?", face: person?.face || "./assets/icons/profiel.svg", position: person?.position } : null;
};
function portrait(seat) {
  const node = Object.assign(el("img", "k-face"), { src: seat?.face || "./assets/icons/profiel.svg", alt: "" });
  if (seat?.position) node.style.objectPosition = seat.position;
  return node;
}
const boxes = defs;
export const setBoxes = define;
// How much of the price somebody borrows, in percent; kept for the next battle.
let loan = 0;
export const setLoan = value => { loan = value; };
export const partOf = (price, part) => Math.ceil(price * (100 - (part || 0)) / 100);
function unwatch() { if (channel) app().supabase.removeChannel(channel); channel = null; clearInterval(timer); }

export async function showBattle(first) {
  const id = enter(formatOf(first));
  unwatch();
  battle = first; playing = false; define(Object.values(first.kit || {}));
  // The pictures: first what is won, then what only flies past.
  first.result?.pulls?.flat().forEach(item => picture(item, true));
  new Set(first.boxes).forEach(box => contents(boxes[box], ITEMS).forEach(([item]) => picture(item.id)));
  apply(first);
  if (first.status !== "lobby") return;
  try { await app().supabase.realtime?.setAuth?.(); } catch { /* asking every few seconds also works */ }
  if (id !== session) return;
  channel = app().supabase.channel(`kist:${first.id}`, { config: { private: true } }).on("broadcast", { event: "battle" }, message => { if (id === session) apply(message.payload); }).subscribe();
  timer = setInterval(async () => {
    const { data } = await app().supabase.rpc("kist_battle_get", { p_battle: first.id });
    if (id === session && data) apply(data);
  }, 2500);
}
function apply(next) {
  if (!battle || next.id !== battle.id || playing) return;
  battle = { ...battle, ...next };
  $("ks-title").textContent = formatOf(battle);
  $("ks-modes").textContent = `${modeNames(battle.modes)} · ${battle.boxes.length} ${t(battle.boxes.length === 1 ? "box" : "boxen")}`;
  $("ks-rounds").classList.toggle("is-long", battle.boxes.length > 8);
  $("ks-rounds").replaceChildren(...battle.boxes.map(box => { const node = el("li"); node.innerHTML = boxArt(box); return node; }));
  if (battle.status === "lobby") return lobby();
  unwatch();
  if (battle.status === "gone") { note("not_found"); return close(); }
  playing = true;
  film(battle, session).catch(error => { console.warn("Battle:", error); if (isOpen()) ending(battle, true); });
}
const me = () => app().getUser()?.id;
function columns(b) {
  const seats = b.users.map((_, i) => ({ i, side: Math.floor(i / b.size), seat: seatOf(b, i) }));
  const field = el("div", "k-field");
  field.style.setProperty("--seats", seats.length);
  for (let side = 0; side < b.sides; side += 1) {
    const group = el("section", `k-side ${seats.some(s => s.side === side && b.users[s.i] === me()) ? "is-mine" : ""}`);
    group.style.setProperty("--size", b.size);
    group.append(...seats.filter(s => s.side === side).map(s => {
      s.node = el("div", "k-seat"); const head = el("div", "k-who k-raw");
      head.append(portrait(s.seat), el("strong", "", s.seat?.name || t("Vrij")));
      if (b.loans?.[s.i]) head.append(el("em", "k-loan", `${t("leent")} ${b.loans[s.i]}%`));
      s.node.append(head);
      return s.node;
    }));
    seats.filter(s => s.side === side).forEach(s => { s.group = group; });
    field.append(group);
  }
  return { field, seats };
}
function lobby() {
  const { field, seats } = columns(battle), mine = battle.host === me(), inside = battle.users.includes(me());
  seats.forEach(({ node, seat }) => node.append(el("p", "k-wait", seat ? "Klaar" : "Wacht op iemand")));
  main.replaceChildren(field);
  const mySeat = battle.users.indexOf(me()), cost = el("p", "k-cost k-raw", `${t("Inleg")} ${amount(partOf(battle.price, mySeat < 0 ? loan : battle.loans?.[mySeat]))}`), parts = [cost];
  if (battle.hash) { const proof = el("p", "k-proof k-raw", `Server hash ${battle.hash.slice(0, 16)}…`); proof.title = battle.hash; parts.push(proof); }
  if (inside && battle.code) {
    parts.push(el("b", "k-code k-raw", battle.code), button("Link kopiëren", async () => {
      const url = `${location.origin}${location.pathname}?battle=${battle.code}`;
      try { await navigator.clipboard.writeText(url); app().toast("Link gekopieerd."); } catch { app().toast(url); }
    }, "ks-button is-plain"));
  }
  if (mine) parts.push(button("Vul met bots", event => act(event, "kist_battle_bots")));
  if (inside) parts.push(button("Weg en geld terug", async event => { if (await act(event, "kist_battle_leave")) close(); }, "ks-button is-plain"));
  else parts.push(button("Meedoen", event => act(event, "kist_battle_join", { p_loan: loan })));
  // Redrawing must not take the button away under somebody's finger.
  const key = JSON.stringify([battle.users, battle.host, battle.code]);
  if (foot.dataset.key !== `${battle.id}${key}` || !foot.children.length) { foot.dataset.key = `${battle.id}${key}`; foot.replaceChildren(...parts); }
}
async function act(event, name, more = {}) {
  const node = event.currentTarget; node.disabled = true;
  const { data, error } = await app().supabase.rpc(name, { p_battle: battle.id, ...more });
  node.disabled = false;
  if (error || !data || data.error) { note(data?.error || "failed"); return false; }
  if (data.id) apply(data);
  return true;
}

// Everybody sees the same film at the same time: every moment counts from the start.
async function film(b, id) {
  const start = performance.now() - Math.max(0, b.now - b.started), at = ms => start + ms - performance.now(), still = () => id === session, r = b.result;
  const { field, seats } = columns(b), long = b.boxes.length > 8, fast = b.modes.fast || long, turn = Math.min(b.modes.fast ? 1200 : 2500, Math.max(520, 62000 / b.boxes.length)), score = Array(b.sides).fill(0);
  foot.replaceChildren(); delete foot.dataset.key; main.replaceChildren(field); field.classList.toggle("is-long", long);
  stage.classList.toggle("is-crazy", b.modes.crazy);
  seats.forEach(s => {
    s.reel = createReel(); s.total = el("b", "k-total k-raw", "0"); s.finds = el("div", "k-finds");
    s.node.append(s.reel.node, s.total, s.finds); s.reel.idle(boxes[b.boxes[0]]); s.sum = 0;
  });
  const group = side => seats.find(s => s.side === side).group, lead = () => {
    const alive = score.map((value, i) => [value, i]).filter(([, i]) => !group(i).classList.contains("is-reaped")), best = b.modes.group ? null : (b.modes.crazy ? Math.min : Math.max)(...alive.map(([value]) => value));
    score.forEach((value, i) => group(i).classList.toggle("is-lead", value === best && !group(i).classList.contains("is-reaped")));
  };
  if (at(1500) > 0) { shout(b.modes.crazy ? "Crazy!" : "Battle!", b.modes.crazy ? "is-r4" : "", 1300); sound("counter"); jolt(); }
  let clock = 1600;
  for (let round = 0; round < b.boxes.length; round += 1) {
    const box = boxes[b.boxes[round]], pulls = r.pulls[round], golds = pulls.map(item => ITEM[item].rarity >= 5), last = round === b.boxes.length - 1;
    await wait(at(clock)); if (!still()) return;
    [...$("ks-rounds").children].forEach((node, i) => { node.classList.toggle("is-on", i === round); node.classList.toggle("is-past", i < round); });
    if (long) { const strip = $("ks-rounds"), node = strip.children[round]; strip.scrollTo({ left: node.offsetLeft - strip.clientWidth / 2 + 20, behavior: calm.matches ? "auto" : "smooth" }); }
    if (last && b.modes.terminal && at(clock + turn) > 0) { shout("Terminal!", "is-r5", 1100); seats.forEach(s => { s.sum = 0; s.total.textContent = "0"; }); score.fill(0); }
    clock += turn;
    if (at(clock) > 300) { sound("tear"); ticks(at(clock), id); }
    await Promise.all(seats.map(s => (group(s.side).classList.contains("is-reaped") ? null : s.reel.spin(pulls[s.i], box, at(clock), golds[s.i]))));
    await wait(at(clock)); if (!still()) return;
    if (golds.some(Boolean)) {
      if (at(clock) > -200) { shout(t("Goud!"), "is-r5", 900); sound("go"); }
      clock += 600; await wait(at(clock)); clock += long ? 1100 : 1900;
      ticks(at(clock), id);
      await Promise.all(seats.map(s => golds[s.i] && !group(s.side).classList.contains("is-reaped") && s.reel.golden(pulls[s.i], box, at(clock))));
      await wait(at(clock)); if (!still()) return;
    }
    const live = at(clock) > -400, top = Math.max(...pulls.map(item => ITEM[item].value));
    let shown = false;
    seats.forEach(s => {
      const item = pulls[s.i], { value } = ITEM[item];
      s.finds.append(image(item)); s.reel.land(item);
      if (group(s.side).classList.contains("is-reaped")) return;
      if (b.modes.terminal && !last) { s.sum = value; } else { s.sum = b.modes.terminal ? value : s.sum + value; score[s.side] += value; }
      s.total.textContent = amount(s.sum); s.total.classList.remove("is-hit"); void s.total.offsetWidth; s.total.classList.add("is-hit");
      if (live && value === top && !shown) { shown = true; celebrate(s.reel.node, item); }
    });
    if (!b.modes.terminal || last) lead();
    clock += long ? 260 : fast ? 500 : 1000;
    const falls = r.fallen[round];
    if (falls) {
      await wait(at(clock)); if (!still()) return;
      const out = group(falls - 1);
      if (at(clock) > -400) { shout("Reaped!", "is-r6", 1200); sound("miss"); jolt(1.6); const blade = el("i", "k-blade"); out.append(blade); setTimeout(() => blade.remove(), 700); scraps(out, "#e60012", 30); }
      out.classList.add("is-reaped"); out.classList.remove("is-lead"); lead();
      clock += fast ? 900 : 1500;
    }
  }
  await wait(at(clock)); if (!still()) return;
  const names = side => seats.filter(s => s.side === side).map(s => s.seat.name).join(" & ");
  if (r.pair) {
    clock += 3400;
    if (at(clock) > 600) {
      const coin = el("div", "k-coin"), [front, rear] = [r.winner - 1, r.pair.find(side => side !== r.winner) - 1];
      coin.append(...[front, rear].map(side => { const face = el("div", "k-raw"); face.append(portrait(seats.find(s => s.side === side).seat), el("strong", "", names(side))); return face; }));
      fx.append(coin); sound("charge");
      coin.animate([{ transform: "translateY(60vh) rotateX(0)" }, { transform: "translateY(-16vh) rotateX(1800deg)", offset: .45, easing: "ease-in" }, { transform: "translateY(0) rotateX(3600deg)" }], { duration: calm.matches ? 1 : at(clock) - 700, easing: "cubic-bezier(.2, .7, .5, 1)", fill: "both" });
      await wait(at(clock - 700)); if (!still()) return; sound("stamp"); jolt(); await wait(at(clock)); coin.remove();
    }
  } else if (r.chance) {
    clock += 6200;
    if (at(clock) > 900) {
      const wheel = el("div", "k-wheel k-raw"), disc = el("div", "k-disc"), colors = ["#e60012", "#f6f3ec", "#3a3a3d", "#ffb300"]; let from = 0;
      disc.style.background = `conic-gradient(${r.chance.map((part, i) => { const text = `${colors[i]} ${from * 360}deg ${(from + part) * 360}deg`; from += part; return text; }).join(",")})`;
      from = 0;
      r.chance.forEach((part, i) => { const mark = el("span"), angle = (from + part / 2) * 360; from += part; mark.append(portrait(seats.find(s => s.side === i).seat)); mark.style.transform = `rotate(${angle}deg) translateY(-34cqmin) rotate(${-angle}deg)`; disc.append(mark); });
      const list = el("ol", "k-odds"); list.append(...r.chance.map((part, i) => { const line = el("li", "", ""); line.style.setProperty("--c", colors[i]); line.append(el("b", "", `${(part * 100).toLocaleString(english() ? "en-GB" : "nl-NL", { maximumFractionDigits: part < .01 ? 2 : 1 })}%`), el("span", "", names(i))); return line; }));
      const hub = el("div", "k-hub"); hub.append(disc, el("i", "k-pin")); wheel.append(hub, list); fx.append(wheel); shout(b.modes.crazy ? "Crazy JP!" : "Jackpot!", "is-r5 is-high", 1500);
      const spin = at(clock) - 1000; ticks(spin, id);
      disc.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${2880 - r.roll * 360}deg)` }], { duration: calm.matches ? 1 : Math.max(1, spin), easing: "cubic-bezier(.12, .7, .1, 1)", fill: "both" });
      await wait(at(clock - 1000)); if (!still()) return; sound("stamp"); jolt(); await wait(at(clock)); wheel.remove();
    }
  }
  if (still()) ending(b, at(clock) < -3000);
}
function ending(b, quick) {
  const r = b.result, mine = b.users.indexOf(me()), pay = mine < 0 ? 0 : r.pay[mine], won = pay > 0, winners = r.winner ? b.users.map((_, i) => i).filter(i => Math.floor(i / b.size) === r.winner - 1) : b.users.map((_, i) => i);
  playing = false;
  const paid = mine < 0 ? 0 : partOf(b.price, b.loans?.[mine]), share = r.share ?? Math.floor(r.pot / winners.length);
  document.querySelectorAll("#kist-stage .k-side").forEach((node, i) => { node.classList.toggle("is-won", !r.winner || i === r.winner - 1); node.classList.toggle("is-beaten", !!r.winner && i !== r.winner - 1); node.classList.remove("is-lead"); });
  const names = winners.map(i => seatOf(b, i).name).join(" & ");
  const head = !r.winner ? t("Eerlijk gedeeld") : mine < 0 ? `${names} ${t(winners.length > 1 ? "winnen" : "wint")}` : won ? t("Gewonnen!") : t("Verloren");
  const board = el("div", `k-end k-raw ${won || mine < 0 ? "is-good" : "is-bad"}`);
  board.append(el("strong", "", head), el("b", "", mine < 0 ? amount(r.pot) : won ? `+${amount(pay)}` : `−${amount(paid)}`));
  // The sum behind it: the pot, who shares it, and what was borrowed.
  if (won || mine < 0 || winners.length > 1) {
    const split = el("div", "k-split");
    split.append(el("span", "", winners.length > 1 ? `${t("Pot")} ${amount(r.pot)} : ${winners.length} = ${amount(share)} ${t("de man")}` : `${t("Pot")} ${amount(r.pot)}`));
    split.append(...winners.map((i, k) => { const seat = seatOf(b, i), node = el("div", "k-cut"); node.style.setProperty("--k", k); node.append(portrait(seat), el("i", "", seat.name), el("u", "", `+${amount(r.pay[i])}`)); if (b.loans?.[i]) node.append(el("small", "", `${t("leende")} ${b.loans[i]}%`)); return node; }));
    board.append(split);
  }
  if (mine >= 0) board.append(el("span", "", won ? `${t("inleg")} ${amount(paid)}` : `${names} ${t(winners.length > 1 ? "pakken" : "pakt")} ${amount(r.pot)}`));
  // Nothing in front of the result.
  fx.querySelectorAll(".kx-word").forEach(node => node.remove());
  main.append(board);
  $("ks-live").textContent = `${head} ${amount(won ? pay : r.pot)}`;
  if (!quick) {
    sound(won || mine < 0 ? "win" : "miss"); flash(won ? "#ffb300" : "#e60012"); jolt(1.4); scraps(board, won ? "#ffb300" : "#e60012", won ? 70 : 16);
    if (won && pay > paid * 3 && !calm.matches) { stage.classList.add("is-mad"); setTimeout(() => stage.classList.remove("is-mad"), 2600); }
  }
  window.dispatchEvent(new Event("archive:kist-changed"));
  const again = button("Zelfde battle nog eens", () => window.dispatchEvent(new CustomEvent("archive:kist-again", { detail: b })));
  foot.replaceChildren(...(won ? [button("Spullen houden", () => keepers(b, board))] : []), ...(mine < 0 ? [] : [again]), ...(b.seed ? [button("Controleren", event => prove(b, event.currentTarget), "ks-button is-plain")] : []), button("Klaar", close, "ks-button is-plain"));
}
// The finds of the pot, to take home as things. Their value goes off what you won.
function keepers(b, board) {
  const seats = b.users.length, mine = b.users.indexOf(me()), all = b.result.pulls.flatMap((row, round) => row.map((id, seat) => ({ id, at: round * seats + seat }))).sort((a, z) => ITEM[z.id].value - ITEM[a.id].value);
  let free = b.free ?? b.result.pay[mine]; const kept = new Set(b.kept || []), picks = new Set();
  const panel = el("div", "k-keep"), text = el("p", "k-raw"), grid = el("ul", "k-goods"), sum = () => [...picks].reduce((n, at) => n + ITEM[all.find(x => x.at === at).id].value, 0);
  const take = button("", async () => {
    take.disabled = true;
    const { data, error } = await app().supabase.rpc("kist_battle_keep", { p_battle: b.id, p_picks: [...picks] });
    if (error || !data || data.error) { note(data?.error || "failed"); paint(); return; }
    picks.forEach(at => kept.add(at)); picks.clear(); free = b.free = data.left; b.kept = data.kept; sound("win"); paint();
    window.dispatchEvent(new Event("archive:kist-changed"));
  }, "ks-button k-raw");
  const best = button("Pak het beste", () => { picks.clear(); let left = free; all.forEach(({ id, at }) => { if (!kept.has(at) && ITEM[id].value <= left) { picks.add(at); left -= ITEM[id].value; } }); paint(); }, "ks-button is-plain");
  grid.append(...all.map(({ id, at }) => { const line = el("li"), inner = card(id), node = Object.assign(el("button", inner.className), { type: "button" }); node.style.cssText = inner.style.cssText; node.dataset.rarity = inner.dataset.rarity; node.dataset.at = at; node.append(...inner.childNodes); node.addEventListener("click", () => { picks.has(at) ? picks.delete(at) : picks.add(at); paint(); }); line.append(node); return line; }));
  function paint() {
    const cost = sum();
    text.textContent = `${t("Je won")} ${amount(b.result.pay[mine])} credits. ${t("Kies spullen uit de pot; hun waarde gaat van je winst af.")} ${t("Nog over")}: ${amount(free - cost)}.`;
    grid.querySelectorAll("button").forEach(node => { const at = Number(node.dataset.at), { value } = ITEM[all.find(x => x.at === at).id]; node.setAttribute("aria-pressed", String(picks.has(at))); node.disabled = kept.has(at) || !picks.has(at) && value > free - cost; node.classList.toggle("is-kept", kept.has(at)); });
    take.textContent = `${t("Houden")} · −${amount(cost)}`; take.disabled = !picks.size;
  }
  board.remove(); main.querySelector(".k-keep")?.remove();
  const row = el("div", "k-go"); row.append(best, take, button("Liever credits", () => { panel.remove(); main.append(board); }, "ks-button is-plain"));
  panel.append(text, grid, row); main.append(panel); paint();
}
// Doing all the sums of a battle again, here in the browser.
async function prove(b, node) {
  node.disabled = true;
  try {
    const mine = await fair.battle(b, ITEMS), same = mine.hash === b.hash && JSON.stringify(mine.pulls) === JSON.stringify(b.result.pulls) && (b.result.roll == null || mine.roll === b.result.roll);
    node.textContent = same ? `✓ ${t("Klopt")}` : `✗ ${t("Klopt niet")}`; node.classList.toggle("is-true", same); node.title = `seed ${b.seed}`;
    $("ks-live").textContent = node.textContent;
  } catch (error) { console.warn("Controle:", error); node.disabled = false; }
}
