// The rules and physics of football: eleven against eleven. No DOM, clock or Math.random:
// the same state and the same input give the same match, so every browser can work ahead by
// itself and only has to be corrected now and then (see voetbal-net.js).
//
// Metres and seconds. x runs from goal to goal, z across, y up. Men 0-10 are team 1, men
// 11-21 team 2; 0 and 11 keep the goal. Seats are people: 0-3 play for team 1, 4-7 for
// team 2. A person is one footballer for the whole match (g.pick); the others think for
// themselves (voetbal-bots.js). Only a shootout is different: there you take turns.
import { createLife } from "./voetbal-leven.js?v=editie-31";
export const RATE = 60;
const DT = 1 / RATE;
export const PITCH = { x: 50, z: 32, goal: 3.66, bar: 2.44, depth: 2.1, box: 16, boxZ: 19.5, small: 5.5, smallZ: 9.2, spot: 11, ring: 9.15, edgeX: 56, edgeZ: 37 };
export const MAN = { r: .4, h: 1.8 };
export const MEN = 22, SEATS = 8;
// Everybody on the pitch who is not a footballer has a place of his own: men from the van, people
// out of the stands, two medics and the referee. They count on after the footballers: 22 and up.
// Beside the 22: 16 places for everybody else, and 55 more for when the heavies really come.
export const GANG = 60, MOB = 16 + GANG - 5, SORT = { none: 0, thug: 1, fan: 2, medic: 3, ref: 4, police: 5, front: 6, shade: 7, para: 8, streak: 9 }, REF = MEN + 15;
export const thugAt = n => (n < 5 ? n : n + 11);
export const PHASE = { stop: 0, set: 1, play: 2, goal: 3, half: 4, shot: 5, over: 6 };
export const KINDS = ["kickoff", "throw", "corner", "goalkick", "free", "penalty"];
export const HOLD = 48;                    // ticks for full power
export const FUEL = 1800;                  // ticks somebody can sprint: half a minute
export const ACT = { none: 0, pass: 1, shoot: 2, lob: 3 };
export const HEALTH = 100;
// The secret cupboard (see fire below). clip: shots before a reload (0 needs none); cool, load:
// ticks; far: metres; harm of 100; wide: spread; push: how hard it throws somebody back.
export const GUNS = [null,
  { name: "ak", kind: "ray", clip: 30, cool: 6, load: 126, far: 55, harm: 28, wide: .035, push: 3, kick: .25, modes: { semi: { wide: .3, harm: 1.35 } } },
  { name: "shotgun", kind: "cone", clip: 6, cool: 44, load: 140, far: 17, harm: 125, wide: 0, push: 9, kick: 2.6, modes: { first: "semi", auto: { cool: 19, harm: .62 } } },
  { name: "minigun", kind: "ray", clip: 150, cool: 3, load: 200, far: 45, harm: 17, wide: .09, push: 2, kick: .18, heavy: .55 },
  { name: "sniper", kind: "ray", clip: 5, cool: 62, load: 150, far: 105, harm: 250, wide: 0, push: 9, kick: 2, through: true },
  { name: "deagle", kind: "ray", clip: 7, cool: 19, load: 90, far: 48, harm: 55, wide: .015, push: 6, kick: 1, modes: { first: "semi", auto: { cool: 7, harm: .6, wide: 4.5 } } },
  { name: "katana", kind: "blade", clip: 0, cool: 25, load: 0, far: 2.5, harm: 150, wide: 1.15, push: 4, kick: -3.4 },
  { name: "grenade", kind: "throw", clip: 3, cool: 42, load: 110, far: 80, harm: 0, wide: 0, push: 0, kick: 0 },
  { name: "bazooka", kind: "rocket", clip: 1, cool: 20, load: 95, far: 80, harm: 0, wide: 0, push: 0, kick: 4 },
  { name: "knife", kind: "blade", clip: 0, cool: 15, load: 0, far: 1.75, harm: 36, wide: .75, push: 1, kick: -2, stab: true },
  { name: "bat", kind: "blade", clip: 0, cool: 22, load: 0, far: 2.2, harm: 44, wide: 1, push: 9, kick: -2.6, blunt: true },
  { name: "axe", kind: "blade", clip: 0, cool: 30, load: 0, far: 2.2, harm: 115, wide: .7, push: 6, kick: -3 },
  // A phone with one number in it. It calls the thing in the sky.
  { name: "eye", kind: "call", clip: 0, cool: 30, load: 0, far: 1, harm: 0, wide: 0, push: 0, kick: 0 },
  // What the others have in their sock. It hardly goes in.
  { name: "zakmes", kind: "blade", clip: 0, cool: 34, load: 0, far: 1.5, harm: 5, wide: .7, push: .5, kick: -1, stab: true }];
export const EYE = 12, POCKET = 13;
// How long somebody can draw back a blade or a bat before it has all he has in it, in ticks.
export const WIND = 54;
// Blades you can throw, and there is always another one: which thing flies, how fast, and how long until the next.
// slow and fast: a flick of the wrist, or all he has. pull: how quickly he draws back. A small knife also
// goes with a tap, a sword has to be drawn back first (least).
export const TOSS = { 6: { sort: 7, slow: 15, fast: 34, cool: 52, pull: 1, least: .3 }, 9: { sort: 6, slow: 21, fast: 39, cool: 24, pull: 2, least: 0 } };
// Below zero he is drawing back to throw.
export const flicked = m => clamp((-m.wind - 5) / (WIND - 5), 0, 1);
// Somebody over your head: how many ticks until there is nothing more to gain.
export const HEAVE = 66;
export const heft = m => clamp(m.heave / HEAVE, 0, 1);
export const drawn = m => clamp((m.wind - 9) / (WIND - 9), 0, 1);
// What comes out of the sky, in the order of the keys. LOADS: how many in one visit.
export const PAYLOAD = ["", "gang", "nitrate", "pyro", "smoke"], LOADS = 8, OVERHEAD = 22 * RATE, SKYHIGH = 42;
// It goes round and round over the pitch, so it sees every corner.
export const skyAt = t => { const q = t * .0032 - 1.9; return { x: Math.cos(q) * 70, y: SKYHIGH, z: -Math.sin(q) * 50 }; };
// What somebody can lose: left arm, right arm, left leg, right leg, head.
export const LIMB = [1, 2, 4, 8, 16];
// How many dances there are. Weapon number DANCE in the input means: the aim is a dance.
export const DANCES = 8, DANCE = 15;
// Rules nobody asked for. Each lasts for a while: see lawful below.
export const LAWS = ["", "double", "bigball", "moon", "ice", "corner", "hotball"];
export const STAT = ["shots", "target", "passes", "good", "time", "fouls", "corners", "tackles"];
const POST = .06, SIZE = .2, gravity = g => (g.law === 3 ? 4.6 : 12);
// How high the barrel is, and the top of somebody's head.
export const BARREL = 1.55, TALL = 2.16;

export const teamOf = i => (i < 11 ? 1 : 2);
export const seatTeam = s => (s < 4 ? 1 : 2);
export const isKeeper = i => i === 0 || i === 11;
const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// 4-3-3, seen from your own goal: x -1 (own goal) to 1, z -1 to 1.
export const PLACES = [[-.97, 0], [-.55, -.76], [-.64, -.26], [-.64, .26], [-.55, .76], [-.2, -.42], [-.36, 0], [-.2, .42], [.22, -.74], [.3, 0], [.22, .74]];
// Where the people of a team play when nobody chose: striker, midfield, both wings.
export const SPOTS = [9, 6, 8, 10];

/* Input: one small number per player ------------------------------------------------- */
// From the right: 5 bits x, 5 bits z, eight buttons, 4 bits for the gun, 8 bits for where the
// mouse points (0 is nowhere). Above those 30 bits: 4 that make the aim sixteen times as fine and
// 8 for how far up or down (0: not said, then height does not count). One more: looking down the sights.
const MORE = ["jump", "slap", "bare", "van", "semi", "grab", "reset", "poop", "puke", "use"];
const BUTTONS = ["pass", "shoot", "lob", "sprint", "tackle", "slide", "fire", "reload"], ROUND = Math.PI * 2, LOW = 2 ** 30, STEEP = 1.3;
export const pack = input => {
  if (input.dance) return 15 | 15 << 5 | DANCE << 18 | input.dance << 22;
  // An order goes in the same place, above 100, together with whatever else is pressed.
  if (input.order) return pack({ ...input, order: 0, gun: 0, aim: null }) % LOW % 2 ** 18 + (DANCE << 18 | 100 + input.order << 22);
  let all = (Math.round(clamp(input.x || 0, -1, 1) * 15) + 15) | (Math.round(clamp(input.z || 0, -1, 1) * 15) + 15) << 5 | (input.gun || 0) << 18;
  BUTTONS.forEach((name, i) => { if (input[name]) all |= 1024 << i; });
  const extra = MORE.reduce((sum, name, i) => sum + (input[name] ? 8192 << i : 0), input.ads ? 4096 : 0) * LOW;
  if (!Number.isFinite(input.aim)) return all + extra;
  const turn = ((input.aim % ROUND + ROUND) % ROUND) / ROUND * 254, whole = Math.round(turn);
  all |= 1 + whole << 22;
  return extra + (Number.isFinite(input.tilt) ? all + (Math.round((turn - whole + .5) * 15) + 16 * (128 + Math.round(clamp(input.tilt / STEEP, -1, 1) * 127))) * LOW : all);
};
export const IDLE = pack({});
export const valid = input => Number.isInteger(input) && input >= 0 && input < 2 ** 53;
// Only what is pressed, without the directions: that has to arrive at once.
export const pressed = input => (input >> 10 & 4095) + ((Math.floor(input / LOW) >> 13 & 15) + (Math.floor(input / LOW) >> 18 & 19) * 16) * 4096;
const unpack = raw => { const input = raw % LOW, more = Math.floor(raw / LOW), fine = more >> 4 & 255; return (input >> 18 & 15) === DANCE ? { ...unpack(input & 0x3ffff), dance: input >>> 22 > 100 ? 0 : Math.min(DANCES, input >>> 22), order: input >>> 22 > 100 ? (input >>> 22) - 100 : 0 } : {
  dance: 0, order: 0, ads: !!(more & 4096), jump: !!(more & 8192), slap: !!(more & 16384), bare: !!(more & 32768), van: !!(more & 65536), semi: !!(more & 131072), grab: !!(more & 262144), reset: !!(more & 524288), poop: !!(more & 1048576), puke: !!(more & 2097152), use: !!(more & 4194304), tilt: fine ? (fine - 128) / 127 * STEEP : null,
  x: ((input & 31) - 15) / 15, z: ((input >> 5 & 31) - 15) / 15, act: input & 2048 ? ACT.shoot : input & 4096 ? ACT.lob : input & 1024 ? ACT.pass : 0, sprint: !!(input & 8192),
  tackle: !!(input & 16384), slide: !!(input & 32768), fire: !!(input & 65536), reload: !!(input & 131072), gun: input >> 18 & 15, aim: input >> 22 ? ((input >> 22) - 1 + (fine ? (more & 15) / 15 - .5 : 0)) / 254 * ROUND : null
}; };

/* State -------------------------------------------------------------------------------- */
const man = () => ({ on: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, hold: 0, act: 0, ready: 0, power: 0, slide: 0, jab: 0, down: 0, rest: 0, fuel: FUEL, call: 0, reel: 0, dance: 0, hp: HEALTH, cut: 0, gun: 0, ammo: 0, cool: 0, load: 0, card: 0, ball: -999, was: IDLE,
  // bleed: what he still has to lose, foe: whose fault that is, broke: bones (as LIMB), burn and fit:
  // ticks, bare: nothing on, slap: no bones at all for now, run: how long he has been sprinting.
  // chute: hanging under a parachute, neck: cut open, cry: ticks at the body of a mate, mate: whose.
  // mad: what he pulls when it all becomes too much. box: ticks he still wants to fight, rival: with whom.
  // wind: how far a blade is drawn back, or a gun that waits until you let go of the trigger.
  // grip: whom he is dragging along (one more than the number), haul: for how long, heave: how far that
  // throw is charged. flung: who threw him (one more than the number), as long as he is in the air.
  // gone: the cartel has him. wheeze: ticks he still cannot breathe, belly: ticks until that is over
  // too (first he looks for a toilet, then it is too late). fresh: how long until he may start over again.
  // roll: rolling over the grass, stung all over. rise: on his way up, and not coming back.
  gone: 0, wheeze: 0, belly: 0, fresh: 0, roll: 0, rise: 0, sting: 0,
  // hung: by his ankles, upside down from the bar. Counts down to when the rope breaks.
  hung: 0,
  // mess: what he is doing to the grass. Odd is squatting, even is bending over; it counts on by two.
  mess: 0,
  // See voetbal-leven.js. soul: how long he can still be saved, grave: too late, beat: how that is going,
  // cpr: whom he is saving (one more than the number), duty: until he has to again. crime: what he has done.
  // away: until he is back, out: on his way to the pub. need: how full his bladder is, wee: letting go of it.
  // sugar: since which minute he has been ill (one more), glu, puls and pens: his meters. ride: a scooter, or rolling.
  soul: 0, grave: 0, beat: 0, cpr: 0, duty: 0, crime: 0, away: 0, out: 0, need: 0, wee: 0, sugar: 0, glu: 0, puls: 0, pens: 0, ride: 0, pill: 0, powder: 0, trip: 0, rush: 0, own: 0,
  // Out of the stands: bottles and joints in his pocket, and how long he will still notice them.
  beer: 0, weed: 0, drunk: 0, high: 0,
  grip: 0, haul: 0, heave: 0, flung: 0, wind: 0, box: 0, rival: -1, bleed: 0, foe: -1, broke: 0, burn: 0, fit: 0, bare: 0, slap: 0, run: 0, pull: 0, dial: 0, chute: 0, neck: 0, cry: 0, mate: 0, mad: 0 });
const nobody = () => ({ ...man(), on: 0, kind: 0, to: -1, t: 0 });
// One of the 22, or one of the others.
export const bodyOf = (g, k) => (k < MEN ? g.men[k] : g.mob[k - MEN]);
export const alive = m => !!m && m.on > 0 && m.hp > 0 && !m.gone;
// mode: "match", "pens" (only penalties) or "both" (penalties when it ends in a draw).
// people: which of the eight seats is a person, spots: who they are (1-10).
// ref: 0 never whistles for a foul, 1 normal, 2 strict.
export function createMatch({ seed = 1, people = [1, 0, 0, 0, 0, 0, 0, 0], spots = [...SPOTS, ...SPOTS], minutes = 4, mode = "both", offside = true, ref = 1, plain = false, bus = false, riot = plain, laws = false, fits = plain, front = false, shade = false, drop = false, brawl = riot, snap = riot, streak = riot, guns = true, sky = guns, cartel = false, asthma = false, runs = false, nuke = false, bomb = false, drones = false, pack = false, data = false, bees = false, stars = false, hang = false, booze = false, forever = false, police = false, sugar = false, pub = false, overtime = false } = {}) {
  const g = {
    // plain: football without the circus. No weapons, no van, no laws of its own. People still drop dead.
    // Everything odd has a switch of its own.
    rules: { minutes, mode, offside, ref, bus, riot, laws, fits, front, shade, drop, brawl, snap, streak, guns, sky, cartel, asthma, runs, nuke, bomb, drones, pack, data, bees, stars, hang, booze, forever, police, sugar, pub, overtime, plain, ...(plain ? { bus: false, laws: false, front: false, shade: false, drop: false, guns: false, sky: false } : {}) },
    tick: 0, phase: PHASE.stop, left: 0, clock: Math.round(minutes * 30 * RATE), half: 1, s1: 0, s2: 0,
    rng: seed >>> 0 || 1, last: -1, prev: -1, hands: -1, to: -1, flags: 0, aimed: 0, count: 0, first: 0,
    ball: { x: 0, y: SIZE, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, r: SIZE },
    men: Array.from({ length: MEN }, man),
    people: people.slice(0, SEATS).map(Number), spots: spots.slice(0, SEATS), pick: Array(SEATS).fill(-1), held: Array(SEATS).fill(IDLE),
    set: { kind: 0, team: 1, x: 0, z: 0, by: -1, dir: 1 },
    so: { on: 0, n: 0, a: 0, b: 0, done: 0, aim: 0 },
    stat: Array(STAT.length * 2).fill(0),
    rockets: [],
    mob: Array.from({ length: MOB }, nobody), bus: { t: 0, x: 0, z: 0, dir: 1, stop: 0, vx: 0, kills: 0, vz: 0, runs: 0, team: 0, by: -1, a: 0, fuel: 0, hits: 0, size: 0, out: 0 },
    // Until the next van, the next invasion and the next rule; which rule holds; the team the crowd
    // is after; the head on the pole; how long one team has been gone; the ball that is about to blow.
    van: 45 * RATE, called: 0, calm: 30 * RATE, law: 0, lawful: 25 * RATE, riot: 0, pole: 0, wipe: 0, fuse: 0, skyBy: -1, skyT: 0, skyLeft: 0, skyCool: 0, skyWait: 0,
    // The plane with new players: how long it has been flying (below zero: not yet again), and where.
    plane: 0, lane: 0,
    // Only in a plain match. purge: how long the match has been stopped by the people from the stands;
    // spikes: whose keeper's head is on a pole; cart: the golf cart with new players, where it stops
    // and from which side; grudge: who is about to kill the referee (one more than the number).
    purge: 0, spikes: 0, cart: 0, dock: 0, side: 1, grudge: 0,
    // The cartel's pick-up: what it is doing (see kidnap), whom it wants, and where it drives, in centimetres.
    // nuke: ticks since the sirens went off (at SIREN it lands), crater: ticks since the ball turned out to
    // be a bomb. Where both of them are, in decimetres. ruin: the stadium is not coming back this match.
    nuke: 0, nukeX: 0, nukeZ: 0, crater: 0, craterX: 0, craterZ: 0, ruin: 0,
    // drones: how long they have been hanging over the pitch. pack: how long a whole team has been after one
    // man, meat: who that is (one more than the number), bite: how far they are with him.
    drones: 0, pack: 0, meat: 0, bite: 0,
    // data: how far they are with the data centre (at BUILT the roof is on, and it stays on), crane: how long
    // ago the man in the crane was hit, plus which crane times a thousand.
    data: 0, crane: 0,
    // bees: how long the nest has been open, where the swarm is in centimetres, and whether they are hornets.
    bees: 0, bx: 0, bz: 0, hornet: 0,
    // heat: all crimes together, police: how long they have been here, caught: how many went along. pub1 and
    // pub2: how long that team has been in the pub. boom: ticks since somebody burst, and where, in decimetres.
    heat: 0, police: 0, caught: 0, pub1: 0, pub2: 0, boom: 0, boomX: 0, boomZ: 0,
    cartel: 0, prize: 0, kx: 0, kz: 0, ka: 0, kv: 0,
    events: []
  };
  g.first = chance(g) < .5 ? 1 : 2;
  if (ref) Object.assign(g.mob[REF - MEN], { on: 1, kind: SORT.ref, x: 0, z: -7 });
  lineup(g);
  if (mode === "pens") shootout(g); else { halt(g, 0, g.first, 0, 0, 1.6); lineup(g); }
  choose(g);
  return g;
}
export function copy(g) {
  return { ...g, ball: { ...g.ball }, men: g.men.map(m => ({ ...m })), people: g.people.slice(), spots: g.spots.slice(), pick: g.pick.slice(), held: g.held.slice(), set: { ...g.set }, so: { ...g.so }, stat: g.stat.slice(), rockets: g.rockets.map(item => item.slice()), mob: g.mob.map(m => (m.on ? { ...m } : m)), bus: { ...g.bus }, events: g.events.slice() };
}
function chance(g) {
  if (g.still) return .5;
  g.rng = g.rng + 0x6D2B79F5 | 0;
  let t = Math.imul(g.rng ^ g.rng >>> 15, 1 | g.rng);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
// Mostly close to zero, never further than one.
const spread = g => chance(g) + chance(g) - 1;
function happen(g, type, by = -1, value = 0) {
  g.count += 1;
  g.events.push([g.count, g.tick, type, by, value]);
  if (g.events.length > 60) g.events.shift();
}
const count = (g, team, what, by = 1) => { if (!g.so.on) g.stat[(team - 1) * STAT.length + STAT.indexOf(what)] += by; };
// The direction this team attacks in. In a shootout everybody shoots at the same goal.
export const dirOf = (g, team) => (g.so.on ? (team === g.set.team ? 1 : -1) : (team === 1) === (g.half % 2 === 1) ? 1 : -1);
export const seatOf = (g, i) => g.pick.findIndex((who, s) => who === i && g.people[s]);
// Who has the ball at his feet, or -1 when nobody does.
export const owner = g => (g.hands >= 0 ? g.hands : g.last >= 0 && !g.men[g.last].down && Math.hypot(g.men[g.last].x - g.ball.x, g.men[g.last].z - g.ball.z) < 2.2 && g.ball.y < 1.6 ? g.last : -1);
// Minutes as on television.
// Two halves, and when the rules say so two short ones after a draw. How many minutes into the match, not rounded.
export const HALVES = [0, 45, 90, 105];
export const elapsed = g => { const long = g.half > 2 ? 15 : 45; return HALVES[g.half - 1] + clamp(long - g.clock * 45 / (g.rules.minutes * 30 * RATE), 0, long); };
export const minute = g => Math.min(HALVES[g.half] ?? 120, Math.floor(elapsed(g)) + 1);

/* Who is who ------------------------------------------------------------------------------ */
function nearest(g, team, x, z, skip = () => false) {
  let best = -1, near = 1e9;
  for (let i = team === 1 ? 1 : 12; i < (team === 1 ? 11 : 22); i += 1) {
    const m = g.men[i], d = Math.hypot(m.x - x, m.z - z) + (m.down ? 6 : 0);
    if (alive(m) && !m.fit && d < near && !skip(i)) { near = d; best = i; }
  }
  return best;
}
const taken = (g, except = -1) => i => g.pick.some((who, s) => s !== except && g.people[s] && who === i);
// Everybody keeps the same man, until he is sent off or dead. Dead is dead: then you go on as the
// nearest one of your team who still stands, after a moment to look at what is left of you.
function choose(g) {
  for (let s = 0; s < SEATS; s += 1) {
    if (!g.people[s]) { g.pick[s] = -1; continue; }
    if (g.so.on && g.pick[s] >= 0 && (g.pick[s] === g.set.by || isKeeper(g.pick[s]))) continue;
    const base = s < 4 ? 0 : 11, want = base + clamp(g.spots[s] || SPOTS[s % 4], 1, 10), usable = i => g.men[i].on && !(g.men[i].gone > 1) && (g.men[i].hp > 0 || g.men[i].down > 1), earlier = i => g.pick.some((who, k) => k < s && g.people[k] && who === i);
    if (g.pick[s] < 0 && usable(want) && !earlier(want)) { g.pick[s] = want; continue; }
    if (g.so.on && usable(want) && !earlier(want)) { g.pick[s] = want; continue; }
    if (g.pick[s] >= 0 && usable(g.pick[s]) && !isKeeper(g.pick[s]) && !earlier(g.pick[s])) continue;
    const old = g.men[g.pick[s]], [px, pz] = PLACES[want - base], dir = dirOf(g, seatTeam(s)), next = nearest(g, seatTeam(s), old ? old.x : px * dir * PITCH.x, old ? old.z : pz * PITCH.z, taken(g, s));
    // Nobody left to be: you stay where you lie, and watch.
    if (next >= 0) { if (old && (old.hp <= 0 || old.gone > 1)) { happen(g, "become", next, g.pick[s]); if (old.hp <= 0) life.inherit(old, g.men[next]); g.men[next].was = g.held[s] ?? IDLE; } g.pick[s] = next; } else if (g.pick[s] < 0) g.pick[s] = want;
  }
}
// Several people in one team take turns at penalties.
const turns = (g, team, n) => { const list = g.people.flatMap((yes, s) => (yes && seatTeam(s) === team ? [s] : [])); return list.length ? list[n % list.length] : -1; };
function touch(g, i) {
  const m = g.men[i];
  m.ball = g.tick;
  if (g.last === i) return;
  g.prev = g.last;
  g.last = i;
  if (g.to >= 0 && g.prev >= 0) { if (teamOf(i) === teamOf(g.prev)) count(g, teamOf(i), "good"); g.to = -1; }
  if (g.phase !== PHASE.play) return;
  if (!isKeeper(i)) g.aimed = 0;
  if (g.flags) {
    // Only a team mate who was standing there when the ball was played.
    if (g.flags >> i & 1 && g.prev >= 0 && teamOf(g.prev) === teamOf(i)) { g.flags = 0; happen(g, "offside", i); halt(g, 4, 3 - teamOf(i), m.x, m.z, 2); return; }
    g.flags = 0;
  }
}

/* Dead balls ---------------------------------------------------------------------------------- */
// The whistle: the ball rolls on for a moment, everybody walks to their place, and then the
// taker has it (see ready below).
function halt(g, kind, team, x, z, seconds) {
  Object.assign(g.set, { kind, team, x, z, by: -1, dir: dirOf(g, team) });
  g.phase = PHASE.stop;
  g.left = Math.round(seconds * RATE);
  g.hands = -1;
  g.flags = g.aimed = 0;
  g.to = -1;
}
// Back on his feet for the next start. What is broken stays broken, and the dead stay where they are.
function calm(m) { if (m.hp <= 0 || m.fit || m.gone) return; Object.assign(m, { vx: 0, vy: 0, vz: 0, y: 0, hold: 0, act: 0, ready: 0, slide: 0, jab: 0, down: 0, rest: 0, call: 0, reel: 0, dance: 0, burn: 0, slap: 0, run: 0, grip: 0, haul: 0, heave: 0, flung: 0 }); if (m.hp < 35 && !m.bleed) m.hp = 35; }
function still(g, x, y, z) { Object.assign(g.ball, { x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }); }
// Everybody on their own half.
export function lineup(g) {
  g.men.forEach((m, i) => {
    const [x, z] = PLACES[i % 11], dir = dirOf(g, teamOf(i));
    if (m.hp <= 0 || m.fit || m.gone) return;
    calm(m);
    m.x = isKeeper(i) ? -dir * (PITCH.x - 1) : dir * Math.min(-1.2, (x - .34) * PITCH.x * .8); m.fuel = FUEL; m.z = z * PITCH.z * .85; m.a = dir > 0 ? 0 : Math.PI;
    if (teamOf(i) !== g.set.team && Math.hypot(m.x, m.z) < PITCH.ring) m.x = -dir * PITCH.ring;
  });
}
function ready(g) {
  const { set } = g, kind = KINDS[set.kind], r = g.ball.r;
  g.rockets = g.rockets.filter(item => item[8] === 15).slice(-11);
  if (kind === "kickoff") lineup(g);
  // Nobody left to take it: then the others may.
  if (!left(g, set.team)) life.recall(g, set.team);
  if (!left(g, set.team)) { if (!left(g, 3 - set.team)) { finish(g); return; } if (!g.so.on) { set.team = 3 - set.team; set.dir = dirOf(g, set.team); } }
  const dir = set.dir, base = set.team === 1 ? 0 : 11, foe = 11 - base;
  if (kind === "goalkick") set.by = alive(g.men[base]) ? base : nearest(g, set.team, set.x, set.z);
  else if (kind === "penalty") {
    const n = g.so.on ? g.so.n >> 1 : g.s1 + g.s2, s = turns(g, set.team, n), list = [9, 10, 8, 7, 5, 6, 4, 1, 3, 2].map(i => i + base).filter(i => alive(g.men[i]) && !g.men[i].fit);
    // During the match a person takes it as himself. In a shootout you also keep the goal.
    set.by = !list.length ? base : g.so.on ? list[(g.so.n >> 1) % list.length] : s >= 0 && alive(g.men[g.pick[s]]) ? g.pick[s] : list[0];
    if (g.so.on) {
      if (s >= 0) g.pick[s] = set.by;
      const saver = turns(g, 3 - set.team, n);
      if (saver >= 0) g.pick[saver] = foe;
    }
    g.men.forEach((m, i) => {
      if (i === set.by || i === foe || m.hp <= 0 || m.fit) return;
      if (g.so.on) { calm(m); m.x = -4 - (i % 11 % 3) * 1.6; m.z = (teamOf(i) === 1 ? -1 : 1) * (3 + (i % 11) * .9); } else if (m.x * dir > PITCH.x - PITCH.box - 1 && Math.abs(m.z) < PITCH.boxZ + 1) { calm(m); m.x = dir * (PITCH.x - PITCH.box - 1.4 - (i % 3)); }
    });
    if (g.so.on && base !== set.by && alive(g.men[base])) { calm(g.men[base]); g.men[base].x = PITCH.x - 2; g.men[base].z = 12; }
    calm(g.men[foe]);
    if (alive(g.men[foe]) && !g.men[foe].fit) Object.assign(g.men[foe], { x: dir * (PITCH.x - .3), z: 0, a: dir > 0 ? Math.PI : 0 });
  } else {
    set.by = nearest(g, set.team, set.x, set.z);
    // A person who is around takes it, and always when it is close enough to score.
    const near = kind === "free" && set.x * dir > PITCH.x - 32 ? 40 : 14;
    g.pick.forEach((i, s) => { if (g.people[s] && seatTeam(s) === set.team && kind !== "corner" && kind !== "kickoff" && alive(g.men[i]) && Math.hypot(g.men[i].x - set.x, g.men[i].z - set.z) < near) set.by = i; });
  }
  // Not somebody who is driving a van just now.
  if (g.bus.by >= 0 && set.by === g.bus.by) { set.by = nearest(g, set.team, set.x, set.z, i => i === g.bus.by); if (set.by < 0) { set.by = g.bus.by; bail(g); } }
  if (set.by < 0) set.by = g.men.findIndex((m, i) => alive(m) && teamOf(i) === set.team);
  if (set.by < 0) { finish(g); return; }
  still(g, set.x, r, set.z);
  const m = g.men[set.by];
  calm(m);
  // Stand behind the ball, looking at the other goal; from the side he looks into the field.
  const look = kind === "throw" || kind === "corner" ? Math.atan2(-set.z, dir * PITCH.x * (kind === "corner" ? .72 : .3) - set.x) : dir > 0 ? 0 : Math.PI;
  const back = kind === "penalty" ? 2.4 : .75 + r;
  m.a = look; m.x = set.x - Math.cos(look) * back; m.z = set.z - Math.sin(look) * back;
  // The others keep their distance.
  const far = kind === "throw" ? 2.5 : PITCH.ring;
  g.men.forEach((o, i) => {
    if (teamOf(i) === set.team || !alive(o) || isKeeper(i)) return;
    const d = Math.hypot(o.x - set.x, o.z - set.z) || .01;
    if (d < far) { o.x = clamp(set.x + (o.x - set.x) / d * far, -PITCH.x, PITCH.x); o.z = clamp(set.z + (o.z - set.z) / d * far, -PITCH.z, PITCH.z); o.vx = o.vz = 0; }
  });
  g.last = set.by; g.prev = -1; g.flags = 0;
  g.phase = PHASE.set;
  g.left = Math.round((kind === "penalty" ? 9 : 7) * RATE);
  choose(g);
  if (kind === "penalty") happen(g, "ready", set.by);
}
export const taking = (g, i) => g.phase === PHASE.set && g.set.by === i;

/* The referee --------------------------------------------------------------------------------------- */
const many = (g, team) => g.men.reduce((n, m, i) => n + (m.on && teamOf(i) === team), 0), left = (g, team) => g.men.some((m, i) => teamOf(i) === team && alive(m));
// value 1: yellow, 2: a second yellow, 3: straight red.
function book(g, i, straight) {
  const m = g.men[i], enough = many(g, teamOf(i)) > 7;
  if (isKeeper(i) || !alive(m)) return;
  // One card too many. One in five does not take it from him.
  if (m.card && g.rules.plain && chance(g) < .2) { g.grudge = i + 1; happen(g, "argue", i); return; }
  if ((straight || m.card) && enough) {
    happen(g, "red", i, straight ? 3 : 2);
    m.card = 2; m.on = 0;
    choose(g);
  } else if (!m.card) { m.card = 1; happen(g, "yellow", i, 1); }
}
// nasty: not for the ball at all. In a plain match that is a card, nearly always.
function foul(g, i, k, nasty = false) {
  const a = g.men[i], b = g.men[k], { ref } = g.rules;
  // No referee, no rules.
  if (!alive(g.mob[REF - MEN]) || !b || !a || g.grudge) return;
  // First the ball: nothing wrong.
  if (g.phase !== PHASE.play || !ref || g.tick - a.ball < 24) return;
  const team = teamOf(k), dir = dirOf(g, team), depth = b.x * dir;
  const box = depth > PITCH.x - PITCH.box && Math.abs(b.z) < PITCH.boxZ;
  // From behind is worse, and so is stopping somebody who was through.
  const behind = Math.cos(turnTo(b.a, Math.atan2(a.vz, a.vx))) > .55, through = g.last === k && depth > 18
    && !g.men.some((m, n) => alive(m) && teamOf(n) !== team && n !== i && !isKeeper(n) && m.x * dir > depth);
  const dice = chance(g), hard = (ref === 1 ? .2 : .42) + (behind ? .22 : 0) - (a.slide ? 0 : .14);
  happen(g, "foul", i, k); life.crime(g, i, nasty ? 2 : 1); if (chance(g) < .3) square(g, k, i);
  count(g, teamOf(i), "fouls");
  if (nasty && g.rules.plain) { if (dice < .85) book(g, i, false); } else if (through && dice < .6) book(g, i, true);
  else if (behind && a.slide && dice < (ref === 1 ? .04 : .12)) book(g, i, true);
  else if (dice < hard) book(g, i, false);
  if (box) { happen(g, "penalty", k, team); halt(g, 5, team, dir * (PITCH.x - PITCH.spot), 0, 3); } else halt(g, 4, team, clamp(b.x, 1 - PITCH.x, PITCH.x - 1), clamp(b.z, .5 - PITCH.z, PITCH.z - .5), 2.4);
}
function knock(g, i, dx, dz, up, ticks, by) {
  if (i === g.bus.by || bodyOf(g, i).gone) return;
  const m = bodyOf(g, i);
  m.vx += dx; m.vz += dz; m.vy = Math.max(m.vy, up);
  m.y = Math.max(m.y, .02);
  if (!m.down) happen(g, "knock", i, by);
  m.down = Math.max(m.down, ticks);
  m.hold = m.ready = m.slide = m.jab = m.reel = 0;
  if (g.hands === i) g.hands = -1;
}
// Two bodies at speed. n points from a to b, speed is how fast they close in. A tackle puts
// the whole weight behind it; whoever comes in slower loses.
function crash(g, i, k, nx, nz, speed) {
  const a = g.men[i], b = g.men[k], weight = m => (m.jab > 0 ? 3.4 : m.slap ? 3 : 0), into = a.vx * nx + a.vz * nz + weight(a), back = -(b.vx * nx + b.vz * nz) + weight(b), force = speed + weight(a) + weight(b);
  const first = into >= back, win = first ? i : k, lose = first ? k : i, sign = first ? 1 : -1, m = g.men[lose], w = g.men[win], foes = teamOf(i) !== teamOf(k);
  if (foes && force > (w.jab ? 9.4 : 12)) {
    knock(g, lose, nx * sign * force * .42, nz * sign * force * .42, 1 + force * .14, Math.round(38 + force * 2.4), win);
    w.reel = Math.max(w.reel, 14); w.vx *= .55; w.vz *= .55;
    // At this speed something breaks.
    if (force > 15) harm(g, lose, win, (force - 14) * 7, .1 + (force - 15) * .05);
    if (w.jab && g.hands < 0) foul(g, win, lose); else if (chance(g) < .4) square(g, lose, win);
  } else if (foes || force > 8) {
    if (!m.reel && force > 7) happen(g, "bump", lose, win);
    m.reel = Math.max(m.reel, Math.round(force * (foes ? 3 : 1.4))); w.reel = Math.max(w.reel, Math.round(force * .7));
  }
}

/* The ball ------------------------------------------------------------------------------------ */
function strike(g, nx, ny, nz, bounce) {
  const { ball } = g, speed = ball.vx * nx + ball.vy * ny + ball.vz * nz;
  if (speed >= 0) return 0;
  ball.vx -= (1 + bounce) * speed * nx; ball.vy -= (1 + bounce) * speed * ny; ball.vz -= (1 + bounce) * speed * nz;
  return -speed;
}
// Grip between a spinning ball and the grass: this is what makes it roll, skid and kick up.
function grip(ball, most) {
  const ux = ball.vx + ball.r * ball.wz, uz = ball.vz - ball.r * ball.wx, slip = Math.hypot(ux, uz);
  if (slip < 1e-6) return;
  const change = Math.min(most, slip * 2 / 7) / slip, dx = -ux * change, dz = -uz * change;
  ball.vx += dx; ball.vz += dz;
  ball.wx -= dz / (.4 * ball.r); ball.wz += dx / (.4 * ball.r);
}
// A post or the bar: where exactly did they meet, back to there, off it, and on with what was left
// of the step. part: 0 and 1 are the uprights, 2 is the bar.
function post(g, x, y, z, part, dt) {
  const { ball } = g, upright = part < 2, dx = ball.x - x, d2 = upright ? ball.z - z : ball.y - y, reach = ball.r + POST, gap = dx * dx + d2 * d2 - reach * reach;
  if (gap >= 0) return;
  const v2 = upright ? ball.vz : ball.vy, a = ball.vx * ball.vx + v2 * v2, b = dx * ball.vx + d2 * v2;
  const back = a > 1e-6 ? Math.min(dt, (b + Math.sqrt(Math.max(0, b * b - a * gap))) / a) : 0;
  ball.x -= ball.vx * back; ball.y -= ball.vy * back; ball.z -= ball.vz * back;
  const nx0 = ball.x - x, n20 = upright ? ball.z - z : ball.y - y, d = Math.hypot(nx0, n20) || 1e-6, nx = nx0 / d, n2 = n20 / d, out = Math.max(0, reach - d) + 1e-4;
  ball.x += nx * out; if (upright) ball.z += n2 * out; else ball.y += n2 * out;
  const hit = strike(g, nx, upright ? 0 : n2, upright ? n2 : 0, .74);
  if (hit > 3.5) happen(g, "post", part, Math.round(hit));
  // Off the bar it starts to spin, up or down.
  if (!upright) ball.wz -= hit * nx * n2 * 3;
  ball.x += ball.vx * back; ball.y += ball.vy * back; ball.z += ball.vz * back;
}
// The net as it hangs: a roof, a back that slopes to the ground, two sides. Each [how far in, up, sideways, where].
export const NET = { top: PITCH.depth * .42, high: PITCH.bar * .97 };
const plane = (x, y, z, at) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, at / l]; };
const MESH = [plane(NET.high, PITCH.depth - NET.top, 0, NET.high * PITCH.depth), plane(PITCH.bar - NET.high, NET.top, 0, NET.top * PITCH.bar), plane(0, 0, 1, PITCH.goal), plane(0, 0, -1, PITCH.goal)];
const STRETCH = .15;
const beyond = (side, d, y, z) => side[0] * d + side[1] * y + side[2] * z - side[3];
const within = (d, y, z, room) => d > 0 && MESH.every(side => beyond(side, d, y, z) < room);
// From the inside it gives way, takes the speed out and hangs around the ball; from the outside
// it is a wall that gives a little. was: where the ball came from.
function netting(g, end, was, dt) {
  const { ball } = g, d = ball.x * end - PITCH.x, before = was[0] * end - PITCH.x;
  if (d <= 0 && before <= 0 || d > PITCH.depth + 1 || ball.y > PITCH.bar + 1 || Math.abs(ball.z) > PITCH.goal + 1) return;
  const strikeAt = (k, speed, out) => { if (speed > 2.6) happen(g, "net", k, Math.round(speed * 10) + (out ? 1000 : 0)); };
  if (before <= 0 || within(before, was[1], was[2], ball.r * .8)) {
    // Came in through the mouth, or was in it already.
    if (before <= 0 && !within(Math.max(d, .001), ball.y, ball.z, ball.r * .8)) return;
    MESH.forEach((side, k) => {
      const deep = beyond(side, ball.x * end - PITCH.x, ball.y, ball.z) + ball.r; if (deep <= 0) return;
      const nx = side[0] * end, ny = side[1], nz = side[2], fast = ball.vx * nx + ball.vy * ny + ball.vz * nz, most = ball.r + STRETCH, part = Math.min(1, deep / most);
      if (beyond(side, before, was[1], was[2]) + ball.r <= 0) strikeAt(k, fast);
      let next = fast > 0 ? fast * Math.exp(-dt * (12 + 190 * part * part)) : fast; next -= deep * 46 * dt; if (next < -1.9) next = Math.max(next, Math.min(fast, -1.9));
      const rub = Math.exp(-dt * 8 * part), over = Math.max(0, deep - most);
      const tx = ball.vx - fast * nx, ty = ball.vy - fast * ny, tz = ball.vz - fast * nz;
      if (over > 0 && next > 0) next = 0;
      ball.vx = tx * rub + next * nx; ball.vy = ty * rub + next * ny; ball.vz = tz * rub + next * nz;
      ball.x -= nx * over; ball.y = Math.max(ball.r, ball.y - ny * over); ball.z -= nz * over;
    });
    return;
  }
  if (d <= 0) return;
  // From behind, from beside it or on top of it.
  let near = -1, most = -1e9; MESH.forEach((side, k) => { const far = beyond(side, d, ball.y, ball.z); if (far > most) { most = far; near = k; } });
  if (most >= ball.r) return;
  const side = MESH[near], nx = side[0] * end, ny = side[1], nz = side[2], over = ball.r - most;
  ball.x += nx * over; ball.y = Math.max(ball.r, ball.y + ny * over); ball.z += nz * over;
  const hit = strike(g, nx, ny, nz, .22); ball.vx *= .96; ball.vz *= .96; strikeAt(near, hit, true);
}
// People do not walk through a post, nor through a net.
function frame(g, m, i) {
  const end = m.x < 0 ? -1 : 1, d = m.x * end - PITCH.x, wide = PITCH.goal;
  if (d < -.6 || d > 2.6 || Math.abs(m.z) > wide + .8 || m.y > PITCH.bar) return;
  for (const s of [-1, 1]) {
    const dx = m.x - end * PITCH.x, dz = m.z - s * wide, far = Math.hypot(dx, dz), reach = POST + .26; if (far >= reach || far < 1e-6) continue;
    const nx = dx / far, nz = dz / far, into = -(m.vx * nx + m.vz * nz); m.x += nx * (reach - far); m.z += nz * (reach - far);
    if (into <= 0) continue;
    m.vx += nx * into * 1.25; m.vz += nz * into * 1.25;
    // Straight into it, at full speed.
    if (into > 6.4 && !m.down && i < MEN && !isKeeper(i) && alive(m)) { happen(g, "clang", i, Math.round(into * 10)); if (into > 8.4) { knock(g, i, 0, 0, 1.2, 62, -1); harm(g, i, -1, 8, 0); } else m.reel = Math.max(m.reel, 26); }
  }
  const back = 1.78, room = .24, now = m.x * end - PITCH.x, bot = i >= MEN || seatOf(g, i) < 0;
  if (now <= .1) return;
  if (now < back && Math.abs(m.z) < wide) {
    if (now > back - room) { m.x = end * (PITCH.x + back - room); if (m.vx * end > 0) m.vx *= .2; }
    if (Math.abs(m.z) > wide - room) { const s = Math.sign(m.z); m.z = s * (wide - room); if (m.vz * s > 0) { m.vz *= .2; if (bot) m.x -= end * .05; } }
  } else if (now < back + room && Math.abs(m.z) < wide + room) {
    const deep = back + room - now, side = wide + room - Math.abs(m.z), s = Math.sign(m.z) || 1;
    if (deep < side) { m.x += end * deep; if (m.vx * end < 0) { m.vx *= .2; if (bot) m.z += s * .05; } } else { m.z += s * side; if (m.vz * s < 0) { m.vz *= .2; if (bot) m.x -= end * .05; } }
  }
}
const goalTeam = (g, end) => (dirOf(g, 1) === end ? 2 : 1);      // who defends the goal at this end
function roll(g) {
  const { ball } = g, speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  const drag = .0052, parts = clamp(Math.ceil(speed * DT / .1), 1, 7), dt = DT / parts, curl = .011;
  // Drag, and the sideways force of a spinning ball.
  ball.vx += (-drag * speed * ball.vx + curl * (ball.wy * ball.vz - ball.wz * ball.vy)) * DT;
  ball.vy += (-gravity(g) - drag * speed * ball.vy + curl * (ball.wz * ball.vx - ball.wx * ball.vz)) * DT;
  ball.vz += (-drag * speed * ball.vz + curl * (ball.wx * ball.vy - ball.wy * ball.vx)) * DT;
  ball.wx *= .996; ball.wy *= .992; ball.wz *= .996;
  for (let k = 0; k < parts; k += 1) {
    const was = [ball.x, ball.y, ball.z];
    ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
    if (ball.y < ball.r) {
      ball.y = ball.r;
      const hit = -ball.vy;
      if (hit > 0) {
        const bounce = .56;
        ball.vy = hit > 1.3 ? hit * bounce : 0;
        grip(ball, .5 * (1 + bounce) * (hit > 1.3 ? hit : gravity(g) * dt));
        if (hit > 4) happen(g, "bounce", -1, Math.round(hit));
      }
      const flat = Math.hypot(ball.vx, ball.vz), slow = Math.max(0, flat - 2.2 * dt) / (flat || 1);
      ball.vx *= slow; ball.vz *= slow;
    }
    const end = ball.x < 0 ? -1 : 1, wide = PITCH.goal, reach = ball.r + POST;
    if (Math.abs(ball.x * end - PITCH.x) < reach && ball.y < PITCH.bar + reach && Math.abs(ball.z) < wide + reach) {
      for (const s of [0, 1]) post(g, end * PITCH.x, 0, s ? wide : -wide, s, dt);
      post(g, end * PITCH.x, PITCH.bar, 0, 2, dt);
    }
    netting(g, end, was, dt);
    // The boards around the field.
    if (Math.abs(ball.x) > PITCH.edgeX - ball.r) { const n = ball.x < 0 ? 1 : -1; ball.x = -n * (PITCH.edgeX - ball.r); strike(g, n, 0, 0, .5); }
    if (Math.abs(ball.z) > PITCH.edgeZ - ball.r) { const n = ball.z < 0 ? 1 : -1; ball.z = -n * (PITCH.edgeZ - ball.r); strike(g, 0, 0, n, .5); }
    if (g.phase === PHASE.stop) continue;
    for (let i = 0; i < MEN; i += 1) { const m = g.men[i]; if (m.on && !(m.hp <= 0 && ball.y > 1) && Math.abs(m.x - ball.x) < 3 && Math.abs(m.z - ball.z) < 3) bump(g, i); }
  }
  const top = Math.hypot(ball.vx, ball.vy, ball.vz);
  if (top > 40) { ball.vx *= 40 / top; ball.vy *= 40 / top; ball.vz *= 40 / top; }
}
const saved = (g, i) => { if (g.aimed) { count(g, 3 - teamOf(i), "target"); g.aimed = 0; } };
// A body in the way. Keepers are wide, and wider while they dive.
function bump(g, i) {
  const { ball } = g, m = g.men[i], keeper = isKeeper(i), r = keeper ? (m.slide ? .74 : .5) : MAN.r, low = m.down || m.slide;
  const height = low ? r + .1 : keeper ? 2.15 : MAN.h, y = clamp(ball.y, m.y + r, m.y + Math.max(r, height - r));
  let dx = ball.x - m.x, dy = ball.y - y, dz = ball.z - m.z;
  const d = Math.hypot(dx, dy, dz), reach = r + ball.r;
  if (d >= reach || (g.last === i && g.tick - m.ball < 12 && m.rest && !keeper)) return;
  if (d < 1e-6) { dx = 1; dy = dz = 0; } else { dx /= d; dy /= d; dz /= d; }
  ball.x += dx * (reach - d); ball.z += dz * (reach - d);
  ball.y = Math.max(ball.r, ball.y + dy * (reach - d));
  // Seen from the moving body.
  ball.vx -= m.vx; ball.vy -= m.vy; ball.vz -= m.vz;
  const hit = strike(g, dx, dy, dz, keeper ? .3 : m.slide ? .45 : .22);
  ball.vx += m.vx; ball.vy += m.vy; ball.vz += m.vz;
  // Brushing against somebody who has it under control does not make it yours.
  const foe = g.men[g.last], kept = foe && g.last !== i && teamOf(g.last) !== teamOf(i) && !foe.rest && !foe.down && hit < 5 && Math.hypot(ball.x - foe.x, ball.z - foe.z) < 1.25;
  if (hit > .5 && !kept) touch(g, i);
  if (keeper && hit > 7 && g.phase !== PHASE.goal) { saved(g, i); happen(g, "save", i, Math.round(hit)); if (hit < 17) { ball.vx *= .45; ball.vz *= .45; } }
  m.vx -= dx * hit * .04; m.vz -= dz * hit * .04;
  // A cannonball: whoever stands in front of that is thrown over.
  if (!keeper && hit > 23 && alive(m) && !m.fit) { happen(g, "cannon", i, g.prev); hurt(g, i, g.prev, (hit - 18) * 5, -dx * hit * .3, -dz * hit * .3, 3.2, ball.y > 1.35 ? .3 : .1, ball.y > 1.35 ? [16] : [1, 2]); if (g.rules.fits && alive(m) && !m.fit && seatOf(g, i) < 0 && chance(g) < .4) ail(g, i, false); }
}

/* People ------------------------------------------------------------------------------------------ */
// The mate a pass is meant for: roughly in that direction, about that far, and free.
export function mate(g, i, angle, cone, want, far) {
  const { ball } = g, team = teamOf(i), base = team === 1 ? 0 : 11, foes = 11 - base;
  let best = -1, most = -1e9;
  for (let k = base; k < base + 11; k += 1) {
    const m = g.men[k], dx = m.x + m.vx * .4 - ball.x, dz = m.z + m.vz * .4 - ball.z, d = Math.hypot(dx, dz);
    if (k === i || !alive(m) || m.down || d < 2.5 || d > far) continue;
    const off = Math.abs(turnTo(angle, Math.atan2(dz, dx)));
    if (off > cone) continue;
    let free = 6;
    for (let f = foes; f < foes + 11; f += 1) { const o = g.men[f]; if (alive(o)) free = Math.min(free, Math.hypot(o.x - m.x, o.z - m.z)); }
    const worth = -off * 16 - Math.abs(d - want) * .22 + free * .45 + (m.call ? 5 : 0) - (isKeeper(k) ? 4 : 0);
    if (worth > most) { most = worth; best = k; }
  }
  return best;
}
// Where everybody stood when the ball was played.
function flag(g, i) {
  g.flags = 0;
  if (!g.rules.offside || g.phase !== PHASE.play) return;
  const team = teamOf(i), limit = line(g, team), dir = dirOf(g, team), base = team === 1 ? 0 : 11;
  for (let k = base + 1; k < base + 11; k += 1) if (k !== i && alive(g.men[k]) && g.men[k].x * dir > limit + .35) g.flags |= 1 << k;
}
// How far this team may stand: the second last opponent, the ball, or the halfway line.
export function line(g, team) {
  const dir = dirOf(g, team), base = team === 1 ? 11 : 0;
  let a = -99, b = -99;
  for (let k = base; k < base + 11; k += 1) if (alive(g.men[k])) { const x = g.men[k].x * dir; if (x > a) { b = a; a = x; } else if (x > b) b = x; }
  return Math.max(0, b, g.ball.x * dir);
}
function send(g, i, angle, lift, speed) {
  const { ball } = g, m = g.men[i]; if (g.phase === PHASE.play) speed *= (m.drunk ? 1.14 : 1) * (g.rules.stars && i % 11 === 10 && speed > 12 ? 1.08 : 1);
  const flat = Math.cos(lift) * speed;
  // Turn away with it first, or it hits your own legs.
  if (g.phase === PHASE.play && ball.y < 1.2 && !isKeeper(i) && Math.cos(turnTo(angle, Math.atan2(ball.z - m.z, ball.x - m.x))) < .8) { ball.x = clamp(m.x + Math.cos(angle) * .64, -PITCH.x, PITCH.x); ball.z = clamp(m.z + Math.sin(angle) * .64, -PITCH.z, PITCH.z); }
  m.a = angle;
  ball.vx = Math.cos(angle) * flat; ball.vz = Math.sin(angle) * flat; ball.vy = Math.sin(lift) * speed;
  // A ball along the ground rolls from the start.
  const spin = lift < .1 ? 1 / ball.r : 0;
  ball.wx = ball.vz * spin; ball.wz = -ball.vx * spin; ball.wy = 0;
  touch(g, i);
}
// How to throw or lob something so that it comes down there.
function lob(g, i, x, z, steep, off = 0) {
  const { ball } = g, d = Math.hypot(x - ball.x, z - ball.z), speed = Math.sqrt(d * gravity(g) / Math.sin(2 * steep)) * (1 + d * .0032);
  send(g, i, Math.atan2(z - ball.z, x - ball.x) + off, steep, Math.min(33, speed * (1 + off * .6)));
}
// A pass along the ground that arrives with some speed left.
export const passSpeed = d => Math.min(24, Math.sqrt(72 + 4.6 * d) * (1 + d * .003));
// How wild a kick gets: from an odd angle, under pressure, at full speed.
function nerves(g, i, angle) {
  const m = g.men[i], foes = teamOf(i) === 1 ? 11 : 0;
  let close = 9;
  for (let f = foes; f < foes + 11; f += 1) if (alive(g.men[f])) close = Math.min(close, Math.hypot(g.men[f].x - m.x, g.men[f].z - m.z));
  return .016 + Math.abs(turnTo(m.a, angle)) * .022 + Math.max(0, 2.2 - close) * .02 + (Math.hypot(m.vx, m.vz) > 7 ? .022 : 0);
}
function meant(g, i, to) { g.to = to; count(g, teamOf(i), "passes"); }
function shoot(g, i, input) {
  const { ball } = g, m = g.men[i], { power, act } = m, team = teamOf(i), dir = dirOf(g, team), steer = Math.hypot(input.x, input.z);
  const kind = g.phase === PHASE.set ? KINDS[g.set.kind] : "", human = seatOf(g, i) >= 0, high = ball.y > 1.25;
  m.ready = 0; m.rest = Math.max(m.rest, 10); m.call = 0;
  if (kind === "penalty") { spot(g, i, input, power); return; }
  if (kind) g.phase = PHASE.play;
  // The mouse points; without a mouse it goes where you run.
  const points = Number.isFinite(input.aim);
  let angle = points ? input.aim : steer > .25 ? Math.atan2(input.z, input.x) : m.a;
  if (!["throw", "corner", "goalkick"].includes(kind)) flag(g, i);
  // From the side it is a kick as well, and a hard one: nobody throws the ball in here.
  const hard = kind === "throw" ? human ? 1.3 : 1.12 : 1;
  const range = Math.hypot(dir * PITCH.x - ball.x, ball.z), at = Math.atan2(-ball.z, dir * (PITCH.x + 1) - ball.x);
  if (act === ACT.shoot && kind !== "goalkick" && kind !== "corner") {
    // Where a pointed shot would cross the goal line. Far beside the goal means: not at the goal.
    const cross = points && Math.cos(turnTo(angle, dir > 0 ? 0 : Math.PI)) > .1 ? ball.z + Math.tan(angle) * (dir * PITCH.x - ball.x) : points ? 99 : 0;
    const goal = range < 40 && (points ? Math.abs(cross) < PITCH.goal + 3 + range * .06 : Math.abs(turnTo(angle, at)) < 1.35), speed = (high ? .66 : 1) * (18 + 13.5 * power) * Math.min(hard, 1.18), wild = nerves(g, i, at) * (1 + Math.max(0, power - .8) * 2.5);
    if (goal) {
      const wide = PITCH.goal - (human ? .85 : .55), aim = clamp(points ? cross : steer > .25 ? input.z * wide * 1.25 : 0, -wide, wide), target = Math.atan2(aim - ball.z, dir * (PITCH.x + .3) - ball.x), off = turnTo(angle, target);
      angle += off - (human ? clamp(off * .06, -.03, .03) : 0);
    }
    // Full power goes high. Too far away and it drops short, too close and it goes over.
    const time = Math.min(range, 40) / speed, height = .35 + power * power * 1.75, up = (height - ball.y + .5 * gravity(g) * time * time) / time;
    send(g, i, angle + spread(g) * wild * 1.5, clamp(Math.atan2(up, speed) + clamp(input.tilt || 0, 0, .5) * .8, -.35, input.tilt > 0 ? .72 : .42) + spread(g) * wild * .55, speed);
    // Steering across the shot bends it.
    ball.wy = -(-input.x * Math.sin(m.a) + input.z * Math.cos(m.a)) * (points ? 8 : 12) * power;
    g.to = -1; g.aimed = goal ? 1 : 0;
    if (goal) count(g, team, "shots");
    happen(g, high ? "header" : power > .8 ? "blast" : "shot", i, Math.round(power * 100));
    return;
  }
  const wild = nerves(g, i, angle), crossing = act === ACT.lob && ball.x * dir > PITCH.x - 24 && Math.abs(ball.z) > 11;
  if (act === ACT.lob || kind === "corner" && act !== ACT.pass || kind === "goalkick" && power > .3) {
    // Through the air: a cross into the box, a ball over the top, or a goal kick.
    const want = (16 + power * 32) * hard;
    let to = -1;
    if (crossing || kind === "corner") {
      let most = -1e9;
      for (let k = team === 1 ? 1 : 12, end = k + 10; k < end; k += 1) {
        const o = g.men[k], deep = o.x * dir;
        if (k === i || !alive(o) || o.down || deep < PITCH.x - 19 || Math.abs(o.z) > 13) continue;
        const worth = deep * .3 - Math.abs(o.z) * .4 + (steer > .25 || points ? -Math.abs(turnTo(angle, Math.atan2(o.z - ball.z, o.x - ball.x))) * 9 : 0);
        if (worth > most) { most = worth; to = k; }
      }
    }
    if (to < 0) to = mate(g, i, angle, .62, want, 58);
    const m2 = g.men[to];
    if (m2) {
      const d = Math.hypot(m2.x - ball.x, m2.z - ball.z), t = d / 15, x = m2.x + m2.vx * t * .8 + (kind || crossing ? 0 : dir * 2.5), z = m2.z + m2.vz * t * .8;
      lob(g, i, clamp(x, 2 - PITCH.x, PITCH.x - 2), clamp(z, 1 - PITCH.z, PITCH.z - 1), crossing || kind === "corner" ? .5 : .6, spread(g) * wild * 1.6);
    } else send(g, i, angle + spread(g) * wild, .55, (12 + 14 * power) * hard);
    meant(g, i, to);
    happen(g, crossing || kind === "corner" ? "cross" : "lob", i, Math.round(power * 100));
    return;
  }
  // Along the ground. A longer press looks for somebody further away.
  const to = mate(g, i, angle, .8, 10 + power * 34, 46), m2 = g.men[to];
  if (m2) {
    let x = m2.x, z = m2.z, d = 0;
    for (let k = 0; k < 3; k += 1) { d = Math.hypot(x - ball.x, z - ball.z); const t = d / (passSpeed(d) * .82); x = m2.x + m2.vx * t * .92; z = m2.z + m2.vz * t * .92; }
    send(g, i, Math.atan2(clamp(z, 1 - PITCH.z, PITCH.z - 1) - ball.z, clamp(x, 1 - PITCH.x, PITCH.x - 1) - ball.x) + spread(g) * wild, .02, (kind === "throw" && human ? Math.max(passSpeed(d) * hard, 15 + power * 19) : passSpeed(d) * hard) * (high ? .75 : 1) * (1 + spread(g) * wild));
  } else send(g, i, angle + spread(g) * wild, .02, kind === "throw" ? 15 + power * 19 : 11 + power * 11);
  meant(g, i, to);
  happen(g, "pass", i, to);
}
// Where the ball would go if you let go now, without the bad luck: points in the air and who it
// is meant for. Null if there is nothing to kick.
export function preview(g, i, input) {
  const c = copy(g), m = c.men[i], { ball } = c, path = [];
  if (!m.on || m.down || !m.hold || (c.phase === PHASE.play ? c.hands !== i && (Math.hypot(ball.x - m.x, ball.z - m.z) > 2.2 || ball.y > 2.3) : !taking(c, i))) return null;
  c.still = 1; m.power = m.hold / HOLD;
  shoot(c, i, unpack(input));
  c.hands = -1; c.men.forEach(o => { o.on = 0; });
  let drops = 0;
  for (let k = 0; k < 84; k += 1) {
    if (k % 2 === 0) path.push([ball.x, ball.y, ball.z]);
    const falls = ball.vy < -1.3; roll(c);
    if (falls && ball.vy > 0 && (drops += 1) > 0 && m.act === ACT.lob) break;
    if (Math.abs(ball.x) > PITCH.x + .4 || Math.hypot(ball.vx, ball.vz) < 3) break;
  }
  path.push([ball.x, ball.y, ball.z]);
  return { path, to: c.to };
}
// From the spot. Left or right is where you point, the height is how long you held.
function spot(g, i, input, power) {
  const { ball, set } = g, dir = set.dir, keeper = teamOf(i) === 1 ? 11 : 0, wide = PITCH.goal;
  const z = clamp(input.z, -1, 1) * (wide - .42) + (chance(g) - .5) * (.25 + power * .55), height = ball.r + power * power * 2.25 + (chance(g) - .5) * .5;
  const speed = 18 + power * 11, time = PITCH.spot / speed;
  g.to = -1; g.aimed = 1; count(g, set.team, "shots");
  Object.assign(ball, { vx: dir * speed, vz: z / time * 1.02, vy: (height - ball.y + .5 * gravity(g) * time * time) / time, wx: 0, wy: 0, wz: 0 });
  touch(g, i);
  happen(g, power > .8 ? "blast" : "shot", i, Math.round(power * 100));
  // The keeper goes at the same moment: where its person is pointing, or on a hunch.
  const s = seatOf(g, keeper), m = g.men[keeper], held = s >= 0 ? unpack(g.held[s]).z : 0;
  const side = s >= 0 ? (Math.abs(held) > .3 ? Math.sign(held) : 0) : chance(g) < .3 ? 0 : (chance(g) < .5 ? Math.sign(z) || 1 : chance(g) < .5 ? 1 : -1);
  if (side && alive(m) && !m.down && !m.fit) { m.vz = side * (4.4 + chance(g) * 2.8); m.vy = 1.4 + chance(g) * 2.4; m.y = .01; m.slide = 34; m.rest = 60; happen(g, "dive", keeper); }
  g.flags = 0;
  if (g.so.on) { g.phase = PHASE.shot; g.left = 2.4 * RATE; } else g.phase = PHASE.play;
}
const slow = (m, by) => { const v = Math.hypot(m.vx, m.vz), k = Math.max(0, v - by * DT) / (v || 1); m.vx *= k; m.vz *= k; };
function move(m) {
  m.x = clamp(m.x + m.vx * DT, -PITCH.edgeX + 1, PITCH.edgeX - 1);
  m.z = clamp(m.z + m.vz * DT, -PITCH.edgeZ + 1, PITCH.edgeZ - 1);
}
function fall(g, m) {
  if (m.y <= 0 && m.vy <= 0) return;
  if (m.chute) m.vy = -6; else m.vy -= gravity(g) * DT;
  m.y += m.vy * DT;
  if (m.y <= 0) { m.y = 0; m.vy = 0; m.chute = 0; }
}
const allowed = (g, gun) => (gun === EYE ? g.rules.sky : g.rules.guns) ? gun : 0;
// Start over: a new body with everything still on it, back at your own place on the pitch.
const AGAIN = 30 * RATE;
function again(g, m, i, mine, raw) {
  if (mine || m.hp <= 0 || g.so.on) return false;
  if (m.fresh) { happen(g, "patience", i, Math.ceil(m.fresh / RATE)); return false; }
  if (g.bus.by === i) bail(g); if (g.skyBy === i) closeSky(g); const by = holderOf(g, i); if (by >= 0) letGo(g, by); if (m.grip) letGo(g, i);
  const dir = dirOf(g, teamOf(i)), [px, pz] = PLACES[i % 11];
  Object.assign(m, man(), { card: m.card, was: raw, sugar: m.sugar, glu: m.glu, pens: m.pens, crime: m.crime, duty: m.duty, weed: m.weed, pill: m.pill, powder: m.powder, fresh: AGAIN, x: dir * (px - .2) * PITCH.x * .7, z: pz * PITCH.z * .8, a: dir > 0 ? 0 : Math.PI }); happen(g, "reset", i); return true;
}
// No air. Whoever plays himself has an inhaler: every push on the jump button is one puff.
function wheezing(g, m, i, person, puff) {
  m.wheeze -= 1; m.fuel = Math.min(m.fuel, 0); m.run = 0;
  if (person && puff) { m.wheeze -= 75; happen(g, "puff", i); }
  if (m.wheeze > 0) return;
  m.wheeze = 0; m.fuel = Math.max(m.fuel, FUEL * .4); if (!person && chance(g) < .16) { happen(g, "choked", i); die(g, i, -1); } else happen(g, "breathe", i);
}
// First he has to go. Then he does not have to go any more.
const SQUAT = 170, URGE = 250;
function rumble(g, m, i, person, input) {
  m.belly -= 1;
  if (m.belly > SQUAT) { if (!person && !m.down) Object.assign(input, { x: 0, z: Math.sign(m.z) || 1, sprint: true, act: 0, tackle: false, slide: false }); else { input.x += Math.sin(g.tick * .13) * .35; input.z += Math.cos(g.tick * .17) * .35; } return; }
  if (m.belly === SQUAT) happen(g, "splurt", i);
  Object.assign(input, { x: 0, z: 0, act: 0, tackle: false, slide: false, sprint: false, jump: false, slap: false, dance: 0, grab: false });
  if (m.belly % 42 === 0) life.mess(g, m.x - Math.cos(m.a) * .5 + spread(g) * .9, m.z - Math.sin(m.a) * .5 + spread(g) * .9, m.belly % 84 ? 3 : 0, i, 1.2);
  if (m.belly <= 0) { m.belly = 0; happen(g, "relief", i); }
}
// On purpose this time, for as long as the button is down. Everybody nearby has an opinion about it.
function soil(g, m, i, kind, input) {
  m.mess = m.mess && m.mess % 2 === kind % 2 ? m.mess + 2 : kind; Object.assign(input, { act: 0, tackle: false, slide: false, sprint: false, x: input.x * .25, z: input.z * .25 });
  const n = m.mess >> 1; if (n % 34 === 6) {
    const far = kind === 1 ? -.5 : 1; life.mess(g, m.x + Math.cos(m.a) * far + spread(g) * .5, m.z + Math.sin(m.a) * far + spread(g) * .5, kind - 1, i); happen(g, kind === 1 ? "plop" : "puke", i, n);
  }
  if (n % 70 !== 40) return;
  const k = g.men.findIndex((o, q) => q !== i && alive(o) && seatOf(g, q) < 0 && !robot(g, q) && !o.down && !o.mess && !o.reel && Math.hypot(o.x - m.x, o.z - m.z) < 7); if (k < 0) return;
  const o = g.men[k]; o.reel = 34; o.vx += (o.x - m.x) * .7; o.vz += (o.z - m.z) * .7; happen(g, "gross", k, i); if (kind === 2 && chance(g) < .4) o.mess = -110;
}
// One button: first the bottle, then the joint.
export const SIP = 22 * RATE;
function party(g, m, i, input) {
  if (m.beer > 0) { m.beer -= 1; m.need = Math.min(1000, m.need + 220); m.drunk = Math.min(SIP * 3, m.drunk + SIP); happen(g, "drink", i, Math.ceil(m.drunk / SIP)); if (m.drunk > SIP * 2.6 && chance(g) < .5) m.mess = -110; }
  else if (m.weed > 0) { m.weed -= 1; m.high = Math.min(SIP * 3, m.high + SIP); m.hp = Math.min(HEALTH, m.hp + 15); happen(g, "smoke", i, Math.ceil(m.high / SIP)); }
  else happen(g, "empty", i);
}
function sway(g, m, i, input) {
  if (m.drunk > 0) { m.drunk -= 1; const far = Math.min(1, m.drunk / SIP) * .5, q = Math.sin(g.tick * .045 + i) * far, { x, z } = input; input.x = x * Math.cos(q) - z * Math.sin(q); input.z = x * Math.sin(q) + z * Math.cos(q); if (Math.hypot(m.vx, m.vz) > 7 && !m.down && !m.y && chance(g) < .0016) { m.down = 40; happen(g, "stumble", i); } }
  if (m.high > 0) { m.high -= 1; if (m.fuel >= 0) m.fuel = Math.min(FUEL, m.fuel + .6); if (m.high % 400 === 0 && m.high) happen(g, "giggle", i); }
}
function walk(g, i, raw) {
  const m = g.men[i], { ball } = g, team = teamOf(i), was = unpack(m.was), input = unpack(raw), mine = taking(g, i);
  m.was = raw;
  if (m.rest > 0) m.rest -= 1;
  if (m.ready > 0) m.ready -= 1;
  if (m.call > 0) m.call -= 1;
  if (m.reel > 0) m.reel -= 1;
  const person = seatOf(g, i) >= 0;
  heal(g, m, i);
  if (input.order) { input.gun = m.gun; if (person && input.order !== was.order) life.order(g, m, i, input.order); if (m.gone) return; }
  if (!person) temper(g, m, i, input);
  const above = g.skyBy === i; arm(m, person ? m.grip ? 0 : above ? EYE : allowed(g, input.gun) : m.pull ? m.mad : 0, input.reload && !was.reload);
  if (m.fresh > 0) m.fresh -= 1;
  if (person && input.reset && !was.reset && again(g, m, i, mine, raw)) return;
  fall(g, m);
  if (m.chute) { slow(m, 4); move(m); return; }
  if (above) { overhead(g, m, i, input, was); slow(m, 9); move(m); return; }
  if (m.wheeze && m.hp > 0) wheezing(g, m, i, person, input.jump && !was.jump);
  if (person && input.use && !was.use && !m.down && m.hp > 0 && g.rules.booze) party(g, m, i, input);
  if ((m.drunk || m.high) && m.hp > 0) sway(g, m, i, input);
  // It is catching.
  if (m.mess < 0) { m.mess += 1; if (m.hp > 0 && !m.down) { Object.assign(input, { x: 0, z: 0, act: 0, tackle: false, slide: false }); if (m.mess === -60) { happen(g, "puke", i, 0); life.mess(g, m.x + Math.cos(m.a), m.z + Math.sin(m.a), 1, i); } } }
  else if (person && (input.poop || input.puke) && !m.down && !m.y && m.hp > 0 && !m.slide && !m.jab) soil(g, m, i, input.poop ? 1 : 2, input); else m.mess = 0;
  if (m.hung > 1 && person && input.jump && !was.jump) { m.hung = Math.max(1, m.hung - 38); }
  if (m.roll > 0) { m.roll -= 1; if (m.hp > 0) m.down = Math.max(m.down, 3); }
  if (m.belly && m.hp > 0) rumble(g, m, i, person, input);
  if (m.hp <= 0 && m.down <= 1 && !m.y && (m.wheeze || m.belly)) m.wheeze = m.belly = 0;
  if (m.fit) { fit(g, m, i); if (m.fit || m.hp <= 0) { slow(m, 11); move(m); return; } }
  // Anybody can ring for the van. It comes for the other team, and then it needs a while.
  // Once to call them, twice to drive the van in yourself, and once more to get out.
  if (m.dial > 0) m.dial -= 1;
  if (input.van && !was.van && g.rules.bus && !g.so.on) {
    const { bus } = g, twice = m.dial > 0; m.dial = twice ? 0 : 27;
    if (bus.by === i) { m.dial = 0; bail(g); }
    else if (twice && bus.t && bus.by < 0 && !m.down) {
      Object.assign(bus, { by: i, fuel: 25 * RATE, x: clamp(bus.x, 2 - PITCH.edgeX, PITCH.edgeX - 2), a: bus.dir > 0 ? 0 : Math.PI, t: 500, hits: 0 }); happen(g, "drive", i, 1);
    } else if (bus.t || g.called > 0) happen(g, "busy", i, Math.ceil(g.called / RATE)); else { g.called = 50 * RATE; arrive(g, i); }
  }
  if (g.bus.by === i) { drive(g, m, input); return; }
  if (life.steer(g, m, i, input, person)) { if (!m.gone) move(m); return; }
  // First the shirt, then the trousers, and then all of it on again.
  if (input.bare && !was.bare && m.hp > 0) { m.bare = (m.bare + 1) % 3; happen(g, "bare", i, m.bare); }
  m.slap = person && input.slap && !m.down && !mine ? 1 : 0;
  // Somebody by the ankle: once to take him along, once more to let go of him.
  if (person && input.grab && !was.grab) { const k = m.grip ? -1 : inReach(g, i, input.aim); if (m.grip) letGo(g, i); else if (k >= 0) seize(g, i, k); }
  // And whoever is being dragged along can kick himself loose.
  if (person && m.down && input.jump && !was.jump) { const by = holderOf(g, i); if (by >= 0) g.men[by].haul += 24; }
  // On fire you do not think any more.
  if (m.burn && !person && !m.down) { const q = g.tick * .05 + i * 2 + Math.sin(g.tick * .11 + i) * 2; Object.assign(input, { x: Math.cos(q), z: Math.sin(q), sprint: true, act: 0, tackle: false, slide: false }); }
  if (g.purge && !person) panic(g, m, i, input);
  if (!person && g.pack > 0) hunting(g, m, i, input);
  // The sirens: nobody plays football any more, everybody just runs.
  if (!person && !m.down && g.nuke > 150 && g.nuke < SIREN) { const q = i * 1.7 + g.tick * .021, x = m.x - g.nukeX / 10, z = m.z - g.nukeZ / 10, d = Math.hypot(x, z) || 1; Object.assign(input, { x: x / d * .7 + Math.cos(q) * .8, z: z / d * .7 + Math.sin(q) * .8, sprint: true, act: 0, tackle: false, slide: false, aim: null }); }
  let steer = Math.hypot(input.x, input.z);
  if (steer > 1) { input.x /= steer; input.z /= steer; steer = 1; }
  // You dance until you do something else, or until somebody does something to you.
  m.dance = input.dance && steer < .2 && !input.act && !mine && !m.down && !m.slide && !m.jab && !m.reel ? input.dance : 0;
  if (mine) {
    // Taking a free kick: you turn on the spot.
    m.vx = m.vz = 0;
    if (m.hp <= 0) return;
    // Nobody has to pass: whatever the dead ball, you simply walk away with it. Only not straight out again:
    // whoever still holds the key that brought him over the line stays where he is.
    const out = Math.abs(g.set.z) > PITCH.z - 1.5 && input.z * Math.sign(g.set.z) > .2 || Math.abs(g.set.x) > PITCH.x - 1.5 && input.x * Math.sign(g.set.x) > .2;
    if (KINDS[g.set.kind] !== "penalty" && !m.hold && !input.act && steer > .3 && !out) { leave(g, i, Math.atan2(input.z, input.x), 3); return; }
    // With a gun you may also use that. Then he turns back to the ball.
    if (m.gun && trigger(g, i, input)) { m.vx = m.vz = 0; return; }
    if (KINDS[g.set.kind] === "penalty") m.a += clamp(turnTo(m.a, g.set.dir > 0 ? 0 : Math.PI), -.12, .12);
    if (KINDS[g.set.kind] !== "penalty" && input.aim !== null) m.a += clamp(turnTo(m.a, input.aim), -.16, .16);
    else if (steer > .15 && KINDS[g.set.kind] !== "penalty") m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.12, .12);
    if (input.act) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; shoot(g, i, input); }
    return;
  }
  const near = Math.hypot(ball.x - m.x, ball.z - m.z), lame = (m.broke | m.cut) & 12, stump = (m.cut & 12) === 12, sprint = input.sprint && steer > .5 && m.fuel > 0 && !m.hold && (!lame || m.ride) && !m.wheeze;
  // It starts with a burst, gets faster and faster, and then it is gone.
  // A slide goes on for as long as the button is held, and only breath ends it.
  const glide = person && m.slide > 0 && input.slide && was.slide && m.fuel > 0;
  m.fuel = glide ? m.fuel - 1.5 : sprint ? m.fuel - 1 : Math.min(FUEL, m.fuel + (steer > .3 ? 1.5 : 4));
  m.run = sprint ? Math.min(60, m.run + 1) : Math.max(0, m.run - 4);
  if ((sprint || glide) && m.fuel <= 2) { m.fuel = -130; if (person) happen(g, "gasp", i); }
  // Up you go: over a slide, over a body, or feet first into somebody.
  if (person && input.jump && !was.jump && !m.y && !m.down && !stump && m.fuel > 0 && !(m.slide > 26)) { m.vy = 4.9; m.y = .01; m.fuel -= 25; m.jab = 0; if (m.slide) { m.slide = 0; m.rest = 10; } happen(g, "jump", i); }
  if (person && m.slide && input.slide && !was.slide && m.fuel > 0) m.slide = 0;
  // Out of a slide halfway, with most of the speed still in it.
  if (person && m.slide && m.slide < 27 && (input.act && !was.act || input.sprint && !was.sprint)) { m.slide = 0; m.rest = 8; m.vx *= .92; m.vz *= .92; m.run = 40; }
  if (m.down > 0) { lie(m); if (m.down > 60 && m.bleed > 0 && m.hp > 0 && !person && m.y === 0 && Math.hypot(m.vx, m.vz) < .5) { m.vx = Math.cos(m.a) * .42; m.vz = Math.sin(m.a) * .42; } } else if (glide) {
    // Steering with the shoulder, never slower than a run.
    const way = steer > .25 ? turnTo(m.a, Math.atan2(input.z, input.x)) : 0, fast = Math.max(10.6, Math.hypot(m.vx, m.vz) - 5 * DT);
    m.a += clamp(way, -.07, .07); m.vx = Math.cos(m.a) * fast; m.vz = Math.sin(m.a) * fast; m.slide = Math.max(14, m.slide - 1);
  } else if (m.slide > 0) { m.slide -= 1; slow(m, 7.5); } else if (m.jab > 0) { m.jab -= 1; slow(m, 5); if (m.jab === 9) poke(g, i); } else {
    const own = g.last === i && near < 1.7, top = (m.slap ? 12.4 : sprint ? 8.6 + 2.6 * m.run / 60 : m.fuel < 0 ? 4.6 : 6) * (m.ride ? 1 : stump ? .32 : lame ? .5 : 1) * life.pace(g, m) * (m.wheeze ? .42 : 1) * (m.belly > SQUAT ? 1.28 : 1) * (m.bare ? 1.07 : 1) * (m.high ? .9 : 1) * (g.rules.stars && i % 11 === 10 ? 1.06 : 1) * (m.hold ? .78 : own ? .97 : 1) * (m.rest > 20 ? .7 : 1) * (m.reel ? .6 : 1) * (m.gun ? (GUNS[m.gun].heavy || .92) * (input.ads && GUNS[m.gun].kind !== "blade" ? .6 : 1) * ((m.wind > 8 || m.wind < -8) && GUNS[m.gun].kind === "blade" ? .74 : 1) : 1) * (m.grip ? m.heave > 6 ? .56 : .76 : 1);
    // Turning at full speed takes room.
    const grab = (m.ride === 2 ? 9 : m.y > .05 ? 6 : m.slap ? 15 : m.reel ? 11 : sprint && m.run < 16 ? 38 : Math.hypot(m.vx, m.vz) > 6.4 ? 19 : 27) * (g.law === 4 ? .22 : 1) * DT, dx = input.x * top - m.vx, dz = input.z * top - m.vz, d = Math.hypot(dx, dz);
    if (d > grab) { m.vx += dx / d * grab; m.vz += dz / d * grab; } else { m.vx += dx; m.vz += dz; }
    if (input.aim !== null && (m.gun || m.hold || m.grip && m.heave)) m.a += clamp(turnTo(m.a, input.aim), -.3, .3);
    else if (steer > .15) m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.2, .2);
    else if (near > 2) m.a += clamp(turnTo(m.a, Math.atan2(ball.z - m.z, ball.x - m.x)), -.07, .07);
    if (m.slap) m.hold = m.ready = 0; else if (m.grip) heave(g, i, input, was); else if (g.phase === PHASE.play) buttons(g, i, input, was, near, steer); else windup(g, i, input, was);
    if (m.gun && !m.slap && !m.grip) trigger(g, i, input);
  }
  if (!m.down && g.phase === PHASE.play) handle(g, i, input, sprint);
  move(m);
  // Nobody comes near a free kick.
  if (g.phase === PHASE.set && team !== g.set.team && !robbable(g, i)) {
    const d = Math.hypot(m.x - g.set.x, m.z - g.set.z) || .01, far = KINDS[g.set.kind] === "throw" ? 2.5 : PITCH.ring;
    if (d < far) { m.x = g.set.x + (m.x - g.set.x) / d * far; m.z = g.set.z + (m.z - g.set.z) / d * far; }
  }
}
// They come for his team: away from the nearest of them, and not over the boards.
function panic(g, m, i, input) {
  if (teamOf(i) !== g.riot || m.down) return;
  let x = -m.x * .012, z = -m.z * .03; g.mob.forEach(o => { if (o.kind !== SORT.fan || !alive(o)) return; const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < 15) { x += dx / d * (15 - d) * .12; z += dz / d * (15 - d) * .12; } });
  const l = Math.hypot(x, z); Object.assign(input, { x: l > .1 ? x / l : 0, z: l > .1 ? z / l : 0, sprint: false, act: 0, tackle: false, slide: false, dance: 0, aim: null });
}
// How far behind his team is.
const lag = (g, i) => (teamOf(i) === 1 ? g.s2 - g.s1 : g.s1 - g.s2);
// What somebody pulls: mostly a sad little knife out of his sock, sometimes a real one, and sometimes worse.
const rage = (g, worst = 0) => { const dice = worst + chance(g) * (1 - worst); return dice < .5 ? POCKET : dice < .74 ? 9 : dice < .92 ? 5 : 1; };
// Somebody he played with for years lies there. He sits with him, and now and then something snaps.
function mourn(g, m, i, input) {
  const o = g.men[m.mate], d = o ? Math.hypot(o.x - m.x, o.z - m.z) : 0;
  if (!o || m.down || m.hp <= 0 || m.burn || m.fit || alive(o)) { m.cry = 0; return; }
  const near = d < 1.2; if (near) m.cry -= 1; else if (g.tick % 3 === 0) m.cry -= 1;
  Object.assign(input, { x: near ? 0 : (o.x - m.x) / d, z: near ? 0 : (o.z - m.z) / d, sprint: false, act: 0, tackle: false, slide: false, dance: 0 });
  if (near) m.a += clamp(turnTo(m.a, Math.atan2(o.z - m.z, o.x - m.x)), -.1, .1);
  if (m.cry <= 0) { m.cry = 0; if (g.rules.snap && chance(g) < (g.rules.plain ? .12 : .6) && !g.men.some(other => other.pull)) { m.pull = 480; m.mad = g.rules.plain ? POCKET : rage(g, .5); happen(g, "pull", i, m.mad); } }
}
// Fists up. He goes for whoever did that to him, and his friends do not just stand there.
export function square(g, i, k) {
  const a = g.men[i], b = g.men[k]; if (!g.rules.brawl || g.so.on || !a || !b || i === k || !alive(a) || !alive(b) || teamOf(i) === teamOf(k) || a.box || a.gun || isKeeper(i) || g.men.filter(m => m.box).length > (g.rules.plain ? 3 : 7)) return;
  const first = !g.men.some(m => m.box), join = (n, on) => { const m = g.men[n]; if (seatOf(g, n) >= 0 || m.pull || m.cry || m.fit || m.chute || isKeeper(n)) return; m.box = 420 + Math.round(chance(g) * 200); m.rival = on; };
  join(i, k); if (!b.box) join(k, i); if (first && (a.box || b.box)) happen(g, "brawl", i, k);
}
function brawl(g, m, i, input) {
  m.box -= 1;
  const o = g.men[m.rival], over = !o || !alive(o) || m.hp <= 0 || m.fit || m.burn || g.phase !== PHASE.play && g.phase !== PHASE.set || taking(g, i) || m.hp < 26 || Math.hypot(o.x - m.x, o.z - m.z) > 20;
  if (over) { m.box = 0; return false; }
  if (m.down) return true;
  const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1, near = d < 1.15, beat = (g.tick + i * 17) % 32 === 0, side = Math.sin(g.tick * .03 + i) * .5;
  // Around each other, in, and out again.
  Object.assign(input, { x: near ? -dz / d * side : dx / d, z: near ? dx / d * side : dz / d, sprint: d > 3.5, act: 0, tackle: false, slide: false, dance: 0, aim: null });
  m.a += clamp(turnTo(m.a, Math.atan2(dz, dx)), -.25, .25);
  if (near && beat && !m.reel && chance(g) < .8) { const dice = chance(g), kick = dice > .86; happen(g, kick ? "swing" : "fist", i, kick ? 80 : 30); boot(g, i, dice < .08 ? .95 : kick ? .55 : .08 + dice * .3, !kick); }
  // Whoever is close and wears the same shirt comes to help.
  if (g.tick % 40 === i % 40 && chance(g) < .4) { let best = -1, least = 9; g.men.forEach((f, n) => { const far = Math.hypot(f.x - m.x, f.z - m.z); if (n !== i && teamOf(n) === teamOf(i) && alive(f) && !f.box && !f.down && seatOf(g, n) < 0 && g.last !== n && far < least) { least = far; best = n; } }); if (best >= 0) square(g, best, m.rival); }
  return true;
}
function temper(g, m, i, input) {
  if (m.box > 0 && brawl(g, m, i, input)) return;
  if (m.cry > 0) { mourn(g, m, i, input); if (m.cry > 0) return; }
  if (!g.rules.snap || g.phase !== PHASE.play || m.down || m.hp <= 0 || m.fit || m.burn || g.last === i) { m.pull = 0; return; }
  if (g.rules.plain && !m.pull) {
    // Nobody is armed. But ten goals behind something breaks, and then it does not stay with one of them.
    const far = lag(g, i), odds = far > 4 ? .00003 * (far - 4) : m.hp < 80 && m.foe >= 0 ? .0002 : 0;
    if (odds && chance(g) < odds && g.men.filter(o => o.pull).length < (far > 13 ? 3 : far > 7 ? 2 : 1)) { m.pull = far > 7 ? 900 : 480; m.mad = far > 4 ? 9 : POCKET; happen(g, "pull", i, m.mad); }
    return;
  }
  if (!m.pull) { if (chance(g) < (m.hp < 80 && m.foe >= 0 ? .003 : .00008) && !g.men.some(o => o.pull)) { m.pull = 420; m.mad = rage(g); happen(g, "pull", i, m.mad); } return; }
  m.pull -= 1;
  let best = -1, least = 12;
  for (let k = 0; k < MEN; k += 1) { const o = g.men[k], d = Math.hypot(o.x - m.x, o.z - m.z) - (k === m.foe ? 5 : 0); if (teamOf(k) !== teamOf(i) && alive(o) && d < least) { least = d; best = k; } }
  if (best < 0) { m.pull = Math.min(m.pull, 60); return; }
  const o = g.men[best], dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1, shoots = GUNS[m.mad]?.kind === "ray", near = d < (shoots ? 11 : 1.15);
  Object.assign(input, { x: near ? 0 : dx / d, z: near ? 0 : dz / d, sprint: d > 4, act: 0, tackle: false, slide: false, dance: 0 });
  if (shoots && near) m.a += clamp(turnTo(m.a, Math.atan2(dz, dx)), -.2, .2);
  if (m.gun !== m.mad || m.cool || m.load || d > (shoots ? 12 : 1.5)) return;
  // With tears in his eyes he does not aim well.
  fire(g, i, { aim: Math.atan2(dz, dx) + (shoots ? spread(g) * .1 : 0), tilt: shoots ? Math.atan2((o.down ? .3 : 1.2) - BARREL, d) : null, ads: false }); if (shoots) m.cool = Math.max(m.cool, m.gun === 1 ? (g.tick >> 5 & 1 ? 40 : 8) : 48);
}
// Kicking works everywhere, but only the ball notices.
function swing(g, i, near, power = 0) { if (near > 1.8 || g.phase !== PHASE.play || g.ball.y > 1.6) { const fist = g.men[i].act === ACT.lob; happen(g, fist ? "fist" : "swing", i, Math.round(power * 100)); boot(g, i, power, fist); } }
// What a "boot" or "stamp" event says.
export const blowOf = value => { const rest = value % 1000; return { who: Math.floor(value / 1000), power: rest % 500 / 100, fist: rest >= 500 }; };
// A boot, a fist or a heel: whoever stands in front of him gets it, and whoever lies there is
// stamped on. A full wind-up throws somebody metres away or kicks him to death.
// Behind the wheel: it goes where you point, as long as there is fuel in it.
function drive(g, m, input) {
  const { bus } = g, steer = Math.hypot(input.x, input.z), now = Math.hypot(bus.vx, bus.vz), top = input.sprint ? 27 : 20;
  if (steer > .2) bus.a += clamp(turnTo(bus.a, Math.atan2(input.z, input.x)), -1, 1) * Math.min(.075, .02 + now * .004);
  const off = steer > .2 ? Math.abs(turnTo(bus.a, Math.atan2(input.z, input.x))) : 0, fast = clamp(now + (steer > .2 && now < top * (off > 1 ? .4 : 1) ? .32 : -.42), 0, 27);
  bus.vx = Math.cos(bus.a) * fast; bus.vz = Math.sin(bus.a) * fast; bus.t = 500;
  Object.assign(m, { x: bus.x, z: bus.z, y: 0, vx: bus.vx, vz: bus.vz, vy: 0, a: bus.a, hold: 0, ready: 0, slide: 0, jab: 0, slap: 0, down: 0, reel: 0, dance: 0, burn: 0 });
  if ((bus.fuel -= 1) <= 0) bail(g);
}
// Out of the van, on the side where there is room. The others come and fetch it.
function bail(g) {
  const { bus } = g, i = bus.by, m = g.men[i]; if (i < 0) return;
  bus.by = -1; bus.dir = Math.cos(bus.a) < 0 ? -1 : 1; bus.vz = 0; bus.vx = 0; happen(g, "drive", i, 0);
  // Were they still in the back? Then this is where they get out.
  const full = bus.runs > 0 || !g.mob.some(o => o.kind === SORT.thug && (o.on || o.t)); bus.t = full ? 60 : 981; bus.runs = 0; if (full) bus.stop = Math.round(bus.x) - bus.dir;
  if (m) { m.x = clamp(bus.x + Math.sin(bus.a) * 2.2, -PITCH.x, PITCH.x); m.z = clamp(bus.z - Math.cos(bus.a) * 2.2, -PITCH.z, PITCH.z); m.vx = m.vz = 0; }
}
// A fist is faster and goes for the head; with everything he has, somebody goes flying backwards.
function boot(g, i, power, fist = false) {
  const m = bodyOf(g, i);
  let best = -1, least = 1.75;
  for (let k = 0; k < MEN + MOB; k += 1) {
    const o = bodyOf(g, k), dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz);
    if (k === i || !o.on || d > least || (i >= MEN && !fair(g, i, k)) || (d > .5 && Math.abs(turnTo(m.a, Math.atan2(dz, dx))) > 1.15)) continue;
    // Somebody who stands goes before somebody who lies.
    if (best >= 0 && !bodyOf(g, best).down && o.down) continue;
    least = o.down ? d + .3 : d; best = k;
  }
  if (best < 0) return -1;
  const o = bodyOf(g, best), flying = m.y > .15 ? 1.5 : 1, cx = Math.cos(m.a), cz = Math.sin(m.a), full = power * power, launch = power > .85 && !o.down && chance(g) < .45 ? 1.75 : 1;
  happen(g, o.down ? "stamp" : "boot", i, best * 1000 + Math.round(power * 100) + (fist && !o.down ? 500 : 0));
  if (o.down) hurt(g, best, i, 20 + full * 70, cx * (.6 + power), cz * (.6 + power), .5, power > .6 ? .5 : .08, power > .6 ? [16, 16, 1, 2, 4, 8] : LIMB);
  else if (fist) { hurt(g, best, i, (11 + full * 62) * flying, cx * (1.5 + full * 13) * launch, cz * (1.5 + full * 13) * launch, power > .5 ? (2.2 + full * 4.4) * (launch > 1 ? 1.4 : 1) : .8, power > .9 ? .34 : 0, [16]); o.reel = Math.max(o.reel, 14 + Math.round(power * 40)); }
  else { hurt(g, best, i, (9 + full * 88) * flying, cx * (2 + full * 11) * launch, cz * (2 + full * 11) * launch, (power > .35 ? 3.1 + power * 3.2 : 1) * (flying > 1 ? 1.15 : 1) * (launch > 1 ? 1.5 : 1), full * .3, [1, 2, 4, 8]); if (power > .5) crack(g, best, i, .75); }
  if (launch > 1) happen(g, "yeet", best, i);
  if (i < MEN && best < MEN && teamOf(i) !== teamOf(best)) { const brawl = g.men[i].box > 0; if (chance(g) < (g.rules.plain ? brawl ? .12 : .8 : brawl ? .03 : .5)) foul(g, i, best, true); if (!brawl && chance(g) < .7) square(g, best, i); }
  return best;
}
// Something breaks. A leg means limping for the rest of the match.
function crack(g, k, by, luck) {
  const m = bodyOf(g, k), whole = [1, 2, 4, 8].filter(limb => !((m.broke | m.cut) & limb));
  if (!whole.length || chance(g) > luck) return;
  const limb = whole[Math.floor(chance(g) * whole.length)];
  // Not both legs of somebody who still has to play.
  if (limb > 2 && m.broke & 12 && m.hp > 0) return;
  m.broke |= limb; m.bleed += 8; m.foe = by; happen(g, "crack", k, limb);
}
// The ball is in play without anybody having taken it.
// He takes the ball along himself.
function leave(g, i, angle, speed) {
  const m = g.men[i], { ball } = g, x = PITCH.x - .4, z = PITCH.z - .4;
  m.a = angle; ball.y = Math.min(ball.y, .5); ball.x = clamp(m.x + Math.cos(angle) * .7, -x, x); ball.z = clamp(m.z + Math.sin(angle) * .7, -z, z);
  ball.vx = Math.cos(angle) * speed; ball.vz = Math.sin(angle) * speed; g.phase = PHASE.play; g.flags = g.aimed = 0; g.to = -1; m.ball = g.tick; happen(g, "off", i, g.set.kind);
}
function free(g) { const { ball } = g; g.phase = PHASE.play; g.flags = g.aimed = 0; g.to = g.prev = -1; ball.y = Math.min(ball.y, 1.1); ball.vx = spread(g); ball.vz = -Math.sign(g.set.z || spread(g)) * 1.2; }
// The other side may not wait politely: once the ball lies still you can take it off his feet, or out of his hands.
export const robbable = (g, i) => g.phase === PHASE.set && !g.so.on && KINDS[g.set.kind] !== "penalty" && teamOf(i) !== g.set.team && seatOf(g, i) >= 0 && g.left < 7 * RATE - 40;
function rob(g, i, input, was) {
  const m = g.men[i], { ball } = g, by = g.set.by, taker = g.men[by], slide = input.slide && !was.slide, d = Math.hypot(ball.x - m.x, ball.z - m.z);
  if (!robbable(g, i) || !(slide || input.tackle && !was.tackle || input.act === ACT.pass && was.act !== ACT.pass) || d > (slide ? 3.6 : 2.1)) return false;
  const angle = Math.atan2(ball.z - m.z, ball.x - m.x); free(g); m.a = angle; m.hold = m.ready = 0; m.rest = 0;
  if (slide) { m.vx = Math.cos(angle) * 10.4; m.vz = Math.sin(angle) * 10.4; m.slide = 26; knock(g, by, m.vx * .4, m.vz * .4, 2.2, 60, i); ball.vx = m.vx * .8; ball.vz = m.vz * .8; ball.vy = .8; }
  else { const pull = d > .8 ? 3.4 : 1; ball.vx = -Math.cos(angle) * pull; ball.vz = -Math.sin(angle) * pull; ball.vy = 0; }
  taker.rest = Math.max(taker.rest, 55); touch(g, i); count(g, teamOf(i), "tackles"); happen(g, "steal", i, by);
  return true;
}
function windup(g, i, input, was) {
  const m = g.men[i]; if (g.phase === PHASE.set && rob(g, i, input, was)) return;
  m.ready = 0;
  if (seatOf(g, i) < 0) { m.hold = 0; return; }
  if (input.act && input.act !== ACT.pass) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { const power = m.hold / HOLD; m.hold = 0; swing(g, i, 9, power); }
}
// The same buttons do different things with and without the ball.
function buttons(g, i, input, was, near, steer) {
  const person = seatOf(g, i) >= 0, m = g.men[i], { ball } = g, team = teamOf(i), holder = owner(g), first = input.act && input.act !== was.act, ahead = Math.atan2(ball.z - m.z, ball.x - m.x);
  if ((input.slide && !was.slide || input.tackle && !was.tackle && holder !== i) && (person && input.slide ? m.fuel > 0 : !m.rest)) {
    // At the ball when it is close by, otherwise where you are going.
    const way = steer > .25 ? Math.atan2(input.z, input.x) : m.a, angle = near < (input.slide ? 4 : 3) && holder !== i && (steer <= .25 || Math.abs(turnTo(way, ahead)) < .7) ? Math.atan2(ball.z + ball.vz * .1 - m.z, ball.x + ball.vx * .1 - m.x) : way;
    m.a = angle; m.hold = m.ready = 0;
    if (input.slide) {
      // The faster you come in, the further you go.
      const speed = clamp(Math.hypot(m.vx, m.vz) + 4, 9.4, 13.4);
      m.vx = Math.cos(angle) * speed; m.vz = Math.sin(angle) * speed; m.slide = 34; m.rest = person ? 0 : 80; if (person) m.fuel -= 25;
      happen(g, "slide", i);
    } else {
      const speed = Math.min(9.6, Math.max(0, m.vx * Math.cos(angle) + m.vz * Math.sin(angle)) + 3);
      m.vx = Math.cos(angle) * speed; m.vz = Math.sin(angle) * speed; m.jab = 18; m.rest = 48;
      happen(g, "jab", i);
    }
    return;
  }
  // The other side has it: there is nothing to kick. People may always try.
  if (holder >= 0 && holder !== i && teamOf(holder) !== team && !m.ready && !person) { m.hold = 0; return; }
  // Ask for it. The one who has the ball hears you.
  if (first && input.act === ACT.pass && holder >= 0 && holder !== i && teamOf(holder) === team) { m.call = 100; if (seatOf(g, i) >= 0) happen(g, "call", i); }
  if (input.act) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; m.ready = holder >= 0 && holder !== i && !(person && m.act !== ACT.pass) ? 0 : person ? 30 : 20; if (person && m.act !== ACT.pass) swing(g, i, near, m.power); }
}
// A standing tackle: the foot goes to the ball, but not always.
function poke(g, i) {
  const m = g.men[i], { ball } = g, k = owner(g), dx = ball.x - m.x, dz = ball.z - m.z, d = Math.hypot(dx, dz);
  if (g.hands >= 0 || d > 1.75 || ball.y > 1 || Math.abs(turnTo(m.a, Math.atan2(dz, dx))) > 1.3) return;
  const foe = g.men[k], other = k >= 0 && teamOf(k) !== teamOf(i), behind = other && Math.cos(turnTo(foe.a, m.a)) > .5;
  if (!other || chance(g) < (behind ? .28 : .55)) {
    ball.vx = m.vx * .6 + Math.cos(m.a) * 3.4 + spread(g) * 2; ball.vz = m.vz * .6 + Math.sin(m.a) * 3.4 + spread(g) * 2;
    if (other) { foe.rest = Math.max(foe.rest, 26); count(g, teamOf(i), "tackles"); happen(g, "tackle", i, k); }
    m.rest = 4;
    touch(g, i);
  } else if (behind && chance(g) < .4) { knock(g, k, m.vx * .4, m.vz * .4, 1, 46, i); foul(g, i, k); }
}
// Ball at your feet: it is steered softly, never glued. Whoever is stronger pulls it away.
function handle(g, i, input, sprint) {
  const { ball } = g, m = g.men[i];
  if (g.hands >= 0) return;
  const dx = ball.x - m.x, dz = ball.z - m.z, d = Math.hypot(dx, dz), team = teamOf(i);
  if (m.ready && d < (seatOf(g, i) >= 0 ? 1.85 : 1.45) && ball.y < m.y + 2.4) { shoot(g, i, input); return; }
  // On your backside, and still the ball sticks to your foot: it slides along in front of you.
  if (m.slide && seatOf(g, i) >= 0) {
    if (d > (g.last === i ? 1.9 : 1.35) || ball.y > 1) return;
    const other = g.last >= 0 && g.last !== i && teamOf(g.last) !== team, fast = Math.hypot(m.vx, m.vz), tx = m.x + Math.cos(m.a) * .95, tz = m.z + Math.sin(m.a) * .95;
    ball.vx += (m.vx + (tx - ball.x) * 11 - ball.vx) * .34; ball.vz += (m.vz + (tz - ball.z) * 11 - ball.vz) * .34; if (ball.y > ball.r) ball.vy = Math.min(ball.vy, 0); if (fast > 1) grip(ball, .5);
    if (g.last !== i) { touch(g, i); if (other) { count(g, team, "tackles"); happen(g, "tackle", i, g.prev); } }
    return;
  }
  if (m.slide) { if (d < 1.15 && ball.y < .7 && g.last !== i) { const other = g.last >= 0 && teamOf(g.last) !== team; ball.vx = m.vx * .75; ball.vz = m.vz * .75; ball.vy = .8; touch(g, i); if (other) { count(g, team, "tackles"); happen(g, "tackle", i, g.prev); } } return; }
  if (m.rest > 44 || d > 1.4 || ball.y > 1.15) return;
  // At full speed the ball runs further ahead, so it is easier to take away.
  const reach = MAN.r + ball.r + (sprint ? .5 : .1), tx = m.x + Math.cos(m.a) * reach, tz = m.z + Math.sin(m.a) * reach;
  const wx = m.vx + (tx - ball.x) * 9, wz = m.vz + (tz - ball.z) * 9, fast = Math.hypot(ball.vx - m.vx, ball.vz - m.vz);
  // The one who has it keeps the upper hand.
  // A pass that is not for you only sticks when it comes right at you.
  if (g.to >= 0 && g.to !== i && fast > 8 && (d > .8 || g.tick - (g.men[g.last]?.ball ?? 0) < 9)) return;
  const foe = g.men[g.last], shield = foe && g.last !== i && teamOf(g.last) !== team && !foe.rest && !foe.down && Math.hypot(ball.x - foe.x, ball.z - foe.z) < 1.3;
  // Whoever the pass is meant for takes it with one touch; somebody in between has to be lucky.
  const hold = m.rest ? 0 : shield ? .015 : (g.to === i || g.last === i ? .24 : fast > 15 ? .07 : .17) * (m.reel ? .3 : 1);
  if (!hold) return;
  ball.vx += (wx - ball.vx) * hold; ball.vz += (wz - ball.vz) * hold;
  grip(ball, .4);
  if (!shield || d < .55) touch(g, i);
}
// A slide that takes the legs away: the faster, the further he flies.
function sweep(g, i, k) {
  const a = g.men[i], speed = Math.hypot(a.vx, a.vz);
  knock(g, k, a.vx * .5, a.vz * .5, 1.2 + speed * .16, Math.round(38 + speed * 2.6), i);
  if (speed > 8) harm(g, k, i, (speed - 7) * 4, (speed - 8) * .05);
  if (chance(g) < .3) square(g, k, i);
  foul(g, i, k);
}
function meet(g) {
  for (let i = 0; i < MEN; i += 1) {
    const a = g.men[i];
    if (!a.on) continue;
    for (let k = i + 1; k < MEN; k += 1) {
      const b = g.men[k], dx = b.x - a.x, dz = b.z - a.z; if (a.grip === k + 1 || b.grip === i + 1) continue;
      if (!b.on || a.hp <= 0 || b.hp <= 0 || dx > 1.3 || dx < -1.3 || dz > 1.3 || dz < -1.3 || Math.abs(a.y - b.y) > 1.4) continue;
      const d = Math.hypot(dx, dz) || .01, nx = dx / d, nz = dz / d;
      if (teamOf(i) !== teamOf(k) && d < 1.15 && g.phase === PHASE.play) {
        if (a.slide > 6 && !b.slide && !b.down && b.y < .3 && !isKeeper(k) && !isKeeper(i)) { sweep(g, i, k); continue; }
        if (b.slide > 6 && !a.slide && !a.down && a.y < .3 && !isKeeper(i) && !isKeeper(k)) { sweep(g, k, i); continue; }
      }
      if (d >= .9) continue;
      // Running over somebody who lies there.
      if (!a.down !== !b.down && !a.y && !b.y) { const m = a.down ? b : a; if (!m.reel && !m.slide && Math.hypot(m.vx, m.vz) > 5.5 && !isKeeper(a.down ? k : i)) m.reel = 26; }
      // Keepers and whoever takes a free kick stand their ground.
      const share = isKeeper(i) || taking(g, i) ? 0 : isKeeper(k) || taking(g, k) ? 1 : .5, over = .9 - d, push = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      a.x -= nx * over * share; a.z -= nz * over * share; b.x += nx * over * (1 - share); b.z += nz * over * (1 - share);
      if (push < -4.4 && g.phase === PHASE.play && !a.down && !b.down && !a.slide && !b.slide && !isKeeper(i) && !isKeeper(k)) crash(g, i, k, nx, nz, -push);
      if (push < 0) { const j = -push * 1.2; a.vx -= nx * j * share; a.vz -= nz * j * share; b.vx += nx * j * (1 - share); b.vz += nz * j * (1 - share); }
    }
  }
}

/* The secret cupboard: type 666 during a match -------------------------------------------------- */
function heal(g, m, i) {
  if (m.hp <= 0) return;
  // Blood runs out, and fire does not go out by itself.
  if (m.bleed > 0 && g.tick % (m.neck ? 10 : 24) === 0) { m.bleed -= 1; m.hp -= 1; if (m.hp <= 0) { die(g, i, m.foe); return; } }
  if (m.burn > 0) { m.burn -= 1; if (g.tick % 8 === 0) { m.hp -= 1; if (m.hp <= 0) { die(g, i, m.foe); return; } } }
  if (!m.cut && !m.bleed && !m.burn && m.hp < HEALTH && g.tick % 9 === 0) m.hp += 1;
}
// Lying down. The dead stay down: at 1 they have been dead for a while.
function lie(m) { if (m.y !== 0) return; if (m.hp > 0 || m.down > 1) m.down -= 1; slow(m, 11); }
// Harm without throwing him anywhere.
function harm(g, k, by, damage, luck) {
  const m = bodyOf(g, k); if (!alive(m) || m.fit) return;
  // Whoever is on that phone is looked after.
  m.hp -= Math.round(damage * (g.skyT && g.skyBy === k ? .35 : 1)); if (m.hp <= 0) { die(g, k, by); return; }
  crack(g, k, by, luck);
}
function arm(m, gun, reload) {
  if (m.cool > 0) m.cool -= 1;
  if (!GUNS[gun] || (m.cut & 3) === 3) { m.gun = m.ammo = m.load = m.wind = 0; return; }
  // A fresh one is loaded, but it takes a moment to get it out.
  if (m.down || m.slide || m.slap) m.wind = 0;
  if (m.gun !== gun) { m.wind = 0; m.gun = gun; m.ammo = GUNS[gun].clip; m.load = 0; m.cool = 22; return; }
  if (m.load > 0) { m.load -= 1; if (!m.load) m.ammo = GUNS[gun].clip; } else if (GUNS[gun].clip && (!m.ammo || (reload && m.ammo < GUNS[gun].clip))) m.load = GUNS[gun].load;
}
// Off it goes: one of these, unless it was gone already. Most hits take nothing.
function lose(g, k, limbs, luck) {
  const m = bodyOf(g, k), left = limbs.filter(limb => !(m.cut & limb));
  if (!left.length || chance(g) > luck) return;
  const limb = left[Math.floor(chance(g) * left.length)];
  m.cut |= limb; if (k === REF && limb === 16) g.pole = Math.max(1, g.pole);
}
// Dead, and that is for good: he lies there for the rest of the match, and whoever keeps on
// hitting him makes mush of him (hp goes on below zero).
function die(g, k, by) {
  const m = bodyOf(g, k); m.hp = Math.min(0, m.hp); m.fit = 0; m.slap = 0; m.hold = m.ready = 0; m.down = Math.max(m.down, seatOf(g, k) >= 0 ? 150 : 40);
  if (g.hands === k) g.hands = -1;
  // A small gang goes home after a few, a big one wants more. There has to be somebody left to play with.
  if (by >= MEN && g.mob[by - MEN].kind === SORT.thug && (g.bus.kills += 1) >= 3 + Math.floor(g.bus.size / 14)) g.bus.t = Math.max(g.bus.t, 981);
  // The squads have a quota too: every body brings them closer to the way out.
  if (by >= MEN && [SORT.front, SORT.shade, SORT.para].includes(g.mob[by - MEN].kind)) { const { kind } = g.mob[by - MEN]; g.mob.forEach(o => { if (o.kind === kind) o.t += 6 * RATE; }); }
  if (by >= MEN && raids(g.mob[by - MEN])) g.mob.forEach(o => { if (raids(o)) o.t += 3 * RATE; });
  happen(g, "dead", k, by); life.fall(g, k, by);
  if (k < MEN && g.rules.snap && !g.so.on) { const i = g.men.findIndex((o, n) => alive(o) && n !== k && teamOf(n) === teamOf(k) && !isKeeper(n) && seatOf(g, n) < 0 && !o.down && !o.cry && !o.pull && !o.chute && Math.hypot(o.x - m.x, o.z - m.z) < 11); if (i >= 0 && !g.men.some(o => o.cry) && chance(g) < .34) { g.men[i].cry = 260; g.men[i].mate = k; g.men[i].foe = by; happen(g, "mourn", i, k); } }
}
// luck: how likely it is that something comes off.
function hurt(g, k, by, damage, dx, dz, up, luck = .45, limbs = LIMB) {
  if (k === g.bus.by) return;
  const m = bodyOf(g, k); if (!m.on || m.gone) return; if (m.high) damage *= .65;
  if (m.hp <= 0) { m.hp = Math.max(-400, m.hp - Math.round(damage)); m.vx += dx * .5; m.vz += dz * .5; m.vy = Math.max(m.vy, up * .6); m.y = Math.max(m.y, .02); lose(g, k, LIMB, luck * .8); return; }
  m.hp = Math.max(-400, m.hp - Math.round(damage));
  if (m.hp > 0) {
    if (damage > 24) { m.bleed += Math.round(damage * .16); m.foe = by; }
    // With one arm you can still play football.
    if (m.hp < 50) lose(g, k, [1], luck * .7);
    if (damage > 48) crack(g, k, by, .35);
    if (up > 3) knock(g, k, dx, dz, up, 70, by); else { m.vx += dx * .5; m.vz += dz * .5; m.reel = Math.max(m.reel, 16); }
    // Too much gone: he goes down, bleeds to death and begs while he does.
    if (m.hp < 24 && k < MEN && seatOf(g, k) < 0 && !m.fit && chance(g) < .5) { m.bleed = m.hp + 4; m.foe = by; if (!m.down) knock(g, k, 0, 0, .4, 30, by); m.down = 1500; happen(g, "beg", k, by); }
    return;
  }
  // A bullet does not throw anybody metres away: you drop where you stand. An explosion does.
  const far = up > 3 ? 1.6 : .3; knock(g, k, dx * far, dz * far, up > 3 ? up : .9, 40, by);
  lose(g, k, limbs, luck);
  if (luck > .8) { lose(g, k, LIMB, .7); lose(g, k, LIMB, .5); }
  die(g, k, by);
}
function push(g, i, vx, vy, vz) {
  const { ball } = g;
  if (g.hands >= 0 || g.phase === PHASE.set) return;
  g.flags = 0; g.to = -1;
  ball.vx += vx; ball.vy += vy; ball.vz += vz;
  if (g.phase === PHASE.play && i >= 0 && i < MEN) touch(g, i);
}
// Up there: you look down through the floor, and what you let go of comes down.
function overhead(g, m, i, input, was) {
  // A shove does not end the call, he holds on to that phone. Dying does.
  if (m.down > 0) m.down -= 1;
  const down = m.hp <= 0 || g.so.on || g.phase === PHASE.over;
  g.skyT += 1; if (g.skyWait > 0) g.skyWait -= 1;
  if (down || g.skyT > OVERHEAD || g.skyLeft <= 0 && !g.skyWait || input.reload && !was.reload || seatOf(g, i) < 0) { closeSky(g); return; }
  if (!input.fire || g.skyWait || g.skyLeft <= 0 || input.aim === null || !(input.tilt < -.12)) return;
  const from = skyAt(g.skyT), far = from.y / Math.tan(-input.tilt), x = clamp(from.x + Math.cos(input.aim) * far, -PITCH.edgeX, PITCH.edgeX), z = clamp(from.z + Math.sin(input.aim) * far, -PITCH.edgeZ, PITCH.edgeZ), load = clamp(input.gun, 1, 4);
  g.skyLeft -= 1; g.skyWait = g.skyLeft ? 34 : 110; happen(g, "release", i, load);
  if (load === 1) {
    // A whole stick of them, each under his own parachute.
    let left = 10 + Math.floor(chance(g) * 15); const team = teamOf(i);
    for (let n = 0; n < GANG && left; n += 1) { const j = thugAt(GANG - 1 - n), o = g.mob[j]; if (alive(o)) continue; const q = chance(g) * ROUND, r = Math.sqrt(chance(g)) * 7; enter(g, j, SORT.para, clamp(x + Math.cos(q) * r, -54, 54), clamp(z + Math.sin(q) * r, -35, 35), REST[(n * 3 + g.tick) % REST.length]); Object.assign(o, { y: 20 + chance(g) * 9, vy: -6, chute: 1, mate: team }); left -= 1; }
    return;
  }
  const time = 1.35; if (g.rockets.length < 26) g.rockets.push([from.x, from.y - 1, from.z, (x - from.x) / time, (1 - from.y + .5 * gravity(g) * time * time) / time, (z - from.z) / time, i, 0, 8 + load]);
}
function closeSky(g) { if (!g.skyT) return; happen(g, "skyend", g.skyBy); Object.assign(g, { skyBy: -1, skyT: 0, skyLeft: 0, skyWait: 0, skyCool: 60 * RATE }); }
// 10: nitrate, 11: a crate of fireworks, 12: smoke that still has to land, 13: a loose rocket out of the crate, 14: smoke.
function payload(g, item, nx, nz) {
  const [, y, , , vy, , by, age, sort] = item, spot = (Math.round((nx + 60) * 10) * 1e4 + Math.round((nz + 60) * 10));
  // A bottle or a joint on the grass, for whoever comes past first.
  if (sort === 16 || sort === 17) {
    if (item[1] > .1) { item[4] -= gravity(g) * DT; item[1] = Math.max(.08, item[1] + item[4] * DT); } else item[3] = item[5] = 0;
    if (item[1] < 1) for (let k = 0; k < MEN; k += 1) { const o = g.men[k], key = sort === 16 ? "beer" : "weed"; if (!alive(o) || o.down || o[key] > 2 || robot(g, k) || Math.hypot(o.x - nx, o.z - nz) > 1.1) continue; if (seatOf(g, k) >= 0) o[key] += 1; else if (sort === 16) o.drunk = SIP; else o.high = SIP; happen(g, "stash", k, sort); return false; }
    return age < 45 * RATE;
  }
  // What somebody left behind. Whoever runs through it goes down.
  if (sort === 15) {
    for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (!o.on || o.down || o.y > .2 || o.hp <= 0 || k === by && (o.belly || o.wee || o.mess) || k === g.bus.by || Math.hypot(o.x - nx, o.z - nz) > .85 || Math.hypot(o.vx, o.vz) < 3.4) continue; happen(g, "slip", k, by); knock(g, k, o.vx * .35, o.vz * .35, 2.6, 58, -1); }
    return age < 40 * RATE;
  }
  if (sort === 14) {
    if (age % 45 === 0) for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (o.on && o.hp > 0 && !o.down && Math.hypot(o.x - nx, o.z - nz) < 7 && chance(g) < .5) { o.reel = Math.max(o.reel, 26); if (chance(g) < .3) happen(g, "cough", k); } }
    return age < 15 * RATE;
  }
  item[4] = vy - gravity(g) * DT; item[1] = y + item[4] * DT; if (item[1] > .15 && age < 400) return true;
  if (sort === 10) { burst(g, by, nx, nz, 1.7); happen(g, "nitrate", by, spot); }
  else if (sort === 12) { happen(g, "smoke", by, spot); g.rockets.push([nx, 0, nz, 0, 0, 0, by, 0, 14]); }
  else if (sort === 13) { burst(g, by, nx, nz, .42); happen(g, "pyro", by, spot); }
  else { burst(g, by, nx, nz, .8); happen(g, "pyro", by, spot); for (let n = 0; n < 11 && g.rockets.length < 28; n += 1) { const q = n / 11 * ROUND + chance(g), fast = 5 + chance(g) * 8; g.rockets.push([nx, 1, nz, Math.cos(q) * fast, 8 + chance(g) * 7, Math.sin(q) * fast, by, 0, 13]); } }
  return false;
}
// Whom the others may touch: the van never goes for people, and nobody hits his own kind.
function fair(g, i, k) {
  const { kind, mate } = bodyOf(g, i);
  if (kind === SORT.para) return k < MEN ? teamOf(k) !== mate : bodyOf(g, k).kind !== kind;
  if (k >= MEN) return bodyOf(g, k).kind !== kind;
  if (kind === SORT.front || kind === SORT.shade || raids(bodyOf(g, i))) return true;
  if (kind === SORT.thug && g.bus.team && k < MEN) return teamOf(k) !== g.bus.team;
  return kind === SORT.fan ? !g.riot || teamOf(k) === g.riot : seatOf(g, k) < 0;
}
// A gun fires while you hold it, or once a pull when it is set to single shots. A blade waits
// for you to let go: the further it was drawn back, the harder it lands. Says whether he is busy with it.
function trigger(g, i, input) {
  const m = g.men[i], { kind } = GUNS[m.gun];
  if (kind !== "blade") {
    if (!input.fire) { m.wind = 0; return false; }
    if (input.semi && m.wind) return false;
    const before = m.cool; fire(g, i, input); if (m.cool > before) m.wind = 1;
    return true;
  }
  // Throwing it: hold to draw back, let go to let it fly.
  if (TOSS[m.gun] && (input.ads || m.wind < 0)) {
    if (input.ads) { if (!m.cool) m.wind = Math.max(-WIND, Math.min(0, m.wind) - TOSS[m.gun].pull); return true; }
    const power = flicked(m); m.wind = 0; if (power >= TOSS[m.gun].least) toss(g, i, input, power);
    return true;
  }
  if (input.fire) { if (!m.cool) m.wind = Math.min(WIND, m.wind + 1); return m.wind > 0; }
  if (!m.wind) return false;
  const power = drawn(m); m.wind = 0; if (power > .4) m.ammo = 1;
  fire(g, i, input, power); if (power > .4) { m.ammo = 0; happen(g, "smash", i, Math.round(power * 100)); }
  return true;
}
function toss(g, i, input, power) {
  const m = g.men[i], { sort, slow: tap, fast: full, cool } = TOSS[m.gun], fast = tap + (full - tap) * power, angle = input.aim ?? m.a, tilt = input.tilt ?? 0, cx = Math.cos(angle), cz = Math.sin(angle), flat = Math.cos(tilt) * fast;
  m.a = angle; m.cool = cool; if (g.rockets.length > 28) return;
  g.rockets.push([m.x + cx * .5, m.y + BARREL, m.z + cz * .5, cx * flat, Math.sin(tilt) * fast + .5, cz * flat, i, 0, sort]); happen(g, "toss", i, sort);
}
// A knife that flies sticks in the first one it meets, a sword goes through everybody. Then it is in the ground.
function blade(g, item, nx, nz) {
  const [, y, , vx, , vz, by, , sort] = item, x = nx - vx * DT, z = nz - vz * DT, long = sort === 7, wide = long ? .72 : .5, force = clamp(Math.hypot(vx, vz) / (long ? 25 : 31), .5, 1.5);
  item[4] -= 3 * DT; item[1] = y + item[4] * DT;
  const high = item[1];
  if (g.hands < 0 && Math.hypot(g.ball.x - nx, g.ball.z - nz) < .5 && Math.abs(g.ball.y - high) < .5) push(g, by, vx * .35, 2, vz * .35);
  for (let k = 0; k < MEN + MOB; k += 1) {
    const o = bodyOf(g, k); if (k === by || !o.on || Math.hypot(o.x - nx, o.z - nz) > wide || high < o.y - .1 || high > o.y + (o.down ? .7 : TALL)) continue;
    // Only once in the same one: he was not this near a moment ago.
    if (long && Math.hypot(o.x - x, o.z - z) <= wide) continue;
    const up = high - o.y, head = !o.down && up > 1.62; happen(g, "stuck", k, sort);
    if (long) hurt(g, k, by, (head ? 260 : 140) * force, vx * .16, vz * .16, 1.6, head ? 1 : .7, head ? [16] : up > 1 ? [1, 2] : [4, 8]);
    else { hurt(g, k, by, (head ? 130 : 52) * force, vx * .1, vz * .1, 1, 0); if (o.hp > 0) { o.bleed += 10; o.foe = by; o.reel = Math.max(o.reel, 40); } return false; }
  }
  const wall = Math.abs(nx) > PITCH.edgeX || Math.abs(nz) > PITCH.edgeZ;
  if (high > .04 && !(wall && high < 1.1) && Math.abs(nx) < 75 && Math.abs(nz) < 58) return true;
  if (high < 1.2) happen(g, "lodge", -1, (Math.round((Math.atan2(vz, vx) + ROUND) % ROUND * 10) * 1e8) + (long ? 5e7 : 0) + Math.round((clamp(nx, -59, 59) + 60) * 10) * 1e4 + Math.round((clamp(nz, -59, 59) + 60) * 10));
  return false;
}
export const lodged = value => ({ angle: Math.floor(value / 1e8) / 10, long: value % 1e8 >= 5e7, x: Math.floor(value % 5e7 / 1e4) / 10 - 60, z: value % 1e4 / 10 - 60 });
function fire(g, i, input, power = 0) {
  const m = bodyOf(g, i), gun = GUNS[m.gun], { ball } = g, { kind } = gun;
  if (m.cool || m.load || (gun.clip && !m.ammo)) return;
  if (kind === "call") {
    m.cool = 40; if (g.skyT || g.skyCool > 0 || seatOf(g, i) < 0 || g.so.on || g.phase === PHASE.over) { happen(g, "engaged", i, Math.ceil(g.skyCool / RATE)); return; }
    Object.assign(g, { skyBy: i, skyT: 1, skyLeft: LOADS, skyWait: 75 }); m.hold = m.ready = 0; happen(g, "sky", i); return;
  }
  const mode = gun.modes?.[input.semi === undefined ? "" : input.semi ? "semi" : "auto"] || {};
  m.cool = (mode.cool || gun.cool) + Math.round(power * 12); if (gun.clip) m.ammo -= 1; else m.ammo = (m.ammo + 1) % 3;
  // One blow runs into the next: the third one is the big one.
  const third = Math.max(kind === "blade" && !m.ammo ? 1.6 : 1, 1 + power * 1.6) * (mode.harm || 1);
  const mid = input.aim ?? m.a, moving = (Math.hypot(m.vx, m.vz) > 6 ? 1.7 : 1) * (input.ads ? .28 : 1) * (mode.wide || 1), angle = mid + (gun.wide && kind === "ray" ? spread(g) * gun.wide * moving : 0), cx = Math.cos(angle), cz = Math.sin(angle), tilt = input.tilt === null ? null : input.tilt + (gun.wide && kind === "ray" ? spread(g) * gun.wide * moving * .6 : 0), flat = Math.cos(tilt || 0), steep = Math.sin(tilt || 0);
  m.a = mid; m.vx -= cx * gun.kick; m.vz -= cz * gun.kick;
  let reach = gun.far * (1 + power * .24);
  // Somebody who points at the ground hits the ground.
  if (tilt !== null && steep < -.01 && kind !== "blade") reach = Math.min(reach, Math.max(.6, BARREL / -Math.tan(tilt)));
  if (kind === "rocket" || kind === "throw") {
    const thrown = kind === "throw", up = thrown ? Math.sin((tilt || 0) + .41) * 13.1 : steep * 27, fast = thrown ? Math.cos((tilt || 0) + .41) * 13.1 : flat * 27;
    if (g.rockets.length < 8) g.rockets.push([m.x + cx, thrown ? 1.7 : BARREL, m.z + cz, cx * fast + (thrown ? m.vx * .5 : 0), up, cz * fast + (thrown ? m.vz * .5 : 0), i, 0, thrown ? 1 : 0]);
  } else {
    // Along the line of fire: how far, and how far beside it. A blade cuts everything in front.
    const cone = kind === "cone", level = far => BARREL + Math.tan(tilt) * far;
    const seen = (o, wide, low, top) => {
      const dx = o.x - m.x, dz = o.z - m.z, along = dx * cx + dz * cz;
      if (kind === "blade") { const d = Math.hypot(dx, dz) || .01; return d < reach && Math.abs(turnTo(angle, Math.atan2(dz, dx))) < gun.wide ? d : 0; }
      if (tilt !== null && (level(along) > o.y + top + (cone ? along * .17 : 0) || level(along) < o.y + low - (cone ? along * .17 : 0))) return 0;
      return along > .3 && along < (tilt === null ? reach : gun.far) && Math.abs(dx * cz - dz * cx) < wide + (cone ? along * .17 : 0) ? along : 0;
    };
    const hits = [...g.men, ...g.mob].map((o, k) => (k !== i && o.on && (i < MEN || fair(g, i, k)) && (!o.down || o.y > .15 || kind === "blade" || tilt !== null || o.hp > 0 && o.down > 200) ? [seen(o, o.down ? .72 : .46, -.2, o.down ? .7 : TALL), k] : [0, k])).filter(([at]) => at).sort((a, b) => a[0] - b[0]);
    const at = g.hands < 0 && ball.y < 2.4 ? seen(ball, .42, -.35, .35) : 0;
    // Where it goes in counts: the head is worst, a leg is not so bad. And that is what may come off.
    const place = (far, o) => { const high = tilt === null || kind === "blade" || o.down ? -1 : level(far) - o.y; return high < 0 ? null : high > 1.74 ? [2.2, [16], .75] : high > 1.12 ? [1, [1, 2], .5] : [.7, [4, 8], .5]; };
    const hit = ([far, k], left = 1, up = 1, luck = .45, limbs = LIMB) => { const [worse, those, chances] = place(far, bodyOf(g, k)) || [1, limbs, luck]; hurt(g, k, i, gun.harm * left * worse * third, cx * gun.push * left * third, cz * gun.push * left * third, up, Math.max(luck, cone || luck >= .45 ? chances : 0), those); };
    if (kind === "blade") {
      if (gun.stab) {
        // In, and he hangs on it for a moment: he folds up and staggers along with you.
        const [near] = hits, o = near && bodyOf(g, near[1]);
        // From behind, with a real knife: across the throat. He walks on for a moment.
        if (o && m.gun === 9 && !o.down && !o.neck && o.hp > 0 && !o.fit && near[1] !== g.bus.by && Math.abs(turnTo(o.a, m.a)) < .95) { Object.assign(o, { neck: 1, hp: Math.min(o.hp, 17), bleed: 60, foe: i, reel: 240, cry: 0, pull: 0, vx: o.vx * .3, vz: o.vz * .3 }); happen(g, "throat", near[1], i); }
        else if (o) { hit(near, 1, o.down ? 1.8 : 1, 0); o.vx += (m.vx - o.vx) * .6; o.vz += (m.vz - o.vz) * .6; if (!o.down) o.reel = Math.max(o.reel, m.gun === POCKET ? 9 : 50); }
      } else if (gun.blunt) hits.slice(0, 3).forEach(one => { const low = bodyOf(g, one[1]).down; crack(g, one[1], i, .5); hit(one, 1, low ? .8 : third > 1 ? 4.6 : 1.6, low ? .3 : .06, low ? [16, 1, 2, 4, 8] : [1, 2, 16]); });
      else hits.forEach(one => hit(one, 1, 1.6, 1));
      if (at) push(g, i, cx * 15, 5, cz * 15);
      reach = hits[0]?.[0] || 0;
    } else if (kind === "cone") {
      hits.forEach(one => { const left = 1 - one[0] / 22; hit(one, left, 4.2 * left, .8 * left); });
      if (at) push(g, i, cx * 17 * (1 - at / 22), 3.5, cz * 17 * (1 - at / 22));
    } else if (gun.through) {
      // Straight through everybody, and usually through the head.
      hits.forEach(one => hit(one, 1, 2.4, .8, [16, 16, 1, 2]));
      if (at) push(g, i, cx * 19, 2.5, cz * 19);
    } else {
      const [near] = hits[0] || [];
      if (at && (!near || at < near)) { reach = at; push(g, i, cx * gun.push * 1.8, 1.1, cz * gun.push * 1.8); } else if (near) { reach = near; hit(hits[0], 1, gun.push > 5 ? 2.4 : 1); }
    }
  }
  // One number says it all: how steep, which gun, the direction and how far it went.
  happen(g, "gun", i, (tilt === null ? 0 : 128 + Math.round(clamp(tilt / STEEP, -1, 1) * 127)) * 1e9 + m.gun * 1e7 + Math.round((angle % ROUND + ROUND) % ROUND * 100) * 1e4 + Math.round(reach * 10));
}
// What a "gun" event says.
export const shotOf = value => { const steep = Math.floor(value / 1e9), rest = value % 1e9; return { gun: Math.floor(rest / 1e7), angle: Math.floor(rest % 1e7 / 1e4) / 100, far: rest % 1e4 / 10, tilt: steep ? (steep - 128) / 127 * STEEP : 0 }; };
function burst(g, by, x, z, size, vx = 0, vz = 0) {
  // Even a van does not keep out a rocket.
  if (g.bus.by >= 0 && Math.hypot(g.bus.x - x, g.bus.z - z) < 4.5 * size) bail(g);
  happen(g, size < 1 ? "bang" : "boom", by, Math.round((x + 60) * 10) * 1e4 + Math.round((z + 60) * 10));
  for (let k = 0; k < MEN + MOB; k += 1) {
    const o = bodyOf(g, k), d = Math.hypot(o.x - x, o.z - z) || .1, left = 1 - d / (7.5 * size);
    if (!o.on || left <= 0 || (by >= MEN && !fair(g, by, k))) continue;
    hurt(g, k, by, 170 * left * size, (o.x - x) / d * 13 * left, (o.z - z) / d * 13 * left, 3.2 + 6 * left * size, left > .35 ? 1 : .4);
    if (left > .3 && o.hp > 0) { o.burn = 150; o.foe = by; }
  }
  const d = Math.hypot(g.ball.x - x, g.ball.z - z) || .1, left = 1 - d / (9 * size);
  if (left > 0) push(g, by, (g.ball.x - x + vx * .02) / d * 24 * left, 9 * left, (g.ball.z - z + vz * .02) / d * 24 * left);
}
// What comes out of the stands. 2: a firework bomb, 3: a knife, 4: a lighter, 5: a rocket.
function thrown(g, item, nx, nz) {
  const sort = item[8];
  item[4] -= gravity(g) * DT; item[1] += item[4] * DT;
  const y = item[1], hit = sort > 2 ? [...g.men, ...g.mob].findIndex(o => o.on && Math.hypot(o.x - nx, o.z - nz) < .55 && y > o.y - .1 && y < o.y + (o.down ? .6 : TALL)) : -1;
  if (hit >= 0 && item[4] < 0) {
    const o = bodyOf(g, hit); happen(g, sort === 3 ? "stuck" : "lit", hit, sort);
    if (sort === 3) { hurt(g, hit, -1, 42, item[3] * .2, item[5] * .2, 1, 0); if (o.hp > 0) o.bleed += 12; } else { hurt(g, hit, -1, 6, 0, 0, 0, 0); if (o.hp > 0) { o.burn = 170; o.foe = -1; } }
    if (sort === 5) burst(g, -1, nx, nz, .35);
    return false;
  }
  if (y > .08) return Math.abs(nx) < 75 && Math.abs(nz) < 60;
  if (sort === 2) burst(g, -1, nx, nz, .6); else if (sort === 5) burst(g, -1, nx, nz, .3);
  return false;
}

/* Everybody else on the pitch ----------------------------------------------------------------------- */
const run = (m, x, z, fast, near = 0) => { const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), v = d < near ? 0 : fast, grab = 24 * DT, ax = (d ? dx / d * v : 0) - m.vx, az = (d ? dz / d * v : 0) - m.vz, l = Math.hypot(ax, az); if (l > grab) { m.vx += ax / l * grab; m.vz += az / l * grab; } else { m.vx += ax; m.vz += az; } if (d > .3) m.a += clamp(turnTo(m.a, Math.atan2(dz, dx)), -.2, .2); return d; };
const roam = m => { m.x = clamp(m.x + m.vx * DT, -80, 80); m.z = clamp(m.z + m.vz * DT, -44, 44); };
function enter(g, j, kind, x, z, gun = 0, t = 0) { Object.assign(g.mob[j], nobody(), { on: 1, kind, x, z, gun, ammo: GUNS[gun]?.clip || 0, t, a: z > 0 ? -Math.PI / 2 : Math.PI / 2 }); }
// One stand had to go: there is a pub there now, and that is where they come from.
export const PUB = PITCH.edgeX + 2;
const THUGS = [[10, 11, 1, 2, 10], [10, 6, 5, 11, 1], [11, 10, 2, 9, 10]], REST = [10, 0, 10, 11, 10, 9, 0, 10, 6, 10, 0, 2, 10];
// by: who rang for it, or -1. It first drives over whatever it can find, turns round behind the boards, and stops.
function arrive(g, by) {
  const dir = chance(g) < .5 ? 1 : -1, team = by < 0 ? 0 : teamOf(by);
  g.van = Math.round((60 + chance(g) * 25) * RATE);
  Object.assign(g.bus, { t: 1, dir, x: -dir * 78, z: Math.round((chance(g) - .5) * 36), stop: Math.round((chance(g) - .5) * 26), vx: dir * 24, kills: 0, vz: 0, runs: by < 0 ? 1 : 2, team, by: -1, a: dir > 0 ? 0 : Math.PI, fuel: 0, hits: 0, size: 10 + Math.floor(chance(g) * 51), out: 0 }); if (by >= 0) g.bus.stop = Math.round(clamp(g.men[by].x, -40, 40)); happen(g, "van", by, g.bus.size);
}
function prey(g, m, i) {
  let best = -1, least = 1e9;
  for (let k = 0; k < MEN; k += 1) { const o = g.men[k], d = Math.hypot(o.x - m.x, o.z - m.z) + (o.down ? 5 : 0) + (k * 7 + i * 5) % 9; if (alive(o) && fair(g, i, k) && d < least && !(m.kind === SORT.thug && g.bus.team === teamOf(k))) { least = d; best = k; } }
  // The shadows are here for everybody, and for the other troublemakers first.
  if (m.kind === SORT.shade) g.mob.forEach((o, n) => { const d = Math.hypot(o.x - m.x, o.z - m.z) - 4; if (alive(o) && [SORT.thug, SORT.fan, SORT.front, SORT.para].includes(o.kind) && d < least) { least = d; best = MEN + n; } });
  return best;
}
// The plane comes when there are too few left to play with, and drops a new one for every body it passes.
function flight(g) {
  if (g.plane < 0) { g.plane += 1; return; }
  if (!g.plane) {
    if (g.tick % 30 || g.phase !== PHASE.play || g.so.on || g.wipe) return;
    const still = team => g.men.reduce((n, m, i) => n + (teamOf(i) === team && alive(m)), 0), a = still(1), b = still(2);
    if (a + b > 13 && Math.min(a, b) > 4) return;
    g.plane = 1; g.lane = Math.round((chance(g) - .5) * 30); happen(g, "plane"); return;
  }
  g.plane += 1; const x = planeX(g.plane);
  if (g.plane % 15 === 0 && Math.abs(x) < 42 && g.phase !== PHASE.over && !g.wipe) {
    const alone = team => g.men.reduce((n, m, i) => n + (teamOf(i) === team && alive(m)), 0), team = alone(1) <= alone(2) ? 1 : 2, gone = i => { const m = g.men[i]; return m.on && m.hp <= 0 && m.down <= 1 && !m.y && !m.soul && !m.grave; };
    let k = -1; for (const side of [team, 3 - team]) { const list = g.men.map((_, i) => i).filter(i => teamOf(i) === side && gone(i)); if (list.length) { k = list.find(isKeeper) ?? list[Math.floor(chance(g) * list.length)]; break; } }
    if (k >= 0) { Object.assign(g.men[k], man(), { x, z: clamp(g.lane + spread(g) * 6, -28, 28), y: 23, vy: -6, vx: 6, chute: 1, a: chance(g) * 6 }); happen(g, "drop", k); }
  }
  if (x > 130) g.plane = -20 * RATE;
}
// Now and then the stands come down in a plain match too, and then there is no match for a while: the
// whistle goes, and everybody of that team they can catch dies. After that the golf carts do the rest.
const CLEAN = 5000;
function purge(g, team) {
  g.riot = team; g.purge = 1; g.calm = 1180; g.grudge = 0; halt(g, 0, team, 0, 0, 1);
  const side = chance(g) < .5 ? 1 : -1, keeper = team === 1 ? 0 : 11;
  for (let n = 0; n < 18; n += 1) {
    const j = n < 8 ? 5 + n : thugAt(n - 3); if (alive(g.mob[j])) continue;
    enter(g, j, SORT.fan, n % 3 ? PUB : clamp(g.ball.x + (n - 8.5) * 3.4, -52, 52), n % 3 ? (n - 8.5) * .9 : side * (PITCH.edgeZ + 1.5), [10, 11, 9, 10, 0, 11][n % 6], n * 4);
    if (n < 2 && alive(g.mob[REF - MEN])) g.mob[j].to = REF; else if (n < 4 && alive(g.men[keeper])) g.mob[j].to = keeper;
    if (n < 4) g.mob[j].gun = 11;
  }
  happen(g, "purge", -1, team);
}
const standing = (g, team) => g.men.reduce((n, m, i) => n + (teamOf(i) === team && alive(m)), 0);
function stopped(g) {
  if (!g.purge) return;
  if (g.crater) return;
  g.purge += 1; if (g.phase === PHASE.stop) g.left = Math.max(g.left, 30);
  if (g.purge < CLEAN) {
    // Before they go home the goalkeeper gets his pole, one way or another.
    { const k = g.riot === 1 ? 0 : 11, o = g.men[k]; if (g.purge > 420 && o.on && o.hp <= 0 && !(g.spikes & (k ? 2 : 1)) && about(g, SORT.fan)) { o.cut |= 16; g.spikes |= k ? 2 : 1; happen(g, "spike", k); } }
    if (!standing(g, g.riot)) g.calm = Math.min(g.calm, 119);
    if (g.purge > 120 && !about(g, SORT.fan) || g.purge > 36 * RATE) { g.mob.forEach(m => { if (m.kind === SORT.fan && alive(m)) m.on = 0; }); g.purge = CLEAN; }
    return;
  }
  const full = team => standing(g, team) >= Math.min(9, many(g, team));
  if (g.cart <= 0 && full(1) && full(2) || g.purge > CLEAN + 26 * RATE) { const team = g.riot || 1; g.purge = g.riot = 0; g.calm = 100 * RATE; halt(g, 0, team, 0, 0, 1.3); happen(g, "resume", -1, team); }
}
// Things a body does by itself, in every kind of match.
function mishaps(g) {
  const { rules } = g; if (g.so.on || g.phase !== PHASE.play || g.tick < 6 * RATE) return;
  const strike = (key, seconds, fn) => {
    if (!rules[key] || chance(g) >= 1 / (seconds * (rules.plain ? 1.8 : 1) * RATE)) return;
    // Of two people the one who is most out of breath.
    const two = [0, 1].map(() => Math.floor(chance(g) * MEN)).sort((a, b) => g.men[a].fuel - g.men[b].fuel), i = two[0], m = g.men[i];
    if (alive(m) && !robot(g, i) && !isKeeper(i) && !m.fit && !m.down && !m.chute && !m.wheeze && !m.belly && g.bus.by !== i && g.skyBy !== i) fn(m, i);
  };
  strike("asthma", 26, (m, i) => { m.wheeze = 560; happen(g, "asthma", i); help(g, i); });
  strike("runs", 30, (m, i) => { m.belly = SQUAT + URGE; happen(g, "belly", i); });
}
// The cartel. A black pick-up drives onto the pitch for one man, takes him along, and brings back what is left.
// Up to 600 it hunts, up to 1000 it drives off with him, up to 1500 they are away, up to 2000 it comes back.
export const AWAY = 1000;
function drive2(g, x, z, fast) {
  const px = g.kx / 100, pz = g.kz / 100, turn = turnTo(g.ka / 100, Math.atan2(z - pz, x - px)), a = g.ka / 100 + clamp(turn, -.015, .015), want = fast * (1 - .6 * Math.min(1, Math.abs(turn) / 1.6));
  g.kv += clamp(want * 100 - g.kv, -45, 26); const v = g.kv / 100, cx = Math.cos(a), cz = Math.sin(a); g.ka = Math.atan2(cz, cx) * 100; g.kx += cx * v * DT * 100; g.kz += cz * v * DT * 100;
  if (v > 3) for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (!o.on || o.gone || o.down || o.y > 1.3 || k + 1 === g.prize || k === g.bus.by || g.men.some(w => w.grip === k + 1)) continue; const dx = o.x - px, dz = o.z - pz, along = dx * cx + dz * cz, off = dz * cx - dx * cz; if (Math.abs(along) > 2.7 || Math.abs(off) > 1.2) continue; const s = Math.sign(off) || 1; hurt(g, k, -1, 12, 0, 0, 0, 0); if (o.hp > 0) knock(g, k, cx * v * .45 - cz * s * 4, cz * v * .45 + cx * s * 4, 3.4, 70, -1); }
  if (g.hands < 0 && g.phase === PHASE.play && g.ball.y < 1.6 && Math.hypot(g.ball.x - px, g.ball.z - pz) < 1.9) push(g, -1, cx * v * .8, 2.2, cz * v * .8);
  return Math.hypot(x - g.kx / 100, z - g.kz / 100);
}
function kidnap(g) {
  if (g.crater) return;
  if (g.cartel < 0) { g.cartel += 1; return; }
  if (!g.cartel) {
    if (!g.rules.cartel || g.so.on || g.phase !== PHASE.play || g.tick < 14 * RATE || g.purge || chance(g) >= 1 / ((g.rules.plain ? 110 : 55) * RATE)) return;
    // Rather somebody who thinks this is only a game.
    const fine = i => i >= 0 && alive(g.men[i]) && !isKeeper(i) && !g.men[i].chute && !g.men[i].fit && g.bus.by !== i && g.skyBy !== i, persons = g.pick.filter((i, s) => g.people[s] && fine(i)), all = g.men.map((_, i) => i).filter(fine); if (!all.length) return;
    const list = persons.length && chance(g) < .5 ? persons : all, i = list[Math.floor(chance(g) * list.length)], m = g.men[i], side = m.z > 0 ? 1 : -1;
    Object.assign(g, { cartel: 1, prize: i + 1, kx: clamp(m.x + spread(g) * 20, -44, 44) * 100, kz: side * 6200, ka: -side * 157, kv: 1200 }); happen(g, "cartel", i); return;
  }
  g.cartel += 1; const i = g.prize - 1, m = g.men[i], px = g.kx / 100, pz = g.kz / 100, side = pz < 0 ? -1 : 1;
  if (g.so.on || g.phase === PHASE.over) { if (m?.gone) { m.gone = 0; Object.assign(m, { x: 0, z: side * 30 }); } g.cartel = -10 * RATE; g.prize = 0; return; }
  if (g.cartel < 600) {
    if (!alive(m) || g.bus.by === i || g.skyBy === i || m.chute) { g.cartel = 2000; g.prize = 0; return; }
    if (g.cartel > 430) { happen(g, "escaped", i); g.cartel = 2000; g.prize = 0; return; }
    const d = drive2(g, m.x + m.vx * .25, m.z + m.vz * .25, 15.2); if (Math.min(d, Math.hypot(m.x - g.kx / 100, m.z - g.kz / 100)) > 2.2 || m.y > .5) return;
    const by = holderOf(g, i); if (by >= 0) letGo(g, by); if (m.grip) letGo(g, i); if (g.hands === i) g.hands = -1; if (g.last === i) g.last = -1; if (g.to === i) g.to = -1;
    Object.assign(m, { gone: 1, x: clamp(px, -40, 40), z: side * 75, y: 0, vx: 0, vy: 0, vz: 0, down: 0, slide: 0, jab: 0, hold: 0, ready: 0, box: 0, cry: 0, pull: 0, flung: 0, wheeze: 0, belly: 0, burn: 0, dance: 0, bleed: 0, neck: 0, gun: 0, slap: 0 }); happen(g, "taken", i); g.cartel = 600; return;
  }
  if (!m || m.hp <= 0) { if (g.cartel < 2000) { g.cartel = 2000; g.prize = 0; } }
  if (g.cartel < AWAY) { drive2(g, px, side * 70, 17); if (Math.abs(g.kz) > 6100) g.cartel = AWAY; else if (g.cartel > 990) g.cartel = 990; return; }
  if (g.cartel < 1500) { if (g.cartel < AWAY + (seatOf(g, i) >= 0 ? 340 : 440)) return; { g.cartel = 1500; Object.assign(g, { kx: clamp(px, -40, 40) * 100, kz: side * 6200, ka: -side * 157, kv: 1300 }); happen(g, "return", i); } return; }
  if (g.cartel < 2000) {
    // Whatever is in the way: he does come back.
    if (drive2(g, clamp(px, -40, 40), side * 21, 14) > 3 && g.cartel < 1960) return; g.kx = clamp(g.kx, -4600, 4600); g.kz = clamp(g.kz, -2800, 2800);
    // Two at least, and sometimes there is nothing left to hold on to.
    let left = 2 + (chance(g) < .55 ? 1 : 0) + (chance(g) < .3 ? 1 : 0); const limbs = [1, 2, 4, 8].filter(limb => !(m.cut & limb)); while (left-- > 0 && limbs.length) m.cut |= limbs.splice(Math.floor(chance(g) * limbs.length), 1)[0];
    const q = g.ka / 100 + (chance(g) < .5 ? 1 : -1) * 1.9; Object.assign(m, { gone: 0, hp: Math.max(45, Math.min(m.hp, 70)), x: g.kx / 100 + Math.cos(q) * 2.1, z: g.kz / 100 + Math.sin(q) * 2.1, y: 1.3, vx: Math.cos(q) * 6, vz: Math.sin(q) * 6, vy: 3.4, down: 105, foe: -1 }); happen(g, "dumped", i, m.cut); help(g, i); g.cartel = 2000; g.prize = 0; return;
  }
  drive2(g, px, side * 72, 19); if (Math.abs(g.kz) > 6150) { g.cartel = -(g.rules.plain ? 60 : 30) * RATE; g.prize = 0; }
}
// Hooligans with a rope. They take whoever is lying around, and tie him to the bar by his ankles.
export const ROPE = 11 * RATE;
export const barAt = (g, i) => ({ x: g.men[i].x > 0 ? PITCH.x : -PITCH.x, z: (i % 3 - 1) * 2 });
function dangle(g) {
  g.men.forEach((m, i) => {
    if (!m.hung) return; const at = barAt(g, i); m.hung -= 1;
    if (m.hp <= 0 || g.crater || g.so.on) { m.hung = 0; m.y = Math.max(m.y, .4); return; }
    // Shaking the rope with the jump button gets you down sooner. A friend who comes to stand with you as well.
    Object.assign(m, { x: at.x, z: at.z, y: .35, vx: 0, vz: 0, vy: 0, down: 4, fit: 0, hold: 0, slide: 0, jab: 0, cry: 0, pull: 0 });
    if (seatOf(g, i) < 0 && g.men.some((o, k) => k !== i && teamOf(k) === teamOf(i) && alive(o) && !o.hung && !o.down && !isKeeper(k) && Math.hypot(o.x - at.x, o.z - at.z) < 2.4)) m.hung = Math.max(1, m.hung - 4);
    m.bleed = 0; if (m.hung % 130 === 0) hurt(g, i, -1, 4, 0, 0, 0, 0);
    if (m.hung <= 0 && m.hp > 0) { m.hung = 0; m.y = .5; m.down = 45; m.x -= Math.sign(at.x) * 1; happen(g, "untied", i); }
  });
  if (!g.rules.hang || g.so.on || g.phase !== PHASE.play || g.crater || g.tick % 20 || chance(g) > .3 || g.men.filter(m => m.hung).length > 1) return;
  for (let j = 0; j < MOB; j += 1) {
    const o = g.mob[j]; if (!alive(o) || o.kind !== SORT.fan || o.down) continue;
    const i = g.men.findIndex((m, k) => alive(m) && !m.gone && !m.hung && !m.rise && !m.fit && !m.chute && !isKeeper(k) && g.bus.by !== k && g.skyBy !== k && (m.down > 10 || m.hp < 90) && Math.hypot(m.x - o.x, m.z - o.z) < 3.4); if (i < 0 || robot(g, i)) continue;
    const m = g.men[i], by = holderOf(g, i); if (by >= 0) letGo(g, by); if (m.grip) letGo(g, i); if (g.hands === i) g.hands = -1; Object.assign(m, { hung: ROPE, belly: 0, wheeze: 0, roll: 0, bleed: 0 }); happen(g, "hang", i, MEN + j); return;
  }
}
// The stands are generous.
function round(g) {
  if (!g.rules.booze || g.so.on || g.phase !== PHASE.play || g.crater || g.data >= BUILT || g.rockets.length > 22 || chance(g) >= 1 / (11 * RATE)) return;
  const side = chance(g) < .5 ? 1 : -1, x = clamp(g.ball.x + spread(g) * 30, -46, 46), z = side * (PITCH.z - 3 - chance(g) * 16), time = 1.5; g.rockets.push([x, 5, side * (PITCH.edgeZ + 1), 0, (.1 - 5 + .5 * gravity(g) * time * time) / time, (z - side * (PITCH.edgeZ + 1)) / time, -1, 0, chance(g) < .6 ? 16 : 17]);
}
// Building in the middle of a match. Four cranes, and in the cabin of each of them a man who cannot take a ball.
export const BUILT = 40 * RATE, FELL = 150;
export const craneAt = n => ({ x: n % 2 ? 24 : -24, y: 9.5, z: n > 1 ? 15 : -15 });
export const robot = (g, i) => g.data >= BUILT && i < MEN && seatOf(g, i) < 0;
function build(g) {
  if (g.crane) { g.crane += 1; if (g.crane % 1000 > 400) { g.crane = 0; g.data = -120 * RATE; } return; }
  if (g.data < 0) { g.data += 1; return; }
  if (!g.data) { if (g.rules.data && !g.so.on && !g.ruin && g.phase === PHASE.play && g.tick % RATE === 15 && g.tick > 20 * RATE && !g.purge && !g.crater && !(g.nuke > 0) && chance(g) < 1 / (g.rules.plain ? 700 : 300)) { g.data = 1; happen(g, "cranes"); } return; }
  if (g.data >= BUILT) return;
  if (g.crater || g.so.on) { g.data = 0; return; }
  if (g.phase === PHASE.play) g.data += 1;
  if (g.data === BUILT) { happen(g, "server"); g.men.forEach((m, i) => { if (robot(g, i) && alive(m)) Object.assign(m, { fit: 0, wheeze: 0, belly: 0, cry: 0, bleed: 0, roll: 0, hp: HEALTH }); }); return; }
  // A high ball against one of the cabins, and the whole thing is off.
  const { ball } = g; if (g.data < 240 || ball.y < 5.5) return;
  for (let n = 0; n < 4; n += 1) { const at = craneAt(n); if (Math.hypot(ball.x - at.x, ball.z - at.z) > 3.4 || Math.abs(ball.y - at.y) > 3.6) continue; g.crane = n * 1000 + 1; ball.vx *= -.35; ball.vz *= -.35; happen(g, "crane", g.last, n); return; }
}
// A nest under the roof of the stand comes down. Bees sting. Hornets sting harder.
function nest(g) {
  for (const [i, m] of g.men.entries()) if (m.rise) {
    // Somebody bright has come to fetch him. He floats up, feet last, and is not seen again.
    m.rise += 1; Object.assign(m, { down: 4, vx: 0, vz: 0, vy: 0, fit: 0 }); m.y = Math.max(m.y, .1) + Math.min(.11, m.rise * .0011);
    if (m.rise > 170) { m.rise = 0; happen(g, "heaven", i); die(g, i, -1); Object.assign(m, { gone: 1, down: 1, y: 0, x: 0, z: 75, cry: 0 }); }
  }
  if (g.bees < 0) { g.bees += 1; return; }
  if (!g.bees) {
    if (!g.rules.bees || g.so.on || g.phase !== PHASE.play || g.tick < 10 * RATE || g.crater || g.data >= BUILT || chance(g) >= 1 / ((g.rules.plain ? 170 : 60) * RATE)) return;
    const side = chance(g) < .5 ? 1 : -1; Object.assign(g, { bees: 1, bx: Math.round((chance(g) - .5) * 7000), bz: side * (PITCH.z + 1) * 100, hornet: chance(g) < .4 ? 1 : 0 }); happen(g, "bees", -1, g.hornet); return;
  }
  g.bees += 1; const x = g.bx / 100, z = g.bz / 100; if (g.bees > 16 * RATE || g.so.on || g.crater) { g.bees = -30 * RATE; return; }
  let best = -1, far = 60; g.men.forEach((m, i) => { const d = Math.hypot(m.x - x, m.z - z); if (alive(m) && !m.roll && !m.rise && !m.hung && !m.chute && !robot(g, i) && g.bus.by !== i && d < far) { far = d; best = i; } });
  if (best < 0) return; const o = g.men[best], v = (g.hornet ? 8.8 : 7.6) * 100 * DT, d = Math.max(.1, far); g.bx += (o.x - x) / d * v; g.bz += (o.z - z) / d * v;
  if (far > 1.5 || g.bees % 12) return;
  happen(g, "sting", best, g.hornet); o.roll = 150 + Math.round(chance(g) * 90); hurt(g, best, -1, g.hornet ? 22 : 11, 0, 0, 1.5, 0); if (o.hp <= 0) return; o.down = Math.max(o.down, 60);
  // One in four cannot stand them at all.
  if (chance(g) < .26 && !isKeeper(best)) { ail(g, best, false); o.fit = SHAKE + 330; o.roll = 0; o.sting = 1; happen(g, "allergy", best); }
}
// Drones over the stadium. Then the match has to stop, for safety, and that is exactly when it gets dangerous.
export const HOVER = 17 * RATE;
export const droneAt = (t, n) => { const q = n * 1.257 + t * .006 * (n % 2 ? 1 : -1), into = Math.min(1, t / 170), out = Math.max(0, (t - HOVER + 150) / 150), far = 1 + (1 - into) * 3 + out * 3.4; return { x: Math.cos(q) * (17 + n * 5) * far, y: 9 + n * 1.3 + Math.sin(t * .04 + n) * .5 + (1 - into) * 14 + out * 16, z: Math.sin(q) * (9 + n * 3) * far }; };
function swarm(g) {
  if (g.drones < 0) { g.drones += 1; return; }
  if (!g.drones) { if (g.rules.drones && !g.so.on && g.phase === PHASE.play && g.tick > 20 * RATE && !g.purge && !g.crater && !(g.nuke > 0) && chance(g) < 1 / ((g.rules.plain ? 300 : 130) * RATE)) { g.drones = 1; happen(g, "drones"); const { ball } = g; halt(g, 0, g.last >= 0 ? teamOf(g.last) : 1, 0, 0, 1); still(g, clamp(ball.x, -48, 48), g.ball.r, clamp(ball.z, -30, 30)); } return; }
  g.drones += 1; if (g.crater || g.phase !== PHASE.stop) { g.drones = -60 * RATE; return; }
  g.left = Math.max(g.left, 30);
  // Four things fall out of them. Whoever stands still and looks up has bad luck.
  if (g.drones > 200 && g.drones < HOVER - 200 && g.drones % 165 === 0) { const at = droneAt(g.drones, (g.drones / 165 | 0) % 5), list = g.men.filter(alive), o = list[Math.floor(chance(g) * list.length)], time = 1.3; if (o) g.rockets.push([at.x, at.y - .4, at.z, (o.x + spread(g) * 3 - at.x) / time, (1 - at.y + .5 * gravity(g) * time * time) / time, (o.z + spread(g) * 3 - at.z) / time, -1, 0, 2]); }
  if (g.drones >= HOVER) { g.drones = -50 * RATE; happen(g, "clearsky"); }
}
// A whole team that has had enough of one man. They do not want the ball any more.
const ORGANS = 5;
function hunting(g, m, i, input) {
  const k = g.meat - 1, o = g.men[k]; if (!o || teamOf(i) === teamOf(k) || isKeeper(i) || m.down || m.fit || m.wheeze || m.belly || taking(g, i) || i % 11 % 3 === 0) return;
  const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1, q = i * 2.1, near = d < 1.5; m.box = m.cry = m.pull = 0;
  Object.assign(input, near ? { x: 0, z: 0 } : { x: (dx + Math.cos(q) * .8) / d, z: (dz + Math.sin(q) * .8) / d }, { sprint: d > 3 && (g.tick + i * 37) % 300 < 170, act: 0, tackle: false, slide: false, dance: 0, aim: null }); m.fuel = Math.max(m.fuel, 200);
  if (!near) return; m.a += clamp(turnTo(m.a, Math.atan2(dz, dx)), -.25, .25);
  if ((g.tick + i * 7) % 26 === 0 && g.bite < 40) { happen(g, "fist", i, 40); hurt(g, k, i, 5, dx * .6, dz * .6, .4, 0); }
}
function feast(g) {
  if (g.pack < 0) { g.pack += 1; return; }
  if (!g.pack) {
    if (!g.rules.pack || g.so.on || g.phase !== PHASE.play || g.tick < 16 * RATE || g.purge || g.crater || g.nuke > 0 || chance(g) >= 1 / ((g.rules.plain ? 200 : 75) * RATE)) return;
    const fine = i => i >= 0 && alive(g.men[i]) && !isKeeper(i) && !g.men[i].fit && !g.men[i].chute && g.bus.by !== i && g.skyBy !== i, persons = g.pick.filter((i, s) => g.people[s] && fine(i)), all = g.men.map((_, i) => i).filter(fine), list = persons.length && chance(g) < .4 ? persons : all; if (!list.length) return;
    const i = list[Math.floor(chance(g) * list.length)]; Object.assign(g, { pack: 1, meat: i + 1, bite: 0 }); happen(g, "pack", i, 3 - teamOf(i)); return;
  }
  g.pack += 1; const k = g.meat - 1, o = g.men[k], stop = why => { g.pack = -40 * RATE; g.meat = g.bite = 0; if (why) happen(g, why, k); };
  if (!alive(o) || g.so.on || g.phase === PHASE.over) { stop(""); return; }
  if (g.pack > 13 * RATE && g.bite < 20 || g.pack > 30 * RATE) { stop("spared"); return; }
  const near = g.men.map((m, i) => i).filter(i => teamOf(i) !== teamOf(k) && alive(g.men[i]) && !g.men[i].down && Math.hypot(g.men[i].x - o.x, g.men[i].z - o.z) < 2);
  if (near.length < (g.bite ? 1 : 2)) { if (g.bite) { g.bite = Math.max(1, g.bite - 1); } return; }
  g.bite += 1; o.down = Math.max(o.down, 40); o.vx *= .7; o.vz *= .7; o.hp = Math.max(6, o.hp); o.fit = 0; if (holderOf(g, k) >= 0) letGo(g, holderOf(g, k));
  if (g.bite % 50) return;
  const n = g.bite / 50, by = near[n % near.length]; happen(g, "organ", by, k * 10 + n); o.hp = Math.max(6, o.hp - 16); o.bleed = 0; g.men[by].reel = 10;
  if (n < ORGANS) return;
  // The heart goes last, and it does not go on the ground.
  happen(g, "feast", by, k); o.hp = -120; o.cut |= LIMB[Math.floor(chance(g) * 4)]; die(g, k, by); g.men[by].hp = HEALTH; g.men[by].bleed = 0; if (g.rules.ref && alive(g.mob[REF - MEN]) && g.phase === PHASE.play) foul(g, by, k, true); stop("");
}
// The end of the world, twice. First the sirens, ten seconds long, and then it lands.
export const SIREN = 10 * RATE, FALLOUT = SIREN + 22 * RATE, WORMS = 15 * RATE;
// The ground opens: whoever is not dead lands in the hole, usually without legs.
function crush(g, x, z, share, wide) {
  bail(g); closeSky(g); g.men.forEach((m, i) => { if (m.grip) letGo(g, i); }); g.bus.t = 0; g.rockets = []; g.hands = -1;
  for (let k = 0; k < MEN + MOB; k += 1) {
    const m = bodyOf(g, k); if (!m.on || m.gone) continue;
    const q = chance(g) * ROUND, far = Math.sqrt(chance(g)) * wide, up = 7.5 + chance(g) * 4, time = up * 2 / gravity(g), tx = clamp(x + Math.cos(q) * far, -PITCH.edgeX + 2, PITCH.edgeX - 2), tz = clamp(z + Math.sin(q) * far, -PITCH.edgeZ + 2, PITCH.edgeZ - 2);
    Object.assign(m, { vx: (tx - m.x) / time, vz: (tz - m.z) / time, vy: up, y: .1, chute: 0, fit: 0, wheeze: 0, belly: 0, box: 0, cry: 0, pull: 0, slide: 0, jab: 0, dance: 0, hold: 0, ready: 0, flung: 0 });
    if (m.hp <= 0) { m.cut |= LIMB[Math.floor(chance(g) * 5)]; m.down = Math.max(m.down, 200); continue; }
    if (chance(g) < share) { for (const limb of LIMB) if (chance(g) < .6) m.cut |= limb; m.hp = -40 - Math.round(chance(g) * 200); die(g, k, -1); m.cry = 0; m.down = Math.max(m.down, 200); } else { m.cut |= 12; if (chance(g) < .4) m.cut |= 1; m.hp = 40; m.bleed = 0; m.burn = 0; m.down = 170; }
  }
  if (g.mob[REF - MEN].hp <= 0) g.pole = 0;
}
function doom(g) {
  const { rules } = g, calmly = rules.plain ? 2 : 1, quiet = !g.so.on && g.phase === PHASE.play && g.tick > 25 * RATE && !g.purge && !g.crater && !(g.nuke > 0);
  if (g.nuke < 0) g.nuke += 1;
  if (rules.nuke && !g.nuke && quiet && g.tick % RATE === 0 && chance(g) < 1 / (420 * calmly)) { Object.assign(g, { nuke: 1, nukeX: Math.round((chance(g) - .5) * 620), nukeZ: Math.round((chance(g) - .5) * 400) }); happen(g, "sirens"); return; }
  if (g.nuke > 0) {
    g.nuke += 1; const x = g.nukeX / 10, z = g.nukeZ / 10;
    if (g.nuke === SIREN) {
      bail(g); closeSky(g);
      for (let k = 0; k < MEN + MOB; k += 1) {
        const o = bodyOf(g, k); if (!o.on || o.gone) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || .1, near = Math.max(.12, 1 - d / 105);
        // Close by there is nothing to bury. Flat on the ground, far away, you may live.
        const lies2 = o.down > 0 || o.slide > 0 ? .55 : 1; hurt(g, k, -1, (d < 18 ? 400 : (52 + 120 * near) * lies2 * (.6 + chance(g) * .8)), dx / d * 26 * near, dz / d * 26 * near, 3.1 + 9 * near, d < 18 ? 1 : .5); if (o.hp > 0) o.burn = Math.max(o.burn, Math.round(260 * near));
      }
      if (g.phase === PHASE.play) push(g, -1, spread(g) * 30, 16, spread(g) * 24);
      happen(g, "nuke", -1, Math.round((x + 60) * 10) * 1e4 + Math.round((z + 60) * 10));
    }
    // What comes down afterwards you do not see. You only feel it.
    if (g.nuke > SIREN + 120 && g.nuke < FALLOUT && g.nuke % 45 === 0) for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (alive(o) && o.kind !== SORT.medic) { o.hp -= 2; if (o.hp <= 0) die(g, k, -1); else if (chance(g) < .05) happen(g, "cough", k); } }
    if (g.nuke >= FALLOUT) g.nuke = -300 * RATE;
  }
  if (rules.bomb && quiet && g.tick % RATE === 30 && g.last >= 0 && chance(g) < 1 / (480 * calmly)) {
    const { ball } = g, x = clamp(ball.x, -36, 36), z = clamp(ball.z, -20, 20); Object.assign(g, { crater: 1, craterX: Math.round(x * 10), craterZ: Math.round(z * 10), ruin: 1, cartel: g.cartel > 0 && g.cartel < 600 ? 2000 : g.cartel, riot: 0, cart: g.cart > 0 ? 0 : g.cart, plane: g.plane > 0 ? 0 : g.plane });
    happen(g, "ballbomb", g.last, Math.round((x + 60) * 10) * 1e4 + Math.round((z + 60) * 10)); crush(g, x, z, .5, 8.5); halt(g, 0, 3 - teamOf(g.last >= 0 ? g.last : 0), 0, 0, 1); still(g, x, 60, z); return;
  }
  if (!g.crater) return;
  // They lie in it. Nobody comes. And then the match simply goes on.
  g.crater += 1; if (g.phase !== PHASE.stop) { g.crater = 0; return; }
  g.left = 20; still(g, g.craterX / 10, 60, g.craterZ / 10);
  // It is soft in there, and the edge is too steep for whoever has no legs.
  for (let k = 0; k < MEN + MOB; k += 1) { const m = bodyOf(g, k); if (!m.on || m.gone || m.y > 0) continue; m.vx *= .8; m.vz *= .8; const dx = m.x - g.craterX / 10, dz = m.z - g.craterZ / 10, d = Math.hypot(dx, dz); if (d > 9.5) { m.x -= dx / d * Math.min(.12, d - 9.5); m.z -= dz / d * Math.min(.12, d - 9.5); } }
  if (g.crater < WORMS) return;
  g.crater = 0; g.men.forEach((m, i) => { if (m.on && !m.gone && !m.grave && (m.hp <= 0 || m.cut & 12)) { const { card } = m; Object.assign(m, man(), { card }); happen(g, "fresh", i); } });
  g.mob.forEach(m => { if (m.on && m.kind !== SORT.ref) m.on = 0; }); if (g.rules.ref && g.mob[REF - MEN].hp <= 0) Object.assign(g.mob[REF - MEN], nobody(), { on: 1, kind: SORT.ref, x: 0, z: -7 });
  halt(g, 0, g.set.team, 0, 0, .3); happen(g, "goeson");
}
// New players, by golf cart: it comes in from the side, they hop off, and it backs out again. With many
// dead a second one comes from the other side. n: which of the two.
const ARRIVE = 150, STAY = 130;
export const CART = ARRIVE + STAY + 190;
export function cartAt(t, dock, side, n = 0) {
  const s = Math.sign(side) * (n ? -1 : 1), far = 47, stop = 24, part = t < ARRIVE ? 1 - (1 - t / ARRIVE) ** 1.7 : t < ARRIVE + STAY ? 1 : Math.max(0, 1 - ((t - ARRIVE - STAY) / 190) ** 1.4);
  return { x: n ? -dock : dock, z: s * (far + (stop - far) * part), a: s > 0 ? -Math.PI / 2 : Math.PI / 2, moves: t < ARRIVE || t > ARRIVE + STAY ? 1 : 0, back: t > ARRIVE + STAY ? 1 : 0 };
}
const lies = m => m.on && m.hp <= 0 && m.down <= 1 && !m.y && !m.soul && !m.grave;
function buggy(g) {
  if (g.cart < 0) { g.cart += 1; return; }
  const clean = g.purge >= CLEAN;
  if (!g.cart) {
    if (g.so.on || g.purge && !clean || g.tick % 30 || ![PHASE.play, PHASE.set, PHASE.stop].includes(g.phase)) return;
    const list = g.men.filter(lies); if (!list.length || !clean && chance(g) > .12) return;
    g.cart = 1; g.dock = Math.round(clamp(list[0].x, -38, 38) || 6); g.side = (chance(g) < .5 ? 1 : -1) * (list.length > 4 ? 2 : 1); if (Math.abs(g.side) > 1 && Math.abs(g.dock) < 5) g.dock = 8; happen(g, "cart", -1, list.length); return;
  }
  g.cart += 1; if (g.cart > CART) { g.cart = clean ? -10 : -6 * RATE; return; }
  for (let n = 0; n < Math.abs(g.side); n += 1) {
    const at = cartAt(g.cart, g.dock, g.side, n), was = cartAt(g.cart - 1, g.dock, g.side, n), v = (at.z - was.z) * RATE;
    // It does not brake for anybody, but it is only a golf cart.
    if (Math.abs(v) > 2) for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (!o.on || o.down || o.y > .8 || Math.abs(o.x - at.x) > 1.1 || Math.abs(o.z - at.z) > 1.7 || holderOf(g, k) >= 0) continue; knock(g, k, (o.x < at.x ? -1 : 1) * 2.4, v * .7, 1.8, 46, -1); }
    if (Math.hypot(g.ball.x - at.x, g.ball.z - at.z) < 1.6 && g.ball.y < 1.6 && g.phase === PHASE.play && g.hands < 0) push(g, -1, (g.ball.x < at.x ? -1 : 1) * 4, 1.6, v * .8);
    if (at.moves || (g.cart - ARRIVE) % 25 !== 12 || g.phase === PHASE.over) continue;
    const team = standing(g, 1) <= standing(g, 2) ? 1 : 2; let k = -1;
    for (const side of [team, 3 - team]) { const list = g.men.map((_, i) => i).filter(i => teamOf(i) === side && lies(g.men[i]) && holderOf(g, i) < 0 && !(g.phase === PHASE.set && g.set.by === i)); if (list.length) { k = list.find(isKeeper) ?? list[Math.floor(chance(g) * list.length)]; break; } }
    if (k < 0) continue;
    const off = chance(g) < .5 ? 1 : -1; Object.assign(g.men[k], man(), { x: at.x + off * 1.5, z: at.z + spread(g) * .8, y: .3, vy: 2.2, vx: off * 3.4, vz: -Math.sign(at.z) * 2, a: off > 0 ? 0 : Math.PI }); happen(g, "sub", k);
  }
}
export const planeX = t => -105 + t * DT * 36;
// A squad that comes from the side of the pitch, in the places nobody uses.
const RAID = 9, raids = m => m.kind === SORT.fan && m.mate === RAID;
function squad(g, kind, least, most, place, mark = 0) {
  const free = [5, 6, 7, 8, 9, 10, 11, 12, 0, 1, 2, 3, 4].filter(j => !g.mob[j].on && !(g.bus.t && j < 5)).slice(0, most);
  if (free.length < least) return 0;
  free.forEach((j, n) => { const [x, z, gun] = place(n); enter(g, j, kind, x, z, gun); g.mob[j].mate = mark; });
  return free.length;
}
const about = (g, kind) => g.mob.some(m => m.kind === kind && alive(m));
function others(g) {
  const { bus, rules } = g, busy = g.phase !== PHASE.over;
  if (!busy) return;
  // The van: drives onto the pitch, lets them out, waits, and picks up whoever is left.
  if (g.called > 0) g.called -= 1;
  if (rules.bus && !g.so.on && !bus.t && --g.van <= 0) arrive(g, -1);
  if (bus.t) {
    if (bus.by >= 0 && (seatOf(g, bus.by) < 0 || !alive(g.men[bus.by]) || g.so.on)) bail(g);
    const wheel = bus.by >= 0; if (!wheel) bus.t += 1; const speed = 25, driving = bus.runs > 0, togo = (bus.stop - bus.x) * bus.dir; if (driving) bus.t = Math.min(bus.t, 30);
    const leave = bus.t > 1100;
    if (wheel) { /* somebody is driving it: see drive() */ } else if (driving) {
      bus.vx = bus.dir * speed;
      if (bus.x * bus.dir > 72) { bus.runs -= 1; bus.dir *= -1; bus.vx = bus.dir * speed; bus.vz = 0; const next = g.men.find((o, k) => alive(o) && seatOf(g, k) < 0 && teamOf(k) !== bus.team); if (next) bus.z = clamp(next.z, -28, 28); }
    } else if (leave) bus.vx = clamp(bus.vx + bus.dir * .22, -speed, speed); else if (togo > 0) bus.vx = bus.dir * Math.min(speed, Math.sqrt(togo * 2 * 15) + .4); else bus.vx = 0;
    // Somebody ahead of the bumper: it steers for him.
    let steer = 0;
    if (!wheel && Math.abs(bus.vx) > 8 && bus.hits < 3) {
      let near = 1e9;
      g.men.forEach((o, k) => { const ahead = (o.x - bus.x) * bus.dir, off = Math.abs(o.z - bus.z), cost = ahead + off * 2.5; if (alive(o) && seatOf(g, k) < 0 && teamOf(k) !== bus.team && ahead > 3 && ahead < 45 && off < ahead * .5 && cost < near) { near = cost; steer = clamp((o.z + o.vz * ahead / speed - bus.z) / Math.max(.12, ahead / speed), -10, 10); } });
    }
    // Whoever rang gets it next to him, not on top of him.
    { const who = bus.team ? g.pick.find((i, s) => i >= 0 && g.people[s] && teamOf(i) === bus.team) : -1, o = g.men[who]; if (!wheel && !driving && !leave && togo > 0 && o) steer = clamp((clamp(o.z + (o.z > 0 ? -4 : 4), -28, 28) - bus.z) * 2.4, -9, 9); }
    if (!wheel) { bus.vz += clamp(steer - bus.vz, -.9, .9); if (Math.abs(bus.vx) < 3) bus.vz = 0; }
    bus.x += bus.vx * DT; bus.z = clamp(bus.z + bus.vz * DT, wheel ? 1 - PITCH.edgeZ : -30, wheel ? PITCH.edgeZ - 1 : 30); if (wheel) bus.x = clamp(bus.x, 2 - PITCH.edgeX, PITCH.edgeX - 2); else bus.a = Math.abs(bus.vx) > 1 ? Math.atan2(bus.vz, bus.vx) : bus.dir > 0 ? 0 : Math.PI;
    const cx = Math.cos(bus.a), cz = Math.sin(bus.a), pace = Math.hypot(bus.vx, bus.vz), under = (o, long, broad) => { const dx = o.x - bus.x, dz = o.z - bus.z; return Math.abs(dx * cx + dz * cz) < long && Math.abs(dz * cx - dx * cz) < broad ? dz * cx - dx * cz || .01 : 0; };
    if (pace > 2) for (let k = 0; k < MEN + MOB; k += 1) {
      const o = bodyOf(g, k); if (!o.on || k === bus.by || o.y > 1.6 || o.t < 0) continue;
      const at = under(o, 3.4, 1.5), side = Math.sign(at), sx = -cz * side, sz = cx * side; if (!at) continue;
      // By itself it drives around people, and over all others. With somebody at the wheel nobody is safe.
      if (k < MEN && seatOf(g, k) >= 0 && !wheel) { o.x += sx * (1.6 - Math.abs(at)); o.z += sz * (1.6 - Math.abs(at)); if (!o.down) knock(g, k, sx * 4, sz * 4, 1, 30, -1); }
      else if (k < MEN || o.kind !== SORT.thug || (wheel && bus.team === 0)) { const lived = o.hp > 0; if (lived || !(g.tick % 5)) hurt(g, k, wheel ? bus.by : -2, 30 + pace * 6, cx * pace * .5 + sx * 4, cz * pace * .5 + sz * 4, 5, .8); if (lived && o.hp <= 0) bus.hits += 1; }
    }
    if (g.ball.y < 2.4 && under(g.ball, 3.4, 1.6)) { const side = Math.sign(under(g.ball, 3.4, 1.6)); push(g, bus.by, cx * pace * .8 - cz * side * 4, 2, cz * pace * .8 + cx * side * 4); }
    const gang = THUGS[Math.abs(Math.round(bus.stop)) % 3]; if (!wheel && !driving && togo <= 0 && !leave && bus.t % (bus.size > 20 ? 4 : 9) === 0 && bus.out < bus.size) {
      // Far more than fit in there. Nobody asks how.
      const n = bus.out++, j = thugAt(n), side = n % 2 ? 1 : -1; if (!alive(g.mob[j])) { enter(g, j, SORT.thug, bus.x - bus.dir * (n % 5 - 2), bus.z + side * 1.8, gang[n] ?? REST[(n * 5 + Math.abs(Math.round(bus.stop))) % REST.length]); Object.assign(g.mob[j], { vx: spread(g) * 6, vz: side * (4 + chance(g) * 4) }); } }
    if (leave && Math.abs(bus.x) > 80) { bus.t = 0; g.mob.forEach(m => { if (m.hp > 0 && m.kind === SORT.thug) m.on = 0; }); }
  }
  // The stands: they throw things, and when it goes badly they come down.
  const behind = g.so.on ? 0 : Math.abs(g.s1 - g.s2), angry = g.s1 < g.s2 ? 1 : 2;
  // Somebody says something about somebody's mother.
  if (rules.brawl && g.phase === PHASE.play && chance(g) < (rules.plain ? .00015 : .0008)) { const i = Math.floor(chance(g) * MEN); let k = -1, least = 12; g.men.forEach((o, n) => { const d = Math.hypot(o.x - g.men[i].x, o.z - g.men[i].z); if (teamOf(n) !== teamOf(i) && alive(o) && !o.down && !isKeeper(n) && d < least) { least = d; k = n; } }); if (k >= 0) square(g, i, k); }
  if (rules.riot && g.phase !== PHASE.set) {
    if (!rules.plain && g.rockets.length < 7 && chance(g) < (.0014 + Math.min(5, behind) * .0009 + (g.riot ? .006 : 0))) {
      const target = Math.floor(chance(g) * MEN), o = g.men[target], x = clamp(o.x + (chance(g) - .5) * 30, -50, 50), z = (o.z + (chance(g) - .5) * 20 > 0 ? 1 : -1) * (PITCH.edgeZ + 4), dice = chance(g), sort = dice < .16 ? 2 : dice < .4 ? 3 : dice < .66 ? 4 : 5, time = 1.2 + Math.abs(o.z - z) * .022, off = () => (chance(g) + chance(g) - 1) * 3.2;
      g.rockets.push([x, 4.6, z, (o.x + o.vx * time + off() - x) / time, (.9 - 4.6 + .5 * gravity(g) * time * time) / time, (o.z + o.vz * time + off() - z) / time, -1, 0, sort]); happen(g, "hurl", -1, sort);
    }
    if (g.calm > 0) g.calm -= 1;
    else if (rules.plain) { if (!g.riot && !g.purge && !g.so.on && g.phase === PHASE.play && chance(g) < 1 / ((behind > 7 ? 70 : behind > 3 ? 150 : 800) * RATE)) purge(g, behind ? angry : chance(g) < .5 ? 1 : 2); }
    else if (!g.riot && !g.so.on && g.phase === PHASE.play && chance(g) < (behind > 2 ? .0032 : behind > 1 ? .0013 : .0003)) {
      g.riot = behind ? angry : chance(g) < .5 ? 1 : 2; g.calm = 1500; const side = chance(g) < .5 ? 1 : -1, hunt = alive(g.mob[REF - MEN]) && chance(g) < .5;
      for (let n = 0; n < 8; n += 1) { if (alive(g.mob[5 + n])) continue; enter(g, 5 + n, SORT.fan, n % 4 ? PUB : clamp(g.ball.x + (n - 3.5) * 5, -48, 48), n % 4 ? (n - 3.5) * 1.3 : side * (PITCH.edgeZ + 1.5), hunt && n < 2 ? 11 : n % 3 === 0 ? 10 : n % 5 === 1 ? 9 : 0, n * 8); if (hunt && n < 2) g.mob[5 + n].to = REF; }
      happen(g, "invasion", hunt ? 1 : 0, g.riot);
    }
  }
  if (g.riot && !g.purge && g.calm > 0 && !g.mob.some(m => m.kind === SORT.fan && !raids(m) && alive(m))) g.riot = 0;
  // A few of them do not wait for a reason: over the boards with a sword, somebody's head, and back.
  if (rules.riot && !rules.plain && g.phase === PHASE.play && g.tick > 9 * RATE && !g.mob.some(m => raids(m) && alive(m)) && chance(g) < 1 / (16 * RATE)) {
    const sz = g.ball.z > 0 === chance(g) < .75 ? 1 : -1, n = squad(g, SORT.fan, 2, 2 + Math.floor(chance(g) * 3), k => [PUB, sz * 3 + (k - 1) * 1.6, k % 3 === 1 ? 11 : 6], RAID); if (n) happen(g, "raid", n);
  }
  // The Front for the Square Ball: four men with swords and a demand. Whatever sticks out comes off.
  if (g.phase === PHASE.play && g.tick > 20 * RATE) {
    const sx = chance(g) < .5 ? 1 : -1, sz = chance(g) < .5 ? 1 : -1;
    if (rules.front && !g.riot && !about(g, SORT.front) && !about(g, SORT.shade) && chance(g) < 1 / (80 * RATE)) { const n = squad(g, SORT.front, 3, 4, k => [sx * (PITCH.x - 2 - k * 1.6), sz * (PITCH.edgeZ - 1), k === 3 ? 11 : 6]); if (n) happen(g, "front", n); }
    // Men in black, straight out of the stands. When there is a riot they come quickly, and then they hit everybody.
    else if (rules.shade && !about(g, SORT.shade) && !about(g, SORT.front) && chance(g) < 1 / ((g.riot ? 12 : 95) * RATE)) { const n = squad(g, SORT.shade, 3, 6, k => [clamp(g.ball.x + (k - 2.5) * 4.5, -48, 48), (k % 2 ? 1 : -1) * sz * (PITCH.edgeZ + 1.5), 10]); if (n) happen(g, "shade", n); }
  }
  if (rules.drop) flight(g);
  if (rules.plain) { stopped(g); buggy(g); }
  mishaps(g); kidnap(g); doom(g); swarm(g); feast(g); build(g); nest(g); dangle(g); round(g); life.live(g);
  // Every ten minutes on the clock somebody may take his clothes off (not all of them) and run.
  if (rules.streak && g.phase === PHASE.play && !g.so.on && g.clock > 0 && g.clock % Math.round(rules.minutes * 30 * RATE / 4.5) === 1 && chance(g) < .08) {
    const j = [4, 3, 2, 12, 11, 10].find(n => !g.mob[n].on && !(g.bus.t && n < 5)), sz = chance(g) < .5 ? 1 : -1;
    if (j !== undefined) { enter(g, j, SORT.streak, (chance(g) - .5) * 70, sz * (PITCH.edgeZ + 1.5)); Object.assign(g.mob[j], { bare: 2, mate: sz }); happen(g, "streaker", MEN + j); }
  }
  // Every now and then somebody just drops: his heart, or his head. The medics save him. Nearly.
  if (rules.fits && g.phase === PHASE.play && g.tick > 6 * RATE && chance(g) < 1 / ((rules.plain ? 38 : 12) * RATE) && g.men.filter(o => o.fit).length < 3) { const k = Math.floor(chance(g) * MEN), m = g.men[k]; if (alive(m) && !robot(g, k) && !m.fit && !isKeeper(k) && seatOf(g, k) < 0 && !m.down && !m.chute && k !== g.last) ail(g, k, chance(g) < .5); }
  // His head on a pole, on the centre spot, on fire.
  if (g.pole > 0 && g.pole < 400) { g.pole += 1; if (g.pole === 260) happen(g, "pole"); }
  // They do not stand inside each other.
  const crowd = g.mob.filter(m => m.on && (m.kind === SORT.thug || m.kind === SORT.para || g.purge && m.kind === SORT.fan) && !m.down);
  for (let a = 0; a < crowd.length; a += 1) for (let b = a + 1; b < crowd.length; b += 1) { const p = crowd[a], q = crowd[b], dx = q.x - p.x, dz = q.z - p.z, dd = dx * dx + dz * dz; if (dd < .6 && dd > 1e-6) { const d = Math.sqrt(dd), over = (.775 - d) / d * .25; p.x -= dx * over; p.z -= dz * over; q.x += dx * over; q.z += dz * over; } }
  g.mob.forEach((m, j) => {
    if (!m.on) return;
    const i = MEN + j;
    if (m.cool > 0) m.cool -= 1; if (m.reel > 0) m.reel -= 1; if (m.jab > 0) m.jab -= 1;
    if (m.load > 0) { m.load -= 1; if (!m.load) m.ammo = GUNS[m.gun].clip; } else if (GUNS[m.gun]?.clip && !m.ammo) m.load = GUNS[m.gun].load;
    heal(g, m, i); fall(g, m);
    if (m.down > 0) { lie(m); roam(m); return; }
    if (m.y > 0) { roam(m); return; }
    if (m.kind === SORT.ref) {
      // Close to the ball, never in the way, and gone as soon as they come for him.
      if (g.grudge) {
        // He walks up to write down a name. It is the last one.
        const k = g.grudge - 1, a = g.men[k]; if (!alive(a)) g.grudge = 0; else if (run(m, a.x, a.z, 7.6, .9) < 1.5 && !a.down && !a.fit) {
          a.a = Math.atan2(m.z - a.z, m.x - a.x); g.grudge = 0; happen(g, "swing", k, 100); happen(g, "refkill", k); hurt(g, REF, k, 260, Math.cos(a.a) * 9, Math.sin(a.a) * 9, 4.4, .5, [16]); return; }
        roam(m); return;
      }
      const near = g.mob.find(o => o.kind === SORT.fan && o.to === REF && alive(o) && Math.hypot(o.x - m.x, o.z - m.z) < 16), side = g.ball.z > 0 ? -1 : 1;
      if (near) run(m, m.x + (m.x - near.x) * 3 - m.x * .4, m.z + (m.z - near.z) * 3 - m.z * .4, 5.6); else run(m, clamp(g.ball.x * .86, -40, 40), clamp(g.ball.z + side * 9, -26, 26), 6, 1.6);
    } else if (m.kind === SORT.police) life.officer(g, m, j);
    else if (m.kind === SORT.streak) {
      // From one side to the other in big curves, past the ball, and out over the boards.
      m.t += 1; const out = m.t > 15 * RATE, q = m.t * .013 + j;
      if (run(m, out ? m.x + Math.sin(q) * 6 : clamp(g.ball.x * .5 + Math.sin(q) * 34, -48, 48), out ? -m.mate * 44 : Math.sin(q * 1.7) * 24, 9.4) < 4 && out) m.on = 0;
      if (Math.abs(m.z) > 42 && out) m.on = 0;
    } else if (m.kind === SORT.medic) {
      const who = g.men[m.t], done = !who || !who.fit;
      if (done) { if (run(m, m.x, m.z > 0 ? 42 : -42, 5.4) < 3) m.on = 0; } else run(m, who.x + (j % 2 ? .9 : -.9), who.z + .3, 7.4, .35);
    } else {
      const thug = m.kind === SORT.thug, raid = raids(m), front = m.kind === SORT.front || raid, squads = front || m.kind === SORT.shade || m.kind === SORT.para; if (squads) m.t += 1;
      const away = squads ? m.t > (raid ? 20 : 26) * RATE : thug ? g.bus.t > 980 || !g.bus.t : g.calm < 120;
      if (away) { const d = thug ? run(m, g.bus.t ? g.bus.x : m.x, g.bus.t ? g.bus.z : 44, 7.2) : run(m, m.x, m.z > 0 ? 44 : -44, 6.6); if (d < (thug ? 2.4 : 4)) m.on = 0; roam(m); return; }
      if (m.to < 0 || !alive(bodyOf(g, m.to)) || !(g.tick % 90 + j)) m.to = m.to === REF && alive(g.mob[REF - MEN]) ? REF : prey(g, m, i);
      const o = m.to >= 0 ? bodyOf(g, m.to) : null, gun = GUNS[m.gun];
      if (!o) { run(m, Math.sin(j * 3 + g.tick * .004) * 20, Math.cos(j * 2 + g.tick * .005) * 14, 3); roam(m); return; }
      const d = Math.hypot(o.x - m.x, o.z - m.z), shoots = gun && gun.kind !== "blade", reach = shoots ? 13 : gun ? gun.far * .8 : 1.35;
      if (d > reach) run(m, o.x + o.vx * .2, o.z + o.vz * .2, thug ? 7 : raid || g.purge ? 8.3 : 7.4); else {
        run(m, o.x, o.z, 0); m.a += clamp(turnTo(m.a, Math.atan2(o.z - m.z, o.x - m.x)), -.25, .25);
        if (!m.cool && !m.load && !m.reel) {
          if (gun) { fire(g, i, { aim: Math.atan2(o.z - m.z, o.x - m.x), tilt: shoots ? Math.atan2((o.down ? .3 : 1.2) - BARREL, d) : null, ads: false }); if ((m.to === REF || front || g.purge && isKeeper(m.to)) && !alive(o) && !(o.cut & 16)) { o.cut |= 16; if (m.to === REF) g.pole = Math.max(1, g.pole); if (g.purge && isKeeper(m.to)) { g.spikes |= m.to ? 2 : 1; happen(g, "spike", m.to, i); } if (front) happen(g, "behead", m.to, i); } m.cool = Math.max(m.cool, shoots ? (g.tick >> 5 & 1 ? 110 : 9) : 78); } else { boot(g, i, .2 + chance(g) * .3); m.cool = 52; }
        }
      }
    }
    roam(m);
  });
}
// heart: he grabs his chest, goes down, is carried off by the medics, gets up again, and then it goes
// wrong. Otherwise it is his head: down at once, foaming and jerking, and most of the time he gets over it.
export const HEART = 1240, SHAKE = 2000;
function ail(g, k, heart) {
  if (robot(g, k)) return;
  const m = g.men[k]; Object.assign(m, { hold: 0, ready: 0, box: 0, cry: 0, pull: 0, slide: 0, jab: 0 });
  if (heart) { m.fit = HEART; happen(g, "heart", k); help(g, k); return; }
  m.fit = SHAKE + 380 + Math.round(chance(g) * 220); if (g.hands === k) g.hands = -1; happen(g, "shake", k); help(g, k);
}
function help(g, k) { if (g.mob[13].on || g.mob[14].on || g.crater) return; happen(g, "medics", k); const m = g.men[k]; for (const n of [0, 1]) enter(g, 13 + n, SORT.medic, clamp(m.x + (n ? 2 : -2), -50, 50), m.z > 0 ? PITCH.edgeZ - 1 : 1 - PITCH.edgeZ, 0, k); }
function fit(g, m, i) {
  m.fit -= 1;
  if (m.fit > SHAKE - 1) { m.down = Math.max(m.down, 40); if (m.fit === SHAKE) { m.fit = 0; if (m.sting) { m.sting = 0; if (chance(g) < .75) { m.rise = 1; happen(g, "ascend", i); return; } } if (chance(g) < (g.rules.plain ? .55 : .3)) die(g, i, -1); else { m.down = 46; m.hp = Math.min(m.hp, 60); happen(g, "better", i); } } return; }
  // Still on his feet, with both hands on his chest.
  if (m.fit > 1140) { m.down = 0; m.reel = Math.max(m.reel, 4); return; }
  if (m.fit === 1140) { happen(g, "collapse", i); help(g, i); }
  if (m.fit > 620 || m.fit < 500) m.down = Math.max(m.down, 40); else m.down = 0;
  if (m.fit === 620) happen(g, "saved", i); if (m.fit === 500) happen(g, "seize", i);
  if (m.fit <= 0) die(g, i, -1);
}
// Another rule every now and then, on top of the real ones.
function lawful(g) {
  if (!g.rules.laws || g.so.on || g.phase !== PHASE.play) return;
  if (--g.lawful <= 0) {
    g.law = g.law ? 0 : 1 + Math.floor(chance(g) * (LAWS.length - 1)); g.lawful = Math.round((g.law ? 28 : 14) * RATE); g.fuse = g.law === 6 ? 480 : 0;
    const r = g.law === 2 ? .52 : SIZE; g.ball.y += Math.max(0, r - g.ball.r); g.ball.r = r; happen(g, "law", -1, g.law);
  }
  // The hot ball: whoever is closest when the time is up has bad luck.
  if (g.law === 6 && --g.fuse <= 0) { g.fuse = 480; burst(g, g.last, g.ball.x, g.ball.z, .5); }
}
// Rockets go straight on, grenades bounce and wait.
function fly(g) {
  if (g.skyCool > 0) g.skyCool -= 1; if (g.skyT && !(alive(g.men[g.skyBy]) && g.men[g.skyBy].on)) closeSky(g);
  // New ones may be added while the old ones are looked at, so those are kept apart.
  if (g.rockets.length) { const old = g.rockets, fresh = g.rockets = []; const stay = old.filter(rocket => {
    const [x, y, z, vx, vy, vz, by, age, sort] = rocket, bounces = sort === 1, lies = sort === 15, nx = lies ? x : x + vx * DT, nz = lies ? z : z + vz * DT;
    rocket[0] = nx; rocket[2] = nz; rocket[7] = age + 1;
    const near = (o, r) => Math.hypot(o.x - nx, o.z - nz) < r, inside = Math.abs(nx) < PITCH.edgeX - .3 && Math.abs(nz) < PITCH.edgeZ - .3;
    if (sort > 9) return payload(g, rocket, nx, nz);
    if (sort > 5) return blade(g, rocket, nx, nz);
    if (sort > 1) return thrown(g, rocket, nx, nz);
    if (bounces) {
      rocket[4] -= gravity(g) * DT; rocket[1] = y + rocket[4] * DT;
      if (rocket[1] < .1) { rocket[1] = .1; rocket[4] = rocket[4] < -1 ? -rocket[4] * .45 : 0; rocket[3] *= .7; rocket[5] *= .7; }
      if (!inside) { rocket[3] *= -.4; rocket[5] *= -.4; rocket[0] = clamp(nx, .4 - PITCH.edgeX, PITCH.edgeX - .4); rocket[2] = clamp(nz, .4 - PITCH.edgeZ, PITCH.edgeZ - .4); }
      if (age < 105) return true;
    } else {
      rocket[1] = y + vy * DT; const high = rocket[1];
      if (inside && age < 170 && high > .12 && !(g.hands < 0 && near(g.ball, .8) && Math.abs(g.ball.y - high) < .9) && !g.men.some((o, k) => k !== by && o.on && near(o, .8) && high < o.y + (o.down ? .8 : TALL + .2))) return true;
    }
    burst(g, by, nx, nz, 1, vx, vz);
    return false;
  }); g.rockets = [...stay, ...fresh]; }
}
// Who the goalkeeper gives it to: somebody nobody is standing next to.
function outlet(g, i, dir) {
  const { ball } = g, base = i, foes = 11 - i;
  let best = -1, most = -1e9;
  for (let k = base + 1; k < base + 11; k += 1) {
    const m = g.men[k];
    if (!alive(m) || m.down) continue;
    let free = 14;
    for (let f = foes; f < foes + 11; f += 1) { const o = g.men[f]; if (alive(o)) free = Math.min(free, Math.hypot(o.x - m.x, o.z - m.z)); }
    const d = Math.hypot(m.x - ball.x, m.z - ball.z), worth = free * 1.3 - d * .12 + m.x * dir * .04 + (m.call ? 5 : 0) + chance(g) * 3 - (free < 5 && d < 30 ? 9 : 0);
    if (worth > most) { most = worth; best = k; }
  }
  return best;
}
// The goalkeepers think for themselves; only in a shootout a person does it.
function keep(g, i) {
  const m = g.men[i], { ball } = g, team = teamOf(i), dir = dirOf(g, team), wide = PITCH.goal, home = -dir * (PITCH.x - .8);
  if (m.rest > 0) m.rest -= 1;
  heal(g, m, i);
  fall(g, m);
  if (m.chute) { slow(m, 4); move(m); return; }
  { const s = seatOf(g, i), input = s >= 0 ? unpack(g.held[s]) : null; arm(m, input ? allowed(g, input.gun) : 0, input?.reload); if (input && m.gun && !m.down && alive(m) && trigger(g, i, input)) m.vx = m.vz = 0; }
  if (taking(g, i)) { m.vx = m.vz = 0; if (m.down) lie(m); return; }
  if (m.slide > 0) { m.slide -= 1; slow(m, 7); if (!m.slide) m.down = 26; move(m); return; }
  if (m.down > 0) { lie(m); move(m); return; }
  if (g.hands === i) {
    // Holds the ball, walks up a bit, and gives it to somebody who is free.
    m.vx += clamp(dir * 2.4 - m.vx, -.5, .5); slow(m, 1); move(m);
    m.a = dir > 0 ? 0 : Math.PI;
    Object.assign(ball, { x: m.x + dir * .5, y: 1.25, z: m.z, vx: m.vx, vy: 0, vz: m.vz, wx: 0, wy: 0, wz: 0 });
    if (--g.left <= 0) {
      g.hands = -1;
      m.rest = 40;
      const to = outlet(g, i, dir), m2 = g.men[to], d = m2 ? Math.hypot(m2.x - ball.x, m2.z - ball.z) : 0;
      flag(g, i);
      if (!m2) send(g, i, m.a, .6, 24);
      else if (d < 28 && m2.x * dir < 0) { ball.y = .5; send(g, i, Math.atan2(m2.z + m2.vz * d / 14 - ball.z, m2.x + m2.vx * d / 14 - ball.x), .02, passSpeed(d)); } else lob(g, i, m2.x + m2.vx, m2.z + m2.vz, .6, spread(g) * .05);
      meant(g, i, to);
      happen(g, d < 28 ? "pass" : "lob", i, to);
    }
    return;
  }
  if (g.phase !== PHASE.play && g.phase !== PHASE.set) { slow(m, 30); move(m); return; }
  const penalty = g.phase === PHASE.set && KINDS[g.set.kind] === "penalty";
  if (penalty) { m.vx = m.vz = 0; return; }
  const toward = -ball.vx * dir, gap = Math.max(0, (ball.x - m.x) * dir), time = toward > 4 ? gap / toward : 9;
  // Where it is going to be, with a bit of doubt.
  const doubt = Math.sin(g.tick * .043 + i) * .75, seen = g.last < 0 || g.tick - g.men[g.last].ball > 13, land = time < 1.5 && seen ? ball.z + ball.vz * time * .95 : clamp(ball.z * .16, -2.4, 2.4);
  const want = clamp(land + doubt, -wide + .4, wide - .4), off = want - m.z;
  if (seen && time < .5 && Math.abs(land - m.z) > .7 && Math.abs(land) < wide + .5 && !m.rest) {
    const to = land > m.z ? 1 : -1, need = Math.abs(land - m.z) / Math.max(.18, time);
    m.vz = to * clamp(need, 3.4, 6.2); m.vx = 0; m.vy = ball.y + ball.vy * time > 1.4 ? 4 : 1.5; m.y = .01;
    m.slide = 28; m.rest = 76;
    happen(g, "dive", i);
    move(m);
    return;
  }
  const flat = Math.hypot(ball.x - m.x, ball.z - m.z), inside = -ball.x * dir > PITCH.x - PITCH.box && Math.abs(ball.z) < PITCH.boxZ;
  // Comes out for a loose ball, and makes himself big for somebody who is through.
  const loose = inside && owner(g) < 0 && flat < 7 && ball.y < 2.3, out = loose ? 0 : clamp(3.2 - Math.abs(ball.z) * .12, 0, 3.2) * (gap < 18 ? 1 : .4);
  const goX = loose ? ball.x : home + dir * out, goZ = loose ? ball.z : want, pace = loose ? 6.4 : 4.8;
  m.vz += clamp(clamp((loose ? goZ - m.z : off) * 6, -pace, pace) - m.vz, -.6, .6);
  m.vx += clamp(clamp((goX - m.x) * 4, -pace, pace) - m.vx, -.6, .6);
  m.a = Math.atan2(ball.z - m.z, ball.x - m.x);
  if (g.phase === PHASE.play && !m.rest && inside && flat < 1.35 && ball.y < 2.3 && Math.hypot(ball.vx, ball.vy, ball.vz) < 13) {
    // Not when one of his own played it back: then he has to kick it.
    touch(g, i);
    if (g.phase !== PHASE.play) return;
    if (g.prev >= 0 && teamOf(g.prev) === team && g.men[g.prev].rest > 0) { m.rest = 30; send(g, i, dir > 0 ? (chance(g) - .5) : Math.PI + chance(g) - .5, .5, 25); happen(g, "lob", i, 70); } else { saved(g, i); g.hands = i; g.left = Math.round(1.7 * RATE); happen(g, "catch", i); }
  }
  move(m);
}

/* Taking somebody along, and throwing him away --------------------------------------------------------- */
const holderOf = (g, k) => g.men.findIndex(m => m.grip === k + 1);
// Whom you would get hold of now: whoever is closest in front of you, on his feet, on the ground or dead. -1 is nobody.
export function inReach(g, i, look = null) {
  const m = g.men[i]; if (!alive(m) || (m.cut & 3) === 3 || m.down || m.slide || m.jab || m.chute || m.fit || m.slap || m.y > .4 || g.so.on || !([PHASE.play, PHASE.set].includes(g.phase) || g.purge) || taking(g, i) || g.phase === PHASE.set && KINDS[g.set.kind] === "penalty" || g.skyBy === i || g.bus.by === i) return -1;
  let best = -1, least = 3.1;
  for (let k = 0; k < MEN + MOB; k += 1) {
    const o = bodyOf(g, k); if (k === i || !o.on || o.chute || k === g.bus.by || k === g.skyBy || Math.abs(o.y - m.y) > 1.2) continue;
    const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz); if (d > 2.2) continue;
    const off = d < .5 ? 0 : Math.abs(turnTo(look ?? m.a, Math.atan2(dz, dx))); if (off > 1.75 && d > 1.25 || d + off * .5 >= least || holderOf(g, k) >= 0) continue;
    least = d + off * .5; best = k;
  }
  return best;
}
function seize(g, i, k) {
  const m = g.men[i], o = bodyOf(g, k); if (o.grip) letGo(g, k);
  Object.assign(m, { grip: k + 1, haul: 0, heave: 0, hold: 0, ready: 0, wind: 0, box: 0 }); if (g.hands === k) g.hands = -1;
  Object.assign(o, { hold: 0, ready: 0, slide: 0, jab: 0, dance: 0, box: 0, cry: 0, pull: 0, wind: 0, flung: 0 }); happen(g, "grab", i, k);
  if (g.rules.plain && k < MEN && o.hp > 0 && teamOf(i) !== teamOf(k) && chance(g) < .4) foul(g, i, k, true);
}
function letGo(g, i, free = 0) { const m = g.men[i], k = m.grip - 1; m.grip = m.haul = m.heave = 0; if (free) { bodyOf(g, k).down = 12; m.reel = 44; } happen(g, free ? "wriggle" : "letgo", i, k); }
// Charging lifts him over your head; the other button lets him fly, wherever you look.
function heave(g, i, input, was) {
  const m = g.men[i]; m.hold = m.ready = 0; m.heave = input.ads ? Math.min(HEAVE, m.heave + 1) : Math.max(0, m.heave - 2);
  if (!input.fire || was.fire) return;
  const k = m.grip - 1, o = bodyOf(g, k), power = heft(m), angle = input.aim ?? m.a, tilt = clamp(input.tilt ?? .1, -.35, .6), fast = 7 + power * 17, cx = Math.cos(angle), cz = Math.sin(angle), flat = Math.cos(tilt) * fast;
  m.grip = m.haul = m.heave = 0; m.a = angle; m.rest = 14;
  Object.assign(o, { x: m.x + cx * .95, z: m.z + cz * .95, y: 1.15, vx: cx * flat + m.vx * .3, vz: cz * flat + m.vz * .3, vy: 1.8 + power * 1.4 + Math.sin(tilt) * fast * .85, flung: i + 1 }); if (o.hp > 0) o.down = 95;
  happen(g, "hurled", i, k * 1000 + Math.round(power * 100));
  if (k < MEN && o.hp > 0 && teamOf(i) !== teamOf(k)) { square(g, k, i); if (chance(g) < (g.rules.plain ? .85 : .3)) foul(g, i, k, true); }
}
// After everybody has moved: whoever is held goes where he is taken, and whoever was thrown hits what is in the way.
function carry(g) {
  for (let i = 0; i < MEN; i += 1) {
    const m = g.men[i]; if (!m.grip) continue;
    const k = m.grip - 1, o = bodyOf(g, k), lift = Math.min(1, m.heave / 14), person = k < MEN && seatOf(g, k) >= 0;
    if (!m.on || !alive(m) || !o.on || m.down || m.slide || m.slap || m.chute || m.fit || seatOf(g, i) < 0 || o.chute || taking(g, i) || g.phase === PHASE.set && KINDS[g.set.kind] === "penalty" || g.so.on || g.bus.by === i || g.bus.by === k || g.skyBy === i || g.skyBy === k || Math.hypot(o.x - m.x, o.z - m.z) > 6) { letGo(g, i); continue; }
    // Nobody stays on the ground for ever: a person works himself loose first, a bot takes longer.
    if (o.hp > 0 && (m.haul += 1) > (person ? 330 : 1100)) { letGo(g, i, 1); continue; }
    // He trails behind like something on a rope, until he goes up in the air.
    const rope = 1.3 * (1 - lift), short = .85 * (1 - lift); const d = Math.hypot(o.x - m.x, o.z - m.z), pace = Math.hypot(m.vx, m.vz); let way = d < .05 ? m.a + Math.PI : Math.atan2(o.z - m.z, o.x - m.x); if (pace > .8) way += clamp(turnTo(way, Math.atan2(-m.vz, -m.vx)), -.13, .13);
    const far = clamp(d, short, rope);
    Object.assign(o, { x: m.x + Math.cos(way) * far, z: m.z + Math.sin(way) * far, y: m.y + lift * 1.5, vx: m.vx, vz: m.vz, vy: 0, reel: 0 }); if (o.hp > 0) o.down = Math.max(o.down, 45);
  }
  for (let k = 0; k < MEN + MOB; k += 1) {
    const o = bodyOf(g, k); if (!o.flung) continue;
    const by = o.flung - 1, fast = Math.hypot(o.vx, o.vz); if (!o.on || o.chute) { o.flung = 0; continue; }
    if (o.y <= 0 && o.vy <= 0) { o.flung = 0; happen(g, "splat", k, Math.round(fast * 10)); hurt(g, k, by, 6 + fast * 1.5, 0, 0, 0, .12); if (fast > 11) { crack(g, k, by, .5); o.y = .02; o.vy = 2.2; o.vx *= .6; o.vz *= .6; } continue; }
    if (Math.abs(o.x) >= PITCH.edgeX - 1.02 && Math.abs(o.vx) > 5 || Math.abs(o.z) >= PITCH.edgeZ - 1.02 && Math.abs(o.vz) > 5) { happen(g, "splat", k, Math.round(fast * 10)); hurt(g, k, by, 8 + fast * 1.6, 0, 0, 0, .15); if (Math.abs(o.x) >= PITCH.edgeX - 1.02) o.vx *= -.25; else o.vz *= -.25; }
    if (g.hands < 0 && Math.hypot(g.ball.x - o.x, g.ball.z - o.z) < .95 && Math.abs(g.ball.y - o.y - .4) < .9) push(g, by, o.vx * .5, 2.4, o.vz * .5);
    if (fast > 4) for (let n = 0; n < MEN + MOB; n += 1) {
      const q = bodyOf(g, n); if (n === k || n === by || !q.on || q.down || q.chute || n === g.bus.by || Math.hypot(q.x - o.x, q.z - o.z) > 1 || Math.abs(q.y - o.y) > 1.7) continue;
      happen(g, "bowl", n, k); hurt(g, n, by, 8 + fast * 1.8, o.vx * .55, o.vz * .55, 3.2, .08); hurt(g, k, by, 4 + fast * .5, 0, 0, 0, 0); o.vx *= .72; o.vz *= .72;
    }
  }
}

/* The shootout ------------------------------------------------------------------------------------------ */
function shootout(g) {
  g.so.on = 1; g.so.n = 0; g.so.a = g.so.b = 0; g.law = 0; g.ball.r = SIZE; g.riot = 0; g.bus.t = 0;
  g.mob.forEach(m => { if (m.kind !== SORT.ref && m.hp > 0) m.on = 0; });
  g.pick.fill(-1);
  happen(g, "shootout");
  halt(g, 5, 1, PITCH.x - PITCH.spot, 0, 2.6);
  g.set.dir = 1;
}
function verdict(g, scored) {
  const { so, set } = g;
  if (scored) { if (set.team === 1) so.a += 1; else so.b += 1; }
  so.done = scored ? 1 : 2;
  happen(g, scored ? "scored" : "missed", set.by, set.team);
  so.n += 1;
  const left1 = Math.max(0, 5 - Math.ceil(so.n / 2)), left2 = Math.max(0, 5 - Math.floor(so.n / 2));
  // Decided as soon as nobody can catch up any more; after ten one by one.
  if (so.n <= 10 ? so.a > so.b + left2 || so.b > so.a + left1 : so.n % 2 === 0 && so.a !== so.b) { finish(g); return; }
  halt(g, 5, 3 - set.team, PITCH.x - PITCH.spot, 0, 1.9);
  set.dir = 1;
}

const life = createLife({ PHASE, PITCH, MEN, MOB, REF, SORT, FUEL, alive, teamOf, isKeeper, seatOf, bodyOf, thugAt, robot, minute, happen, chance, spread, die, knock, hurt, push, crack, ail, enter, run, roam, letGo, holderOf, bail, closeSky, taking });
export const fatOf = life.fat;

/* One step of the match ------------------------------------------------------------------------------ */
// seats: the input of the eight people. men: that of all others.
export function step(g, seats, men) {
  g.tick += 1;
  if (g.phase === PHASE.over) return;
  // Alone you need not watch the whole celebration.
  if (g.phase === PHASE.goal && g.left > 12 && g.left < 6 * RATE && g.people.filter(Boolean).length === 1 && seats.some((input, s) => g.people[s] && input >> 10 & 7)) g.left = 12;
  if (g.phase === PHASE.stop && --g.left <= 0) ready(g);
  else if (g.phase === PHASE.goal && --g.left <= 0) {
    halt(g, 0, 3 - g.set.team, 0, 0, .1);
  } else if (g.phase === PHASE.half && --g.left <= 0) {
    if (g.half % 2 || (g.half === 2 && g.rules.overtime)) { g.half += 1; g.clock = Math.round(g.rules.minutes * 30 * RATE / (g.half > 2 ? 3 : 1)); halt(g, 0, g.half % 2 ? g.first : 3 - g.first, 0, 0, .1); } else shootout(g);
  } else if (g.phase === PHASE.set && --g.left <= 0) {
    // Nobody moves: then it just goes. A person keeps it at his feet, nobody passes for him.
    const i = g.set.by, keepers = isKeeper(i);
    if (seatOf(g, i) >= 0 && KINDS[g.set.kind] !== "penalty") leave(g, i, g.men[i].a, 0); else {
    g.men[i].act = keepers ? ACT.lob : ACT.pass;
    g.men[i].power = KINDS[g.set.kind] === "penalty" ? .4 + chance(g) * .5 : keepers ? .6 : .15;
    shoot(g, i, { x: 0, z: KINDS[g.set.kind] === "penalty" ? chance(g) * 2 - 1 : 0 }); }
  } else if (g.phase === PHASE.shot && --g.left <= 0) verdict(g, false);
  if (g.phase === PHASE.over) return;
  // Whoever had to take it was shot: somebody else then.
  if (g.phase === PHASE.set) {
    const taker = g.men[g.set.by], fixed = g.so.on || KINDS[g.set.kind] === "penalty";
    // Shot, or kicked off his feet: then the ball is anybody's. A penalty is taken all the same.
    if (!fixed && (!alive(taker) || taker.down > 8)) { free(g); happen(g, "loose", g.set.by, g.set.kind); } else if (!alive(taker)) halt(g, g.set.kind, g.set.team, g.set.x, g.set.z, 1.1);
  }
  choose(g);
  for (let s = 0; s < SEATS; s += 1) g.held[s] = seats[s] ?? IDLE;
  const steered = Array(MEN).fill(-1);
  g.pick.forEach((i, s) => { if (g.people[s] && i >= 0) steered[i] = s; });
  if (g.phase !== PHASE.shot) {
    for (let i = 0; i < MEN; i += 1) {
      const m = g.men[i];
      if (!m.on || m.gone || isKeeper(i)) continue;
      const s = steered[i], raw = s >= 0 ? g.held[s] : men?.[i] ?? m.was;
      walk(g, i, raw);
    }
  } else g.men.forEach((m, i) => { if (!m.on || isKeeper(i)) return; slow(m, 20); fall(g, m); if (m.down) lie(m); const s = steered[i]; if (s >= 0 && alive(m) && !m.down) { const input = unpack(g.held[s]); arm(m, allowed(g, input.gun), input.reload); if (m.gun) trigger(g, i, input); } });
  keep(g, 0); keep(g, 11);
  meet(g); others(g); lawful(g); fly(g);
  carry(g);
  g.men.forEach((m, i) => { if (m.on) frame(g, m, i); }); g.mob.forEach((m, j) => { if (m.on) frame(g, m, MEN + j); });
  if (wiped(g) || g.phase === PHASE.over) return;
  if (g.phase !== PHASE.set) roll(g);
  if (g.phase === PHASE.set || g.phase === PHASE.over) return;
  const { ball } = g;
  if (g.phase === PHASE.shot) {
    const end = ball.x > 0 ? 1 : -1;
    if (ball.x * end > PITCH.x + ball.r * .9) verdict(g, Math.abs(ball.z) < PITCH.goal && ball.y < PITCH.bar + .1);
    return;
  }
  if (g.phase !== PHASE.play) return;
  if (g.last >= 0) count(g, teamOf(g.last), "time");
  if (Math.abs(ball.x) > PITCH.x + ball.r * .9) { behind(g); return; }
  if (Math.abs(ball.z) > PITCH.z + ball.r) {
    const team = g.last >= 0 ? 3 - teamOf(g.last) : 1;
    happen(g, "throw", -1, team);
    halt(g, 1, team, clamp(ball.x, 1 - PITCH.x, PITCH.x - 1), Math.sign(ball.z) * PITCH.z, 1.1);
    return;
  }
  if (g.clock > 0) g.clock -= 1;
  // The whistle waits a moment while somebody is about to score.
  else if (Math.abs(ball.x) < 32 || (g.left = g.hands < 0 ? g.left + 1 : 0) > 5 * RATE) {
    g.phase = PHASE.half; g.left = 4 * RATE;
    if (g.half % 2) happen(g, "half"); else if (g.rules.mode === "both" && g.s1 === g.s2) happen(g, "draw"); else finish(g);
  }
}
// One team is gone. The rest of the match is not played: three goals more for whoever still stands.
function wiped(g) {
  if (g.wipe) { g.wipe += 1; if (g.wipe < 330) return false; const a = left(g, 1), b = left(g, 2); if (!g.so.on) { if (a && !b) g.s1 = Math.max(g.s1, g.s2 + 3); else if (b && !a) g.s2 = Math.max(g.s2, g.s1 + 3); } else if (a !== b) { if (a) g.so.a = g.so.b + 1; else g.so.b = g.so.a + 1; } finish(g); return true; }
  // With the plane around nobody is ever really gone: it comes at once.
  if (g.crater || g.rules.plain && !g.so.on && [1, 2].every(team => g.men.some((m, i) => m.on && teamOf(i) === team && !m.grave))) return false;
  for (const team of [1, 2]) if (g.tick % 20 === 0 && !left(g, team)) life.recall(g, team);
  const hope = team => g.men.some((m, i) => m.on && teamOf(i) === team && !m.grave);
  if (g.rules.drop && !g.so.on && hope(1) && hope(2)) { if (g.plane <= 0 && g.phase === PHASE.play && (!left(g, 1) || !left(g, 2))) { g.plane = 1; g.lane = 0; happen(g, "plane"); } return false; }
  if (g.tick % 20 === 0 && (!left(g, 1) || !left(g, 2))) { g.wipe = 1; happen(g, "wiped", -1, left(g, 1) ? 2 : left(g, 2) ? 1 : 0); }
  return false;
}
// The ball is over the goal line: a goal, a corner or a goal kick.
function behind(g) {
  const { ball } = g, end = ball.x > 0 ? 1 : -1, defender = goalTeam(g, end), team = 3 - defender;
  if (Math.abs(ball.z) < PITCH.goal && ball.y < PITCH.bar + .1) {
    { const worth = g.law === 1 ? 2 : 1; if (team === 1) g.s1 += worth; else g.s2 += worth; }
    g.set.team = team;
    g.phase = PHASE.goal; g.left = Math.round(8.6 * RATE); g.hands = -1; g.flags = 0;
    if (g.aimed) count(g, team, "target");
    // A shot that goes in off the goalkeeper belongs to whoever took it.
    if (isKeeper(g.last) && teamOf(g.last) !== team && g.prev >= 0 && teamOf(g.prev) === team) g.last = g.prev;
    happen(g, "goal", g.last, team);
    return;
  }
  const side = Math.sign(ball.z) || 1;
  if (g.last >= 0 && teamOf(g.last) === defender) { count(g, team, "corners"); happen(g, "corner", -1, team); if (g.law === 5) { happen(g, "penalty", -1, team); halt(g, 5, team, end * (PITCH.x - PITCH.spot), 0, 2.4); } else halt(g, 2, team, end * (PITCH.x - .3), side * (PITCH.z - .3), 1.8); } else { happen(g, "goalkick", -1, defender); halt(g, 3, defender, end * (PITCH.x - PITCH.small), side * 3, 1.4); }
}
function finish(g) {
  bail(g);
  g.phase = PHASE.over;
  const a = g.s1 + (g.so.on ? g.so.a / 100 : 0), b = g.s2 + (g.so.on ? g.so.b / 100 : 0);
  happen(g, "over", -1, a > b ? 1 : b > a ? 2 : 0);
}

/* Over the network -------------------------------------------------------------------------------------- */
// Everything as whole numbers: centimetres, and hundredths of a radian or a metre per second.
const BALL = ["x", "y", "z", "vx", "vy", "vz", "wx", "wy", "wz", "r"];
const FINE = ["x", "y", "z", "vx", "vy", "vz", "a", "power"];
const COUNTS = ["on", "hold", "act", "ready", "slide", "jab", "down", "rest", "fuel", "call", "reel", "dance", "hp", "cut", "gun", "ammo", "cool", "load", "card", "was", "bleed", "foe", "broke", "burn", "fit", "bare", "slap", "run", "pull", "dial", "chute", "neck", "cry", "mate", "mad", "box", "rival", "wind", "grip", "haul", "heave", "flung", "gone", "wheeze", "belly", "fresh", "roll", "rise", "sting", "hung", "mess", "beer", "weed", "drunk", "high", "soul", "grave", "beat", "cpr", "duty", "crime", "away", "out", "need", "wee", "sugar", "glu", "puls", "pens", "ride", "pill", "powder", "trip", "rush", "own"], EXTRA = ["kind", "to", "t"], BUS = ["t", "x", "z", "dir", "stop", "vx", "kills", "vz", "runs", "team", "by", "a", "fuel", "hits", "size", "out"];
const WHOLE = ["tick", "phase", "left", "clock", "half", "s1", "s2", "rng", "last", "prev", "hands", "to", "flags", "aimed", "count", "first", "van", "calm", "law", "lawful", "riot", "pole", "wipe", "fuse", "called", "plane", "lane", "skyBy", "skyT", "skyLeft", "skyCool", "skyWait", "purge", "spikes", "cart", "dock", "side", "grudge", "nuke", "nukeX", "nukeZ", "crater", "craterX", "craterZ", "ruin", "drones", "pack", "meat", "bite", "data", "crane", "bees", "bx", "bz", "hornet", "heat", "police", "caught", "pub1", "pub2", "boom", "boomX", "boomZ", "cartel", "prize", "kx", "kz", "ka", "kv"];
const hundred = value => Math.round(value * 100);
// With sixty of them on the pitch only what is out of the ordinary gets sent.
const LONG = [...COUNTS, ...EXTRA], PLAIN = { ...nobody(), on: 1 };
export const freeze = g => ({
  w: WHOLE.map(key => Math.round(g[key])), b: BALL.map(key => hundred(g.ball[key])),
  m: g.men.map(m => (m.on ? [...FINE.map(key => hundred(m[key])), ...COUNTS.map(key => Math.round(m[key])), Math.min(99, g.tick - m.ball)] : m.card)),
  p: g.pick, u: g.people, q: g.spots, i: g.held, t: g.stat,
  s: Object.values(g.set).map(hundred), o: Object.values(g.so).map(Math.round), k: g.rockets.map(item => item.map(hundred)), v: BUS.map(key => hundred(g.bus[key])),
  j: g.mob.flatMap((m, i) => (m.on ? [[i, ...FINE.map(key => hundred(m[key])), ...LONG.flatMap((key, k) => (Math.round(m[key]) === PLAIN[key] ? [] : [k, Math.round(m[key])]))]] : [])), e: g.events
});
// Another browser's word for it. Anything that is not a sensible number is refused.
export function thaw(data, rules) {
  const list = (value, count) => Array.isArray(value) && value.length === count && value.every(item => Number.isFinite(item) && Math.abs(item) < 1e14);
  const size = FINE.length + COUNTS.length + 1;
  if (!data || !list(data.w, WHOLE.length) || !list(data.b, BALL.length) || !Array.isArray(data.m) || data.m.length !== MEN || !data.m.every(m => Number.isInteger(m) || list(m, size))
    || !list(data.p, SEATS) || !list(data.u, SEATS) || !list(data.q, SEATS) || !list(data.i, SEATS) || !list(data.t, STAT.length * 2) || !list(data.s, 6) || !list(data.o, 6)
    || !Array.isArray(data.e) || data.e.length > 62 || !data.e.every(e => Array.isArray(e) && e.length === 5 && /^[a-z]{1,10}$/.test(e[2]) && [e[0], e[1], e[3], e[4]].every(Number.isFinite))) return null;
  if (!Array.isArray(data.k) || data.k.length > 40 || !data.k.every(item => list(item, 9) && item[6] >= -300 && item[6] < (MEN + MOB) * 100)) return null;
  if (!list(data.v, BUS.length) || !Array.isArray(data.j) || data.j.length > MOB || !data.j.every(m => Array.isArray(m) && m.length % 2 === 1 && m.length <= 1 + FINE.length + LONG.length * 2 && list(m, m.length) && m.length >= 1 + FINE.length && Number.isInteger(m[0]) && m[0] >= 0 && m[0] < MOB && m.slice(1 + FINE.length).every((v, k) => k % 2 || Number.isInteger(v) && v >= 0 && v < LONG.length))) return null;
  const g = createMatch({ ...rules, mode: "match", people: data.u, spots: data.q });
  g.rules.mode = rules.mode;
  WHOLE.forEach((key, i) => { g[key] = data.w[i]; });
  if (!Object.values(PHASE).includes(g.phase) || ![g.last, g.prev, g.hands, g.to].every(i => Number.isInteger(i) && i >= -1 && i < MEN) || !data.p.every(i => Number.isInteger(i) && i >= -1 && i < MEN)) return null;
  BALL.forEach((key, i) => { g.ball[key] = data.b[i] / 100; });
  g.meat = clamp(Math.round(g.meat), 0, MEN); g.prize = clamp(Math.round(g.prize), 0, MEN); g.grudge = clamp(Math.round(g.grudge), 0, MEN); g.side = clamp(Math.round(g.side), -2, 2) || 1; g.dock = clamp(g.dock, -40, 40);
  g.ball.r = clamp(g.ball.r, .1, .6); g.law = clamp(Math.round(g.law), 0, LAWS.length - 1);
  g.mob.forEach(m => { m.on = 0; });
  data.j.forEach(([i, ...from]) => { const m = Object.assign(g.mob[i], nobody()); FINE.forEach((key, k) => { m[key] = from[k] / 100; }); for (let k = FINE.length; k < from.length; k += 2) m[LONG[from[k]]] = from[k + 1]; m.on = 1; if (!GUNS[m.gun]) m.gun = 0; m.kind = clamp(Math.round(m.kind), 0, 9); if (!(m.to >= -1 && m.to < MEN + MOB)) m.to = -1; });
  BUS.forEach((key, i) => { g.bus[key] = data.v[i] / 100; });
  g.men.forEach((m, i) => {
    const from = data.m[i];
    if (!Array.isArray(from)) { m.on = 0; m.card = from; return; }
    FINE.forEach((key, k) => { m[key] = from[k] / 100; });
    COUNTS.forEach((key, k) => { m[key] = from[FINE.length + k]; });
    m.on = 1;
    if (!GUNS[m.gun]) m.gun = 0;
    if (!(m.dance >= 0 && m.dance <= DANCES)) m.dance = 0;
    if (!(m.grip >= 0 && m.grip <= MEN + MOB)) m.grip = 0; if (!(m.cpr >= 0 && m.cpr <= MEN)) m.cpr = 0; m.gone = clamp(m.gone, 0, 4); m.ride = clamp(m.ride, 0, 2);
    m.ball = g.tick - from[size - 1];
  });
  g.pick = data.p.slice(); g.people = data.u.map(value => (value ? 1 : 0)); g.held = data.i.map(value => (valid(value) ? value : IDLE));
  g.stat = data.t.slice();
  Object.keys(g.set).forEach((key, i) => { g.set[key] = data.s[i] / 100; });
  if (!KINDS[g.set.kind] || ![1, 2].includes(g.set.team) || !(g.set.by >= -1 && g.set.by < MEN)) return null;
  Object.keys(g.so).forEach((key, i) => { g.so[key] = data.o[i]; });
  g.rockets = data.k.map(item => item.map(value => value / 100));
  g.events = data.e.slice();
  return g;
}
