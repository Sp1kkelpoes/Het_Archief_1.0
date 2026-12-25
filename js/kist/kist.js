// The Rewards page: daily credits, boxes, wardrobe and battles. Credits are play money and
// live in the database (supabase/kist.sql); this page only asks and shows.
import { ITEMS, ITEM, RARITY, SLOTS, FOOTBALL, PONG } from "../games/cosmetica.js?v=editie-12";
import { forget } from "../games/outfits.js?v=editie-12";
import { BOX, boxArt } from "./boxen.js?v=editie-12";
import { image, createDoll, paintPong } from "./plaatjes.js?v=editie-12";
import { el, card, nameOf, rarityOf, amount, showBox, showBattle, setBoxes, setClosed, isOpen, note, modeNames, formatOf, PROBLEMS } from "./show.js?v=editie-12";

const $ = id => document.getElementById(id);
const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const t = text => window.ArchiveI18n?.say?.(text) ?? text;
const rpc = async (name, args) => { const { data, error } = await app().supabase.rpc(name, args); if (error) console.warn(name, error); return error || !data ? { error: "failed" } : data; };
const reads = () => { try { return JSON.parse(localStorage.getItem("ha-kist") || "{}"); } catch { return {}; } };
const keep = change => { try { localStorage.setItem("ha-kist", JSON.stringify({ ...reads(), ...change })); } catch { /* private window */ } };
let board = null, active = false, timer = 0, tab = "vandaag", slot = "shirt", doll = null, dolling = null, shown = null;

/* The wallet ----------------------------------------------------------------------------------- */
function credits(value) {
  if (board) board.credits = value;
  const node = $("kist-credits"), from = shown ?? value, start = performance.now();
  shown = value;
  if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { node.textContent = amount(value); return; }
  const step = time => { if (shown !== value) return; const k = Math.min(1, (time - start) / 700); node.textContent = amount(Math.round(from + (value - from) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  node.classList.remove("is-hit"); void node.offsetWidth; node.classList.add("is-hit");
}
async function load() {
  if (!app()?.getUser()) return;
  const data = await rpc("kist_board");
  if (data.error) { $("kist-status").textContent = t("Je credits konden niet worden geladen."); return; }
  $("kist-status").textContent = "";
  board = data; setBoxes(data.boxes); earned(false); credits(data.credits); paint();
}

/* Today ------------------------------------------------------------------------------------------ */
const WHY = { welkom: "Welkom", potje: "Tegenslag gespeeld", eindeloos: "Eindeloos gespeeld", voetbal: "Voetbal gespeeld", dag: "Dagelijkse beloning", box: "Box geopend", admin: "Van een admin", battle: "Inleg battle", "battle-terug": "Inleg terug", "battle-winst": "Battle gewonnen" };
const GAMES = [["potje", "Tegenslag", "Winst 25, tegen mensen 50. Verlies levert ook wat op."], ["eindeloos", "Eindeloos", "Hoe hoger je score, hoe meer: tot 60 per keer."], ["voetbal", "Voetbal", "Winst 50, gelijk 30, verlies 20. Strafschoppen de helft."]];
function paintToday() {
  $("kist-daily").disabled = !board.daily;
  $("kist-daily-label").textContent = board.daily ? "Pak je credits" : "Morgen weer";
  $("kist-streak").replaceChildren(...Array.from({ length: 7 }, (_, i) => { const node = el("li", i < Math.min(7, board.streak) ? "is-done" : "", ""); node.append(el("b", "", i + 1)); return node; }));
  $("kist-streak-text").textContent = `${board.streak} ${t(board.streak === 1 ? "dag op rij" : "dagen op rij")}`;
  $("kist-games").replaceChildren(...GAMES.map(([key, name, about]) => {
    const [got, most] = board.earned[key], row = el("li"), bar = el("i"), text = el("div");
    bar.style.setProperty("--part", got / most);
    text.append(el("strong", "", name), el("small", "", about));
    row.append(text, el("b", "k-raw", `${got} / ${most}`), bar);
    return row;
  }));
  $("kist-ledger").replaceChildren(...board.ledger.map(entry => {
    const row = el("li", entry.amount < 0 ? "is-out" : "is-in"), text = el("div");
    text.append(el("strong", "k-raw", entry.box ? t(BOX[entry.box]?.nl) : t(WHY[entry.why] || entry.why)), el("small", "k-raw", entry.note || new Date(entry.at).toLocaleString(english() ? "en-GB" : "nl-NL", { weekday: "short", hour: "2-digit", minute: "2-digit" })));
    row.append(text, el("b", "k-raw", `${entry.amount < 0 ? "−" : "+"}${amount(Math.abs(entry.amount))}`));
    return row;
  }));
}
$("kist-daily").addEventListener("click", async event => {
  const node = event.currentTarget; node.disabled = true;
  const data = await rpc("kist_daily");
  if (data.error) { app().toast(t(data.error === "already" ? "Je hebt vandaag al iets gepakt." : PROBLEMS.failed)); return load(); }
  const got = data.base + data.bonus, box = $("kist-gift"), words = ["", "Zakgeld", "Meevaller", "Flinke vangst", "Zak met geld", "De hoofdprijs"];
  box.dataset.tier = data.tier;
  $("kist-gift-text").textContent = t(words[data.tier]);
  $("kist-gift-more").textContent = data.bonus ? `${amount(data.base)} + ${amount(data.bonus)} ${t("voor je reeks")}` : "";
  window.ArchiveSound?.play(data.tier > 2 ? "win" : "point", { force: true });
  box.classList.remove("is-open"); void box.offsetWidth; box.classList.add("is-open");
  // The number rolls, but it was fixed before it started.
  const start = performance.now(), roll = time => { const k = Math.min(1, (time - start) / 1100); $("kist-gift-sum").textContent = `+${amount(k < 1 ? Math.round(75 + Math.random() * 1500) : got)}`; if (k < 1) requestAnimationFrame(roll); };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) $("kist-gift-sum").textContent = `+${amount(got)}`; else requestAnimationFrame(roll);
  await load();
});

/* Boxes --------------------------------------------------------------------------------------------- */
const chance = part => `${(part / 1000).toLocaleString(english() ? "en-GB" : "nl-NL", { maximumFractionDigits: 2 })}%`;
function paintBoxes() {
  $("kist-boxes").replaceChildren(...board.boxes.map(box => {
    const node = el("li", "k-box"), art = el("div", "k-art"), odds = el("ul", "k-chances k-raw"), best = el("div", "k-best"), open = Object.assign(el("button", "ks-button", "Openen"), { type: "button" });
    art.innerHTML = boxArt(box.id);
    odds.append(...box.odds.map((part, i) => [part, i + 1]).filter(([part]) => part).map(([part, i]) => { const line = el("li"); line.style.setProperty("--rare", RARITY[i].color); line.append(el("span", "", RARITY[i][english() ? "en" : "nl"]), el("b", "", chance(part))); return line; }));
    best.append(...ITEMS.filter(item => box.odds[item.rarity - 1] && (!box.slots || box.slots.includes(item.slot))).sort((a, b) => b.value - a.value).slice(0, 4).map(item => { const picture = image(item.id); picture.style.setProperty("--rare", RARITY[item.rarity].color); picture.title = nameOf(item.id); return picture; }));
    open.setAttribute("aria-label", `${t("Openen")}: ${t(BOX[box.id].nl)}, ${box.price} credits`);
    open.addEventListener("click", () => {
      // Asking again after a lost connection must not pay twice.
      const ask = async count => { const args = { p_box: box.id, p_count: count, p_key: crypto.randomUUID() }, first = await rpc("kist_open", args); return first.error === "failed" ? rpc("kist_open", args) : first; };
      showBox(box, board.credits, ask, answer => { if (answer) credits(answer.credits); load(); });
    });
    node.append(art, el("h3", "k-raw", t(BOX[box.id].nl)), el("p", "", BOX[box.id].about), best, odds, el("b", "k-price k-raw", amount(box.price)), open);
    return node;
  }));
  paintHistory();
}
// Everything you opened lately, newest first.
async function paintHistory() {
  const data = await rpc("kist_history"), list = $("kist-history");
  if (data.error) return;
  $("kist-history-none").classList.toggle("hidden", data.length > 0);
  list.replaceChildren(...data.map(entry => {
    const row = el("li"), text = el("div"), got = el("div", "k-got");
    text.append(el("strong", "k-raw", t(BOX[entry.box]?.nl || entry.box)), el("small", "k-raw", `${new Date(entry.at).toLocaleString(english() ? "en-GB" : "nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${amount(entry.paid)} credits`));
    got.append(...entry.got.filter(item => ITEM[item.id]).map(item => { const node = card(item.id); if (item.twice) node.classList.add("is-twice"); node.lastChild.textContent = item.twice ? `+${amount(item.back)}` : t("nieuw"); return node; }));
    row.append(text, got);
    return row;
  }));
}

/* The wardrobe ------------------------------------------------------------------------------------------ */
function paintCloset() {
  const mine = new Set(board.items), pong = PONG.includes(slot);
  const tag = key => {
    const names = SLOTS[key], all = ITEMS.filter(item => item.slot === key), node = Object.assign(el("button", "k-raw", names[english() ? 1 : 0]), { type: "button" });
    node.append(el("small", "", `${all.filter(item => mine.has(item.id)).length}/${all.length}`));
    node.setAttribute("aria-pressed", String(key === slot));
    node.addEventListener("click", () => { slot = key; paintCloset(); });
    return node;
  };
  $("kist-slots").replaceChildren(...[["Voetbal", FOOTBALL], ["Tegenslag", PONG]].map(([name, list]) => { const group = el("div"); group.append(el("h3", "", name), ...list.map(tag)); return group; }));
  $("kist-count").textContent = `${board.items.length} / ${ITEMS.length}`;
  const none = Object.assign(el("button", "k-card is-none"), { type: "button" });
  none.append(el("b", "", "×"), el("strong", "", "Niets"));
  none.setAttribute("aria-pressed", String(!board.outfit[slot]));
  none.addEventListener("click", () => wear(null));
  $("kist-items").replaceChildren(none, ...ITEMS.filter(item => item.slot === slot).sort((a, b) => mine.has(b.id) - mine.has(a.id) || a.rarity - b.rarity).map(item => {
    if (!mine.has(item.id)) { const node = el("div", "k-card is-locked"); node.style.setProperty("--rare", RARITY[item.rarity].color); node.dataset.rarity = item.rarity; node.append(image(item.id), el("strong", "", "Nog niet gevonden"), el("small", "k-raw", rarityOf(item.id))); return node; }
    const inner = card(item.id), node = Object.assign(el("button", inner.className), { type: "button" });
    node.style.setProperty("--rare", RARITY[item.rarity].color); node.dataset.rarity = item.rarity;
    node.append(...inner.childNodes); node.lastChild.textContent = rarityOf(item.id);
    node.setAttribute("aria-pressed", String(board.outfit[slot] === item.id));
    node.addEventListener("click", () => wear(item.id));
    return node;
  }));
  $("kist-doll-box").classList.toggle("is-pong", pong);
  paintPong($("kist-pong"), board.outfit);
  dress();
}
async function dress(cheer) {
  if (tab !== "kleedkamer") return;
  dolling ||= createDoll($("kist-doll")).then(made => { doll = made; }, error => { dolling = null; console.warn("Pop:", error); $("kist-doll-note").textContent = "De pop kon niet worden geladen."; });
  await dolling;
  doll?.dress(board.outfit, cheer);
  doll?.run(active && tab === "kleedkamer" && !isOpen());
}
async function wear(id) {
  const place = slot, was = board.outfit;
  board.outfit = { ...was, [place]: id || undefined };
  window.ArchiveSound?.play("pick");
  paintCloset(); dress(!!id);
  const data = await rpc("kist_wear", { p_slot: place, p_item: id });
  if (data.error) { board.outfit = was; paintCloset(); note(data.error); return; }
  board.outfit = data.outfit;
  forget(app().getUser().id);
}
$("kist-left").addEventListener("click", () => doll?.turn(-1));
$("kist-right").addEventListener("click", () => doll?.turn(1));

/* Battles -------------------------------------------------------------------------------------------------- */
const FORMATS = [[2, 1], [3, 1], [4, 1], [2, 2]];
const TWISTS = [["crazy", "Crazy", "De laagste wint."], ["terminal", "Terminal", "Alleen de laatste box telt."], ["group", "Groep", "Alles wordt eerlijk gedeeld."]];
const ENDS = [["none", "Gewoon", "Geen extra einde."], ["coinflip", "Muntje", "Kop of munt tussen de beste twee."], ["jackpot", "Jackpot", "Een rad beslist. Jouw deel van de waarde is jouw kans."], ["reaper", "Reaper", "In de laatste rondes valt telkens de slechtste af."]];
const PRESETS = [["Crazy JP", { format: 1, modes: { crazy: true, finale: "jackpot" }, boxes: ["kleedhok", "bananendoos", "kleedhok", "var-kluis"] }], ["2 vs 2 Terminal", { format: 3, modes: { terminal: true, finale: "none" }, boxes: ["bananendoos", "bananendoos", "drukkerij", "var-kluis"] }],
  ["Laatste man", { format: 2, modes: { finale: "reaper" }, boxes: ["bananendoos", "kleedhok", "kleedhok", "drukkerij", "kleedhok"] }]];
let plan = { boxes: [], format: 0, modes: { finale: "none" }, secret: false, ...reads().plan };
const press = (text, on, work, small) => { const node = Object.assign(el("button", "k-pick", ""), { type: "button" }); node.append(el("strong", "k-raw", t(text)), ...(small ? [el("small", "", small)] : [])); node.setAttribute("aria-pressed", String(on)); node.addEventListener("click", work); return node; };
function change(next) { plan = { ...plan, ...next }; keep({ plan }); paintPlan(); }
function paintPlan() {
  const price = Object.fromEntries(board.boxes.map(box => [box.id, box.price])), [sides] = FORMATS[plan.format] || FORMATS[0], { modes } = plan;
  plan.boxes = plan.boxes.filter(id => price[id]);
  const cost = plan.boxes.reduce((sum, id) => sum + price[id], 0);
  $("battle-pick").replaceChildren(...board.boxes.map(box => {
    const node = Object.assign(el("button", "k-add"), { type: "button" }); node.innerHTML = boxArt(box.id);
    node.append(el("strong", "k-raw", t(BOX[box.id].nl)), el("small", "k-raw", amount(box.price)));
    node.disabled = plan.boxes.length > 9;
    node.addEventListener("click", () => { window.ArchiveSound?.play("pick"); change({ boxes: [...plan.boxes, box.id] }); });
    return node;
  }));
  $("battle-chosen").replaceChildren(...(plan.boxes.length ? plan.boxes.map((id, i) => { const node = Object.assign(el("button", "k-chip"), { type: "button" }); node.innerHTML = boxArt(id); node.setAttribute("aria-label", `${t("Weghalen")}: ${t(BOX[id].nl)}`); node.addEventListener("click", () => change({ boxes: plan.boxes.filter((_, k) => k !== i) })); return node; }) : [el("p", "", "Kies hierboven 1 tot 10 boxen. Elke box is een ronde.")]));
  $("battle-format").replaceChildren(...FORMATS.map(([a, b], i) => press(Array(a).fill(b).join(" vs "), i === plan.format, () => change({ format: i }))));
  $("battle-modes").replaceChildren(...TWISTS.map(([key, name, about]) => press(name, !!modes[key], () => {
    // Sharing everything leaves nothing to win or lose, so it goes alone.
    const next = key === "group" ? { group: !modes.group, finale: "none" } : { ...modes, group: false, [key]: !modes[key] };
    if (next.terminal && next.finale === "reaper") next.finale = "none";
    change({ modes: next });
  }, about)));
  $("battle-ends").replaceChildren(...ENDS.map(([key, name, about]) => press(name, (modes.finale || "none") === key, () => change({ modes: { ...modes, group: false, terminal: key === "reaper" ? false : modes.terminal, finale: key } }), about)));
  $("battle-more").replaceChildren(press("Besloten", plan.secret, () => change({ secret: !plan.secret }), "Alleen met een code."), press("Snel", !!modes.fast, () => change({ modes: { ...modes, fast: !modes.fast } }), "Halve speeltijd."));
  $("battle-presets").replaceChildren(...PRESETS.map(([name, preset]) => press(name, false, () => change(structuredClone(preset)))), press("Willekeurig", false, () => {
    const any = list => list[Math.floor(Math.random() * list.length)], one = Math.random;
    const boxes = Array.from({ length: 2 + Math.floor(one() * 4) }, () => any(["bananendoos", "bananendoos", "kleedhok", "drukkerij", "alles-of-niets", "var-kluis"])), format = Math.floor(one() * 4), finale = any(["none", "coinflip", "jackpot", "reaper"]);
    change({ boxes, format, modes: { crazy: one() < .4, terminal: finale !== "reaper" && one() < .3, finale } });
  }));
  const reaper = modes.finale === "reaper" && plan.boxes.length < sides - 1;
  $("battle-cost").textContent = amount(cost);
  $("battle-warning").textContent = reaper ? t("De Reaper heeft meer rondes nodig: kies er een box bij.") : cost > board.credits ? t(PROBLEMS.poor) : "";
  $("battle-open").disabled = $("battle-bots").disabled = !cost || cost > board.credits || reaper || !!board.mine;
}
function paintBattles() {
  $("battle-resume").classList.toggle("hidden", !board.mine);
  $("battle-list").replaceChildren(...board.battles.map(b => {
    const row = el("li"), join = Object.assign(el("button", "secondary", b.users.includes(app().getUser()?.id) ? "Openen" : "Meedoen"), { type: "button" }), text = el("div"), host = b.people[b.host], face = Object.assign(el("img"), { src: host?.face || "./assets/icons/profiel.svg", alt: "" });
    text.append(el("strong", "k-raw", `${host?.name || "?"} · ${formatOf(b)}`), el("small", "k-raw", `${modeNames(b.modes)} · ${b.boxes.length} ${t(b.boxes.length === 1 ? "box" : "boxen")} · ${b.users.filter(Boolean).length}/${b.users.length}`));
    join.addEventListener("click", event => enter(event.currentTarget, { p_battle: b.id }));
    row.append(face, text, el("b", "k-raw", amount(b.price)), join);
    return row;
  }));
  $("battle-none").classList.toggle("hidden", !!board.battles.length);
  $("battle-past").replaceChildren(...board.past.map(b => {
    const row = el("li", b.pay > 0 ? "is-in" : "is-out"), text = el("div"), watch = Object.assign(el("button", "secondary", "Terugkijken"), { type: "button" });
    text.append(el("strong", "k-raw", formatOf(b)), el("small", "k-raw", modeNames(b.modes)));
    watch.addEventListener("click", async () => { const data = await rpc("kist_battle_get", { p_battle: b.id }); if (data.error) note(data.error); else showBattle({ ...data, now: data.started }); });
    row.append(text, el("b", "k-raw", `${b.pay - b.price < 0 ? "−" : "+"}${amount(Math.abs(b.pay - b.price))}`), watch);
    return row;
  }));
}
async function enter(node, args) {
  node.disabled = true; $("battle-error").textContent = "";
  const data = await rpc("kist_battle_join", args);
  node.disabled = false;
  if (data.error) { $("battle-error").textContent = PROBLEMS[data.error] || PROBLEMS.failed; load(); return false; }
  showBattle(data); load();
  return true;
}
async function make(settings, bots) {
  const [p_sides, p_size] = settings.format;
  const data = await rpc("kist_battle_make", { p_boxes: settings.boxes, p_sides, p_size, p_modes: settings.modes, p_private: settings.secret || bots });
  if (data.error) { note(data.error); load(); return; }
  const full = bots ? await rpc("kist_battle_bots", { p_battle: data.id }) : data;
  showBattle(full.error ? data : full); load();
}
for (const [id, bots] of [["battle-open", false], ["battle-bots", true]]) $(id).addEventListener("click", async event => { const node = event.currentTarget; node.disabled = true; await make({ ...plan, format: FORMATS[plan.format] }, bots); if (board) paintPlan(); });
window.addEventListener("archive:kist-again", ({ detail: b }) => make({ boxes: b.boxes, format: [b.sides, b.size], modes: b.modes, secret: b.private }, b.bots.some(Boolean)));
$("battle-resume").addEventListener("click", event => enter(event.currentTarget, { p_battle: board.mine }));
$("battle-join").addEventListener("submit", async event => { event.preventDefault(); if (await enter(event.target.querySelector("button"), { p_code: $("battle-code").value })) $("battle-code").value = ""; });

/* The page ---------------------------------------------------------------------------------------------------- */
function paint() {
  if (!board) return;
  $("kist-alert").classList.toggle("hidden", !board.daily);
  if (tab === "vandaag") paintToday(); else if (tab === "boxen") paintBoxes(); else if (tab === "kleedkamer") paintCloset(); else { paintPlan(); paintBattles(); }
}
function show(next, move) {
  tab = next;
  document.querySelectorAll("#kist-tabs [role=tab]").forEach(node => { const on = node.dataset.kist === tab; node.setAttribute("aria-selected", String(on)); node.tabIndex = on ? 0 : -1; if (on && move) node.focus(); });
  document.querySelectorAll("#rewards-view [role=tabpanel]").forEach(node => node.classList.toggle("hidden", node.id !== `kist-${tab}`));
  if (tab !== "kleedkamer") doll?.run(false);
  paint();
}
$("kist-tabs").addEventListener("click", event => { const node = event.target.closest("[data-kist]"); if (node) show(node.dataset.kist); });
$("kist-tabs").addEventListener("keydown", event => {
  const all = [...document.querySelectorAll("#kist-tabs [role=tab]")], way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (way) { event.preventDefault(); show(all[(all.findIndex(node => node.dataset.kist === tab) + way + all.length) % all.length].dataset.kist, true); }
});
function start() { if (active) return; active = true; load(); timer = setInterval(() => { if (!document.hidden && !isOpen() && (tab === "battles" || tab === "vandaag")) load(); }, 8000); }
function stop() { active = false; clearInterval(timer); doll?.run(false); }
window.addEventListener("archive:view-changed", event => (event.detail.view === "rewards" ? start() : stop()));
window.addEventListener("archive:session-ended", () => { stop(); board = null; shown = null; });
window.addEventListener("archive:kist-changed", load);
setClosed(() => { if (active) load(); });
document.addEventListener("click", event => { if (event.target.closest("#language-toggle") && active) setTimeout(paint, 0); });

// After a game: say what it brought in. The ledger knows, so nothing is made up here.
function earned(tell) {
  const seen = reads().seen || 0, fresh = board.ledger.filter(entry => ["potje", "eindeloos", "voetbal"].includes(entry.why) && Date.parse(entry.at) > seen), sum = fresh.reduce((n, entry) => n + entry.amount, 0);
  keep({ seen: Math.max(seen, ...board.ledger.map(entry => Date.parse(entry.at))) });
  if (tell && sum) app().toast(`+${amount(sum)} credits`);
}
window.addEventListener("archive:game-closed", async () => {
  if (!app()?.getUser()) return;
  const known = reads().seen;
  const data = await rpc("kist_board");
  if (data.error) return;
  board = data; setBoxes(data.boxes); shown = data.credits; $("kist-credits").textContent = amount(shown);
  earned(!!known);
});

const invited = new URLSearchParams(location.search).get("battle");
function openInvite() {
  document.querySelector('.nav-link[data-view="rewards"]')?.click();
  show("battles");
  $("battle-code").value = invited.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
  const url = new URL(location.href); url.searchParams.delete("battle"); history.replaceState(null, "", url);
  setTimeout(() => { $("battle-join").scrollIntoView({ block: "center" }); $("battle-join").querySelector("button").focus(); }, 700);
}
if (invited) { if (app()?.getUser()) setTimeout(openInvite, 0); else window.addEventListener("archive:ready", () => setTimeout(openInvite, 0), { once: true }); }
