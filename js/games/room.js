// The room before a game: who sits where, and by which rules. Also knows how players and
// bots look, so every screen shows them the same way.
import { GEM } from "./gem.js?v=editie-24";

const $ = id => document.getElementById(id);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const app = () => window.ArchiveApp;

/* Faces ------------------------------------------------------------------------- */
const people = new Map();
const waiting = new Map();    // who wants to hear when a profile has arrived
const BOT_NAMES = ["Inkt", "Snipper", "Stempel", "Rol"];
const BOT_LEVELS = ["", "Bot: makkelijk", "Bot: normaal", "Bot: moeilijk", "Bot: meester", "GEM (Gemini)"];
// Known people at once, unknown ones after "changed" was called.
export function who(place, changed) {
  if (place.bot === GEM) return { name: place.seat % 2 ? "GEM" : "GEM II", face: "./assets/art/gem.svg" };
  if (place.bot) return { name: BOT_NAMES[place.seat - 1], face: "./assets/art/bot.svg" };
  if (!place.user) return { name: "", face: "./assets/icons/profiel.svg" };
  if (!people.get(place.user) && changed) waiting.set(place.user, (waiting.get(place.user) || new Set()).add(changed));
  if (!people.has(place.user)) {
    people.set(place.user, null);
    app().supabase.from("profiles").select("id,username,avatar_url,avatar_position").eq("id", place.user).maybeSingle()
      .then(({ data }) => { if (!data) { people.delete(place.user); return; }
        people.set(place.user, data);
        const calls = waiting.get(place.user) || [];
        waiting.delete(place.user);
        calls.forEach(call => call());
      }, () => people.delete(place.user));
  }
  const person = people.get(place.user);
  return { name: person?.username || "…", face: person?.avatar_url || "./assets/icons/profiel.svg", position: person?.avatar_position };
}
export function portrait({ face, position }) {
  const image = Object.assign(document.createElement("img"), { src: face, alt: "" });
  image.style.objectPosition = position || "50% 50%";
  return image;
}

/* Rules ---------------------------------------------------------------------------- */
const RULES = [
  { key: "size", label: "Spelers", options: [[1, "1 tegen 1"], [2, "2 tegen 2"]] },
  { key: "points", label: "Punten", options: [3, 5, 7, 11, 15].map(value => [value, String(value)]) },
  { key: "pace", label: "Tempo", options: [[1, "Rustig"], [2, "Normaal"], [3, "Snel"], [4, "Razend"]] },
  { key: "growth", label: "Sneller per slag", options: [[0, "Nee"], [1, "Beetje"], [2, "Veel"]] },
  { key: "plate", label: "Plaat", options: [[1, "Klein"], [2, "Normaal"], [3, "Groot"]] },
  { key: "charge", label: "Tegenslag na", options: [[0, "Uit"], [2, "2×"], [4, "4×"], [6, "6×"]] },
  { key: "split", label: "Samen spelen", options: [["turn", "Om de beurt"], ["half", "Elk een helft"]] },
  { key: "extra", label: "Extra", many: true, options: [["cards", "Sabotage"], ["fog", "Mist"], ["shrink", "Krimpende plaat"]] }
];
export const STANDARD = { points: 7, pace: 2, growth: 1, plate: 2, charge: 4, split: "turn", cards: true, fog: false, shrink: false };
const PRESETS = [
  ["Standaard", {}],
  ["Rustig aan", { points: 5, pace: 1, growth: 0, plate: 3 }],
  ["Chaos", { points: 11, pace: 3, growth: 2, plate: 1, charge: 2, fog: true, shrink: true }]
];
const SAVED = "ha-room";
export function savedRoom() {
  try { const saved = JSON.parse(localStorage.getItem(SAVED)); return { size: saved.size === 2 ? 2 : 1, rules: { ...STANDARD, ...saved.rules } }; }
  catch { return { size: 1, rules: { ...STANDARD } }; }
}
const remember = (size, rules) => { try { localStorage.setItem(SAVED, JSON.stringify({ size, rules })); } catch { /* private window */ } };

/* The screen --------------------------------------------------------------------------- */
export function createRoom({ party, note }) {
  const form = $("rm-rules");
  let view = null, drawn = "";
  const run = promise => promise.then(data => { if (data?.error === "too_many_players") note("Er zitten te veel mensen in de kamer voor 1 tegen 1."); }, () => note("Geen verbinding. Probeer het opnieuw."));

  function build() {
    const presets = el("div", "rm-presets");
    PRESETS.forEach(([name, rules]) => {
      const button = Object.assign(el("button", "rm-preset", name), { type: "button" });
      button.addEventListener("click", () => send({ ...STANDARD, ...rules, split: view.rules.split }));
      presets.append(button);
    });
    form.replaceChildren(presets, ...RULES.map(rule => {
      const set = el("fieldset", "rm-rule");
      set.dataset.rule = rule.key;
      const choices = el("div", "rm-choices");
      rule.options.forEach(([value, text]) => {
        const label = el("label");
        const input = Object.assign(document.createElement("input"), { type: rule.many ? "checkbox" : "radio", name: `rm-${rule.key}`, value });
        label.append(input, el("span", "", text));
        choices.append(label);
      });
      set.append(el("legend", "", rule.label), choices);
      return set;
    }));
  }
  const picked = key => form.querySelector(`[name="rm-${key}"]:checked`)?.value;
  function read() {
    const on = value => !!form.querySelector(`[name="rm-extra"][value="${value}"]`)?.checked;
    return { points: Number(picked("points")), pace: Number(picked("pace")), growth: Number(picked("growth")), plate: Number(picked("plate")), charge: Number(picked("charge")), split: picked("split"), cards: on("cards"), fog: on("fog"), shrink: on("shrink") };
  }
  function send(rules, open = view.open) {
    const size = Number(picked("size")) || view.size;
    remember(size, rules);
    run(party().setup(size, rules, open).then(data => { if (data?.error) paint(party().view()); return data; }));
  }
  build();
  form.onchange = () => send(read());
  $("rm-open").onchange = event => send(view.rules, event.target.checked);
  $("rm-start").onclick = event => { const button = event.currentTarget; button.disabled = true; run(party().begin()).finally(() => { button.disabled = !view.host; }); };

  const redraw = () => { drawn = ""; paint(view); };
  function card(place) {
    const item = el("li", "rm-seat");
    const { name, ...looks } = who(place, redraw);
    item.classList.toggle("is-free", !place.user && !place.bot);
    item.classList.toggle("is-me", place.me);
    const text = el("div", "rm-who");
    text.append(el("strong", place.user || place.bot ? "is-name" : "", name || "Vrije plek"));
    const role = place.me ? "Jij" : place.host ? "Maakte de kamer" : place.bot ? BOT_LEVELS[place.bot] : place.user ? "Speler" : "Wordt een bot bij de start";
    if (!(place.bot && view.host)) text.append(el("small", "", role));
    item.append(portrait(looks), text);
    if (!place.user && view.size === 2) {
      const sit = Object.assign(el("button", "rm-small", "Hier zitten"), { type: "button" });
      sit.addEventListener("click", () => run(party().sit(place.seat)));
      item.append(sit);
    }
    if (view.host && !place.user) {
      const select = Object.assign(document.createElement("select"), { className: "rm-select" });
      select.setAttribute("aria-label", "Wie speelt hier?");
      ["Vrij voor een mens", ...BOT_LEVELS.slice(1)].forEach((label, value) => select.append(Object.assign(el("option", "", label), { value })));
      select.value = String(place.bot || 0);
      select.addEventListener("change", () => run(party().seat(place.seat, Number(select.value))));
      item.append(select);
    } else if (view.host && !place.me) {
      const remove = Object.assign(el("button", "rm-small", "Verwijderen"), { type: "button" });
      remove.addEventListener("click", () => run(party().seat(place.seat, 0)));
      item.append(remove);
    }
    return item;
  }

  function paint(next) {
    view = next;
    $("gs-code").textContent = view.code || "";
    $("rm-open").checked = view.open;
    $("rm-open").disabled = !view.host;
    // Seats are only drawn again when they changed, so an open menu stays open.
    const key = JSON.stringify([view.size, view.host, view.seats.map(place => [place.user, place.bot, place.me, place.host])]);
    if (key !== drawn) {
      drawn = key;
      [1, 2].forEach(team => $(`rm-team-${team}`).replaceChildren(...view.seats.filter(place => place.team === team).map(card)));
    }
    const values = { ...view.rules, size: view.size };
    form.querySelectorAll("input").forEach(input => {
      const key = input.name.slice(3);
      input.checked = key === "extra" ? !!view.rules[input.value] : String(values[key]) === input.value;
    });
    form.querySelectorAll("fieldset").forEach(set => { set.disabled = !view.host; });
    form.querySelector('[data-rule="split"]').classList.toggle("hidden", view.size !== 2);
    form.querySelector(".rm-presets").classList.toggle("hidden", !view.host);
    $("rm-start").classList.toggle("hidden", !view.host);
    const free = view.seats.some(place => !place.user && !place.bot);
    $("rm-note").textContent = !view.host ? "Wachten tot de maker van de kamer start."
      : view.ranked ? "Dit duel telt mee voor de ranglijst."
      : free ? "Deel de code, of start meteen: vrije plekken worden bots." : "";
  }
  return { paint, reset() { drawn = ""; } };
}
