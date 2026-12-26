// The Rewards page: daily credits, boxes, wardrobe and battles. Credits are play money and
// live in the database (supabase/kist.sql); this page only asks and shows.
import { ITEMS, ITEM, RARITY, SLOTS, FOOTBALL, PONG } from "../games/cosmetica.js?v=editie-30";
import { forget } from "../games/outfits.js?v=editie-30";
import { looksOf, boxName, boxArt, contents, define } from "./boxen.js?v=editie-30";
import { image, paintPong } from "./plaatjes.js?v=editie-30";
import { createDoll } from "./pop.js?v=editie-30";
import * as dance from "./dans.js?v=editie-30";
import { el, card, nameOf, rarityOf, amount, showBox, showBattle, setBoxes, setClosed, setLoan, partOf, isOpen, note, modeNames, formatOf, PROBLEMS } from "./show.js?v=editie-30";

const $ = id => document.getElementById(id);
const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const t = text => window.ArchiveI18n?.say?.(text) ?? text;
const rpc = async (name, args) => { const { data, error } = await app().supabase.rpc(name, args); if (error) console.warn(name, error); return error || !data ? { error: "failed" } : data; };
const reads = () => { try { return JSON.parse(localStorage.getItem("ha-kist") || "{}"); } catch { return {}; } };
const keep = change => { try { localStorage.setItem("ha-kist", JSON.stringify({ ...reads(), ...change })); } catch { /* private window */ } };
let board = null, active = false, timer = 0, tab = "vandaag", slot = "shirt", doll = null, dolling = null, shown = null;

/* The wallet ----------------------------------------------------------------------------------- */
function credits(value, quiet) {
  if (board) board.credits = value;
  if (!quiet) window.dispatchEvent(new CustomEvent("archive:credits", { detail: { credits: value, from: "kist" } }));
  const node = $("kist-credits"), from = shown ?? value, start = performance.now();
  shown = value;
  if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { node.textContent = amount(value); return; }
  const step = time => { if (shown !== value) return; const k = Math.min(1, (time - start) / 700); node.textContent = amount(Math.round(from + (value - from) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  node.classList.remove("is-hit"); void node.offsetWidth; node.classList.add("is-hit");
}
function take(data) { board = data; board.counts ||= Object.fromEntries(data.items.map(id => [id, 1])); setBoxes(data.boxes); define(data.own); }
window.addEventListener("archive:credits", ({ detail }) => { if (detail.from !== "kist") credits(detail.credits, true); });
async function load() {
  if (!app()?.getUser()) return;
  const data = await rpc("kist_board");
  if (data.error) { $("kist-status").textContent = t("Je credits konden niet worden geladen."); return; }
  $("kist-status").textContent = "";
  take(data); earned(false); credits(data.credits); paint();
}

/* Today ------------------------------------------------------------------------------------------ */
const WHY = { welkom: "Welkom", potje: "Tegenslag gespeeld", eindeloos: "Eindeloos gespeeld", voetbal: "Voetbal gespeeld", dag: "Dagelijkse beloning", box: "Box geopend", admin: "Van een admin", battle: "Inleg battle", "battle-terug": "Inleg terug", "battle-winst": "Battle gewonnen", "battle-houden": "Spullen uit battle gehouden", verkocht: "Verkocht", gekocht: "Gekocht in de shop", level: "Levelbeloning", rain: "Rain", "rain-tip": "In de rainpot gedaan", tip: "Getipt aan", "tip-in": "Tip gekregen van" };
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
    text.append(el("strong", "k-raw", entry.box ? boxName(entry.box) : `${t(WHY[entry.why] || entry.why)}${/^tip/.test(entry.why) ? ` ${entry.note || ""}` : ""}`), el("small", "k-raw", (!/^tip/.test(entry.why) && entry.note) || new Date(entry.at).toLocaleString(english() ? "en-GB" : "nl-NL", { weekday: "short", hour: "2-digit", minute: "2-digit" })));
    row.append(text, el("b", "k-raw", `${entry.amount < 0 ? "−" : "+"}${amount(Math.abs(entry.amount))}`));
    return row;
  }));
}
/* Levels: everything you stake counts ------------------------------------------------------------ */
const from = level => 100 * level * level;
function paintLevel() {
  const { level, wager, claimed } = board, open = level - claimed;
  $("level-now").textContent = level;
  $("level-bar").style.setProperty("--part", (wager - from(level)) / (from(level + 1) - from(level)));
  $("level-text").textContent = `${amount(wager)} / ${amount(from(level + 1))} ${t("ingezet")}`;
  $("level-claim").disabled = open < 1; $("level-label").textContent = open > 0 ? `${t("Pak level")} ${claimed + 1}` : `${t("Volgende beloning op level")} ${level + 1}`;
  $("level-left").textContent = open > 1 ? `${open} ${t("beloningen wachten")}` : "";
  $("level-road").replaceChildren(...Array.from({ length: 10 }, (_, i) => { const n = claimed + 1 + i, node = el("li", n <= level ? "is-open" : "", ""); node.append(el("b", "", n)); if (n % 5) node.append(el("small", "", `+${20 + 2 * n}`)); else { const art = el("i"); art.innerHTML = boxArt(n < 20 ? "level-1" : n < 50 ? "level-2" : "level-3"); node.append(art); node.classList.add("is-box"); } return node; }));
}
$("level-claim").addEventListener("click", async event => {
  event.currentTarget.disabled = true;
  const data = await rpc("kist_level");
  if (data.error) { note(data.error); return load(); }
  const got = $("level-got"); got.replaceChildren(el("b", "k-raw", `+${amount(data.sum)}`), ...(data.item ? [card(data.item)] : []));
  got.classList.remove("is-open"); void got.offsetWidth; got.classList.add("is-open");
  window.ArchiveSound?.play(data.item ? "win" : "point", { force: true });
  await load();
});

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
let sort = "alle";
const percent = part => `${(part * 100).toLocaleString(english() ? "en-GB" : "nl-NL", { maximumSignificantDigits: 2 })}%`;
function boxCard(box) {
  const look = looksOf(box.id), node = el("li", "k-box"), art = el("div", "k-art"), best = el("div", "k-best"), open = Object.assign(el("button", "ks-button", "Openen"), { type: "button" }), inside = contents(box, ITEMS);
  art.innerHTML = boxArt(box.id);
  best.append(...inside.slice(0, 4).map(([item, part]) => { const cell = el("div"), picture = image(item.id); cell.style.setProperty("--rare", RARITY[item.rarity].color); picture.title = nameOf(item.id); cell.append(picture, el("small", "k-raw", percent(part))); return cell; }));
  // The chance of getting something worth more than the box costs.
  const win = inside.reduce((sum, [item, part]) => sum + (item.value > box.price ? part : 0), 0);
  open.setAttribute("aria-label", `${t("Openen")}: ${boxName(box.id)}, ${box.price} credits`);
  open.addEventListener("click", () => {
    // Asking again after a lost connection must not pay twice.
    const ask = async count => { const args = { p_box: box.id, p_count: count, p_key: crypto.randomUUID() }, first = await rpc("kist_open", args); return first.error === "failed" ? rpc("kist_open", args) : first; };
    showBox(box, board.credits, ask, answer => { if (answer) credits(answer.credits); load(); });
  });
  node.append(art, el("h3", "k-raw", boxName(box.id)), box.maker ? el("p", "k-raw", `${t("van")} ${box.maker} · ${amount(box.opened || 0)}× ${t("geopend")}`) : el("p", "", look.about), best, el("p", "k-win k-raw", `${t("Winstkans")} ${percent(win)}`), el("b", "k-price k-raw", amount(box.price)), open);
  if (box.kind === "own" && (box.owner === app().getUser()?.id || app().isAdmin?.())) {
    const drop = Object.assign(el("button", "k-drop", "Weghalen"), { type: "button" });
    drop.addEventListener("click", async () => { if (!await window.ArchiveDialog.ask(`${t("Weghalen")}: ${boxName(box.id)}?`)) return; const data = await rpc("kist_box_drop", { p_box: box.id }); if (data.error) note(data.error); load(); });
    node.append(drop);
  }
  return node;
}
const SORTS = [["alle", "Alle"], ["goedkoop", "Tot 100"], ["midden", "100 tot 500"], ["duur", "500 tot 5.000"], ["miljoen", "Boven 5.000"], ["eigen", "Door spelers"]];
function paintBoxes() {
  $("box-sorts").replaceChildren(...SORTS.map(([key, name]) => press(key === "eigen" ? `${t(name)} (${board.own.length})` : name, sort === key, () => { sort = key; paintBoxes(); })));
  const fits = { alle: () => true, goedkoop: box => box.price <= 100, midden: box => box.price > 100 && box.price <= 500, duur: box => box.price > 500 && box.price <= 5000, miljoen: box => box.price > 5000 }[sort], list = sort === "eigen" ? board.own : board.boxes.filter(fits);
  $("kist-boxes").replaceChildren(...list.map(boxCard));
  $("box-none").classList.toggle("hidden", list.length > 0);
  paintHistory();
}
// Everything you opened lately, newest first.
async function paintHistory() {
  const data = await rpc("kist_history"), list = $("kist-history");
  if (data.error) return;
  $("kist-history-none").classList.toggle("hidden", data.length > 0);
  list.replaceChildren(...data.map(entry => {
    const row = el("li"), text = el("div"), got = el("div", "k-got");
    text.append(el("strong", "k-raw", entry.name || boxName(entry.box)), el("small", "k-raw", `${new Date(entry.at).toLocaleString(english() ? "en-GB" : "nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${amount(entry.paid)} credits`));
    got.append(...entry.got.filter(item => ITEM[item.id]).map(item => { const node = card(item.id); if (item.back) node.classList.add("is-twice"); node.lastChild.textContent = item.back ? `+${amount(item.back)}` : amount(ITEM[item.id].value); return node; }));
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
    node.append(...inner.childNodes); node.lastChild.textContent = board.counts[item.id] > 1 ? `${board.counts[item.id]}×` : rarityOf(item.id);
    node.setAttribute("aria-pressed", String(board.outfit[slot] === item.id));
    node.addEventListener("click", () => wear(item.id));
    return node;
  }));
  const worn = board.outfit[slot], spare = Object.entries(board.counts).filter(([id, n]) => n > 1 && ITEM[id]), worth = spare.reduce((sum, [id, n]) => sum + (n - 1) * ITEM[id].value, 0), one = $("sell-one"), rest = $("sell-spare");
  one.classList.toggle("hidden", !worn); if (worn) one.textContent = `${t("Verkoop")} ${nameOf(worn)} · +${amount(ITEM[worn].value)}`;
  one.onclick = () => sell({ [worn]: 1 }, ITEM[worn].value, `${t("Verkoop")} ${nameOf(worn)}`);
  rest.classList.toggle("hidden", !spare.length); rest.textContent = `${t("Verkoop alles wat dubbel is")} · +${amount(worth)}`;
  rest.onclick = () => sell(Object.fromEntries(spare.map(([id, n]) => [id, n - 1])), worth, t("Verkoop alles wat dubbel is"));
  $("kist-doll-box").classList.toggle("is-pong", pong);
  paintPong($("kist-pong"), board.outfit);
  paintDance();
  dress();
}
async function sell(items, worth, what) {
  if (worth >= 400 && !await window.ArchiveDialog.ask(`${what}? (+${amount(worth)})`)) return;
  const data = await rpc("kist_sell", { p_items: items, p_key: crypto.randomUUID() });
  if (data.error) note(data.error); else { window.ArchiveSound?.play("point", { force: true }); app().toast(`+${amount(data.got)} credits`); forget(app().getUser().id); }
  load();
}
async function dress(cheer) {
  if (tab !== "kleedkamer") return;
  dolling ||= createDoll($("kist-doll"), $("doll-says")).then(made => { doll = made; }, error => { dolling = null; console.warn("Pop:", error); $("kist-doll-note").textContent = "De pop kon niet worden geladen."; });
  await dolling;
  doll?.dress(board.outfit, cheer); doll?.follow(dance.now); paintTools(); paintDance();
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
// Play: he dances, and for you the rest of the site is silent until it stops.
$("dance-play").addEventListener("click", async () => {
  if (dance.playing()) { dance.stop(); return; }
  troubled(await dance.play());
});
const troubled = result => { if (result === "failed") app().toast("Het nummer kon niet worden afgespeeld."); else if (result === "none") app().toast("De muziekbibliotheek is nog niet geladen."); };
const plainText = text => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function paintSongs() {
  const words = plainText($("dance-search").value).split(" ").filter(Boolean), now = dance.current(), found = dance.songs().filter(song => { const name = plainText(song.title); return words.every(word => name.includes(word)); });
  $("dance-list").replaceChildren(...found.map(song => {
    const node = Object.assign(el("button", "k-raw", song.title), { type: "button" }); node.setAttribute("aria-pressed", String(song.path === now?.path));
    node.addEventListener("click", async () => { openSongs(false); $("dance-song").focus(); await dance.pick(song); if (!dance.playing()) troubled(await dance.play()); });
    return node;
  }));
  if (!found.length) $("dance-list").append(el("p", "", "Geen nummer gevonden."));
}
function openSongs(open) { $("dance-song").setAttribute("aria-expanded", String(open)); $("dance-songs").classList.toggle("hidden", !open); if (open) { $("dance-search").value = ""; paintSongs(); $("dance-search").focus(); } }
$("dance-song").addEventListener("click", () => openSongs($("dance-songs").classList.contains("hidden")));
$("dance-search").addEventListener("input", paintSongs);
$("dance-songs").addEventListener("keydown", event => { if (event.key === "Escape") { event.stopPropagation(); openSongs(false); $("dance-song").focus(); } });
$("dance-styles").append(...dance.STYLES.map(([id, title]) => {
  const node = Object.assign(el("button", "", title), { type: "button" }); node.dataset.dance = id;
  node.addEventListener("click", () => { dance.choose(id); if (!dance.playing()) $("dance-play").click(); });
  return node;
}));
function paintDance() {
  const on = dance.playing();
  $("dance-play").setAttribute("aria-pressed", String(on)); $("dance-play").textContent = dance.listening() ? "Zoekt de maat…" : on ? "■ Stop de muziek" : "▶ Laat hem dansen";
  $("dance-song-name").textContent = dance.current()?.title || "Kies een nummer";
  for (const node of $("dance-styles").children) { node.setAttribute("aria-pressed", String(node.dataset.dance === dance.chosen())); node.classList.toggle("hidden", !dance.allowed(node.dataset.dance)); }
}
dance.listen(paintDance);
// What is in your hand: nothing, a feather to tickle him with, or a sad little knife.
function paintTools() {
  const gory = !!doll?.gory(); if (!gory && doll?.holding() === "knife") doll.tool("");
  for (const node of $("doll-tools").children) { node.setAttribute("aria-pressed", String(node.dataset.tool === (doll?.holding() || ""))); if (node.dataset.tool === "knife") node.classList.toggle("hidden", !gory); }
  $("doll-hint").textContent = { feather: "Aai met de veer over je personage.", knife: "Houd ingedrukt en zaag. Hij is wel bot." }[doll?.holding()] || "";
}
$("doll-tools").addEventListener("click", event => { const node = event.target.closest("[data-tool]"); if (node && doll) { doll.tool(node.dataset.tool); paintTools(); } });

/* The shop: ten things on the shelf, the rest to order ------------------------------------------- */
let aisle = "etalage";
const priceOf = item => Math.ceil(item.value * (board.shelf.includes(item.id) ? 105 : 130) / 100);
function paintShop() {
  $("shop-aisles").replaceChildren(...[["etalage", "Etalage van vandaag"], ...Object.entries(SLOTS).map(([key, names]) => [key, names[english() ? 1 : 0]])].map(([key, name]) => press(name, aisle === key, () => { aisle = key; paintShop(); })));
  $("shop-hint").textContent = aisle === "etalage" ? "Elke nacht tien andere spullen, net boven hun waarde." : "Op bestelling: 30% boven de waarde.";
  $("shop-items").classList.toggle("is-shelf", aisle === "etalage");
  $("shop-items").replaceChildren(...ITEMS.filter(item => (aisle === "etalage" ? board.shelf.includes(item.id) : item.slot === aisle)).sort((a, b) => a.value - b.value).map(item => {
    const node = el("li", "k-ware"), price = priceOf(item), buy = Object.assign(el("button", "ks-button k-raw", amount(price)), { type: "button" }), inner = card(item.id);
    inner.lastChild.textContent = `${SLOTS[item.slot][english() ? 1 : 0]}${board.counts[item.id] ? ` · ${board.counts[item.id]}×` : ""}`;
    buy.disabled = price > board.credits; buy.setAttribute("aria-label", `${t("Koop")} ${nameOf(item.id)}, ${price} credits`);
    buy.addEventListener("click", async () => {
      if (price >= 1000 && !await window.ArchiveDialog.ask(`${t("Koop")} ${nameOf(item.id)}? (−${amount(price)})`)) return;
      buy.disabled = true;
      const data = await rpc("kist_buy", { p_item: item.id, p_key: crypto.randomUUID() });
      if (data.error) { note(data.error); return load(); }
      node.classList.add("is-sold"); window.ArchiveSound?.play("win", { force: true }); app().toast(`${nameOf(item.id)}: ${t("van jou")}.`); setTimeout(load, 700);
    });
    node.append(inner, buy);
    return node;
  }));
}

/* Making a box yourself ------------------------------------------------------------------------------ */
const COLORS = ["#e60012", "#ffb300", "#2a6fdb", "#2f9e44", "#c45cff", "#ff6fae", "#f6f3ec", "#3a3a3d"];
let draft = { name: "", color: COLORS[0], parts: [], ...reads().draft }, shelf = "mascotte";
const draftSum = () => Math.round(draft.parts.reduce((sum, [, part]) => sum + part, 0) * 1000);
function drafted(next) { draft = { ...draft, ...next }; keep({ draft }); paintMaker(); }
function paintMaker() {
  if (!board || $("box-maker").classList.contains("hidden")) return;
  const sum = draftSum(), worth = draft.parts.reduce((n, [id, part]) => n + ITEM[id].value * part / 100, 0), price = Math.max(1, Math.ceil(worth / .95));
  define([{ id: "draft", name: draft.name || "?", color: draft.color, odds: [] }]);
  $("maker-art").innerHTML = boxArt("draft"); $("maker-price").textContent = amount(price);
  $("maker-sum").textContent = `${(sum / 1000).toLocaleString(english() ? "en-GB" : "nl-NL")}%`; $("maker-sum").classList.toggle("is-off", sum !== 100000);
  $("maker-colors").replaceChildren(...COLORS.map(color => { const node = Object.assign(el("button", "k-color"), { type: "button" }); node.style.background = color; node.setAttribute("aria-label", color); node.setAttribute("aria-pressed", String(draft.color === color)); node.addEventListener("click", () => drafted({ color })); return node; }));
  $("maker-slots").replaceChildren(...Object.entries(SLOTS).map(([key, names]) => press(names[english() ? 1 : 0], shelf === key, () => { shelf = key; paintMaker(); })));
  const used = new Set(draft.parts.map(([id]) => id));
  $("maker-items").replaceChildren(...ITEMS.filter(item => item.slot === shelf).sort((a, b) => a.value - b.value).map(item => { const inner = card(item.id), node = Object.assign(el("button", inner.className), { type: "button" }); node.style.cssText = inner.style.cssText; node.dataset.rarity = item.rarity; node.append(...inner.childNodes); node.setAttribute("aria-pressed", String(used.has(item.id))); node.disabled = !used.has(item.id) && used.size >= 24; node.addEventListener("click", () => drafted({ parts: used.has(item.id) ? draft.parts.filter(([id]) => id !== item.id) : [...draft.parts, [item.id, Math.max(.001, (100000 - sum) / 1000)]] })); return node; }));
  $("maker-parts").replaceChildren(...draft.parts.map(([id, part], i) => {
    const row = el("li"), field = Object.assign(el("input"), { type: "number", min: .001, max: 100, step: "any", value: part }), off = Object.assign(el("button", "k-drop", "×"), { type: "button" });
    field.setAttribute("aria-label", `${t("Kans op")} ${nameOf(id)}`); off.setAttribute("aria-label", `${t("Weghalen")}: ${nameOf(id)}`);
    field.addEventListener("change", () => drafted({ parts: draft.parts.map((old, k) => (k === i ? [id, Math.min(100, Math.max(.001, Math.round((Number(field.value) || 0) * 1000) / 1000))] : old)) }));
    off.addEventListener("click", () => drafted({ parts: draft.parts.filter((_, k) => k !== i) }));
    row.style.setProperty("--rare", RARITY[ITEM[id].rarity].color); row.append(image(id), el("strong", "k-raw", nameOf(id)), el("small", "k-raw", amount(ITEM[id].value)), field, el("span", "", "%"), off);
    return row;
  }));
  $("maker-save").disabled = sum !== 100000 || draft.parts.length < 2 || draft.name.trim().length < 2;
  $("maker-why").textContent = draft.parts.length < 2 ? "Kies minstens twee spullen." : sum !== 100000 ? "De kansen moeten samen 100% zijn." : draft.name.trim().length < 2 ? "Geef je box een naam." : "";
}
$("maker-open").addEventListener("click", () => { const box = $("box-maker"), shut = box.classList.toggle("hidden"); $("maker-open").setAttribute("aria-expanded", String(!shut)); if (!shut) { $("maker-name").value = draft.name; paintMaker(); box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } });
$("maker-name").addEventListener("input", event => { draft.name = event.target.value; keep({ draft }); $("maker-save").disabled = draftSum() !== 100000 || draft.parts.length < 2 || draft.name.trim().length < 2; });
$("maker-name").addEventListener("change", paintMaker);
// Cheap things often, dear things rarely: a chance that fits the value.
$("maker-spread").addEventListener("click", () => {
  if (draft.parts.length < 2) return;
  const weights = draft.parts.map(([id]) => 1 / ITEM[id].value ** .9), all = weights.reduce((a, b) => a + b), parts = weights.map(w => Math.max(1, Math.round(w / all * 100000))), top = parts.indexOf(Math.max(...parts));
  parts[top] += 100000 - parts.reduce((a, b) => a + b);
  drafted({ parts: draft.parts.map(([id], i) => [id, parts[i] / 1000]) });
});
$("maker-save").addEventListener("click", async event => {
  event.currentTarget.disabled = true;
  const data = await rpc("kist_box_make", { p_name: draft.name, p_color: draft.color, p_items: draft.parts.map(([id]) => id), p_weights: draft.parts.map(([, part]) => Math.round(part * 1000)) });
  if (data.error) { note(data.error); return paintMaker(); }
  draft = { name: "", color: COLORS[0], parts: [] }; keep({ draft }); $("maker-name").value = ""; $("maker-open").click(); sort = "eigen"; window.ArchiveSound?.play("win", { force: true });
  await load();
});

/* Battles -------------------------------------------------------------------------------------------------- */
const FORMATS = [[2, 1], [3, 1], [4, 1], [2, 2]];
const TWISTS = [["crazy", "Crazy", "De laagste wint."], ["terminal", "Terminal", "Alleen de laatste box telt."], ["group", "Groep", "Alles wordt eerlijk gedeeld."]];
const ENDS = [["none", "Gewoon", "Geen extra einde."], ["coinflip", "Muntje", "Kop of munt tussen de beste twee."], ["jackpot", "Jackpot", "Een rad beslist. Jouw deel van de waarde is jouw kans."], ["reaper", "Reaper", "In de laatste rondes valt telkens de slechtste af."]];
const PRESETS = [["Crazy JP", { format: 1, modes: { crazy: true, finale: "jackpot" }, boxes: ["kleedhok", "bananendoos", "kleedhok", "var-kluis"] }], ["2 vs 2 Terminal", { format: 3, modes: { terminal: true, finale: "none" }, boxes: ["bananendoos", "bananendoos", "drukkerij", "var-kluis"] }],
  ["Laatste man", { format: 2, modes: { finale: "reaper" }, boxes: ["bananendoos", "kleedhok", "kleedhok", "drukkerij", "kleedhok"] }]];
const MOST = 48;
let plan = { boxes: [], format: 0, modes: { finale: "none" }, secret: false, loan: 0, ...reads().plan };
setLoan(plan.loan);
const press = (text, on, work, small) => { const node = Object.assign(el("button", "k-pick", ""), { type: "button" }); node.append(el("strong", "k-raw", t(text)), ...(small ? [el("small", "", small)] : [])); node.setAttribute("aria-pressed", String(on)); node.addEventListener("click", work); return node; };
function change(next) { plan = { ...plan, ...next }; setLoan(plan.loan); keep({ plan }); paintPlan(); }
function paintPlan() {
  const every = [...board.boxes, ...board.own], price = Object.fromEntries(every.map(box => [box.id, box.price])), [sides] = FORMATS[plan.format] || FORMATS[0], { modes } = plan;
  plan.boxes = plan.boxes.filter(id => price[id]);
  const full = plan.boxes.reduce((sum, id) => sum + price[id], 0), cost = partOf(full, plan.loan);
  $("battle-pick").replaceChildren(...every.map(box => {
    const node = Object.assign(el("button", "k-add"), { type: "button" }); node.innerHTML = boxArt(box.id);
    node.append(el("strong", "k-raw", boxName(box.id)), el("small", "k-raw", amount(box.price)));
    node.disabled = plan.boxes.length >= MOST;
    node.addEventListener("click", () => { window.ArchiveSound?.play("pick"); change({ boxes: [...plan.boxes, box.id] }); });
    return node;
  }));
  // The same box a few times in a row is one ticket with a number.
  const runs = []; plan.boxes.forEach((id, i) => (runs.at(-1)?.id === id ? runs.at(-1).n += 1 : runs.push({ id, n: 1, at: i })));
  const put = (run, n) => change({ boxes: [...plan.boxes.slice(0, run.at), ...Array(Math.max(0, Math.min(n, MOST - plan.boxes.length + run.n))).fill(run.id), ...plan.boxes.slice(run.at + run.n)] });
  $("battle-chosen").replaceChildren(...(runs.length ? runs.map(run => {
    const node = el("div", "k-chip"), art = el("i"), name = boxName(run.id), key = (text, label, n) => { const node_ = Object.assign(el("button", "k-raw", text), { type: "button" }); node_.setAttribute("aria-label", `${label}: ${name}`); node_.addEventListener("click", () => put(run, n)); return node_; };
    art.innerHTML = boxArt(run.id); node.title = name; node.append(key("−", t("Een minder"), run.n - 1), art, el("b", "k-raw", `${run.n}×`), key("+", t("Een meer"), run.n + 1), key("+5", t("Vijf meer"), run.n + 5)); return node;
  }) : [el("p", "", "Kies hierboven 1 tot 48 boxen. Elke box is een ronde.")]));
  $("battle-count").textContent = `${plan.boxes.length} / ${MOST}`; $("battle-clear").disabled = !plan.boxes.length;
  $("battle-loan").value = plan.loan; $("battle-loan-text").textContent = plan.loan ? `${plan.loan}% ${t("geleend")}: ${t("je betaalt")} ${amount(cost)} ${t("in plaats van")} ${amount(full)}. ${t("Van elke winst krijg je")} ${100 - plan.loan}%.` : t("Niets geleend. Je betaalt alles en houdt alles.");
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
    join.addEventListener("click", event => enter(event.currentTarget, { p_battle: b.id, p_loan: plan.loan }));
    row.append(face, text, el("b", "k-raw", amount(partOf(b.price, plan.loan))), join);
    return row;
  }));
  $("battle-none").classList.toggle("hidden", !!board.battles.length);
  $("battle-live").replaceChildren(...board.live.map(b => {
    const row = el("li"), text = el("div"), faces = el("div", "k-faces"), watch = Object.assign(el("button", "secondary", "Kijken"), { type: "button" }), busy = b.now - b.started < 6000 + b.boxes.length * 3000;
    faces.append(...b.users.map(user => Object.assign(el("img"), { src: user ? b.people[user]?.face || "./assets/icons/profiel.svg" : "./assets/art/bot.svg", alt: "" })));
    text.append(el("strong", "k-raw", b.users.map(user => b.people[user]?.name || "Bot").join(" · ")), el("small", "k-raw", `${formatOf(b)} · ${modeNames(b.modes)} · ${b.boxes.length} ${t(b.boxes.length === 1 ? "box" : "boxen")} · ${amount(b.price)}`));
    watch.addEventListener("click", () => watchBattle(b.id, busy));
    row.append(faces, text, ...(busy ? [el("em", "k-live k-raw", "LIVE")] : []), watch);
    return row;
  }));
  $("battle-live-none").classList.toggle("hidden", !!board.live.length);
  $("battle-past").replaceChildren(...board.past.map(b => {
    const row = el("li", b.pay > 0 ? "is-in" : "is-out"), text = el("div"), watch = Object.assign(el("button", "secondary", "Terugkijken"), { type: "button" });
    text.append(el("strong", "k-raw", formatOf(b)), el("small", "k-raw", modeNames(b.modes)));
    watch.addEventListener("click", () => watchBattle(b.id));
    row.append(text, el("b", "k-raw", `${b.pay - b.price < 0 ? "−" : "+"}${amount(Math.abs(b.pay - b.price))}`), watch);
    return row;
  }));
}
// live: from where everybody is now. Otherwise from the start.
export async function watchBattle(id, live) { const data = await rpc("kist_battle_get", { p_battle: id }); if (data.error) note("not_found"); else showBattle(live ? data : { ...data, now: data.started }); }
window.addEventListener("archive:battle-watch", ({ detail }) => watchBattle(detail.id, detail.live));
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
  const data = await rpc("kist_battle_make", { p_boxes: settings.boxes, p_sides, p_size, p_modes: settings.modes, p_private: !!settings.secret, p_loan: plan.loan });
  if (data.error) { note(data.error); load(); return; }
  const full = bots ? await rpc("kist_battle_bots", { p_battle: data.id }) : data;
  showBattle(full.error ? data : full); load();
}
for (const [id, bots] of [["battle-open", false], ["battle-bots", true]]) $(id).addEventListener("click", async event => { const node = event.currentTarget; node.disabled = true; await make({ ...plan, format: FORMATS[plan.format] }, bots); if (board) paintPlan(); });
window.addEventListener("archive:kist-again", ({ detail: b }) => make({ boxes: b.boxes, format: [b.sides, b.size], modes: b.modes, secret: b.private }, b.bots.some(Boolean)));
$("battle-loan").addEventListener("input", event => change({ loan: Number(event.target.value) }));
$("battle-loan").addEventListener("change", () => paintBattles());
$("battle-clear").addEventListener("click", () => change({ boxes: [] }));
$("battle-resume").addEventListener("click", event => enter(event.currentTarget, { p_battle: board.mine }));
$("battle-join").addEventListener("submit", async event => { event.preventDefault(); if (await enter(event.target.querySelector("button"), { p_code: $("battle-code").value, p_loan: plan.loan })) $("battle-code").value = ""; });

/* The page ---------------------------------------------------------------------------------------------------- */
function paint() {
  if (!board) return;
  $("kist-alert").classList.toggle("hidden", !board.daily && board.level <= board.claimed);
  if (tab === "vandaag") { paintToday(); paintLevel(); } else if (tab === "boxen") { paintBoxes(); paintMaker(); } else if (tab === "shop") paintShop(); else if (tab === "kleedkamer") paintCloset(); else { paintPlan(); paintBattles(); }
}
function show(next, move) {
  tab = next;
  document.querySelectorAll("#kist-tabs [role=tab]").forEach(node => { const on = node.dataset.kist === tab; node.setAttribute("aria-selected", String(on)); node.tabIndex = on ? 0 : -1; if (on && move) node.focus(); });
  document.querySelectorAll("#rewards-view [role=tabpanel]").forEach(node => node.classList.toggle("hidden", node.id !== `kist-${tab}`));
  if (tab !== "kleedkamer") { doll?.run(false); dance.stop(); }
  paint();
}
$("kist-tabs").addEventListener("click", event => { const node = event.target.closest("[data-kist]"); if (node) show(node.dataset.kist); });
$("kist-tabs").addEventListener("keydown", event => {
  const all = [...document.querySelectorAll("#kist-tabs [role=tab]")], way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (way) { event.preventDefault(); show(all[(all.findIndex(node => node.dataset.kist === tab) + way + all.length) % all.length].dataset.kist, true); }
});
function start() { if (active) return; active = true; load(); timer = setInterval(() => { if (!document.hidden && !isOpen() && (tab === "battles" || tab === "vandaag")) load(); }, 8000); }
function stop() { active = false; clearInterval(timer); doll?.run(false); dance.stop(); }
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
  take(data); shown = data.credits; $("kist-credits").textContent = amount(shown);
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
