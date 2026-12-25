// Rain, tips and levels: the part of the credits that lives in the chat. This also listens to
// the line "huis" for the whole site and passes what it hears on as archive:huis.
import { el, amount } from "../kist/show.js?v=editie-26";

const $ = id => document.getElementById(id);
const app = () => window.ArchiveApp;
const t = text => window.ArchiveI18n?.say?.(text) ?? text;
const rpc = async (name, args) => { const { data, error } = await app().supabase.rpc(name, args); if (error) console.warn(name, error); return error || !data ? { error: "failed" } : data; };
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const sound = name => window.ArchiveSound?.play(name, { force: true });
const PROBLEMS = { poor: "Niet genoeg credits.", invalid: "Vul een heel getal in.", too_late: "De rain is al voorbij.", too_many: "Te vaak geprobeerd. Volgende rain weer.", failed: "De verbinding hapert. Probeer het nog eens." };
const problem = code => app().toast(t(PROBLEMS[code] || PROBLEMS.failed));
const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#050505" d="M12 0 21 4 24 12 20 21 12 24 3 20 0 12 4 3Z"/><path fill="#ffb300" d="M12 3 19 6 21 12 18 19 12 21 5 18 3 12 6 5Z"/><path fill="#050505" d="M15 7 9 8 8 12 9 16 15 17V14L11 13.500V10.500L15 10Z"/></svg>';
const CLOUD = '<svg viewBox="0 0 64 48" aria-hidden="true"><path fill="#fff" d="M8 30 4 20 14 10 24 11 32 2 46 4 50 14 61 18 60 30Z"/><path fill="#050505" d="M11 27 8 20 16 13 26 15 33 6 43 8 47 17 57 21 56 27Z"/><g class="drops" fill="#ffb300"><path d="M14 33 19 32 17 40Z"/><path d="M28 35 33 34 31 44Z"/><path d="M43 33 48 32 46 41Z"/></g></svg>';
let rain = null, offset = 0, timer = 0, ticker = 0, channel = null, levels = {}, raining = false;

/* The pot -------------------------------------------------------------------------------------- */
const bars = [...document.querySelectorAll(".rain-bar")].map(node => {
  node.innerHTML = `<i class="rain-cloud">${CLOUD}</i><p><strong class="k-raw"></strong><span class="k-raw"></span></p>`;
  const join = Object.assign(el("button", "rain-join", "Doe mee"), { type: "button" }), tip = Object.assign(el("button", "rain-tip", "Tip de pot"), { type: "button" });
  join.addEventListener("click", enter); tip.addEventListener("click", fill); node.append(join, tip);
  return { node, sum: node.querySelector("strong"), text: node.querySelector("span"), join };
});
const now = () => Date.now() + offset;
function clock(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function paint() {
  if (!rain) return;
  const time = now(), on = time >= rain.starts && time < rain.ends;
  if (on && !raining) { app().toast(`${t("Het regent!")} ${amount(rain.pot)} credits. ${t("Doe mee in de chat.")}`); sound("coin"); }
  raining = on; document.documentElement.classList.toggle("is-raining", on);
  for (const { node, sum, text, join } of bars) {
    node.classList.remove("hidden"); node.classList.toggle("is-on", on); node.classList.toggle("is-in", rain.joined);
    const pot = `${t("Rain")} ${amount(rain.pot)}`; if (sum.textContent !== pot) sum.textContent = pot;
    text.textContent = on ? `${rain.people} ${t(rain.people === 1 ? "speler" : "spelers")} · ${t("nog")} ${clock(rain.ends - time)}` : `${t("over")} ${clock(rain.starts - time)}`;
    join.classList.toggle("hidden", !on); join.disabled = rain.joined; join.textContent = t(rain.joined ? "Je doet mee" : "Doe mee");
  }
}
function take(data) {
  if (data.error) return;
  rain = data; offset = data.now - Date.now(); paint(); plan();
}
async function load() { if (app()?.getUser()) take(await rpc("huis_rain")); }
function plan() {
  clearTimeout(timer);
  // A little spread, so not everybody asks in the same instant.
  const time = now(), next = time < rain.starts ? rain.starts - time : rain.ends - time + Math.random() * 1200;
  timer = setTimeout(load, Math.max(1500, Math.min(next + 80, 600000)));
}
// Before you join: read four crooked characters, or do a sum. The database asks and checks; what
// comes here are only the pen strokes.
let quiz = null;
async function enter() {
  if (quiz) return;
  const dialog = quiz = el("dialog", "ask rain-quiz"), form = el("form"), title = el("p", "ask-text", "Bewijs dat je geen robot bent"), said = el("p", "rain-why"), sheet = el("div", "rain-sheet k-raw"), row = el("span", "ask-actions"), more = el("p", "rain-more");
  const field = Object.assign(el("input"), { type: "text", maxLength: 6, autocomplete: "off", spellcheck: false }), yes = Object.assign(el("button", "primary", "Doe mee"), { type: "submit" });
  const no = Object.assign(el("button", "secondary", "Annuleren"), { type: "button" }), fresh = Object.assign(el("button", "rain-other", "Andere tekens"), { type: "button" }), other = Object.assign(el("button", "rain-other"), { type: "button" });
  let sum = false, busy = false;
  title.id = "rain-quiz-title"; said.id = "rain-quiz-why"; said.setAttribute("role", "status"); dialog.setAttribute("aria-labelledby", title.id); field.setAttribute("aria-describedby", said.id);
  const done = data => { dialog.close(); if (data) { sound("coin"); take(data); } };
  async function ask(text = "") {
    busy = yes.disabled = true; sheet.classList.add("is-busy");
    const data = await rpc("huis_rain_ask", { p_sum: sum });
    busy = yes.disabled = false; sheet.classList.remove("is-busy"); if (!dialog.open) return;
    if (data.error) { done(); return problem(data.error); }
    if (data.joined) return done(data);
    if (data.sum) sheet.replaceChildren(el("b", "", `${data.sum} = ?`));
    else { sheet.innerHTML = '<svg viewBox="0 0 160 64" role="img" fill="none" stroke-linecap="round" stroke-linejoin="round"></svg>'; const art = sheet.firstChild; art.setAttribute("aria-label", t("Vier scheve tekens. Kun je ze niet lezen, kies dan een som."));
      for (const [ink, wide] of [["#fff", 7.5], ["#050505", 3.6]]) for (const line of data.lines) { const path = document.createElementNS("http://www.w3.org/2000/svg", "path"); path.setAttribute("d", `M${line.map(([x, y]) => `${Number(x)} ${Number(y)}`).join("L")}`); path.setAttribute("stroke", ink); path.setAttribute("stroke-width", wide); art.append(path); } }
    said.textContent = t(text || (sum ? "Hoeveel is dit?" : "Typ de vier tekens over.")); other.textContent = t(sum ? "Liever tekens" : "Liever een som"); fresh.classList.toggle("hidden", sum);
    field.inputMode = sum ? "numeric" : "text"; field.setAttribute("aria-label", t(sum ? "Uitkomst" : "Vier tekens")); field.value = ""; field.focus();
  }
  form.addEventListener("submit", async event => {
    event.preventDefault(); if (busy) return; if (!field.value.trim()) return field.focus();
    busy = yes.disabled = true; const data = await rpc("huis_rain_join", { p_answer: field.value }); busy = yes.disabled = false;
    if (!data.error) return done(data);
    if (data.error === "wrong" || data.error === "ask") { sound("miss"); return ask("Fout. Probeer deze."); }
    done(); problem(data.error);
  });
  fresh.addEventListener("click", () => { if (!busy) ask(); }); other.addEventListener("click", () => { if (!busy) { sum = !sum; ask(); } }); no.addEventListener("click", () => done());
  dialog.addEventListener("close", () => { dialog.remove(); quiz = null; });
  more.append(fresh, other); row.append(yes, no); form.append(title, sheet, said, field, more, row); dialog.append(form); document.body.append(dialog); dialog.showModal(); ask();
}
async function ask(text, value) {
  const answer = await window.ArchiveDialog.ask(text, { value: String(value), yes: "Tip" });
  if (answer == null) return 0;
  const sum = Number(String(answer).replace(/[.\s]/g, ""));
  if (!Number.isInteger(sum) || sum < 1 || sum > 1000000) { problem("invalid"); return 0; }
  return sum;
}
async function fill() {
  const sum = await ask(t("Hoeveel credits doe je in de rainpot?"), 50); if (!sum) return;
  const data = await rpc("huis_rain_tip", { p_amount: sum, p_key: crypto.randomUUID() });
  if (data.error) return problem(data.error);
  take(data); spend(data.credits); sound("coin"); shower();
}
const spend = credits => window.dispatchEvent(new CustomEvent("archive:credits", { detail: { credits, from: "rain" } }));
// Coins fall through the chat.
function shower() {
  if (calm.matches) return;
  const box = document.querySelector(".chat-panel"); if (!box?.offsetWidth) return;
  const layer = el("div", "rain-shower"); layer.setAttribute("aria-hidden", "true"); box.append(layer);
  for (let i = 0; i < 26; i += 1) { const coin = el("i"); coin.innerHTML = COIN; coin.style.left = `${Math.random() * 96}%`; coin.style.setProperty("--w", `${14 + Math.random() * 20}px`); coin.style.animationDelay = `${Math.random() * .9}s`; coin.style.setProperty("--r", `${Math.random() * 900 - 450}deg`); layer.append(coin); }
  setTimeout(() => layer.remove(), 2600);
}
// For admins: /rain, or /rain 500 to put something extra in.
window.ArchiveRain = {
  async call(rest) {
    const extra = rest ? Number(rest.replace(/[.\s]/g, "")) : 0;
    if (!Number.isInteger(extra) || extra < 0 || extra > 100000) return app().toast(t("Typ /rain of /rain met een getal tot 100.000."));
    const data = await rpc("huis_rain_call", { p_amount: extra });
    if (data.error) return problem(data.error);
    take(data);
  }
};

/* In the chat ------------------------------------------------------------------------------------- */
function note(...parts) {
  const box = $("chat-messages"), low = box.scrollHeight - box.scrollTop - box.clientHeight < 120, row = el("p", "chat-house k-raw"), icon = el("i"); icon.innerHTML = COIN;
  row.append(icon, ...parts.map(part => (Array.isArray(part) ? el("b", "", part[0]) : document.createTextNode(part)))); box.append(row);
  while (box.querySelectorAll(".chat-house").length > 12) box.querySelector(".chat-house").remove();
  if (low) box.scrollTop = box.scrollHeight;
}
function dress(wrap) {
  const id = wrap.dataset.userId, name = wrap.querySelector(".chat-profile-link"); if (!id || !name || wrap.querySelector(".chat-coin")) return;
  const level = el("i", "hg-level k-raw"); level.dataset.of = id; rank(level); name.after(level);
  if (id === app()?.getUser()?.id) return;
  const coin = Object.assign(el("button", "chat-coin"), { type: "button", title: "Tip credits" }); coin.innerHTML = COIN; coin.setAttribute("aria-label", "Tip credits");
  coin.addEventListener("click", async () => {
    const who = name.textContent, sum = await ask(`${t("Hoeveel credits geef je aan")} ${who}?`, 25); if (!sum) return;
    const data = await rpc("huis_tip", { p_to: id, p_amount: sum, p_key: crypto.randomUUID() });
    if (data.error) return problem(data.error);
    spend(data.credits); sound("coin"); app().toast(`${amount(sum)} credits ${t("naar")} ${data.name}`);
  });
  level.after(coin);
}
function rank(node) { const level = levels[node.dataset.of] || 0; node.textContent = level; node.title = `Level ${level}`; node.dataset.rank = Math.min(5, Math.floor(level / 10)); node.classList.toggle("hidden", !level); }
window.addEventListener("archive:chat-message", ({ detail }) => dress(detail));
async function readLevels() { const data = await rpc("huis_levels"); if (data.error) return; levels = data; document.querySelectorAll(".hg-level[data-of]").forEach(rank); }

/* The line ------------------------------------------------------------------------------------------- */
function heard(event, payload) {
  window.dispatchEvent(new CustomEvent("archive:huis", { detail: { event, payload } }));
  const me = app()?.getUser()?.id;
  if (event === "bet" && payload.level != null && levels[payload.user] !== payload.level) { levels[payload.user] = payload.level; document.querySelectorAll(`.hg-level[data-of="${CSS.escape(payload.user)}"]`).forEach(rank); }
  if (event === "tip") {
    note([payload.by], ` ${t("geeft")} `, [payload.name], ` ${amount(payload.amount)} credits`);
    if (payload.to === me) { app().toast(`${payload.by} ${t("geeft je")} ${amount(payload.amount)} credits`); sound("win"); shower(); window.dispatchEvent(new Event("archive:kist-changed")); }
  }
  if (event === "rain") {
    if (payload.tip) note([payload.name], ` ${t("doet")} ${amount(payload.tip)} ${t("in de rainpot")}`);
    if (payload.called) note([payload.name], ` ${t("laat het regenen!")}`);
    if (payload.dry) note(`${t("Niemand deed mee aan de rain.")} ${amount(payload.dry)} credits ${t("weggespoeld.")}`);
    if (payload.shared) {
      note(`Rain: ${amount(payload.shared)} credits. `, ...payload.people.slice(0, 8).flatMap((one, i) => [i ? ", " : "", [one.name], ` +${amount(one.got)}`]), payload.people.length > 8 ? ` ${t("en")} ${payload.people.length - 8} ${t("anderen")}` : "");
      const mine = payload.people.find(one => one.user === me); shower();
      if (mine) { app().toast(`Rain: +${amount(mine.got)} credits`); sound("win"); window.dispatchEvent(new Event("archive:kist-changed")); }
    }
    load();
  }
}
function start() {
  if (channel || !app()?.getUser()) return;
  channel = app().supabase.channel("huis", { config: { private: true } });
  for (const event of ["bet", "round", "rain", "tip"]) channel.on("broadcast", { event }, ({ payload }) => heard(event, payload));
  channel.subscribe();
  load(); readLevels(); ticker = setInterval(paint, 1000);
  document.querySelectorAll(".chat-message").forEach(dress);
}
function stop() { clearTimeout(timer); clearInterval(ticker); if (channel) app().supabase.removeChannel(channel); channel = null; rain = null; quiz?.close(); levels = {}; raining = false; document.documentElement.classList.remove("is-raining"); bars.forEach(({ node }) => node.classList.add("hidden")); }
window.addEventListener("archive:ready", start);
window.addEventListener("archive:session-ended", stop);
document.addEventListener("visibilitychange", () => { if (!document.hidden && channel) load(); });
if (app()?.getUser()) setTimeout(start, 0);
