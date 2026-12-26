// The dissecting room: one doll of flesh and everything you can do to him. All alone, nothing is
// sent anywhere. The body lives in snijzaal-lijf.js and snijzaal-leven.js, the room in snijzaal-zaal.js.
import { loadBody, createBody } from "./snijzaal-lijf.js?v=editie-31";
import { createLife } from "./snijzaal-leven.js?v=editie-31";
import { createRoom, HALF, HIGH, TABLE, BOXES, AIR } from "./snijzaal-zaal.js?v=editie-31";
import { loadThree } from "./speler.js?v=editie-31";
import { noise } from "./noise.js?v=editie-31";

const T = (nl, en) => (window.ArchiveI18n?.getLanguage() === "en" ? en : nl), coarse = matchMedia("(pointer: coarse)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = list => list[Math.floor(Math.random() * list.length)], add = (a, b, f = 1) => [a[0] + b[0] * f, a[1] + b[1] * f, a[2] + b[2] * f], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const SONGS = [["Hollow-Purple", 232], ["Heartbeat-Heartbreak", 135], ["ночь.mp3", 142, 240], ["r2dbCHxKLJ0", 208], ["mEpsyvKCV3k", 278], ["Organ Version", 310]];

/* What there is to use ------------------------------------------------------------------------------ */
// how: what the mouse does with it. The rest are its numbers.
const SETS = [
  ["hands", "Handen", "Hands"], ["blades", "Messen", "Blades"], ["guns", "Vuurwapens", "Guns"], ["needles", "Spuiten", "Syringes"], ["powers", "Krachten", "Powers"]
];
const TOOLS = [
  { id: "line", set: "hands", how: "line", nl: "Snijlijn", en: "Cut line", tip: ["Trek een lijn. Alles eronder gaat door, ook op pauze.", "Draw a line. Everything under it is cut, even when paused."] },
  { id: "grab", set: "hands", how: "grab", nl: "Pakken", en: "Grab", tip: ["Sleep hem of een los stuk. Scroll: dichterbij of verder weg.", "Drag him or a loose piece. Scroll: closer or further."] },
  { id: "rope", set: "hands", how: "rope", nl: "Touw", en: "Rope", tip: ["Klik en hij hangt daar aan het plafond. Nog eens: los.", "Click and he hangs from the ceiling there. Again: loose."] },
  { id: "nail", set: "hands", how: "nail", nl: "Spijker", en: "Nail", tip: ["Zet een plek vast. Klik er weer op om hem los te maken.", "Pins a spot in place. Click it again to free it."] },
  { id: "stitch", set: "hands", how: "stitch", nl: "Hechten", en: "Stitch", tip: ["Ga over een wond. Die stopt met bloeden en gaat dicht.", "Go over a wound. It stops bleeding and closes."] },
  { id: "scalpel", set: "blades", how: "blade", nl: "Scalpel", en: "Scalpel", deep: .014, stab: .035, wide: .004, thin: .0026, long: .15 },
  { id: "knife", set: "blades", how: "blade", nl: "Mes", en: "Knife", deep: .024, stab: .13, wide: .014, thin: .0044, long: .24 },
  { id: "chef", set: "blades", how: "blade", nl: "Koksmes", en: "Chef's knife", deep: .036, stab: .19, wide: .02, thin: .0055, long: .31 },
  { id: "cleaver", set: "blades", how: "chop", nl: "Hakmes", en: "Cleaver", bite: .15, half: .1, long: .3 },
  { id: "machete", set: "blades", how: "chop", nl: "Machete", en: "Machete", bite: .23, half: .2, long: .52 },
  { id: "katana", set: "blades", how: "chop", nl: "Katana", en: "Katana", bite: .7, half: .36, long: .8 },
  { id: "axe", set: "blades", how: "chop", nl: "Bijl", en: "Axe", bite: .26, half: .1, long: .55 },
  { id: "saw", set: "blades", how: "saw", nl: "Zaag", en: "Saw", speed: .1, long: .42 },
  { id: "chainsaw", set: "blades", how: "saw", nl: "Kettingzaag", en: "Chainsaw", speed: .3, motor: true, long: .62 },
  { id: "hammer", set: "blades", how: "blunt", nl: "Hamer", en: "Hammer", force: 1.1, long: .3 },
  { id: "bat", set: "blades", how: "blunt", nl: "Knuppel", en: "Bat", force: 1.5, long: .6 },
  { id: "pistol", set: "guns", how: "gun", nl: "Pistool", en: "Pistol", sound: "deagle", every: .2, power: .55, size: .0052, push: 1.5, kick: .5 },
  { id: "revolver", set: "guns", how: "gun", nl: "Revolver", en: "Revolver", sound: "deagle", every: .42, power: .9, size: .0068, push: 2.4, kick: 1 },
  { id: "deagle", set: "guns", how: "gun", nl: "Deagle", en: "Deagle", sound: "deagle", every: .32, power: 1.1, size: .0078, push: 3, kick: 1.2 },
  { id: "uzi", set: "guns", how: "gun", nl: "Uzi", en: "Uzi", sound: "minigun", every: .062, auto: true, power: .38, size: .0048, push: .9, kick: .25, wild: .022 },
  { id: "ak", set: "guns", how: "gun", nl: "AK", en: "AK", sound: "ak", every: .1, auto: true, power: .8, size: .0062, push: 1.7, kick: .45, wild: .012 },
  { id: "shotgun", set: "guns", how: "gun", nl: "Shotgun", en: "Shotgun", sound: "shotgun", every: .8, power: .5, size: .0056, push: 1.1, kick: 1.6, balls: 9, wild: .05, tear: .13 },
  { id: "sniper", set: "guns", how: "gun", nl: "Sniper", en: "Sniper", sound: "sniper", every: 1, power: 1.8, size: .0098, push: 5, kick: 1.7, tear: .1 },
  { id: "minigun", set: "guns", how: "gun", nl: "Minigun", en: "Minigun", sound: "minigun", every: .04, auto: true, power: .75, size: .006, push: 1.3, kick: .3, wild: .03 },
  { id: "bazooka", set: "guns", how: "gun", nl: "Bazooka", en: "Bazooka", sound: "bazooka", every: 1.2, blast: 1.5, kick: 2 },
  { id: "grenade", set: "guns", how: "throw", nl: "Granaat", en: "Grenade", every: .5 },
  { id: "revive", set: "needles", how: "needle", ink: "#35d07a", nl: "Opwekken", en: "Revive", tip: ["Dood? Weer levend, zolang zijn hoofd eraan zit.", "Dead? Alive again, as long as his head is on."] },
  { id: "adrenaline", set: "needles", how: "needle", ink: "#ff8a1f", nl: "Adrenaline", en: "Adrenaline", tip: ["Hart op hol, staat meteen weer op.", "Racing heart, straight back on his feet."] },
  { id: "clot", set: "needles", how: "needle", ink: "#e9d9b5", nl: "Stollen", en: "Clot", tip: ["Alles stopt een minuut met bloeden.", "Everything stops bleeding for a minute."] },
  { id: "blood", set: "needles", how: "needle", ink: "#c8102e", nl: "Bloedzak", en: "Blood", tip: ["Vult zijn bloed weer aan.", "Fills his blood up again."] },
  { id: "sleep", set: "needles", how: "needle", ink: "#6f8dff", nl: "Slaap", en: "Sleep", tip: ["Weg voor een halve minuut.", "Out for half a minute."] },
  { id: "acid", set: "needles", how: "needle", ink: "#a8e000", nl: "Zuur", en: "Acid", tip: ["Vreet hem op vanaf de prik.", "Eats him from the needle outwards."] },
  { id: "nitro", set: "needles", how: "needle", ink: "#ffe11f", nl: "Nitro", en: "Nitro", tip: ["Drie tellen, dan knalt het daar.", "Three seconds, then that spot blows."] },
  { id: "jelly", set: "needles", how: "needle", ink: "#ff7ad9", nl: "Pudding", en: "Jelly", tip: ["Zijn botten worden zacht.", "His bones go soft."] },
  { id: "helium", set: "needles", how: "needle", ink: "#c9f4ff", nl: "Helium", en: "Helium", tip: ["Hij gaat zweven.", "He starts to float."] },
  { id: "fire", set: "powers", how: "hold", nl: "Vuur", en: "Fire" }, { id: "water", set: "powers", how: "hold", nl: "Water", en: "Water" }, { id: "frost", set: "powers", how: "hold", nl: "Vorst", en: "Frost", tip: ["Vries hem dicht en sla hem dan kapot.", "Freeze him solid, then smash him."] },
  { id: "shock", set: "powers", how: "hold", nl: "Stroom", en: "Shock", tip: ["Brengt ook een stilstaand hart weer op gang.", "Also restarts a stopped heart."] }, { id: "pour", set: "powers", how: "hold", nl: "Zuurstraal", en: "Acid jet" }, { id: "blast", set: "powers", how: "blast", nl: "Explosie", en: "Explosion" }, { id: "wind", set: "powers", how: "hold", nl: "Wind", en: "Wind" }, { id: "magnet", set: "powers", how: "hold", nl: "Magneet", en: "Magnet" }, { id: "crush", set: "powers", how: "crush", nl: "Uit elkaar", en: "Pull apart", tip: ["Klik: die plek spat uit elkaar.", "Click: that spot bursts."] }
];
const DO = { line: "", blade: ["Sleep: snijden. Klik: steken.", "Drag: slice. Click: stab."], chop: ["Veeg erdoorheen of klik. R draait het blad.", "Swipe through or click. R turns the blade."], saw: ["Houd vast tot hij erdoor is. R draait het blad.", "Hold until it is through. R turns the blade."], blunt: ["Klik om te slaan.", "Click to hit."], gun: ["Klik of houd vast.", "Click or hold."], throw: ["Klik om te gooien.", "Click to throw."], hold: ["Houd vast.", "Hold."], blast: ["Klik waar het moet knallen.", "Click where it should blow."] };
const ICON = {
  line: '<path class="w" d="M6 54 58 10" stroke-dasharray="7 5"/><path class="r" d="m44 8 14 2-3 14z"/>', grab: '<path class="f" d="M16 34V20q0-4 4-4t4 4v-6q0-4 4-4t4 4v5q1-3 4-3t4 4v5q1-3 4-2t3 4v14q0 16-15 17-12 0-17-11l-7-14q-1-5 3-5t5 5z"/>', rope: '<path class="w" d="M32 4v22"/><path class="w" d="M32 26c-14 6-12 26 0 26s14-20 0-26"/>', nail: '<path class="f" d="M18 8h28v7H18zM28 15h8l-2 34-2 9-2-9z"/>', stitch: '<path class="w" d="M8 32h48M16 22v20M27 22v20M38 22v20M49 22v20"/>',
  fire: '<path class="r" d="M32 4c4 14 18 18 18 36 0 12-8 20-18 20S14 52 14 41c0-9 6-12 8-20 5 3 6 7 6 10 5-7 6-15 4-27z"/>', water: '<path class="b" d="M32 5c9 15 18 22 18 35a18 18 0 0 1-36 0C14 27 23 20 32 5z"/>', frost: '<path class="w" d="M32 5v54M9 18l46 28M55 18 9 46M24 10l8 7 8-7M24 54l8-7 8 7"/>', shock: '<path class="y" d="M38 3 12 36h16l-4 25 28-36H34z"/>', pour: '<path class="g" d="M32 5c9 15 18 22 18 35a18 18 0 0 1-36 0C14 27 23 20 32 5z"/><path class="k" d="M24 36h5v5h-5zM35 44h4v4h-4zM35 30h3v3h-3z"/>', blast: '<path class="r" d="m32 2 6 17 17-9-8 17 15 7-17 5 7 18-17-10-7 15-5-17-18 5 11-15L3 26l18-2-5-17 14 11z"/>', wind: '<path class="w" d="M6 22h34c10 0 10-14 1-14-5 0-7 4-6 7M6 33h46c11 0 10 16 0 15-4 0-6-3-5-6M6 44h26c9 0 9 13 1 13"/>', magnet: '<path class="r" d="M12 8h13v26a7 7 0 0 0 14 0V8h13v27a20 20 0 0 1-40 0z"/><path class="f" d="M12 8h13v9H12zM39 8h13v9H39z"/>', crush: '<path class="f" d="M28 26 8 8m0 0h12M8 8v12M36 26 56 8m0 0H44m12 0v12M28 38 8 56m0 0h12M8 56V44M36 38l20 18m0 0H44m12 0V44" style="fill:none;stroke:#f4f1ea;stroke-width:5"/>'
};
const LOOKS = { skin: ["#c98d6b", "#e3b394", "#a8703f", "#7a4a2c", "#d6a07c", "#52301d"], hair: ["#1d1310", "#3a2214", "#7a5230", "#b98d4f", "#0d0c0d", "#8a2f14"], shorts: ["#c8102e", "#16161a", "#24457a", "#3b6b3a", "#d9d4c7", "#5a2d6e"] };
const CAUSES = { onthoofd: ["Hoofd eraf", "Head off"], hersenen: ["Hersenen geraakt", "Brain hit"], nek: ["Nek gebroken", "Neck broken"], hartstilstand: ["Hart gestopt", "Heart stopped"], bloedverlies: ["Leeggebloed", "Bled out"], verbrand: ["Verbrand", "Burnt"], ontploffing: ["Opgeblazen", "Blown up"], schedel: ["Schedel gebroken", "Skull broken"] };

/* The stage ------------------------------------------------------------------------------------------------ */
document.body.insertAdjacentHTML("beforeend", `<div id="sz-stage" class="sz-stage hidden" role="dialog" aria-modal="true" aria-label="Snijzaal" data-no-translate>
  <div class="sz-view"><canvas id="sz-canvas"></canvas><svg id="sz-ink" aria-hidden="true"><path id="sz-cut"/></svg><i id="sz-dot" aria-hidden="true"></i></div>
  <div class="sz-life" aria-live="off"><strong id="sz-state"></strong><canvas id="sz-heart" width="440" height="88" aria-hidden="true"></canvas><div class="sz-bars"><label><span id="sz-bpm"></span></label><span class="sz-bar"><i id="sz-blood"></i></span></div></div>
  <div class="sz-top" id="sz-top"></div>
  <p id="sz-hint" class="sz-hint" role="status"></p>
  <div class="sz-tools"><div id="sz-sets" class="sz-sets" role="tablist"></div><div id="sz-list" class="sz-list" role="listbox"></div></div>
  <div id="sz-paused" class="sz-paused" aria-hidden="true"></div>
  <div id="sz-door" class="sz-door"><div><h2>Snijzaal</h2><p id="sz-word"></p><ul id="sz-keys"></ul><div class="sz-gore" id="sz-gore" role="radiogroup"></div><button id="sz-start" type="button" disabled></button><button id="sz-leave" type="button" class="is-plain"></button></div></div>
</div>`);
const $ = id => document.getElementById(id), stage = $("sz-stage"), canvas = $("sz-canvas"), el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
const stored = () => { try { return JSON.parse(localStorage.getItem("ha-snijzaal")) || {}; } catch { return {}; } }, store = change => { try { localStorage.setItem("ha-snijzaal", JSON.stringify({ ...stored(), ...change })); } catch { /* private window */ } };

let THREE = null, room = null, source = null, men = [], open = false, inside = false, frame = 0, last = 0, spare = 0, pictures = {}, returnTo = null;
const mode = { pause: false, slow: false, light: false, lying: false }, mouse = { x: 0, y: 0, there: false, down: false, moved: 0, from: null, orbit: 0, fast: 0 }, play = { tool: null, hit: null, act: null, wait: 0, swing: 9, kick: 0, held: null, ropes: [], nails: [], bombs: [], hiss: 0, roll: 0, gore: 1, beat: 0, last: {} };
const tell = detail => { const p = $("sz-hint"); p.textContent = detail; p.classList.add("is-on"); clearTimeout(tell.timer); tell.timer = setTimeout(() => p.classList.remove("is-on"), 3600); };
const sound = (name, options) => { if (inside) noise.play(name, options); };

/* Bodies ----------------------------------------------------------------------------------------------------------- */
function hooks() {
  return {
    drop(x, y, z, vx, vy, vz, r) { if (play.gore < 1 && Math.random() > play.gore * .5) return; room.drip(x, y, z, vx, vy, vz, r); if (play.gore > 1 && Math.random() < .6) room.drip(x, y, z, vx * 1.2 + Math.random() - .5, vy * 1.15, vz * 1.2 + Math.random() - .5, r * .8); if (r > .0045 && Math.random() < .1) spatter([x, y, z], [vx, vy, vz], r); },
    guts(p, face, corner) { if (!play.gore) return; const man = men.find(m => m.life === this2.now); room.blood.guts(p[0], p[1], p[2], face[0] * 1.2, face[2] * 1.2, man ? v => { const i = corner * 3; v.set(man.body.at[i], man.body.at[i + 1], man.body.at[i + 2]); return v; } : null); },
    cry(power) { const now = performance.now(); if (now - (play.last.cry || 0) < 420) return; play.last.cry = now; sound("groan", { power: Math.min(1, power) }); },
    crack: () => sound("bone"), glass(p) { sound("glass"); for (let i = 0; i < 26; i += 1) room.breathe(AIR.frost, p[0], p[1], p[2], (Math.random() - .5) * 3, Math.random() * 2, (Math.random() - .5) * 3, .05, .9, { drag: 3 }); },
    beat: () => { play.beat = 1; if (!mode.pause) sound("monitor"); }, died(cause) { sound("flat"); tell(T(...(CAUSES[cause] || ["Dood", "Dead"]))); }, boom: p => explode(p, 1.05), cut: () => sound("splat")
  };
}
const this2 = { now: null };
// Drops that fly on to a wall.
function spatter(p, v, r) { const d = unit(v), hit = Math.hypot(...v) > 1.8 ? room.against(p, d) : null; if (hit && !hit.steel && Math.abs(hit.way[1]) < .5 && hit.far < 2.6) { const at = [hit.spot[0], hit.spot[1] - hit.far * hit.far * .35, hit.spot[2]]; if (at[1] > .05) setTimeout(() => room && room.stain({ spot: at, way: hit.way }, r * (3 + Math.random() * 5)), hit.far * 130); } }
function addMan() {
  const spots = [[0, .25, 0], [.95, .35, 0]], used = men.length, looks = { skin: pick(LOOKS.skin), hair: pick(LOOKS.hair), shorts: pick(LOOKS.shorts), stripe: pick(["#f4f1ea", "#c8102e", "#e8c234"]) }, turn = -Math.PI / 2 + (used ? .5 : 0), [x, z] = spots[used] || spots[0], body = createBody(source, { x, z, turn }), on = hooks(), life = createLife(body, { on: Object.fromEntries(Object.entries(on).map(([k, f]) => [k, (...rest) => { this2.now = life2.it; f.apply(on, rest); }])), x, z, turn, stand: true }), life2 = { it: null };
  life2.it = life; const skin = room.dress(body, looks), man = { body, life, skin, base: 0 }; life.setLedge((a, b) => (room.onTable(a, b) && body.p[1] > TABLE.y - .1 ? TABLE.y : 0)); skin.skin.uniforms.uGore.value = play.gore ? 1 : .35; men.push(man); if (mode.lying && !used) lay(man); skin.sync(true); return man;
}
function lay(man) {
  const { body, life } = man, h = .135, flat = [0, 0, Math.SQRT1_2, Math.SQRT1_2]; untie(man); for (let i = 0; i < body.count; i += 1) { const a = i * 3, { spot: [x, y, z], q } = life.straight(i); body.p[a] = TABLE.x - y - .08; body.p[a + 1] = TABLE.y + h + x; body.p[a + 2] = TABLE.z + z; body.v[a] = body.v[a + 1] = body.v[a + 2] = 0; body.quat.set(life.turning(flat, q), i * 4); }
  body.lumps.forEach(item => { const i = item.list[0]; item.q.set(body.quat.subarray(i * 4, i * 4 + 4)); }); life.s.want = false; life.s.up = 0; life.s.asleep = 0; tie(man); body.wear();
}
// Straps around wrists and ankles.
function tie(man) {
  const { body } = man; man.straps = [[5, 7], [6, 8], [11, 13], [12, 14]].map(([a, b]) => { const j = body.joints[a < 7 ? "wrist" : "ankle"], side = a % 2 ? -1 : 1, list = []; for (let i = 0; i < body.count; i += 1) if ((body.limb[i] === a || body.limb[i] === b) && Math.hypot(body.home[i * 3] - j[0], body.home[i * 3 + 1] - j[1], body.home[i * 3 + 2] - j[2] * side) < .075) { list.push(i); body.stuck[i] = 1; } const low = Math.min(...list.map(i => body.p[i * 3 + 1] - body.size[i])) - TABLE.y; list.forEach(i => { body.p[i * 3 + 1] -= low - .004; }); const at = [0, 1, 2].map(k => list.reduce((s, i) => s + body.p[i * 3 + k], 0) / (list.length || 1)), mesh = new THREE.Mesh(room.strapShape ||= new THREE.TorusGeometry(.052, .011, 8, 22, Math.PI).scale(1, 1, 2.4).rotateY(Math.PI / 2), room.strapLook ||= new THREE.MeshStandardMaterial({ color: "#2b1a10", roughness: .6 })); mesh.castShadow = true; mesh.position.set(at[0], TABLE.y, at[2]); mesh.scale.set(1, clamp((at[1] - TABLE.y + .034) / .063, .8, 2.4), 1); room.scene.add(mesh); return { list, mesh }; });
}
function untie(man) { man.straps?.forEach(({ list, mesh }) => { list.forEach(i => { man.body.stuck[i] = 0; }); room.scene.remove(mesh); }); man.straps = null; }
// A thrown thing hits a body, gives it a shove and drops at its feet.
function bounceOff(b) {
  for (const { body } of men) for (let i = 0; i < body.count; i += 1) {
    const a = i * 3, d = [b.p[0] - body.p[a], b.p[1] - body.p[a + 1], b.p[2] - body.p[a + 2]], far = Math.hypot(...d), least = body.size[i] + .035;
    if (far >= least || far < 1e-6) continue; const n = d.map(v => v / far), hard = dot(b.v, n); b.p = add(b.p, n, least - far); if (hard >= 0) return;
    for (let k = 0; k < 3; k += 1) { body.v[a + k] += b.v[k] * .15; b.v[k] = (b.v[k] - n[k] * hard * 1.25) * .3; } if (hard < -1) sound("bounce", { power: .4 }); return;
  }
}
function clearMen() { letGo(); men.forEach(man => { untie(man); man.skin.free(); }); men = []; play.ropes.splice(0).forEach(r => { room.scene.remove(r.mesh); r.mesh.geometry.dispose(); }); play.nails.splice(0).forEach(n => room.scene.remove(n.mesh)); play.bombs.splice(0).forEach(b => room.scene.remove(b.mesh)); }
function fresh() { const many = Math.max(1, men.length); clearMen(); for (let i = 0; i < many; i += 1) addMan(); sound("pop"); }

/* Aim ------------------------------------------------------------------------------------------------------------------- */
function aim(x = mouse.x, y = mouse.y, bend = 0) {
  const beam = room.beam(x, y); if (bend) beam.d = unit(add(beam.d, [Math.random() - .5, Math.random() - .5, Math.random() - .5], bend * 2)); return shoot(beam.o, beam.d);
}
function shoot(o, d, far = 30) { let best = null; for (const man of men) { const hit = man.body.ray(...o, ...d, best ? best.far : far); if (hit) best = { ...hit, man }; } const wall = room.against(o, d); if (wall && (!best || wall.far < best.far)) return { o, d, far: wall.far, spot: wall.spot, way: wall.way, wall }; return best ? { ...best, o, d } : { o, d, far: 6, spot: add(o, d, 6), way: d.map(v => -v), none: true }; }
// Everything between two places on the screen, straight away from you.
function sheet(ax, ay, bx, by, { from = 0, to = 40, edge = 0 } = {}) {
  const a = room.beam(ax, ay), b = room.beam(bx, by), n = unit(cross(a.d, b.d)), o = a.o, d = dot(n, o); if (!Number.isFinite(d) || Math.hypot(...cross(a.d, b.d)) < 1e-4) return null;
  return { n, d, inside(x, y, z) { const v = [x - o[0], y - o[1], z - o[2]], l = Math.hypot(...v); return l > from && l < to && dot(cross(a.d, v), n) >= -edge * l && dot(cross(v, b.d), n) >= -edge * l; } };
}
function cutAll(plane, more) { let rings = 0, grazed = 0; for (const man of men) { const done = man.life.sever({ ...plane, least: more?.least ?? .5 }, more); rings += done.rings; grazed += done.grazed.length; if (done.rings || done.grazed.length) { man.skin.sync(true); ropesAfter(); } } return rings + grazed; }

/* The tools ------------------------------------------------------------------------------------------------------------------ */
const letGo = () => { play.held?.grip.drop(); play.held = null; };
function explode(p, power = 1) {
  sound("blast", { power: Math.min(1.2, power) }); room.shake(power); room.flash.position.set(...p); room.flash.intensity = 60 * power; room.gush.sparks(...p, 0, 1, 0, 46, 5 * power); for (let i = 0; i < 26 * power; i += 1) { const v = [(Math.random() - .5) * 3, Math.random() * 2.4, (Math.random() - .5) * 3]; room.breathe(AIR.flame, ...p, ...v, .16 * power, .3 + Math.random() * .3, { drag: 4 }); if (i % 2) room.breathe(AIR.smoke, ...p, v[0] * .7, v[1] * .6 + .3, v[2] * .7, .22, 2.4, { drag: 2.2, swell: .3 }); }
  for (const man of men) { this2.now = man.life; man.life.blast(p, power); man.skin.sync(true); } ropesAfter();
  for (let i = 0; i < 10; i += 1) { const d = unit([Math.random() - .5, Math.random() * .3 - .1, Math.random() - .5]), w = room.against(p, d); if (w && w.far < 2.4) room.dent(w, 1.6); }
}
function trigger(tool) {
  if (play.wait > 0) return; play.wait = tool.every; play.kick = Math.min(2.4, play.kick + tool.kick); sound(tool.sound, { power: 1 }); room.shake(tool.kick * .16); const mouth = muzzle(); room.flash.position.set(...mouth); room.flash.intensity = 5 + tool.kick * 5; const main = aim();
  room.gush.sparks(...mouth, ...main.d, 5, 4); room.breathe(AIR.flame, ...mouth, ...main.d.map(v => v * 1.4), .035 + tool.kick * .02, .07, { drag: 0 }); room.breathe(AIR.smoke, ...mouth, main.d[0] * .5, .25, main.d[2] * .5, .03, .7, { swell: .12 }); if (!tool.blast && tool.id !== "revolver") { const r = room.camera.matrixWorld.elements; room.shell(...mouth.map((v, k) => v - main.d[k] * .3), r[0] * 1.6, 1.8 + Math.random(), r[2] * 1.6); }
  if (tool.blast) { explode(add(main.spot, main.d, -.05), tool.blast); return; }
  const struck = new Map();
  for (let i = 0; i < (tool.balls || 1); i += 1) {
    let hit = aim(mouse.x, mouse.y, (tool.wild || 0) * (tool.auto && play.kick < .6 ? .4 : 1)); for (let through = 0; through < 3; through += 1) {
      if (hit.none) break; if (hit.wall) { room.dent(hit, tool.power > 1 ? 1.5 : 1); room.gush.sparks(...hit.spot, ...hit.way, hit.wall.steel ? 9 : 3, 2.6); if (!hit.wall.steel) room.breathe(AIR.smoke, ...hit.spot, ...hit.way.map(v => v * .5), .03, .8, { swell: .14 }); sound(hit.wall.steel ? "post" : "wall"); break; }
      const went = hit.man.life.bullet(hit, hit.d, tool); room.breathe(AIR.mist, ...hit.spot, ...hit.way.map(v => v * .5), .04 + tool.power * .03, .5, { swell: .3, drag: 4 }); struck.set(hit.man, [...(struck.get(hit.man) || []), hit]); if (!went.through) break; room.breathe(AIR.mist, ...went.spot, ...hit.d.map(v => v * 1.6), .06 + tool.power * .05, .6, { swell: .5, drag: 4 }); hit = shoot(add(went.spot, hit.d, .01), hit.d);
    }
  }
  // A load of shot from close by, or something very heavy, tears off what it hits.
  if (tool.tear) for (const [man, hits] of struck) if (hits[0].far < (tool.balls ? 2.6 : 9) && hits.length >= (tool.balls ? 4 : 1)) { const h = hits[0], limb = man.body.limb[h.point]; if (limb > 2 || limb === 2) { this2.now = man.life; man.body.wear(); if (man.life.burst(add(h.spot, h.d, .04), tool.tear, limb === 2 ? 4 : 2, 2.6)) { sound("splat"); ropesAfter(); } } }
  if (struck.size) sound("thud", { power: .5 });
}
function chop(tool, ax, ay, bx, by) {
  const wide = Math.hypot(bx - ax, by - ay); play.swing = 0; play.path = [ax, ay, bx, by]; sound("katana", { power: tool.half > .3 ? 1 : .5 }); if (wide < 4) return; let near = Infinity; for (let i = 0; i <= 8; i += 1) { const h = aim(ax + (bx - ax) * i / 8, ay + (by - ay) * i / 8); if (!h.wall && !h.none) near = Math.min(near, h.far); else if (h.wall) play.last.wall = h; } if (near === Infinity) return;
  const plane = sheet(ax, ay, bx, by, { from: near - .12, to: near + tool.bite, edge: .01 }); if (!plane) return; const done = cutAll(plane, { least: .72, apart: .7, deep: Math.min(.09, tool.bite * .4) }); if (done) { sound("chop"); room.shake(.25); }
}
// A chop on one spot: as wide as the blade, at the angle the tool is held.
function chopAt(tool) { const h = play.hit; if (!h) return; const e = room.screen(...h.spot), up = room.camera.matrixWorld.elements, a = -.5 + play.roll, off = [0, 1, 2].map(k => up[k] * Math.cos(a) + up[4 + k] * Math.sin(a)), p = room.screen(...add(h.spot, off, tool.half * 1.15)), q = room.screen(...add(h.spot, off, -tool.half * 1.15)); void e; chop(tool, p[0], p[1], q[0], q[1]); }
// The way the blade lies on the screen, as a direction in the room.
const bladeWay = () => { const e = room.camera.matrixWorld.elements, c = Math.cos(play.roll), s = Math.sin(play.roll); return [0, 1, 2].map(k => e[k] * c + e[4 + k] * s); };
function inject(tool, hit) {
  const { life, body } = hit.man, s = life.s; this2.now = life; sound("inject"); play.swing = 0; life.wound({ spot: hit.rest, long: [0, 1, 0], deep: body.back(hit.point, ...hit.d), size: [.0014, .012, .0014], rough: .0003, corner: hit.corner, bleed: .06 });
  if (tool.id === "revive") { if (life.revive()) { s.want = !mode.lying; tell(T("Hij leeft weer", "He is alive again")); } else tell(T("Zonder hoofd gaat dat niet", "Not without a head")); }
  else if (tool.id === "adrenaline") { s.adrenaline = 22; s.asleep = 0; s.down = 0; s.arrest = 0; if (mode.lying) s.want = true; } else if (tool.id === "clot") s.coagulant = 60; else if (tool.id === "blood") { s.blood = 1; } else if (tool.id === "sleep") s.asleep = 30; else if (tool.id === "helium") s.helium = 14; else if (tool.id === "nitro") { s.bomb = 3; s.bombAt = hit.point; } else if (tool.id === "jelly") { s.jelly = true; body.lumps.forEach(item => { if (item.own < 0) item.stiff = .04; }); } else if (tool.id === "acid") { for (let i = 0; i < 9; i += 1) life.expose("acid", hit.spot, .5, .12); hit.man.melt = { hit, t: 0 }; }
}
function rope(hit) {
  const near = play.ropes.findIndex(r => Math.hypot(...sub(r.now, hit.spot)) < .14); if (near >= 0) { const [r] = play.ropes.splice(near, 1); r.grip.drop(); room.scene.remove(r.mesh); r.mesh.geometry.dispose(); return; } if (hit.wall || hit.none) return;
  const grip = hit.man.body.grab(hit.spot, hit.man.body.of[hit.point], .075, .3); if (!grip) return; const mesh = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, 1, 8), room.ropeLook ||= new THREE.MeshStandardMaterial({ color: "#b59a6a", roughness: .95 })); mesh.castShadow = true; room.scene.add(mesh); const high = clamp(hit.spot[1] + .6, 2.2, 2.45); play.ropes.push({ grip, mesh, man: hit.man, corner: hit.corner, now: hit.spot, goal: hit.spot.slice(), high }); sound("tear");
}
const ropesAfter = () => {};
function nail(hit) {
  if (hit.wall || hit.none) return; const { body } = hit.man, near = play.nails.findIndex(n => Math.hypot(...sub(n.spot, hit.spot)) < .06); if (near >= 0) { const [n] = play.nails.splice(near, 1); n.list.forEach(k => { n.man.body.stuck[k] = 0; }); room.scene.remove(n.mesh); return; }
  const list = []; for (let k = 0; k < body.count; k += 1) if (body.of[k] === body.of[hit.point] && Math.hypot(body.p[k * 3] - hit.spot[0], body.p[k * 3 + 1] - hit.spot[1], body.p[k * 3 + 2] - hit.spot[2]) < .062) list.push(k); if (!list.length) list.push(hit.point); list.forEach(k => { body.stuck[k] = 1; });
  const mesh = new THREE.Mesh(room.nailShape ||= new THREE.CylinderGeometry(.009, .003, .1, 10), room.arsenal.materials.steel || (room.nailLook ||= new THREE.MeshStandardMaterial({ color: "#9aa0a6", metalness: 1, roughness: .35, envMap: room.arsenal.envMap }))); mesh.position.set(...add(hit.spot, hit.d, -.028)); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...hit.d)); room.scene.add(mesh); play.nails.push({ man: hit.man, list, spot: hit.spot, mesh }); hit.man.life.wound({ spot: hit.rest, long: [0, 1, 0], deep: body.back(hit.point, ...hit.d), size: [.005, .03, .005], corner: hit.corner, bleed: .3 }); hit.man.life.hurt(.4); sound("bone");
}
function stitch(hit) {
  if (hit.wall || hit.none) return; const { life } = hit.man; let done = 0; for (const w of life.s.wounds) if (!w.sewn && Math.hypot(...sub(w.spot, hit.rest)) < .05 + w.size[0]) { w.sewn = true; w.bleed = 0; w.size = [w.size[0], Math.min(w.size[1], .004), Math.min(w.size[2], .0012)]; done += 1; } for (const item of life.s.stumps) if (item.flow && Math.hypot(...sub(life.middleOf(item), hit.spot)) < item.wide + .06) { item.flow = 0; done += 1; } if (done) { life.s.holes = true; sound("studs"); }
}
function throwBomb() {
  if (play.wait > 0) return; play.wait = .5; const hit = aim(), mesh = room.arsenal.weapon("grenade"), from = add(muzzle(), hit.d, .1); mesh.position.set(...from); room.scene.add(mesh); const far = Math.hypot(...sub(hit.spot, from)), t = clamp(far / 5.5, .25, .7), v = sub(hit.spot, from).map((d, k) => d / t + (k === 1 ? 4.9 * t : 0)); play.bombs.push({ mesh, p: from, v, t: 1.9 }); sound("grenade");
}
// Fire, water and the like: as long as the button is down.
function stream(tool, dt) {
  const hit = aim(), mouth = tool.id === "shock" ? null : muzzle(), on = !hit.wall && !hit.none, spot = hit.spot, far = Math.hypot(...sub(spot, mouth || hit.o)), way = mouth ? unit(sub(spot, mouth)) : hit.d; play.hiss -= dt; const tick = play.hiss <= 0; if (tick) play.hiss = .15;
  const everyone = (kind, much, reach) => men.forEach(man => { this2.now = man.life; man.life.expose(kind, spot, much * dt, reach); }), r = () => Math.random() - .5;
  if (tool.id === "fire") { for (let i = 0; i < 3; i += 1) { const v = 5 + Math.random() * 2; room.breathe(AIR.flame, ...mouth, way[0] * v + r() * .6, way[1] * v + r() * .6, way[2] * v + r() * .6, .035, Math.min(.7, far / v * 1.1), { swell: .22, drag: .4 }); } if (Math.random() < .3) room.gush.smoke(...spot, .08); everyone("fire", 1.9, .15); room.glowLight.position.set(...spot); room.glowLight.intensity = 3 + Math.random() * 2; if (tick) sound("burning"); }
  else if (tool.id === "water" || tool.id === "pour") { const acid = tool.id === "pour", v = 7.5; for (let i = 0; i < (acid ? 3 : 7); i += 1) room.breathe(acid ? AIR.acid : AIR.water, ...mouth, way[0] * v + r() * .35, way[1] * v + r() * .35 + .5 * far / v * 5, way[2] * v + r() * .35, .006 + Math.random() * .007, 1.2, { weight: 6, drag: 0, long: .3, stop: a => far - Math.hypot(a.x - mouth[0], a.y - mouth[1], a.z - mouth[2]) < 0 && (on && !acid && Math.random() < .35 && room.breathe(AIR.water, ...spot, hit.way[0] + r() * 2, hit.way[1] + Math.random(), hit.way[2] + r() * 2, .005, .5, { weight: 9.8, long: .2 }), true) }); everyone(acid ? "acid" : "water", acid ? 2.4 : 2.6, acid ? .07 : .2); if (on && !acid) { hit.man.life.wash(spot, .13, dt * 3); hit.man.body.push(...spot, ...way.map(q => q * dt * 14), .12); } if (tick) sound(acid ? "fizz" : "spray"); if (acid && on) { hit.man.melt = hit.man.melt && hit.man.melt.t < .3 ? hit.man.melt : { hit, t: 0, slow: true }; if (Math.random() < .3) room.gush.smoke(...spot, .03); } }
  else if (tool.id === "frost") { for (let i = 0; i < 3; i += 1) { const v = 4 + Math.random(); room.breathe(AIR.frost, ...mouth, way[0] * v + r() * .5, way[1] * v + r() * .5, way[2] * v + r() * .5, .03, Math.min(1, far / v * 1.3), { swell: .3, drag: .3 }); } everyone("frost", 2.2, .3); if (tick) sound("freeze"); }
  else if (tool.id === "shock") { const m = muzzle(), a = new THREE.Vector3(...m), b = new THREE.Vector3(...spot); if (tick) { room.bolt(a, b, .09); room.bolt(a, b, .06); sound("zap"); room.flash.position.set(...spot); room.flash.intensity = 10; } room.gush.sparks(...spot, ...hit.way, 1, 2); if (on) { const { s } = hit.man.life; s.volts = Math.max(s.volts, .3); hit.man.life.hurt(dt * .5); hit.man.life.expose("fire", spot, dt * .25, .04); hit.man.jolt = (hit.man.jolt || 0) + dt; if (hit.man.jolt > .8) { hit.man.jolt = 0; if (!s.alive && s.headOn && s.blood > .4 && ["hartstilstand", "bloedverlies"].includes(s.cause)) { hit.man.life.revive({ blood: .5 }); s.want = !mode.lying; tell(T("Hartslag terug", "Heartbeat back")); } else if (s.alive) s.arrest = 0; } } }
  else if (tool.id === "wind") { const v = 16 * dt; for (const man of men) for (let i = 0; i < man.body.count; i += 1) { const e = sub([man.body.p[i * 3], man.body.p[i * 3 + 1], man.body.p[i * 3 + 2]], hit.o), along = dot(e, hit.d), side = Math.hypot(...sub(e, hit.d.map(q => q * along))), f = Math.exp(-((side / .7) ** 2)) * v; for (let k = 0; k < 3; k += 1) man.body.v[i * 3 + k] += hit.d[k] * f; } for (let i = 0; i < 2; i += 1) room.breathe(AIR.frost, mouth[0] + r() * .7, mouth[1] + r() * .7 + .1, mouth[2] + r() * .7, way[0] * 7, way[1] * 7, way[2] * 7, .02, .5, { drag: 0, long: .5 }); if (tick) sound("spray"); }
  else if (tool.id === "magnet") { const goal = add(hit.o, hit.d, play.reach || 2.4); if (!play.act.far) { play.act.far = on ? hit.far : room.look.far; play.reach = play.act.far; } for (const man of men) for (let i = 0; i < man.body.count; i += 1) { const e = sub(goal, [man.body.p[i * 3], man.body.p[i * 3 + 1], man.body.p[i * 3 + 2]]), l = Math.hypot(...e) + .12, f = Math.min(42, 26 / l) * dt; for (let k = 0; k < 3; k += 1) man.body.v[i * 3 + k] = man.body.v[i * 3 + k] * (1 - dt * 2) + e[k] / l * f; man.life.s.down = Math.max(man.life.s.down, .6); } if (Math.random() < .5) room.gush.sparks(...goal, 0, 0, 0, 1, 1); }
}
function press() {
  const tool = play.tool; if (!tool || !inside) return; const hit = play.hit = aim(); play.act = { tool, from: [mouse.x, mouse.y], hit, moved: 0, trail: null, before: hit }; const on = !hit.wall && !hit.none; if (on) this2.now = hit.man.life;
  if (on && hit.man.straps && ["grab", "rope"].includes(tool.how)) untie(hit.man);
  if (tool.how === "grab" && on) { const grip = hit.man.body.grab(hit.spot, hit.man.body.of[hit.point], .1, .26); if (grip) play.held = { grip, far: hit.far * dot(hit.d, forward()), man: hit.man }; sound("glove"); }
  else if (tool.how === "gun") trigger(tool); else if (tool.how === "throw") throwBomb(); else if (tool.how === "rope") rope(hit); else if (tool.how === "nail") nail(hit); else if (tool.how === "stitch") stitch(hit);
  else if (tool.how === "needle" && on) inject(tool, hit); else if (tool.how === "blast") explode(add(hit.spot, hit.d, -.03), 1);
  else if (tool.how === "crush" && on) { const n = hit.man.life.burst(add(hit.spot, hit.d, .05), .12, 4, 3); sound(n ? "splat" : "thud"); room.breathe(AIR.mist, ...hit.spot, 0, .3, 0, .1, .7, { swell: .4 }); }
  else if (tool.how === "blunt") { play.swing = 0; if (on) { hit.man.life.blunt(hit, hit.d, tool.force); sound("thud", { power: 1 }); room.shake(.3); } else if (hit.wall) sound(hit.wall.steel ? "post" : "wall"); }
  else if (tool.how === "saw" && on) { play.act.saw = { hit, deep: .004, from: hit.rest }; }
}
const forward = () => { const e = room.camera.matrixWorld.elements; return [-e[8], -e[9], -e[10]]; };
function drag() {
  const act = play.act; if (!act) return; const { tool } = act, [ax, ay] = act.from; act.moved = Math.max(act.moved, Math.hypot(mouse.x - ax, mouse.y - ay));
  if (tool.how === "line") { $("sz-cut").setAttribute("d", `M${ax} ${ay}L${mouse.x} ${mouse.y}`); }
  else if (tool.how === "stitch") stitch(aim());
  else if (tool.how === "chop") { act.path ||= [[ax, ay, performance.now()]]; act.path.push([mouse.x, mouse.y, performance.now()]); if (act.path.length > 14) act.path.shift(); }
  else if (tool.how === "blade" && act.moved > 5) { const hit = aim(); if (!hit.wall && !hit.none) { this2.now = hit.man.life; if (!act.before.wall && !act.before.none && act.before.man === hit.man) { const cut = hit.man.life.slice(act.before, hit, { deep: tool.deep, wide: tool.thin }, act.trail); if (cut !== act.trail && cut) sound("slice"); if (cut) { act.trail = cut; if (performance.now() - (play.last.slice || 0) > 170) { play.last.slice = performance.now(); sound("slice", { power: .6 }); } } } if (Math.hypot(...sub(hit.spot, act.before.spot || hit.spot)) > .004 || act.before.wall) act.before = hit; } else { act.before = hit; act.trail = null; } }
}
function release() {
  const act = play.act; play.act = null; $("sz-cut").setAttribute("d", ""); letGo(); if (!act || !inside) return; const { tool } = act, [ax, ay] = act.from;
  if (tool.how === "line" && act.moved > 6) { const plane = sheet(ax, ay, mouse.x, mouse.y); if (plane) { const many = cutAll(plane, { least: .5, apart: mode.pause ? .15 : .4, deep: .05 }); if (many) sound("knife"); else sound("katana", { power: .3 }); } }
  else if (tool.how === "blade" && act.moved <= 5) { const { hit } = act; play.swing = 0; if (!hit.wall && !hit.none) { this2.now = hit.man.life; const r = room.camera.matrixWorld.elements; hit.man.life.stab(hit, hit.d, { deep: tool.stab, wide: tool.wide }, [0, 1, 2].map(k => r[4 + k] * Math.cos(play.roll) - r[k] * Math.sin(play.roll))); sound("knife"); } }
  else if (tool.how === "chop") { if (act.moved < 26) { play.hit = act.hit; chopAt(tool); } else { const list = act.path || [], a = list[0] || act.from; chop(tool, a[0], a[1], mouse.x, mouse.y); } }
}
// Things that go on for as long as the button is down.
function keepOn(dt) {
  const act = play.act; if (!act) return; const { tool } = act; if (tool.how === "gun" && tool.auto) trigger(tool); else if (tool.how === "hold") stream(tool, dt);
  else if (tool.how === "saw") {
    if (tool.motor && (play.hiss -= dt) < 0) { play.hiss = .085; sound("motor", { power: act.saw ? 1 : .4 }); } const { saw } = act; if (!saw) { const h = aim(); if (!h.wall && !h.none) act.saw = { hit: h, deep: .004 }; return; }
    const pace = tool.motor ? 1 : clamp(.35 + mouse.fast / 260, 0, 1); mouse.fast *= Math.exp(-dt * 6); if (!tool.motor && pace > .15 && (play.hiss -= dt) < 0) { play.hiss = .16; sound("sawing"); } if (pace < .05) return; const { hit } = saw, { life, body } = hit.man, c = hit.corner, spot = life.at(c), e = room.camera.matrixWorld.elements, up = bladeWay(), inward = body.back(hit.point, ...hit.d), long = body.back(hit.point, ...up); this2.now = life; saw.deep += tool.speed * pace * dt;
    const thick = (() => { for (let t = .01; t < .5; t += .006) if (body.depthAt(...add(hit.rest, unit(inward), t)) > 0) return t; return .5; })(); if (!saw.wound) { saw.wound = life.wound({ spot: hit.rest, long, deep: inward, size: [.03, .01, .0032], rough: .0024, corner: c, bleed: 1.2, spurt: .4 }); } saw.wound.size[1] = saw.deep; saw.wound.size[0] = Math.min(.1, .025 + saw.deep * .7); life.s.holes = true; life.hurt(dt * 1.6);
    if (Math.random() < dt * (tool.motor ? 50 : 16)) { life.gush(spot, [e[4] * .6 - hit.d[0] * .5, .8, e[6] * .6 - hit.d[2] * .5], tool.motor ? .5 : .15, 2.6, .5); life.soak(c, .3, .03); } if (tool.motor) { room.shake(.03); body.push(...spot, (Math.random() - .5) * .6, (Math.random() - .5) * .6, (Math.random() - .5) * .6, .1); if (Math.random() < .2) room.gush.smoke(...muzzle(), .02); }
    if (saw.deep > thick * .92) { const n = unit(cross(hit.d, up)), done = life.sever({ n, d: dot(n, spot), least: .6, inside: (x, y, z) => Math.hypot(x - spot[0], y - spot[1], z - spot[2]) < Math.max(.16, thick * 1.25) }, { apart: .6 }); if (!done.rings && saw.deep < .3) { saw.deep += .02; } else act.saw = null; sound("bone"); }
  }
}

/* What you hold in your hand ------------------------------------------------------------------------------------------------- */
const hand = { group: null, kind: "", glove: null, tip: .3, at: null };
function hold(tool) {
  hand.group?.removeFromParent(); hand.group = null; hand.kind = tool.id; if (!tool || ["hands", "powers"].includes(tool.set)) return; const kind = tool.set === "needles" ? "syringe" : tool.id, model = room.arsenal.weapon(kind), box = new THREE.Box3().setFromObject(model); hand.tip = box.max.x; hand.group = new THREE.Group(); hand.group.add(model);
  if (tool.ink) { const ink = new THREE.Mesh(new THREE.CylinderGeometry(.0075, .0075, .05, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: tool.ink, emissive: tool.ink, emissiveIntensity: .5, roughness: .2 })); ink.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, 0); hand.group.add(ink); }
  if (tool.set !== "guns" || !["bazooka", "minigun"].includes(tool.id)) { hand.glove ||= room.arsenal.hand("#3f7fb0", "#dfe6ea"); hand.group.add(hand.glove); } hand.group.traverse(item => { item.castShadow = tool.set !== "guns"; }); room.scene.add(hand.group);
}
const inView = (x, y, z) => { const e = room.camera.matrixWorld.elements; return [0, 1, 2].map(k => e[k] * x + e[4 + k] * y - e[8 + k] * z + e[12 + k]); };
const muzzle = () => (play.tool?.set === "guns" && hand.at ? hand.at : inView(.16, -.17, .5));
function carry(dt) {
  play.swing += dt; play.kick *= Math.exp(-dt * 9); play.wait -= dt; const tool = play.tool, { group } = hand; if (!group) return; group.visible = mouse.there || coarse.matches; const target = play.hit || aim(), e = room.camera.matrixWorld.elements, right = [e[0], e[1], e[2]], up = [e[4], e[5], e[6]], X = new THREE.Vector3(), Y = new THREE.Vector3(...up), Z = new THREE.Vector3(), m = new THREE.Matrix4();
  if (tool.set === "guns") {
    const at = inView(.17, -.16 + Math.min(.03, play.kick * .015), .46 - Math.min(.12, play.kick * .05)), k = Math.min(.5, play.kick * .16); X.set(...unit(sub(target.spot, at))).addScaledVector(Y, k).normalize(); Z.crossVectors(X, Y).normalize(); Y.crossVectors(Z, X); m.makeBasis(X, Y, Z); group.quaternion.setFromRotationMatrix(m); group.position.set(...at); group.scale.setScalar(.8); hand.at = add(at, X.toArray(), hand.tip * .8); return;
  }
  // Blades, hammers and needles come from the lower right, with the tip on the spot.
  const pressed = play.act && play.act.tool === tool, heavy = ["chop", "blunt"].includes(tool.how), swing = heavy ? Math.max(0, 1 - play.swing / .26) : Math.max(0, 1 - play.swing / .16), deep = tool.how === "blade" ? (pressed && play.act.moved > 5 ? tool.deep * 1.4 : swing * tool.stab) : tool.how === "saw" ? (play.act?.saw?.deep || 0) - .04 : tool.how === "needle" ? swing * .03 : 0, gap = pressed || swing > 0 ? 0 : heavy ? .1 : .03, flat = tool.how === "saw";
  const lean = tool.how === "chop" ? .35 : .55; let dir = unit([0, 1, 2].map(k => -right[k] * lean + up[k] * (heavy ? -.1 : .42) + target.d[k] * .85)); if (flat) { const w = bladeWay(); dir = unit([0, 1, 2].map(k => -w[k] * .5 + target.d[k] * .22)); } if (heavy) { const a = 1.2 - swing * 1.5 - (pressed ? -.35 : 0); dir = unit([0, 1, 2].map(k => dir[k] * Math.cos(a - .5) + up[k] * Math.sin(a - .5) * (tool.how === "chop" ? 1 : .9))); }
  const reach = flat ? hand.tip * .55 : hand.tip, spot = add(target.spot, dir, deep - gap), at = add(spot, dir, -reach); if (flat && play.act) { const w = Math.sin(performance.now() * (tool.motor ? .09 : .012)) * (tool.motor ? .003 : .05); at.forEach((v, k) => { at[k] = v + dir[k] * w; }); }
  X.set(...dir); if (tool.how === "blade") Y.set(...target.d).multiplyScalar(-1).addScaledVector(X, .2); if (flat) Y.set(...target.d).negate().addScaledVector(X, .01); Z.crossVectors(X, Y).normalize(); Y.crossVectors(Z, X).normalize(); m.makeBasis(X, Y, Z); const q = new THREE.Quaternion().setFromRotationMatrix(m), f = 1 - Math.exp(-dt * 38); if (!hand.warm) { group.quaternion.copy(q); group.position.set(...at); hand.warm = true; } group.quaternion.slerp(q, f); group.position.lerp(X.set(...at), f); group.scale.setScalar(1);
}

/* The clock -------------------------------------------------------------------------------------------------------------------------- */
function tick(now) {
  if (!open) return; frame = requestAnimationFrame(tick); const real = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!room || document.hidden) return;
  spare = Math.min(.04, spare + real); if (spare < .0145) return; const dt = Math.min(.034, spare); spare = 0; advance(dt); room.render(); heart(dt);
}
function advance(dt) {
  const rate = mode.pause ? 0 : mode.slow ? .2 : 1, t = dt * rate; turnView(dt); play.hit = inside && (mouse.there || play.act) && !play.held ? aim() : play.held ? null : play.hit; room.update(dt, mode.pause); if (rate) room.glowLight.intensity *= Math.exp(-dt * 8);
  if (inside && play.act && (rate || play.act.tool.how === "saw")) keepOn(dt); carry(dt);
  if (play.held) { const b = room.beam(mouse.x, mouse.y), far = play.held.far / Math.max(.2, dot(b.d, forward())), goal = add(b.o, b.d, far); play.held.grip.move([clamp(goal[0], -HALF, HALF), clamp(goal[1], .03, HIGH), clamp(goal[2], -HALF, HALF)]); play.held.man.life.s.down = Math.max(play.held.man.life.s.down, .5); }
  if (t > 0) {
    for (const man of men) { this2.now = man.life; const s = man.life.s; if (mouse.there) { const h = man.body.home, c = room.camera.position, a = Math.atan2(-(c.z - man.life.root.z), c.x - man.life.root.x) - man.life.root.turn; void h; s.gaze = [Math.atan2(Math.sin(a), Math.cos(a)), .06]; } man.life.update(t); }
    men.forEach((man, i) => { this2.now = man.life; man.body.step(t, { boxes: BOXES, half: HALF, roof: HIGH, gravity: mode.light ? 0 : 9.8, slip: false, pull: man.life.pull, others: i ? [] : men.slice(1).map(m => m.body), parts: play.slowPc ? 3 : 4 }); man.body.wear(); man.life.skin(t); drip(man, t); });
    for (const b of play.bombs) { b.t -= t; b.v[1] -= 9.8 * t; b.p = add(b.p, b.v, t); bounceOff(b); const low = room.onTable(b.p[0], b.p[2]) && b.p[1] > TABLE.y - .08 ? TABLE.y + .03 : .03; if (b.p[1] < low) { b.p[1] = low; b.v = [b.v[0] * .6, -b.v[1] * .35, b.v[2] * .6]; if (Math.abs(b.v[1]) > .4) sound("bounce", { power: .3 }); } for (const k of [0, 2]) if (Math.abs(b.p[k]) > HALF - .04) { b.p[k] = Math.sign(b.p[k]) * (HALF - .04); b.v[k] *= -.4; } b.mesh.position.set(...b.p); b.mesh.rotation.x += b.v[2] * t * 6; b.mesh.rotation.z -= b.v[0] * t * 6; } play.bombs = play.bombs.filter(b => { if (b.t > 0) return true; room.scene.remove(b.mesh); explode(b.p, 1.1); return false; });
  } else if (play.held) for (const man of men) { man.body.wear(); }
  for (const r of play.ropes) { const { body } = r.man, i = r.corner * 3, p = r.now = [body.at[i], body.at[i + 1], body.at[i + 2]]; r.goal[1] += (r.high - r.goal[1]) * Math.min(1, t * 1.6); r.grip.move(r.goal); r.man.life.s.down = Math.max(r.man.life.s.down, .6); const long = HIGH - p[1]; r.mesh.position.set((p[0] + r.goal[0]) / 2, p[1] + long / 2, (p[2] + r.goal[2]) / 2); r.mesh.scale.set(1, long, 1); r.mesh.rotation.set(Math.atan2(r.goal[2] - p[2], long), 0, -Math.atan2(r.goal[0] - p[0], long)); }
  for (const n of play.nails) { const k = n.list[0], e = n.home ||= [0, 1, 2].map(m => n.spot[m] - n.man.body.p[k * 3 + m]); n.spot = [0, 1, 2].map(m => n.man.body.p[k * 3 + m] + e[m]); }
  for (const man of men) { const { life, skin } = man, u = skin.skin.uniforms, s = life.s; u.uTime.value += t; u.uPale.value += (clamp((1 - s.blood) * 1.4 + (s.alive ? 0 : .22), 0, 1) - u.uPale.value) * Math.min(1, dt); const shut = s.asleep > 0 || (!s.alive && s.cause === "bloedverlies") ? 1 : s.alive && Math.sin(s.age * 1.7) > .993 ? 1 : 0; u.uShut.value += (shut - u.uShut.value) * Math.min(1, dt * 16); if (life.holes()) skin.skin.sync(s.wounds); skin.sync(life.painted()); }
}
// Burning, smoking, melting: what a body gives off by itself.
function drip(man, t) {
  const { body, life } = man; let light = 0; for (let i = 0; i < body.count; i += 1) if (body.fire[i] > .1) { light += body.fire[i]; if (Math.random() < t * Math.min(5, 90 / (light + 8)) * body.fire[i]) room.gush.flame(body.p[i * 3], body.p[i * 3 + 1] + body.size[i] * .6, body.p[i * 3 + 2], .055 + body.fire[i] * .05); if (Math.random() < t * .8) room.gush.smoke(body.p[i * 3], body.p[i * 3 + 1] + .15, body.p[i * 3 + 2], .07); } if (light > .3) { room.glowLight.position.set(life.root.x, .9, life.root.z + .3); room.glowLight.intensity = Math.min(5, 1.5 + light * .2) * (.8 + Math.random() * .4); if (Math.random() < t * 5) sound("burning"); }
  if (man.melt) { const m = man.melt; m.t += t; if (!m.wound) m.wound = life.wound({ spot: m.hit.rest, long: [0, 1, 0], deep: body.back(m.hit.point, ...m.hit.d), size: [.006, .006, .006], rough: .009, corner: m.hit.corner, bleed: .5 }); const g = Math.min(.062, .008 + m.t * .009); m.wound.size = [g, g * .95, g * .9]; life.s.holes = true; life.expose("acid", life.at(m.hit.corner), t * .8, .06 + g); if (Math.random() < t * 4) { room.gush.smoke(...life.at(m.hit.corner), .02); sound("fizz"); } if (m.t > (m.slow ? 2.4 : 6)) { if (!m.slow) { this2.now = life; life.burst(life.at(m.hit.corner), .1, 2, .6); } man.melt = null; } }
}
// The camera walks along with him, until you move it yourself.
let follow = true;
function turnView(dt) {
  const man = play.man || men[0]; if (follow && man && !mouse.orbit && !play.act && !play.held && !mode.pause) { const { p, count, limb } = man.body; let x = 0, y = 0, z = 0, n = 0; for (let i = 0; i < count; i += 1) if (limb[i] < 2) { x += p[i * 3]; y += p[i * 3 + 1]; z += p[i * 3 + 2]; n += 1; } const L = room.look, f = Math.min(1, dt * 2.6); L.x += (clamp(x / n, -2.4, 2.4) - L.x) * f; L.y += (clamp(y / n - .18, .25, 1.7) - L.y) * f; L.z += (clamp(z / n, -2.4, 2.4) - L.z) * f; }
  if (keys.size) { const s = dt * 1.8, L = room.look; if (keys.has("ArrowLeft")) L.yaw -= s; if (keys.has("ArrowRight")) L.yaw += s; if (keys.has("ArrowUp")) L.pitch = clamp(L.pitch + s * .6, -.35, 1.45); if (keys.has("ArrowDown")) L.pitch = clamp(L.pitch - s * .6, -.35, 1.45); } }

/* The panel with his heart ------------------------------------------------------------------------------------------------------------- */
const trace = new Float32Array(220); let traceAt = 0, since = 9, shown = "";
function heart(dt) {
  const man = play.held?.man || (play.hit?.man && men.includes(play.hit.man) ? play.hit.man : null) || play.man || men[0]; if (!man) return; play.man = men.includes(man) ? man : men[0]; const s = play.man.life.s; if (!mode.pause) { since = play.beat ? 0 : since + dt; play.beat = 0; const w = Math.max(1, Math.round(dt * 90)); for (let i = 0; i < w; i += 1) { const t = since + i / 90, v = s.alive ? Math.exp(-(((t - .05) / .014) ** 2)) * 1 - Math.exp(-(((t - .085) / .016) ** 2)) * .34 + Math.exp(-(((t - .24) / .04) ** 2)) * .2 : 0; trace[traceAt] = v + (s.volts > 0 ? Math.random() - .5 : (Math.random() - .5) * .02); traceAt = (traceAt + 1) % trace.length; } }
  const c = $("sz-heart").getContext("2d"), W = 440, H = 88; c.clearRect(0, 0, W, H); c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = s.alive ? "#f4f1ea" : "#ff2438"; c.beginPath(); for (let i = 0; i < trace.length; i += 1) { if ((i - traceAt + trace.length) % trace.length < 8) { c.stroke(); c.beginPath(); continue; } c.lineTo(i / trace.length * W, H * .66 - trace[i] * H * .52); } c.stroke();
  const state = !s.alive ? T("Dood", "Dead") : s.asleep > 0 ? T("Bewusteloos", "Unconscious") : s.pain > 1.4 ? T("Veel pijn", "In agony") : s.pain > .4 ? T("Pijn", "In pain") : T("Leeft", "Alive"), text = `${state}|${Math.round(s.heart)}`; if (text !== shown) { shown = text; $("sz-state").textContent = state; $("sz-state").classList.toggle("is-dead", !s.alive); $("sz-bpm").textContent = `${s.alive ? Math.round(s.heart) : 0}`; } $("sz-blood").style.scale = `${s.blood.toFixed(3)} 1`;
}

/* Buttons ------------------------------------------------------------------------------------------------------------------------------------ */
const TOP = [
  ["pause", ["Pauze", "Pause"], "Space", () => { mode.pause = !mode.pause; }, () => mode.pause], ["slow", ["Traag", "Slow"], "KeyT", () => { mode.slow = !mode.slow; }, () => mode.slow], ["light", ["Zweven", "No gravity"], "KeyG", () => { mode.light = !mode.light; }, () => mode.light],
  ["table", ["Op tafel", "On table"], "KeyB", () => { mode.lying = !mode.lying; if (mode.lying && men[0]) { play.ropes.length || lay(men[0]); men[0].skin.sync(true); if (play.ropes.length) fresh(); view(true); } else { men.forEach(m => { untie(m); m.life.s.want = true; m.life.s.down = 0; }); view(); } }, () => mode.lying],
  ["two", ["Tweede", "Second"], "KeyM", () => { if (men.length > 1) { const many = men; letGo(); play.ropes.filter(r => r.man === many[1]).forEach(r => { room.scene.remove(r.mesh); }); play.ropes = play.ropes.filter(r => r.man !== many[1]); play.nails.filter(n => n.man === many[1]).forEach(n => room.scene.remove(n.mesh)); play.nails = play.nails.filter(n => n.man !== many[1]); many.pop().skin.free(); } else addMan(); }, () => men.length > 1],
  ["fresh", ["Nieuw", "New"], "KeyN", fresh], ["clean", ["Schoon", "Clean"], "KeyC", () => { room.clean(); sound("spray"); }],
  ["sound", ["Geluid", "Sound"], "", () => noise.setOn(!noise.isOn()), () => noise.isOn()], ["music", ["Muziek", "Music"], "", () => noise.setMusic(!noise.isMusicOn()), () => noise.isMusicOn()], ["door", ["Stoppen", "Leave"], "Escape", () => close()]
];
const keyName = code => ({ Space: T("Spatie", "Space"), Escape: "Esc" })[code] || code.replace("Key", "");
function press2(id) { const item = TOP.find(([key]) => key === id); if (!item || !room) return; item[3](); paint(); }
function paint() {
  if (!open) return; $("sz-paused").textContent = mode.pause ? T("Pauze", "Paused") : ""; stage.dataset.pause = mode.pause;
  TOP.forEach(([id, , , , on]) => { const b = $("sz-top").querySelector(`[data-do=${id}]`); if (b && on) b.setAttribute("aria-pressed", on()); });
  $("sz-sets").querySelectorAll("button").forEach(b => { const on = b.dataset.set === play.tool?.set; b.setAttribute("aria-selected", on); }); $("sz-list").querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.tool === play.tool?.id));
}
function choose(id, quiet) {
  const tool = TOOLS.find(item => item.id === id) || TOOLS[0], other = tool.set !== play.tool?.set; release(); play.tool = tool; play.last[tool.set] = tool.id; hand.warm = false; hold(tool); if (other) shelf(); store({ tool: tool.id }); paint(); stage.dataset.how = tool.how; const tip = tool.tip || DO[tool.how]; if (!quiet) { sound("move"); if (tip) tell(`${T(tool.nl, tool.en)}. ${T(...tip)}`); } $("sz-list").querySelector(`[data-tool=${tool.id}]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function shelf() { $("sz-list").replaceChildren(...TOOLS.filter(t => t.set === play.tool.set).map(tool => { const b = el("button"); b.type = "button"; b.dataset.tool = tool.id; b.setAttribute("role", "option"); const art = el("span", "sz-art"); if (ICON[tool.id]) art.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${ICON[tool.id]}</svg>`; else { const from = pictures[tool.set === "needles" ? "syringe" : tool.id]; if (from) { const c = Object.assign(document.createElement("canvas"), { width: from.width, height: from.height }), g = c.getContext("2d"); g.drawImage(from, 0, 0); art.append(c); } if (tool.ink) art.style.setProperty("--ink2", tool.ink); } b.append(art, el("b", "", T(tool.nl, tool.en))); if (tool.ink) b.classList.add("is-ink"); b.addEventListener("click", () => choose(tool.id)); return b; })); }
function build() {
  $("sz-top").replaceChildren(...TOP.map(([id, name, key, , on]) => { const b = el("button"); b.type = "button"; b.dataset.do = id; b.append(el("b", "", T(...name))); if (key) b.append(el("kbd", "", keyName(key))); if (on) b.setAttribute("aria-pressed", "false"); b.addEventListener("click", () => { b.blur(); press2(id); }); return b; }));
  $("sz-sets").replaceChildren(...SETS.map(([id, nl, en], i) => { const b = el("button"); b.type = "button"; b.dataset.set = id; b.setAttribute("role", "tab"); b.append(el("kbd", "", i + 1), el("b", "", T(nl, en))); b.addEventListener("click", () => { b.blur(); choose(play.last[id] || TOOLS.find(t => t.set === id).id); }); return b; }));
  $("sz-word").textContent = T("Eén pop van vlees, een kast vol gereedschap. Snijd waar je wilt.", "One doll of flesh, a cupboard full of tools. Cut wherever you like."); $("sz-keys").replaceChildren(...(coarse.matches ? [[T("Eén vinger", "One finger"), T("gereedschap gebruiken", "use the tool")], [T("Twee vingers", "Two fingers"), T("draaien en zoomen", "turn and zoom")]] : [[T("Linkermuis", "Left mouse"), T("gereedschap gebruiken", "use the tool")], [T("Rechtermuis", "Right mouse"), T("rondkijken", "look around")], [T("Scroll", "Scroll"), T("zoomen", "zoom")], ["1 – 5", T("ander soort gereedschap", "another kind of tool")], ["Q  E", T("vorige, volgende", "previous, next")], ["R", T("mes draaien", "turn the blade")]]).map(([k, v]) => { const li = el("li"); li.append(el("kbd", "", k), el("span", "", v)); return li; }));
  $("sz-gore").replaceChildren(el("span", "", T("Bloed", "Blood")), ...[[0, "Weinig", "Little"], [1, "Normaal", "Normal"], [2, "Veel", "Lots"]].map(([v, nl, en]) => { const b = el("button", "", T(nl, en)); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", v === play.gore); b.addEventListener("click", () => { play.gore = v; store({ gore: v }); men.forEach(m => { m.skin.skin.uniforms.uGore.value = v ? 1 : .35; }); build(); }); return b; })); $("sz-start").textContent = room ? T("Naar binnen", "Go in") : T("Zaal klaarzetten…", "Preparing the room…"); $("sz-start").disabled = !room; $("sz-leave").textContent = T("Terug", "Back");
}
function view(table) { follow = true; Object.assign(room.look, table ? { x: 0, y: .95, z: TABLE.z, yaw: .12, pitch: .62, far: 2.35 } : { x: 0, y: .98, z: .2, yaw: .3, pitch: .13, far: stage.clientWidth < stage.clientHeight ? 3.9 : 3.35 }); }

/* Mouse, fingers and keys --------------------------------------------------------------------------------------------------------------------------- */
const fingers = new Map(), keys = new Set(); let pinch = null;
const point = event => { const r = canvas.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top; mouse.fast += Math.hypot(x - mouse.x, y - mouse.y); mouse.x = x; mouse.y = y; mouse.there = true; const dot2 = $("sz-dot"); dot2.style.translate = `${x}px ${y}px`; };
function orbit(dx, dy) { const L = room.look; L.yaw -= dx * .0062; L.pitch = clamp(L.pitch + dy * .005, -.35, 1.45); }
function pan(dx, dy) { follow = false; const L = room.look, s = L.far * .0013, e = room.camera.matrixWorld.elements; L.x = clamp(L.x - (e[0] * dx) * s, -2.4, 2.4); L.z = clamp(L.z - (e[2] * dx) * s, -2.4, 2.4); L.y = clamp(L.y + dy * s, .1, 2.4); }
function zoom(f) { room.look.far = clamp(room.look.far * f, .45, 5.4); }
canvas.addEventListener("pointerdown", event => {
  if (!inside) return; event.preventDefault(); try { canvas.setPointerCapture(event.pointerId); } catch { /* already gone */ } fingers.set(event.pointerId, [event.clientX, event.clientY]);
  if (event.pointerType === "touch" && fingers.size === 2) { play.act = null; letGo(); $("sz-cut").setAttribute("d", ""); const [a, b] = [...fingers.values()]; pinch = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; return; }
  point(event); if (event.button === 0) press(); else mouse.orbit = event.button === 2 ? 1 : 2;
});
canvas.addEventListener("pointermove", event => {
  if (!inside) return; const was = fingers.get(event.pointerId), dx = was ? event.clientX - was[0] : event.movementX, dy = was ? event.clientY - was[1] : event.movementY; if (was) fingers.set(event.pointerId, [event.clientX, event.clientY]);
  if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()], next = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; orbit(next[0] - pinch[0], next[1] - pinch[1]); if (pinch[2] > 10) zoom(pinch[2] / Math.max(10, next[2])); pinch = next; return; }
  if (mouse.orbit) { (mouse.orbit === 1 ? orbit : pan)(dx, dy); return; } point(event); if (play.act) for (const e of (play.act.tool.how === "blade" && event.getCoalescedEvents?.().slice(-3)) || [event]) { point(e); drag(); }
});
const lift = event => { fingers.delete(event.pointerId); if (pinch) { if (!fingers.size) pinch = null; return; } if (mouse.orbit) { mouse.orbit = 0; return; } if (event.type === "pointercancel") { play.act = null; letGo(); $("sz-cut").setAttribute("d", ""); } else if (event.button === 0) { point(event); release(); } if (event.pointerType === "touch") mouse.there = false; };
canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift); canvas.addEventListener("pointerleave", () => { if (!play.act) mouse.there = false; }); canvas.addEventListener("contextmenu", event => event.preventDefault());
canvas.addEventListener("wheel", event => { if (!inside) return; event.preventDefault(); const f = Math.exp(clamp(event.deltaY, -120, 120) * .0012); if (play.held) play.held.far = clamp(play.held.far / f, .4, 6); else if (play.act?.far) play.reach = clamp(play.reach / f, .5, 6); else zoom(f); }, { passive: false });
document.addEventListener("keydown", event => {
  if (!open || event.ctrlKey || event.metaKey || event.altKey) return; if (event.code === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); close(); return; } if (!inside) { if (event.code === "Tab") trap(event); return; } if (event.code === "Tab") { trap(event); return; }
  if (event.code.startsWith("Arrow")) { keys.add(event.code); event.preventDefault(); return; } if (event.repeat) return; const at = /^Digit([1-5])$/.exec(event.code); if (at) { const [id] = SETS[at[1] - 1]; choose(play.last[id] || TOOLS.find(t => t.set === id).id); return; }
  if (event.code === "KeyQ" || event.code === "KeyE") { const list = TOOLS.filter(t => t.set === play.tool.set), i = list.indexOf(play.tool); choose(list[(i + (event.code === "KeyE" ? 1 : list.length - 1)) % list.length].id); return; } const item = TOP.find(([, , key]) => key && key === event.code); if (item) { event.preventDefault(); press2(item[0]); } else if (event.code === "KeyR") { play.roll = (play.roll + Math.PI / 4) % Math.PI; sound("move"); }
}, true);
document.addEventListener("keyup", event => { keys.delete(event.code); if (open && event.code === "Space" && document.activeElement?.closest("#sz-stage")) event.preventDefault(); });
function trap(event) { const list = [...stage.querySelectorAll("button:not([disabled])")].filter(b => b.offsetParent); if (!list.length) return; const first = list[0], end = list.at(-1); if (event.shiftKey && document.activeElement === first) { event.preventDefault(); end.focus(); } else if (!event.shiftKey && (document.activeElement === end || !stage.contains(document.activeElement))) { event.preventDefault(); first.focus(); } }
window.addEventListener("blur", () => { keys.clear(); play.act = null; letGo(); }); window.addEventListener("resize", () => { if (open && room) room.resize(); }); window.addEventListener("archive:language-changed", () => { if (open) { build(); if (play.tool) shelf(); paint(); } });
canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); if (open && room) { tell(T("De tekenkaart viel weg. Open de zaal opnieuw.", "The graphics card dropped out. Open the room again.")); setTimeout(close, 1800); } });

/* Going in and out ----------------------------------------------------------------------------------------------------------------------------------------- */
export const isOpen = () => open;
export async function openRoom() {
  if (open) return; open = true; returnTo = document.activeElement; const saved = stored(); play.gore = [0, 1, 2].includes(saved.gore) ? saved.gore : 1; stage.classList.remove("hidden"); stage.dataset.screen = "door"; document.documentElement.classList.add("sz-open"); build(); $("sz-leave").focus();
  try {
    THREE = await loadThree(); source = await loadBody(); await document.fonts?.load?.("900 40px Anton").catch(() => {}); if (!open) return;
    const small = coarse.matches || (navigator.hardwareConcurrency || 8) < 4; room = createRoom(THREE, canvas, source, { small, calm: calm.matches }); room.resize(small ? 1 : 1.6); pictures = room.arsenal.portraits(TOOLS.filter(t => ["blades", "guns"].includes(t.set)).map(t => t.id).concat("syringe"), 240, 120); men = []; addMan(); view(); Object.assign(room.eased, room.look);
    await room.renderer.compileAsync(room.scene, room.camera); if (!open) { shut(); return; } play.tool = null; choose(TOOLS.some(t => t.id === saved.tool) ? saved.tool : "line", true); last = performance.now(); frame = requestAnimationFrame(tick); build(); $("sz-start").focus();
  } catch (error) { console.error(error); if (open) { $("sz-start").textContent = T("Dit lukt niet op dit apparaat", "This does not work on this device"); $("sz-word").textContent = T("De zaal heeft WebGL 2 nodig. Probeer het nog eens of gebruik een andere browser.", "The room needs WebGL 2. Try again or use another browser."); } }
}
function enter() { if (!room) return; inside = true; stage.dataset.screen = "play"; noise.open(SONGS, false, title => tell(`♪ ${title}`)); const tip = play.tool.tip || DO[play.tool.how]; setTimeout(() => { if (inside) tell(`${T(play.tool.nl, play.tool.en)}. ${T(...tip)}`); }, 700); paint(); document.activeElement?.blur(); }
function shut() { cancelAnimationFrame(frame); if (room) { clearMen(); hand.group?.removeFromParent(); hand.group = hand.glove = null; room.free(); } room = null; }
export function close() { if (!open) return; const was = inside; open = inside = false; mode.pause = mode.slow = mode.light = mode.lying = false; keys.clear(); fingers.clear(); pinch = null; play.act = null; play.man = null; play.hit = null; play.held = null; mouse.orbit = 0; if (was) noise.close(); shut(); stage.classList.add("hidden"); document.documentElement.classList.remove("sz-open"); returnTo?.focus?.(); }
$("sz-start").addEventListener("click", enter); $("sz-leave").addEventListener("click", close);
// For the test page only: the same things the mouse does.
export const inner = { get room() { return room; }, get men() { return men; }, mode, mouse, play, advance, choose, press, drag, stop() { follow = false; }, release, aim, fresh, lay, view, press2, explode, TOOLS };
