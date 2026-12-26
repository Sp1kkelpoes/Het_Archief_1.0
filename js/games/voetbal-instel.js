// What a player sets up for football: which key does what, and how the match looks. Kept in
// this browser only. The panel paints itself into whatever element it gets.
import { device } from "./voetbal-apparaat.js?v=editie-31";
const SAVED = "ha-voetbal-instellingen";
const english = () => window.ArchiveI18n?.getLanguage() === "en";
export const say = ([nl, en]) => (english() ? en ?? nl : nl);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });

/* Keys --------------------------------------------------------------------------------- */
// Two keys for everything. Mouse0 is the left button, Mouse2 the right one.
// In the order of GUNS in the engine.
export const ARMS = [["Kalasjnikov", "Kalashnikov"], ["Shotgun"], ["Minigun"], ["Sniper"], ["Desert Eagle"], ["Katana"], ["Granaten", "Grenades"], ["Bazooka"], ["Mes", "Knife"], ["Knuppel", "Bat"], ["Bijl", "Axe"], ["Illuminati-luchtaanval", "Illuminati airstrike"]];
// In the order of dancing() in lijf.js.
export const DANCES = [["Floss"], ["Vruchtenpers", "Juice press"], ["Hurken en trappen", "Squat kicks"], ["Robot"], ["Helikopter", "Helicopter"], ["Worm"], ["Dab"], ["Buiging", "Bow"]];
const ACTIONS = [
  { title: ["Lopen", "Movement"], list: [["up", ["Omhoog", "Up"], "KeyW", "ArrowUp"], ["down", ["Omlaag", "Down"], "KeyS", "ArrowDown"], ["left", ["Links", "Left"], "KeyA", "ArrowLeft"], ["right", ["Rechts", "Right"], "KeyD", "ArrowRight"], ["sprint", ["Rennen", "Sprint"], "ShiftLeft", ""], ["jump", ["Springen", "Jump"], "Space", ""], ["slap", ["Slap over het veld (vasthouden)", "Go limp (hold)"], "KeyZ", ""], ["bare", ["Streaken", "Streak"], "KeyN", ""], ["van", ["Knokploeg bellen (dubbel: zelf rijden)", "Call the heavies (twice: drive)"], "KeyK", ""], ["use", ["Drinken of roken", "Drink or smoke"], "KeyI", ""], ["poop", ["Poepen (vasthouden)", "Poo (hold)"], "KeyY", ""], ["puke", ["Kotsen (vasthouden)", "Throw up (hold)"], "KeyU", ""], ["pocket", ["Zakken (vasthouden)", "Pockets (hold)"], "KeyM", ""], ["pee", ["Plassen", "Pee"], "Comma", ""], ["reset", ["Nieuw lijf", "New body"], "KeyL", ""]] },
  { title: ["Voetbal", "Football"], list: [["shoot", ["Schieten of schoppen (vasthouden is harder)", "Shoot or kick (hold for power)"], "Mouse2", "KeyE"], ["hit", ["Slaan (vasthouden is harder), met de bal een pass", "Punch (hold for power), or pass with the ball"], "Mouse0", ""], ["pass", ["Pass, of vraag de bal", "Pass, or call for it"], "KeyT", ""], ["lob", ["Hoge bal of voorzet", "High ball or cross"], "KeyQ", ""], ["tackle", ["Tackle", "Tackle"], "KeyF", ""], ["slide", ["Sliding", "Slide"], "ControlLeft", "KeyC"], ["grab", ["Iemand oppakken en slepen, of loslaten", "Grab and drag somebody, or let go"], "Mouse1", "KeyJ"]] },
  { title: ["Wapens", "Weapons"], list: [["fire", ["Vuren", "Fire"], "Mouse0", ""], ["ads", ["Richten, of mes en katana gooien (vasthouden is harder)", "Aim, or throw a knife or katana (hold for power)"], "Mouse2", ""], ["reload", ["Herladen", "Reload"], "KeyR", ""], ["mode", ["Semi of auto, slaan of gooien", "Semi or auto, slash or throw"], "KeyH", ""], ["holster", ["Wapen weg of pakken", "Holster or draw"], "KeyG", ""], ["wheel", ["Wapenwiel (vasthouden)", "Weapon wheel (hold)"], "KeyB", ""], ["lock", ["Doel vasthouden (als er niemand voor je staat)", "Lock on (when nobody is in front of you)"], "Mouse1", ""], ["next", ["Volgend wapen", "Next weapon"], "KeyX", ""], ...ARMS.map((name, i) => [`gun${i + 1}`, name, i < 9 ? `Digit${i + 1}` : i === 9 ? "Digit0" : i === 10 ? "Minus" : "Equal", ""])] },
  { title: ["Menu", "Menu"], list: [["dance", ["Dansjes (vasthouden)", "Dances (hold)"], "Tab", ""], ["view", ["Camera wisselen", "Change camera"], "KeyV", ""], ["settings", ["Instellingen", "Settings"], "KeyO", ""], ["full", ["Volledig scherm", "Full screen"], "KeyP", ""]] }
];
const EACH = ACTIONS.flatMap(group => group.list), STANDARD_KEYS = Object.fromEntries(EACH.map(([id, , a, b]) => [id, [a, b]]));
// Only used with something in your hands, so these may share a key with football.
const ARMED = new Set(["fire", "ads", "reload", "lock"]);
const FORBIDDEN = new Set(["Escape", "MetaLeft", "MetaRight", "F5", "F11", "F12", "ContextMenu", ""]);
const TWINS = { ShiftRight: "ShiftLeft", ControlRight: "ControlLeft", AltRight: "AltLeft", NumpadEnter: "Enter" };
export const codeOf = event => TWINS[event.code] || event.code || "";
const NAMES = { Mouse0: ["Linkermuis", "Left mouse"], Mouse1: ["Muiswiel", "Mouse wheel"], Mouse2: ["Rechtermuis", "Right mouse"], Mouse3: ["Muis 4", "Mouse 4"], Mouse4: ["Muis 5", "Mouse 5"], Space: ["Spatie", "Space"], ShiftLeft: ["Shift"], ControlLeft: ["Ctrl"], AltLeft: ["Alt"], ArrowUp: ["↑"], ArrowDown: ["↓"], ArrowLeft: ["←"], ArrowRight: ["→"], Backspace: ["Backspace"], Comma: [","], Period: ["."], Slash: ["/"], Semicolon: [";"], Quote: ["'"], BracketLeft: ["["], BracketRight: ["]"], Backslash: ["\\"], Minus: ["-"], Equal: ["="], Backquote: ["`"] };
export const nameOfKey = code => (!code ? "–" : NAMES[code] ? say(NAMES[code]) : code.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Num "));

/* Looks ----------------------------------------------------------------------------------- */
// A number instead of a list: a slider from 0 up to that.
const GORE = [["Uit", "Off"], ["Schrammetje", "Scratch"], ["Bloedneus", "Nosebleed"], ["Vlekkerig", "Stained"], ["Bloederig", "Bloody"], ["Smerig", "Filthy"], ["Slagerij", "Butcher"], ["Slachthuis", "Slaughterhouse"], ["Bloedbad", "Bloodbath"], ["Nachtmerrie", "Nightmare"], ["Totale slachting", "Total carnage"]];
const LOUD = [["Uit", "Off"], ...Array.from({ length: 10 }, (_, i) => [`${(i + 1) * 10}%`])];
const LOOKS = [
  ["quality", ["Kwaliteit", "Quality"], [["auto", ["Automatisch", "Automatic"]], ["weak", ["Zwak apparaat", "Slow device"]], ["low", ["Laag", "Low"]], ["mid", ["Normaal", "Normal"]], ["high", ["Hoog", "High"]]]],
  ["shadow", ["Schaduw", "Shadows"], [["on", ["Aan", "On"]], ["off", ["Uit", "Off"]]]],
  ["crowd", ["Publiek", "Crowd"], [["full", ["Vol", "Full"]], ["half", ["Half", "Half"]], ["none", ["Leeg", "Empty"]]]],
  ["shader", ["Shader", "Shader"], [["cel", ["Cel-shading", "Cel shading"]], ["none", ["Uit", "Off"]], ["film", ["Film", "Film"]], ["strip", ["Strip", "Comic"]], ["retro", ["Retro", "Retro"]], ["night", ["Nacht", "Night"]]]],
  ["view", ["Camera", "Camera"], [["shoulder", ["Over de schouder", "Over the shoulder"]], ["first", ["Eigen ogen", "First person"]], ["tv", ["Televisie", "Television"]]]],
  ["turn", ["Muisgevoeligheid", "Mouse speed"], [["slow", ["Traag", "Slow"]], ["mid", ["Normaal", "Normal"]], ["fast", ["Snel", "Fast"]]]],
  ["zoom", ["Televisiecamera", "Television camera"], [["far", ["Ver", "Far"]], ["mid", ["Normaal", "Normal"]], ["near", ["Dichtbij", "Close"]]]],
  ["floppy", ["Slappe spelers", "Floppy players"], [["off", ["Uit", "Off"]], ["on", ["Slap", "Floppy"]], ["extra", ["Pudding", "Jelly"]]]],
  ["soft", ["Softbody", "Soft bodies"], [["off", ["Uit", "Off"]], ["on", ["Zacht", "Soft"]], ["extra", ["Drilpudding", "Wobbly"]]]],
  ["music", ["Muziek", "Music"], 10, LOUD],
  ["gore", ["Gore", "Gore"], 10, GORE],
  ["goalcam", ["Doelcamera", "Goal camera"], [["on", ["Aan", "On"]], ["off", ["Uit", "Off"]]]],
  ["names", ["Namen", "Names"], [["near", ["Dichtbij", "Nearby"]], ["all", ["Altijd", "Always"]], ["off", ["Uit", "Off"]]]],
  ["voices", ["Stemmen", "Voices"], [["on", ["Aan", "On"]], ["text", ["Alleen tekst", "Text only"]], ["off", ["Uit", "Off"]]]],
  ["aim", ["Richten op televisie", "Aiming on television"], [["mouse", ["Met de muis", "With the mouse"]], ["run", ["Waar je loopt", "Where you run"]]]]
];
const STANDARD_LOOK = { quality: "auto", shadow: "on", crowd: "full", shader: "cel", voices: "on", view: window.matchMedia("(pointer: coarse)").matches ? "tv" : "shoulder", turn: "mid", zoom: "mid", floppy: "on", soft: "on", gore: 5, music: 7, goalcam: "on", names: "near", aim: "mouse" };

function load() {
  let data = {};
  try { data = JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { /* private window, or somebody's typing */ }
  const keys = {}, look = {};
  for (const id in STANDARD_KEYS) { const own = data.keys?.[id]; keys[id] = Array.isArray(own) && own.length === 2 && own.every(code => typeof code === "string" && code.length < 20) ? own.slice() : STANDARD_KEYS[id].slice(); }
  for (const [id, , options] of LOOKS) look[id] = typeof options === "number" ? (Number.isInteger(data.look?.[id]) && data.look[id] >= 0 && data.look[id] <= options ? data.look[id] : STANDARD_LOOK[id]) : options.some(([value]) => value === data.look?.[id]) ? data.look[id] : STANDARD_LOOK[id];
  // From before there was a jump: the space bar is not for passing any more. And the new look for whoever never chose one.
  if (data.keys && !data.keys.jump) for (const id in keys) if (id !== "jump") keys[id] = keys[id].map(code => (code === "Space" ? id === "pass" ? "KeyT" : "" : code));
  // From before the left button was for hitting: kicking moved to the right one.
  if (data.keys && !data.keys.hit) { keys.shoot = keys.shoot.map(code => (code === "Mouse0" ? "Mouse2" : code)); for (const id of ["pass", "lob", "tackle", "slide"]) keys[id] = keys[id].map(code => (code === "Mouse2" || code === "Mouse0" ? "" : code)); if (!keys.pass.some(Boolean)) keys.pass[0] = "KeyT"; }
  if (data.look && !data.look.voices && data.look.shader === "none") look.shader = STANDARD_LOOK.shader;
  return { keys, look };
}
export const settings = load();
const store = () => { try { localStorage.setItem(SAVED, JSON.stringify(settings)); } catch { /* private window */ } };
// The next choice for one of the looks, and what it is called.
export function nextLook(id) { const options = LOOKS.find(([own]) => own === id)[2], at = options.findIndex(([value]) => value === settings.look[id]), [value, name] = options[(at + 1) % options.length]; settings.look[id] = value; store(); return say(name); }
export const actionsOf = code => EACH.flatMap(([id]) => (settings.keys[id].includes(code) ? [id] : []));
export const keyName = id => nameOfKey(settings.keys[id].find(Boolean));

// One key does one thing, except that a weapon may borrow a football key. Returns who lost it.
export function bind(id, slot, code) {
  let lost = null;
  if (code) for (const [other, name] of EACH) {
    if (other !== id && ARMED.has(other) !== ARMED.has(id)) continue;
    settings.keys[other] = settings.keys[other].map((own, k) => { if (own !== code || (other === id && k === slot)) return own; if (other !== id) lost = name; return ""; });
  }
  settings.keys[id][slot] = code;
  store();
  return lost;
}

/* The panel ----------------------------------------------------------------------------------- */
let stopListening = null;
export const isListening = () => !!stopListening;
export function paintSettings(box, { onLook = () => {}, onKeys = () => {} } = {}) {
  stopListening?.();
  const looks = el("form", "sv-looks"), keys = el("div", "sv-binds"), note = el("p", "gs-tip sv-bind-note");
  note.setAttribute("role", "status");
  looks.append(...LOOKS.map(([id, title, options, words]) => {
    const set = el("fieldset", "rm-rule"), choices = el("div", "rm-choices");
    if (typeof options === "number") {
      const slider = Object.assign(document.createElement("input"), { type: "range", min: 0, max: options, step: 1, value: settings.look[id], name: `sv-look-${id}` }), word = el("output", "", say(words[settings.look[id]]));
      const show = () => { word.textContent = say(words[slider.value]); slider.setAttribute("aria-valuetext", word.textContent); slider.style.setProperty("--part", `${slider.value / options * 100}%`); };
      slider.setAttribute("aria-label", say(title)); show(); choices.classList.add("sv-slide"); choices.append(slider, word); set.append(el("legend", "", say(title)), choices);
      slider.addEventListener("input", () => { settings.look[id] = Number(slider.value); show(); store(); onLook(settings.look); });
      return set;
    }
    options.forEach(([value, text]) => { const label = el("label"); label.append(Object.assign(document.createElement("input"), { type: "radio", name: `sv-look-${id}`, value, checked: settings.look[id] === value }), el("span", "", say(text))); choices.append(label); });
    set.append(el("legend", "", say(title)), choices);
    set.addEventListener("change", event => { settings.look[id] = event.target.value; store(); onLook(settings.look); });
    return set;
  }));
  // What "automatic" made of this computer.
  const found = el("p", "gs-tip sv-device"), again = Object.assign(el("button", "secondary", say(["Opnieuw meten", "Measure again"])), { type: "button" }), told = el("span");
  const tell = () => { const { tier, card } = device(), words = { weak: ["heel licht", "very light"], low: ["licht", "light"], mid: ["normaal", "normal"], full: ["alles aan", "everything on"] }[tier]; told.textContent = `${say(["Dit apparaat:", "This device:"])} ${say(words)}${card ? ` (${card})` : ""}. ${settings.look.quality === "auto" ? say(["Dat gebruikt Automatisch.", "Automatic uses that."]) : settings.look.quality === "weak" ? say(["Zwak apparaat laat schaduw, shader, publiek, softbody en doelcamera altijd weg.", "Slow device always leaves out shadows, shader, crowd, soft bodies and the goal camera."]) : say(["Kies Automatisch om dat te gebruiken.", "Pick Automatic to use that."])}`; };
  again.addEventListener("click", () => { device(true); settings.look.quality = "auto"; store(); paintSettings(box, { onLook, onKeys }); onLook(settings.look); });
  tell(); found.classList.add("k-raw"); found.append(told, again); looks.querySelector("fieldset").after(found); looks.addEventListener("change", tell);
  looks.addEventListener("submit", event => event.preventDefault());
  const buttons = [];
  const repaint = () => buttons.forEach(({ button, id, slot, title }) => { const code = settings.keys[id][slot], name = nameOfKey(code); button.textContent = name; button.classList.toggle("is-empty", !code); button.classList.remove("is-asking"); button.setAttribute("aria-label", `${title}: ${name}`); });
  function listen(button, id, slot) {
    stopListening?.();
    button.classList.add("is-asking"); button.textContent = say(["Druk op een toets", "Press a key"]);
    note.textContent = say(["Een toets of muisknop. Backspace maakt leeg, Esc stopt.", "A key or mouse button. Backspace clears, Esc cancels."]);
    const done = code => {
      stop();
      if (code !== null) { const lost = bind(id, slot, code); note.textContent = lost ? say([`${nameOfKey(code)} zat op "${lost[0]}". Kies daar een nieuwe toets.`, `${nameOfKey(code)} was used for "${lost[1]}". Pick a new key there.`]) : say(["Opgeslagen.", "Saved."]); onKeys(); } else note.textContent = "";
      repaint();
    };
    const key = event => { event.preventDefault(); event.stopImmediatePropagation(); if (event.repeat) return; const code = codeOf(event); if (code === "Escape") done(null); else if (code === "Backspace") done(""); else if (!FORBIDDEN.has(code)) done(code); };
    const mouse = event => { if (event.pointerType !== "mouse") { done(null); return; } event.preventDefault(); event.stopImmediatePropagation(); done(`Mouse${event.button}`); };
    // The click that belongs to this press must not start all over again.
    const swallow = event => { event.preventDefault(); event.stopImmediatePropagation(); };
    function stop() {
      window.removeEventListener("keydown", key, true); window.removeEventListener("pointerdown", mouse, true);
      setTimeout(() => ["click", "contextmenu", "auxclick"].forEach(type => window.removeEventListener(type, swallow, true)), 350);
      stopListening = null;
    }
    stopListening = () => { stop(); repaint(); };
    window.addEventListener("keydown", key, true); window.addEventListener("pointerdown", mouse, true);
    ["click", "contextmenu", "auxclick"].forEach(type => window.addEventListener(type, swallow, true));
  }
  ACTIONS.forEach(group => {
    const part = el("section"); part.append(el("h3", "", say(group.title)));
    group.list.forEach(([id, title]) => {
      const row = el("div", "sv-bind"); row.append(el("span", "", say(title)));
      [0, 1].forEach(slot => { const button = Object.assign(el("button"), { type: "button" }); button.dataset.bind = `${id}-${slot}`; button.addEventListener("click", () => listen(button, id, slot)); buttons.push({ button, id, slot, title: say(title) }); row.append(button); });
      part.append(row);
    });
    keys.append(part);
  });
  const reset = Object.assign(el("button", "secondary", say(["Standaard terugzetten", "Restore defaults"])), { type: "button" });
  reset.addEventListener("click", () => { for (const id in STANDARD_KEYS) settings.keys[id] = STANDARD_KEYS[id].slice(); Object.assign(settings.look, STANDARD_LOOK); store(); paintSettings(box, { onLook, onKeys }); onKeys(); onLook(settings.look); });
  repaint();
  box.replaceChildren(looks, note, keys, reset);
}
export const stopAsking = () => stopListening?.();
