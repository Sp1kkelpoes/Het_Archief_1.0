// The rules and physics of football: eleven against eleven. No DOM, clock or Math.random:
// the same state and the same input give the same match, so every browser can work ahead by
// itself and only has to be corrected now and then (see voetbal-net.js).
//
// Metres and seconds. x runs from goal to goal, z across, y up. Men 0-10 are team 1, men
// 11-21 team 2; 0 and 11 keep the goal. Seats are people: 0-3 play for team 1, 4-7 for
// team 2. A person is one footballer for the whole match (g.pick); the others think for
// themselves (voetbal-bots.js). Only a shootout is different: there you take turns.
export const RATE = 60;
const DT = 1 / RATE;
export const PITCH = { x: 50, z: 32, goal: 3.66, bar: 2.44, depth: 2.1, box: 16, boxZ: 19.5, small: 5.5, smallZ: 9.2, spot: 11, ring: 9.15, edgeX: 56, edgeZ: 37 };
export const MAN = { r: .4, h: 1.8 };
export const MEN = 22, SEATS = 8;
export const PHASE = { stop: 0, set: 1, play: 2, goal: 3, half: 4, shot: 5, over: 6 };
export const KINDS = ["kickoff", "throw", "corner", "goalkick", "free", "penalty"];
export const HOLD = 48;                    // ticks for full power
export const FUEL = 540;                   // ticks somebody can sprint
export const ACT = { none: 0, pass: 1, shoot: 2, lob: 3 };
export const HEALTH = 100;
// The secret cupboard (see fire below). clip: shots before a reload (0 needs none); cool, load:
// ticks; far: metres; harm of 100; wide: spread; push: how hard it throws somebody back.
export const GUNS = [null,
  { name: "ak", kind: "ray", clip: 30, cool: 6, load: 126, far: 55, harm: 28, wide: .035, push: 3, kick: .25 },
  { name: "shotgun", kind: "cone", clip: 6, cool: 44, load: 140, far: 17, harm: 125, wide: 0, push: 9, kick: 2.6 },
  { name: "minigun", kind: "ray", clip: 150, cool: 3, load: 200, far: 45, harm: 17, wide: .09, push: 2, kick: .18, heavy: .55 },
  { name: "sniper", kind: "ray", clip: 5, cool: 62, load: 150, far: 105, harm: 250, wide: 0, push: 9, kick: 2, through: true },
  { name: "deagle", kind: "ray", clip: 7, cool: 19, load: 90, far: 48, harm: 55, wide: .015, push: 6, kick: 1 },
  { name: "katana", kind: "blade", clip: 0, cool: 25, load: 0, far: 2.5, harm: 150, wide: 1.15, push: 4, kick: -3.4 },
  { name: "grenade", kind: "throw", clip: 3, cool: 42, load: 110, far: 80, harm: 0, wide: 0, push: 0, kick: 0 },
  { name: "bazooka", kind: "rocket", clip: 1, cool: 20, load: 95, far: 80, harm: 0, wide: 0, push: 0, kick: 4 },
  { name: "knife", kind: "blade", clip: 0, cool: 15, load: 0, far: 1.75, harm: 36, wide: .75, push: 1, kick: -2, stab: true }];
// What somebody can lose: left arm, right arm, left leg, right leg, head.
export const LIMB = [1, 2, 4, 8, 16];
// How many dances there are. Weapon number DANCE in the input means: the aim is a dance.
export const DANCES = 8, DANCE = 10;
export const STAT = ["shots", "target", "passes", "good", "time", "fouls", "corners", "tackles"];
const POST = .06, GRAVITY = 12, SIZE = .2;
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
const BUTTONS = ["pass", "shoot", "lob", "sprint", "tackle", "slide", "fire", "reload"], ROUND = Math.PI * 2, LOW = 2 ** 30, STEEP = 1.3;
export const pack = input => {
  if (input.dance) return 15 | 15 << 5 | DANCE << 18 | input.dance << 22;
  let all = (Math.round(clamp(input.x || 0, -1, 1) * 15) + 15) | (Math.round(clamp(input.z || 0, -1, 1) * 15) + 15) << 5 | (input.gun || 0) << 18;
  BUTTONS.forEach((name, i) => { if (input[name]) all |= 1024 << i; });
  if (!Number.isFinite(input.aim)) return all;
  const turn = ((input.aim % ROUND + ROUND) % ROUND) / ROUND * 254, whole = Math.round(turn);
  all |= 1 + whole << 22;
  return Number.isFinite(input.tilt) ? all + (Math.round((turn - whole + .5) * 15) + 16 * (128 + Math.round(clamp(input.tilt / STEEP, -1, 1) * 127)) + (input.ads ? 4096 : 0)) * LOW : all;
};
export const IDLE = pack({});
export const valid = input => Number.isInteger(input) && input >= 0 && input < 2 ** 43;
// Only what is pressed, without the directions: that has to arrive at once.
export const pressed = input => input >> 10 & 4095;
const unpack = raw => { const input = raw % LOW, more = Math.floor(raw / LOW), fine = more >> 4 & 255; return (input >> 18 & 15) === DANCE ? { ...unpack(input & 0x3ffff), dance: Math.min(DANCES, input >>> 22) } : {
  dance: 0, ads: !!(more & 4096), tilt: fine ? (fine - 128) / 127 * STEEP : null,
  x: ((input & 31) - 15) / 15, z: ((input >> 5 & 31) - 15) / 15, act: input & 2048 ? ACT.shoot : input & 4096 ? ACT.lob : input & 1024 ? ACT.pass : 0, sprint: !!(input & 8192),
  tackle: !!(input & 16384), slide: !!(input & 32768), fire: !!(input & 65536), reload: !!(input & 131072), gun: input >> 18 & 15, aim: input >> 22 ? ((input >> 22) - 1 + (fine ? (more & 15) / 15 - .5 : 0)) / 254 * ROUND : null
}; };

/* State -------------------------------------------------------------------------------- */
const man = () => ({ on: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, hold: 0, act: 0, ready: 0, power: 0, slide: 0, jab: 0, down: 0, rest: 0, fuel: FUEL, call: 0, reel: 0, dance: 0, hp: HEALTH, cut: 0, gun: 0, ammo: 0, cool: 0, load: 0, card: 0, ball: -999, was: IDLE });
// mode: "match", "pens" (only penalties) or "both" (penalties when it ends in a draw).
// people: which of the eight seats is a person, spots: who they are (1-10).
// ref: 0 never whistles for a foul, 1 normal, 2 strict.
export function createMatch({ seed = 1, people = [1, 0, 0, 0, 0, 0, 0, 0], spots = [...SPOTS, ...SPOTS], minutes = 4, mode = "both", offside = true, ref = 1 } = {}) {
  const g = {
    rules: { minutes, mode, offside, ref },
    tick: 0, phase: PHASE.stop, left: 0, clock: Math.round(minutes * 30 * RATE), half: 1, s1: 0, s2: 0,
    rng: seed >>> 0 || 1, last: -1, prev: -1, hands: -1, to: -1, flags: 0, aimed: 0, count: 0, first: 0,
    ball: { x: 0, y: SIZE, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, r: SIZE },
    men: Array.from({ length: MEN }, man),
    people: people.slice(0, SEATS).map(Number), spots: spots.slice(0, SEATS), pick: Array(SEATS).fill(-1), held: Array(SEATS).fill(IDLE),
    set: { kind: 0, team: 1, x: 0, z: 0, by: -1, dir: 1 },
    so: { on: 0, n: 0, a: 0, b: 0, done: 0, aim: 0 },
    stat: Array(STAT.length * 2).fill(0),
    rockets: [],
    events: []
  };
  g.first = chance(g) < .5 ? 1 : 2;
  lineup(g);
  if (mode === "pens") shootout(g); else { halt(g, 0, g.first, 0, 0, 1.6); lineup(g); }
  choose(g);
  return g;
}
export function copy(g) {
  return { ...g, ball: { ...g.ball }, men: g.men.map(m => ({ ...m })), people: g.people.slice(), spots: g.spots.slice(), pick: g.pick.slice(), held: g.held.slice(), set: { ...g.set }, so: { ...g.so }, stat: g.stat.slice(), rockets: g.rockets.map(item => item.slice()), events: g.events.slice() };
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
  if (g.events.length > 12) g.events.shift();
}
const count = (g, team, what, by = 1) => { if (!g.so.on) g.stat[(team - 1) * STAT.length + STAT.indexOf(what)] += by; };
// The direction this team attacks in. In a shootout everybody shoots at the same goal.
export const dirOf = (g, team) => (g.so.on ? (team === g.set.team ? 1 : -1) : (team === 1) === (g.half === 1) ? 1 : -1);
export const seatOf = (g, i) => g.pick.findIndex((who, s) => who === i && g.people[s]);
// Who has the ball at his feet, or -1 when nobody does.
export const owner = g => (g.hands >= 0 ? g.hands : g.last >= 0 && !g.men[g.last].down && Math.hypot(g.men[g.last].x - g.ball.x, g.men[g.last].z - g.ball.z) < 2.2 && g.ball.y < 1.6 ? g.last : -1);
// Minutes as on television.
export const minute = g => (g.half === 1 ? 0 : 45) + Math.min(45, Math.floor((1 - g.clock / (g.rules.minutes * 30 * RATE)) * 45) + 1);

/* Who is who ------------------------------------------------------------------------------ */
function nearest(g, team, x, z, skip = () => false) {
  let best = -1, near = 1e9;
  for (let i = team === 1 ? 1 : 12; i < (team === 1 ? 11 : 22); i += 1) {
    const m = g.men[i], d = Math.hypot(m.x - x, m.z - z) + (m.down ? 6 : 0) + (m.hp > 0 ? 0 : 60);
    if (m.on && d < near && !skip(i)) { near = d; best = i; }
  }
  return best;
}
const taken = (g, except = -1) => i => g.pick.some((who, s) => s !== except && g.people[s] && who === i);
// Everybody keeps the same man. Only somebody who was sent off gets another one.
function choose(g) {
  for (let s = 0; s < SEATS; s += 1) {
    if (!g.people[s]) { g.pick[s] = -1; continue; }
    if (g.so.on && g.pick[s] >= 0 && (g.pick[s] === g.set.by || isKeeper(g.pick[s]))) continue;
    const base = s < 4 ? 0 : 11, want = base + clamp(g.spots[s] || SPOTS[s % 4], 1, 10), earlier = i => g.pick.some((who, k) => k < s && g.people[k] && who === i);
    if (g.men[want].on && !earlier(want)) { g.pick[s] = want; continue; }
    if (g.pick[s] >= 0 && g.men[g.pick[s]].on && !isKeeper(g.pick[s]) && !earlier(g.pick[s])) continue;
    const [px, pz] = PLACES[want - base], dir = dirOf(g, seatTeam(s));
    g.pick[s] = nearest(g, seatTeam(s), px * dir * PITCH.x, pz * PITCH.z, taken(g, s));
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
function calm(m) { Object.assign(m, { vx: 0, vy: 0, vz: 0, y: 0, hold: 0, act: 0, ready: 0, slide: 0, jab: 0, down: 0, rest: 0, call: 0, reel: 0, dance: 0, hp: HEALTH, cut: 0 }); }
function still(g, x, y, z) { Object.assign(g.ball, { x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }); }
// Everybody on their own half.
function lineup(g) {
  g.men.forEach((m, i) => {
    const [x, z] = PLACES[i % 11], dir = dirOf(g, teamOf(i));
    calm(m);
    m.x = isKeeper(i) ? -dir * (PITCH.x - 1) : dir * Math.min(-1.2, (x - .34) * PITCH.x * .8); m.fuel = FUEL; m.z = z * PITCH.z * .85; m.a = dir > 0 ? 0 : Math.PI;
    if (teamOf(i) !== g.set.team && Math.hypot(m.x, m.z) < PITCH.ring) m.x = -dir * PITCH.ring;
  });
}
function ready(g) {
  const { set } = g, kind = KINDS[set.kind], r = g.ball.r;
  g.rockets = [];
  if (kind === "kickoff") lineup(g);
  const dir = set.dir, base = set.team === 1 ? 0 : 11, foe = 11 - base;
  if (kind === "goalkick") set.by = base;
  else if (kind === "penalty") {
    const n = g.so.on ? g.so.n >> 1 : g.s1 + g.s2, s = turns(g, set.team, n), list = [9, 10, 8, 7, 5, 6, 4, 1, 3, 2].map(i => i + base).filter(i => g.men[i].on);
    // During the match a person takes it as himself. In a shootout you also keep the goal.
    set.by = g.so.on ? list[(g.so.n >> 1) % list.length] : s >= 0 ? g.pick[s] : list[0];
    if (g.so.on) {
      if (s >= 0) g.pick[s] = set.by;
      const saver = turns(g, 3 - set.team, n);
      if (saver >= 0) g.pick[saver] = foe;
    }
    g.men.forEach((m, i) => {
      if (i === set.by || i === foe) return;
      if (g.so.on) { calm(m); m.x = -4 - (i % 11 % 3) * 1.6; m.z = (teamOf(i) === 1 ? -1 : 1) * (3 + (i % 11) * .9); } else if (m.x * dir > PITCH.x - PITCH.box - 1 && Math.abs(m.z) < PITCH.boxZ + 1) { calm(m); m.x = dir * (PITCH.x - PITCH.box - 1.4 - (i % 3)); }
    });
    if (g.so.on) { calm(g.men[base]); g.men[base].x = PITCH.x - 2; g.men[base].z = 12; }
    calm(g.men[foe]);
    Object.assign(g.men[foe], { x: dir * (PITCH.x - .3), z: 0, a: dir > 0 ? Math.PI : 0 });
  } else {
    set.by = nearest(g, set.team, set.x, set.z);
    // A person who is around takes it, and always when it is close enough to score.
    const near = kind === "free" && set.x * dir > PITCH.x - 32 ? 40 : 14;
    g.pick.forEach((i, s) => { if (g.people[s] && seatTeam(s) === set.team && kind !== "corner" && kind !== "kickoff" && Math.hypot(g.men[i].x - set.x, g.men[i].z - set.z) < near) set.by = i; });
  }
  if (set.by < 0) set.by = base;
  still(g, set.x, kind === "throw" ? 2.05 : r, set.z);
  const m = g.men[set.by];
  calm(m);
  // Stand behind the ball, looking at the other goal; a thrower looks into the field.
  const look = kind === "throw" || kind === "corner" ? Math.atan2(-set.z, dir * PITCH.x * (kind === "corner" ? .72 : .3) - set.x) : dir > 0 ? 0 : Math.PI;
  const back = kind === "throw" ? .1 : kind === "penalty" ? 2.4 : .75 + r;
  m.a = look; m.x = set.x - Math.cos(look) * back; m.z = set.z - Math.sin(look) * back;
  // The others keep their distance.
  const far = kind === "throw" ? 2.5 : PITCH.ring;
  g.men.forEach((o, i) => {
    if (teamOf(i) === set.team || !o.on || isKeeper(i)) return;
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
const many = (g, team) => g.men.reduce((n, m, i) => n + (m.on && teamOf(i) === team), 0);
// value 1: yellow, 2: a second yellow, 3: straight red.
function book(g, i, straight) {
  const m = g.men[i], enough = many(g, teamOf(i)) > 7;
  if (isKeeper(i) || !m.on) return;
  if ((straight || m.card) && enough) {
    happen(g, "red", i, straight ? 3 : 2);
    m.card = 2; m.on = 0;
    choose(g);
  } else if (!m.card) { m.card = 1; happen(g, "yellow", i, 1); }
}
function foul(g, i, k) {
  const a = g.men[i], b = g.men[k], { ref } = g.rules;
  // First the ball: nothing wrong.
  if (g.phase !== PHASE.play || !ref || g.tick - a.ball < 24) return;
  const team = teamOf(k), dir = dirOf(g, team), depth = b.x * dir;
  const box = depth > PITCH.x - PITCH.box && Math.abs(b.z) < PITCH.boxZ;
  // From behind is worse, and so is stopping somebody who was through.
  const behind = Math.cos(turnTo(b.a, Math.atan2(a.vz, a.vx))) > .55, through = g.last === k && depth > 18
    && !g.men.some((m, n) => m.on && teamOf(n) !== team && n !== i && !isKeeper(n) && m.x * dir > depth);
  const dice = chance(g), hard = (ref === 1 ? .2 : .42) + (behind ? .22 : 0) - (a.slide ? 0 : .14);
  happen(g, "foul", i, k);
  count(g, teamOf(i), "fouls");
  if (through && dice < .6) book(g, i, true);
  else if (behind && a.slide && dice < (ref === 1 ? .04 : .12)) book(g, i, true);
  else if (dice < hard) book(g, i, false);
  if (box) { happen(g, "penalty", k, team); halt(g, 5, team, dir * (PITCH.x - PITCH.spot), 0, 3); } else halt(g, 4, team, clamp(b.x, 1 - PITCH.x, PITCH.x - 1), clamp(b.z, .5 - PITCH.z, PITCH.z - .5), 2.4);
}
function knock(g, i, dx, dz, up, ticks, by) {
  const m = g.men[i];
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
  const a = g.men[i], b = g.men[k], weight = m => (m.jab > 0 ? 3.4 : 0), into = a.vx * nx + a.vz * nz + weight(a), back = -(b.vx * nx + b.vz * nz) + weight(b), force = speed + weight(a) + weight(b);
  const first = into >= back, win = first ? i : k, lose = first ? k : i, sign = first ? 1 : -1, m = g.men[lose], w = g.men[win], foes = teamOf(i) !== teamOf(k);
  if (foes && force > (w.jab ? 9.4 : 12)) {
    knock(g, lose, nx * sign * force * .42, nz * sign * force * .42, 1 + force * .14, Math.round(38 + force * 2.4), win);
    w.reel = Math.max(w.reel, 14); w.vx *= .55; w.vz *= .55;
    if (w.jab && g.hands < 0) foul(g, win, lose);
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
function post(g, x, y, z, upright) {
  // An upright runs along y, the bar along z.
  const { ball } = g, dx = ball.x - x, d2 = upright ? ball.z - z : ball.y - y, d = Math.hypot(dx, d2), reach = ball.r + POST;
  if (d >= reach || d < 1e-6) return;
  const nx = dx / d, n2 = d2 / d;
  ball.x += nx * (reach - d);
  if (upright) ball.z += n2 * (reach - d); else ball.y += n2 * (reach - d);
  if (strike(g, nx, upright ? 0 : n2, upright ? n2 : 0, .72) > 6) happen(g, "post");
}
const goalTeam = (g, end) => (dirOf(g, 1) === end ? 2 : 1);      // who defends the goal at this end
function roll(g) {
  const { ball } = g, speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  const drag = .0052, parts = clamp(Math.ceil(speed * DT / .1), 1, 7), dt = DT / parts, curl = .011;
  // Drag, and the sideways force of a spinning ball.
  ball.vx += (-drag * speed * ball.vx + curl * (ball.wy * ball.vz - ball.wz * ball.vy)) * DT;
  ball.vy += (-GRAVITY - drag * speed * ball.vy + curl * (ball.wz * ball.vx - ball.wx * ball.vz)) * DT;
  ball.vz += (-drag * speed * ball.vz + curl * (ball.wx * ball.vy - ball.wy * ball.vx)) * DT;
  ball.wx *= .996; ball.wy *= .992; ball.wz *= .996;
  for (let k = 0; k < parts; k += 1) {
    const before = Math.abs(ball.x);
    ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
    if (ball.y < ball.r) {
      ball.y = ball.r;
      const hit = -ball.vy;
      if (hit > 0) {
        const bounce = .56;
        ball.vy = hit > 1.3 ? hit * bounce : 0;
        grip(ball, .5 * (1 + bounce) * (hit > 1.3 ? hit : GRAVITY * dt));
        if (hit > 4) happen(g, "bounce", -1, Math.round(hit));
      }
      const flat = Math.hypot(ball.vx, ball.vz), slow = Math.max(0, flat - 2.2 * dt) / (flat || 1);
      ball.vx *= slow; ball.vz *= slow;
    }
    const end = ball.x < 0 ? -1 : 1, wide = PITCH.goal, depth = ball.x * end;
    if (depth > PITCH.x + ball.r * .5 && before < PITCH.x + PITCH.depth && Math.abs(ball.z) < wide + .3 && ball.y < PITCH.bar + .3 && (g.phase !== PHASE.stop || g.so.on)) {
      // Behind the line: the net takes the speed out of it.
      if (Math.abs(ball.z) > wide - ball.r) { const n = ball.z < 0 ? 1 : -1; ball.z = -n * Math.max(0, wide - ball.r); strike(g, 0, 0, n, .1); }
      if (ball.y > PITCH.bar - ball.r) { ball.y = Math.max(ball.r, PITCH.bar - ball.r); strike(g, 0, -1, 0, .1); }
      if (depth > PITCH.x + PITCH.depth - ball.r * .6) { ball.x = end * (PITCH.x + PITCH.depth - ball.r * .6); if (strike(g, -end, 0, 0, .1)) { ball.vy *= .6; ball.vz *= .5; } }
    } else if (Math.abs(depth - PITCH.x) < ball.r + POST) {
      post(g, end * PITCH.x, 0, -wide, true); post(g, end * PITCH.x, 0, wide, true);
      if (Math.abs(ball.z) < wide) post(g, end * PITCH.x, PITCH.bar, 0, false);
    }
    // The boards around the field.
    if (Math.abs(ball.x) > PITCH.edgeX - ball.r) { const n = ball.x < 0 ? 1 : -1; ball.x = -n * (PITCH.edgeX - ball.r); strike(g, n, 0, 0, .5); }
    if (Math.abs(ball.z) > PITCH.edgeZ - ball.r) { const n = ball.z < 0 ? 1 : -1; ball.z = -n * (PITCH.edgeZ - ball.r); strike(g, 0, 0, n, .5); }
    if (g.phase === PHASE.stop) continue;
    for (let i = 0; i < MEN; i += 1) { const m = g.men[i]; if (m.on && Math.abs(m.x - ball.x) < 3 && Math.abs(m.z - ball.z) < 3) bump(g, i); }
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
}

/* People ------------------------------------------------------------------------------------------ */
// The mate a pass is meant for: roughly in that direction, about that far, and free.
export function mate(g, i, angle, cone, want, far) {
  const { ball } = g, team = teamOf(i), base = team === 1 ? 0 : 11, foes = 11 - base;
  let best = -1, most = -1e9;
  for (let k = base; k < base + 11; k += 1) {
    const m = g.men[k], dx = m.x + m.vx * .4 - ball.x, dz = m.z + m.vz * .4 - ball.z, d = Math.hypot(dx, dz);
    if (k === i || !m.on || m.down || d < 2.5 || d > far) continue;
    const off = Math.abs(turnTo(angle, Math.atan2(dz, dx)));
    if (off > cone) continue;
    let free = 6;
    for (let f = foes; f < foes + 11; f += 1) { const o = g.men[f]; if (o.on) free = Math.min(free, Math.hypot(o.x - m.x, o.z - m.z)); }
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
  for (let k = base + 1; k < base + 11; k += 1) if (k !== i && g.men[k].on && g.men[k].x * dir > limit + .35) g.flags |= 1 << k;
}
// How far this team may stand: the second last opponent, the ball, or the halfway line.
export function line(g, team) {
  const dir = dirOf(g, team), base = team === 1 ? 11 : 0;
  let a = -99, b = -99;
  for (let k = base; k < base + 11; k += 1) if (g.men[k].on) { const x = g.men[k].x * dir; if (x > a) { b = a; a = x; } else if (x > b) b = x; }
  return Math.max(0, b, g.ball.x * dir);
}
function send(g, i, angle, lift, speed) {
  const { ball } = g, m = g.men[i], flat = Math.cos(lift) * speed;
  // Turn away with it first, or it hits your own legs.
  if (g.phase === PHASE.play && ball.y < 1.2 && !isKeeper(i) && Math.cos(turnTo(angle, Math.atan2(ball.z - m.z, ball.x - m.x))) < .8) { ball.x = m.x + Math.cos(angle) * .64; ball.z = m.z + Math.sin(angle) * .64; }
  m.a = angle;
  ball.vx = Math.cos(angle) * flat; ball.vz = Math.sin(angle) * flat; ball.vy = Math.sin(lift) * speed;
  // A ball along the ground rolls from the start.
  const spin = lift < .1 ? 1 / ball.r : 0;
  ball.wx = ball.vz * spin; ball.wz = -ball.vx * spin; ball.wy = 0;
  touch(g, i);
}
// How to throw or lob something so that it comes down there.
function lob(g, i, x, z, steep, off = 0) {
  const { ball } = g, d = Math.hypot(x - ball.x, z - ball.z), speed = Math.sqrt(d * GRAVITY / Math.sin(2 * steep)) * (1 + d * .0032);
  send(g, i, Math.atan2(z - ball.z, x - ball.x) + off, steep, Math.min(33, speed * (1 + off * .6)));
}
// A pass along the ground that arrives with some speed left.
export const passSpeed = d => Math.min(24, Math.sqrt(72 + 4.6 * d) * (1 + d * .003));
// How wild a kick gets: from an odd angle, under pressure, at full speed.
function nerves(g, i, angle) {
  const m = g.men[i], foes = teamOf(i) === 1 ? 11 : 0;
  let close = 9;
  for (let f = foes; f < foes + 11; f += 1) if (g.men[f].on) close = Math.min(close, Math.hypot(g.men[f].x - m.x, g.men[f].z - m.z));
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
  if (kind === "throw") {
    const want = 8 + power * 18, to = mate(g, i, angle, 1.5, want, 27), m2 = g.men[to];
    ball.y = 2.05;
    if (m2) lob(g, i, m2.x + m2.vx * .5, m2.z + m2.vz * .5, .5); else send(g, i, angle, .4, 11);
    meant(g, i, to);
    happen(g, "thrown", i);
    return;
  }
  const range = Math.hypot(dir * PITCH.x - ball.x, ball.z), at = Math.atan2(-ball.z, dir * (PITCH.x + 1) - ball.x);
  if (act === ACT.shoot && kind !== "goalkick" && kind !== "corner") {
    // Where a pointed shot would cross the goal line. Far beside the goal means: not at the goal.
    const cross = points && Math.cos(turnTo(angle, dir > 0 ? 0 : Math.PI)) > .1 ? ball.z + Math.tan(angle) * (dir * PITCH.x - ball.x) : points ? 99 : 0;
    const goal = range < 40 && (points ? Math.abs(cross) < PITCH.goal + 3 + range * .06 : Math.abs(turnTo(angle, at)) < 1.35), speed = (high ? .66 : 1) * (18 + 13.5 * power), wild = nerves(g, i, at) * (1 + Math.max(0, power - .8) * 2.5);
    if (goal) {
      const wide = PITCH.goal - (human ? .85 : .55), aim = clamp(points ? cross : steer > .25 ? input.z * wide * 1.25 : 0, -wide, wide), target = Math.atan2(aim - ball.z, dir * (PITCH.x + .3) - ball.x), off = turnTo(angle, target);
      angle += off - (human ? clamp(off * .06, -.03, .03) : 0);
    }
    // Full power goes high. Too far away and it drops short, too close and it goes over.
    const time = Math.min(range, 40) / speed, height = .35 + power * power * 1.75, up = (height - ball.y + .5 * GRAVITY * time * time) / time;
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
    const want = 16 + power * 32;
    let to = -1;
    if (crossing || kind === "corner") {
      let most = -1e9;
      for (let k = team === 1 ? 1 : 12, end = k + 10; k < end; k += 1) {
        const o = g.men[k], deep = o.x * dir;
        if (k === i || !o.on || o.down || deep < PITCH.x - 19 || Math.abs(o.z) > 13) continue;
        const worth = deep * .3 - Math.abs(o.z) * .4 + (steer > .25 || points ? -Math.abs(turnTo(angle, Math.atan2(o.z - ball.z, o.x - ball.x))) * 9 : 0);
        if (worth > most) { most = worth; to = k; }
      }
    }
    if (to < 0) to = mate(g, i, angle, .62, want, 58);
    const m2 = g.men[to];
    if (m2) {
      const d = Math.hypot(m2.x - ball.x, m2.z - ball.z), t = d / 15, x = m2.x + m2.vx * t * .8 + (kind || crossing ? 0 : dir * 2.5), z = m2.z + m2.vz * t * .8;
      lob(g, i, clamp(x, 2 - PITCH.x, PITCH.x - 2), clamp(z, 1 - PITCH.z, PITCH.z - 1), crossing || kind === "corner" ? .5 : .6, spread(g) * wild * 1.6);
    } else send(g, i, angle + spread(g) * wild, .55, 12 + 14 * power);
    meant(g, i, to);
    happen(g, crossing || kind === "corner" ? "cross" : "lob", i, Math.round(power * 100));
    return;
  }
  // Along the ground. A longer press looks for somebody further away.
  const to = mate(g, i, angle, .8, 10 + power * 34, 46), m2 = g.men[to];
  if (m2) {
    let x = m2.x, z = m2.z, d = 0;
    for (let k = 0; k < 3; k += 1) { d = Math.hypot(x - ball.x, z - ball.z); const t = d / (passSpeed(d) * .82); x = m2.x + m2.vx * t * .92; z = m2.z + m2.vz * t * .92; }
    send(g, i, Math.atan2(clamp(z, 1 - PITCH.z, PITCH.z - 1) - ball.z, clamp(x, 1 - PITCH.x, PITCH.x - 1) - ball.x) + spread(g) * wild, .02, passSpeed(d) * (high ? .75 : 1) * (1 + spread(g) * wild));
  } else send(g, i, angle + spread(g) * wild, .02, 11 + power * 11);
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
  Object.assign(ball, { vx: dir * speed, vz: z / time * 1.02, vy: (height - ball.y + .5 * GRAVITY * time * time) / time, wx: 0, wy: 0, wz: 0 });
  touch(g, i);
  happen(g, power > .8 ? "blast" : "shot", i, Math.round(power * 100));
  // The keeper goes at the same moment: where its person is pointing, or on a hunch.
  const s = seatOf(g, keeper), m = g.men[keeper], held = s >= 0 ? unpack(g.held[s]).z : 0;
  const side = s >= 0 ? (Math.abs(held) > .3 ? Math.sign(held) : 0) : chance(g) < .3 ? 0 : (chance(g) < .5 ? Math.sign(z) || 1 : chance(g) < .5 ? 1 : -1);
  if (side) { m.vz = side * (4.4 + chance(g) * 2.8); m.vy = 1.4 + chance(g) * 2.4; m.y = .01; m.slide = 34; m.rest = 60; happen(g, "dive", keeper); }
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
  m.vy -= GRAVITY * DT; m.y += m.vy * DT;
  if (m.y <= 0) { m.y = 0; m.vy = 0; }
}
function walk(g, i, raw) {
  const m = g.men[i], { ball } = g, team = teamOf(i), was = unpack(m.was), input = unpack(raw), mine = taking(g, i);
  m.was = raw;
  if (m.rest > 0) m.rest -= 1;
  if (m.ready > 0) m.ready -= 1;
  if (m.call > 0) m.call -= 1;
  if (m.reel > 0) m.reel -= 1;
  heal(g, m);
  arm(m, seatOf(g, i) >= 0 ? input.gun : 0, input.reload && !was.reload);
  fall(g, m);
  let steer = Math.hypot(input.x, input.z);
  if (steer > 1) { input.x /= steer; input.z /= steer; steer = 1; }
  // You dance until you do something else, or until somebody does something to you.
  m.dance = input.dance && steer < .2 && !input.act && !mine && !m.down && !m.slide && !m.jab && !m.reel ? input.dance : 0;
  if (mine) {
    // Taking a free kick: you turn on the spot.
    m.vx = m.vz = 0;
    if (KINDS[g.set.kind] !== "penalty" && input.aim !== null) m.a += clamp(turnTo(m.a, input.aim), -.16, .16);
    else if (steer > .15 && KINDS[g.set.kind] !== "penalty") m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.12, .12);
    if (input.act) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; shoot(g, i, input); }
    return;
  }
  const near = Math.hypot(ball.x - m.x, ball.z - m.z), sprint = input.sprint && steer > .5 && m.fuel > 0 && !m.hold;
  m.fuel = sprint ? m.fuel - 1 : Math.min(FUEL, m.fuel + (steer > .3 ? .5 : 1));
  // Out of breath: walk for a moment before you can sprint again.
  if (sprint && m.fuel <= 1) m.fuel = -90;
  if (m.down > 0) { if (m.y === 0) { m.down -= 1; slow(m, 11); if (!m.down && m.hp <= 0) { m.hp = HEALTH; m.cut = 0; } } } else if (m.slide > 0) { m.slide -= 1; slow(m, 9); } else if (m.jab > 0) { m.jab -= 1; slow(m, 5); if (m.jab === 9) poke(g, i); } else {
    const own = g.last === i && near < 1.7, top = (sprint ? 8.1 : 5.9) * (m.hold ? .78 : own ? .97 : 1) * (m.rest > 20 ? .7 : 1) * (m.reel ? .6 : 1) * (m.gun ? (GUNS[m.gun].heavy || .92) * (input.ads ? .6 : 1) : 1);
    // Turning at full speed takes room.
    const grab = (m.reel ? 11 : Math.hypot(m.vx, m.vz) > 6.4 ? 19 : 27) * DT, dx = input.x * top - m.vx, dz = input.z * top - m.vz, d = Math.hypot(dx, dz);
    if (d > grab) { m.vx += dx / d * grab; m.vz += dz / d * grab; } else { m.vx += dx; m.vz += dz; }
    if (input.aim !== null && (m.gun || m.hold)) m.a += clamp(turnTo(m.a, input.aim), -.3, .3);
    else if (steer > .15) m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.2, .2);
    else if (near > 2) m.a += clamp(turnTo(m.a, Math.atan2(ball.z - m.z, ball.x - m.x)), -.07, .07);
    if (g.phase === PHASE.play) buttons(g, i, input, was, near, steer); else windup(g, i, input);
    if (m.gun && input.fire && [PHASE.play, PHASE.stop, PHASE.goal, PHASE.half].includes(g.phase) && !g.so.on) fire(g, i, input);
  }
  if (!m.down && g.phase === PHASE.play) handle(g, i, input, sprint);
  move(m);
  // Nobody comes near a free kick.
  if (g.phase === PHASE.set && team !== g.set.team) {
    const d = Math.hypot(m.x - g.set.x, m.z - g.set.z) || .01, far = KINDS[g.set.kind] === "throw" ? 2.5 : PITCH.ring;
    if (d < far) { m.x = g.set.x + (m.x - g.set.x) / d * far; m.z = g.set.z + (m.z - g.set.z) / d * far; }
  }
}
// Kicking works everywhere, but only the ball notices.
function swing(g, i, near) { if (near > 1.4 || g.phase !== PHASE.play || g.ball.y > 1.6) happen(g, "swing", i); }
function windup(g, i, input) {
  const m = g.men[i];
  m.ready = 0;
  if (seatOf(g, i) < 0) { m.hold = 0; return; }
  if (input.act && input.act !== ACT.pass) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.hold = 0; swing(g, i, 9); }
}
// The same buttons do different things with and without the ball.
function buttons(g, i, input, was, near, steer) {
  const m = g.men[i], { ball } = g, team = teamOf(i), holder = owner(g), first = input.act && input.act !== was.act, ahead = Math.atan2(ball.z - m.z, ball.x - m.x);
  if ((input.slide && !was.slide || input.tackle && !was.tackle && holder !== i) && !m.rest) {
    // At the ball when it is close by, otherwise where you are going.
    const way = steer > .25 ? Math.atan2(input.z, input.x) : m.a, angle = near < (input.slide ? 4 : 3) && holder !== i && (steer <= .25 || Math.abs(turnTo(way, ahead)) < .7) ? Math.atan2(ball.z + ball.vz * .1 - m.z, ball.x + ball.vx * .1 - m.x) : way;
    m.a = angle; m.hold = m.ready = 0;
    if (input.slide) {
      // The faster you come in, the further you go.
      const speed = clamp(Math.hypot(m.vx, m.vz) + 3, 8.6, 11);
      m.vx = Math.cos(angle) * speed; m.vz = Math.sin(angle) * speed; m.slide = 30; m.rest = 80;
      happen(g, "slide", i);
    } else {
      const speed = Math.min(9.6, Math.max(0, m.vx * Math.cos(angle) + m.vz * Math.sin(angle)) + 3);
      m.vx = Math.cos(angle) * speed; m.vz = Math.sin(angle) * speed; m.jab = 18; m.rest = 48;
      happen(g, "jab", i);
    }
    return;
  }
  const person = seatOf(g, i) >= 0;
  // The other side has it: there is nothing to kick. People may always try.
  if (holder >= 0 && holder !== i && teamOf(holder) !== team && !m.ready && !person) { m.hold = 0; return; }
  // Ask for it. The one who has the ball hears you.
  if (first && input.act === ACT.pass && holder >= 0 && holder !== i && teamOf(holder) === team) { m.call = 100; if (seatOf(g, i) >= 0) happen(g, "call", i); }
  if (input.act) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; m.ready = holder >= 0 && holder !== i && !(person && m.act !== ACT.pass) ? 0 : 20; if (person && m.act !== ACT.pass) swing(g, i, near); }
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
  if (m.ready && d < 1.45 && ball.y < m.y + 2.4) { shoot(g, i, input); return; }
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
  foul(g, i, k);
}
function meet(g) {
  for (let i = 0; i < MEN; i += 1) {
    const a = g.men[i];
    if (!a.on) continue;
    for (let k = i + 1; k < MEN; k += 1) {
      const b = g.men[k], dx = b.x - a.x, dz = b.z - a.z;
      if (!b.on || dx > 1.3 || dx < -1.3 || dz > 1.3 || dz < -1.3 || Math.abs(a.y - b.y) > 1.4) continue;
      const d = Math.hypot(dx, dz) || .01, nx = dx / d, nz = dz / d;
      if (teamOf(i) !== teamOf(k) && d < 1.15 && g.phase === PHASE.play) {
        if (a.slide > 6 && !b.slide && !b.down && !isKeeper(k) && !isKeeper(i)) { sweep(g, i, k); continue; }
        if (b.slide > 6 && !a.slide && !a.down && !isKeeper(i) && !isKeeper(k)) { sweep(g, k, i); continue; }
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
function heal(g, m) { if (!m.cut && m.hp > 0 && m.hp < HEALTH && g.tick % 9 === 0) m.hp += 1; }
function arm(m, gun, reload) {
  if (m.cool > 0) m.cool -= 1;
  if (!GUNS[gun]) { m.gun = m.ammo = m.load = 0; return; }
  // A fresh one is loaded, but it takes a moment to get it out.
  if (m.gun !== gun) { m.gun = gun; m.ammo = GUNS[gun].clip; m.load = 0; m.cool = 22; return; }
  if (m.load > 0) { m.load -= 1; if (!m.load) m.ammo = GUNS[gun].clip; } else if (GUNS[gun].clip && (!m.ammo || (reload && m.ammo < GUNS[gun].clip))) m.load = GUNS[gun].load;
}
// Off it goes: one of these, unless it was gone already. Most hits take nothing.
function lose(g, k, limbs, luck) {
  const m = g.men[k], left = limbs.filter(limb => !(m.cut & limb));
  if (!left.length || chance(g) > luck) return;
  m.cut |= left[Math.floor(chance(g) * left.length)];
}
// Whoever has nothing left lies there for a while: people shorter than the others.
// luck: how likely it is that something comes off.
function hurt(g, k, by, damage, dx, dz, up, luck = .45, limbs = LIMB) {
  const m = g.men[k];
  if (m.hp <= 0) { m.vx += dx * .5; m.vz += dz * .5; m.vy = Math.max(m.vy, up * .6); m.y = Math.max(m.y, .02); lose(g, k, LIMB, luck * .8); return; }
  m.hp = Math.max(0, m.hp - Math.round(damage));
  if (m.hp) {
    // With one arm you can still play football.
    if (m.hp < 50) lose(g, k, [1], luck * .7);
    if (up > 3) knock(g, k, dx, dz, up, 70, by); else { m.vx += dx * .5; m.vz += dz * .5; m.reel = Math.max(m.reel, 16); }
    return;
  }
  // A bullet does not throw anybody metres away: you drop where you stand. An explosion does.
  const far = up > 3 ? 1.6 : .3; knock(g, k, dx * far, dz * far, up > 3 ? up : .9, seatOf(g, k) >= 0 ? 270 : 600, by);
  lose(g, k, limbs, luck);
  if (luck > .8) { lose(g, k, LIMB, .7); lose(g, k, LIMB, .5); }
  happen(g, "dead", k, by);
}
function push(g, i, vx, vy, vz) {
  const { ball } = g;
  if (g.hands >= 0) return;
  g.flags = 0; g.to = -1;
  ball.vx += vx; ball.vy += vy; ball.vz += vz;
  if (g.phase === PHASE.play) touch(g, i);
}
function fire(g, i, input) {
  const m = g.men[i], gun = GUNS[m.gun], { ball } = g, { kind } = gun;
  if (m.cool || m.load || (gun.clip && !m.ammo)) return;
  m.cool = gun.cool; if (gun.clip) m.ammo -= 1;
  const mid = input.aim ?? m.a, moving = (Math.hypot(m.vx, m.vz) > 6 ? 1.7 : 1) * (input.ads ? .28 : 1), angle = mid + (gun.wide && kind === "ray" ? spread(g) * gun.wide * moving : 0), cx = Math.cos(angle), cz = Math.sin(angle), tilt = input.tilt === null ? null : input.tilt + (gun.wide && kind === "ray" ? spread(g) * gun.wide * moving * .6 : 0), flat = Math.cos(tilt || 0), steep = Math.sin(tilt || 0);
  m.a = mid; m.vx -= cx * gun.kick; m.vz -= cz * gun.kick;
  let reach = gun.far;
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
    const hits = g.men.map((o, k) => (k !== i && o.on && (!o.down || o.y > .15 || kind === "blade" || tilt !== null) ? [seen(o, o.down ? .72 : .46, -.2, o.down ? .7 : TALL), k] : [0, k])).filter(([at]) => at).sort((a, b) => a[0] - b[0]);
    const at = g.hands < 0 && ball.y < 2.4 ? seen(ball, .42, -.35, .35) : 0;
    // Where it goes in counts: the head is worst, a leg is not so bad. And that is what may come off.
    const place = (far, o) => { const high = tilt === null || kind === "blade" || o.down ? -1 : level(far) - o.y; return high < 0 ? null : high > 1.74 ? [2.2, [16], .75] : high > 1.12 ? [1, [1, 2], .5] : [.7, [4, 8], .5]; };
    const hit = ([far, k], left = 1, up = 1, luck = .45, limbs = LIMB) => { const [worse, those, chances] = place(far, g.men[k]) || [1, limbs, luck]; hurt(g, k, i, gun.harm * left * worse, cx * gun.push * left, cz * gun.push * left, up, Math.max(luck, cone || luck >= .45 ? chances : 0), those); };
    if (kind === "blade") {
      if (gun.stab) {
        // In, and he hangs on it for a moment: he folds up and staggers along with you.
        const [near] = hits, o = near && g.men[near[1]];
        if (o) { hit(near, 1, o.down ? 1.8 : 1, 0); o.vx += (m.vx - o.vx) * .6; o.vz += (m.vz - o.vz) * .6; if (!o.down) o.reel = Math.max(o.reel, 50); }
      } else hits.forEach(one => hit(one, 1, 1.6, 1));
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
  happen(g, "gun", i, (tilt === null ? 0 : 128 + Math.round(clamp(tilt / STEEP, -1, 1) * 127)) * 1e8 + m.gun * 1e7 + Math.round((angle % ROUND + ROUND) % ROUND * 100) * 1e4 + Math.round(reach * 10));
}
// What a "gun" event says.
export const shotOf = value => { const steep = Math.floor(value / 1e8), rest = value % 1e8; return { gun: Math.floor(rest / 1e7), angle: Math.floor(rest % 1e7 / 1e4) / 100, far: rest % 1e4 / 10, tilt: steep ? (steep - 128) / 127 * STEEP : 0 }; };
// Rockets go straight on, grenades bounce and wait.
function fly(g) {
  if (g.rockets.length) g.rockets = g.rockets.filter(rocket => {
    const [x, y, z, vx, vy, vz, by, age, bounces] = rocket, nx = x + vx * DT, nz = z + vz * DT;
    rocket[0] = nx; rocket[2] = nz; rocket[7] = age + 1;
    const near = (o, r) => Math.hypot(o.x - nx, o.z - nz) < r, inside = Math.abs(nx) < PITCH.edgeX - .3 && Math.abs(nz) < PITCH.edgeZ - .3;
    if (bounces) {
      rocket[4] -= GRAVITY * DT; rocket[1] = y + rocket[4] * DT;
      if (rocket[1] < .1) { rocket[1] = .1; rocket[4] = rocket[4] < -1 ? -rocket[4] * .45 : 0; rocket[3] *= .7; rocket[5] *= .7; }
      if (!inside) { rocket[3] *= -.4; rocket[5] *= -.4; rocket[0] = clamp(nx, .4 - PITCH.edgeX, PITCH.edgeX - .4); rocket[2] = clamp(nz, .4 - PITCH.edgeZ, PITCH.edgeZ - .4); }
      if (age < 105) return true;
    } else {
      rocket[1] = y + vy * DT; const high = rocket[1];
      if (inside && age < 170 && high > .12 && !(g.hands < 0 && near(g.ball, .8) && Math.abs(g.ball.y - high) < .9) && !g.men.some((o, k) => k !== by && o.on && near(o, .8) && high < o.y + (o.down ? .8 : TALL + .2))) return true;
    }
    happen(g, "boom", by, Math.round((nx + 60) * 10) * 1e4 + Math.round((nz + 60) * 10));
    g.men.forEach((o, k) => { const d = Math.hypot(o.x - nx, o.z - nz) || .1, left = 1 - d / 7.5; if (o.on && left > 0) hurt(g, k, by, 170 * left, (o.x - nx) / d * 13 * left, (o.z - nz) / d * 13 * left, 3.2 + 6 * left, left > .35 ? 1 : .4); });
    const d = Math.hypot(g.ball.x - nx, g.ball.z - nz) || .1, left = 1 - d / 9;
    if (left > 0) push(g, by, (g.ball.x - nx + vx * .02) / d * 24 * left, 9 * left, (g.ball.z - nz + vz * .02) / d * 24 * left);
    return false;
  });
}
// Who the goalkeeper gives it to: somebody nobody is standing next to.
function outlet(g, i, dir) {
  const { ball } = g, base = i, foes = 11 - i;
  let best = -1, most = -1e9;
  for (let k = base + 1; k < base + 11; k += 1) {
    const m = g.men[k];
    if (!m.on || m.down) continue;
    let free = 14;
    for (let f = foes; f < foes + 11; f += 1) { const o = g.men[f]; if (o.on) free = Math.min(free, Math.hypot(o.x - m.x, o.z - m.z)); }
    const d = Math.hypot(m.x - ball.x, m.z - ball.z), worth = free * 1.3 - d * .12 + m.x * dir * .04 + (m.call ? 5 : 0) + chance(g) * 3 - (free < 5 && d < 30 ? 9 : 0);
    if (worth > most) { most = worth; best = k; }
  }
  return best;
}
// The goalkeepers think for themselves; only in a shootout a person does it.
function keep(g, i) {
  const m = g.men[i], { ball } = g, team = teamOf(i), dir = dirOf(g, team), wide = PITCH.goal, home = -dir * (PITCH.x - .8);
  if (m.rest > 0) m.rest -= 1;
  heal(g, m);
  fall(g, m);
  if (taking(g, i)) { m.vx = m.vz = 0; return; }
  if (m.slide > 0) { m.slide -= 1; slow(m, 7); if (!m.slide) m.down = 26; move(m); return; }
  if (m.down > 0) { if (!m.y) { m.down -= 1; slow(m, 20); if (!m.down && m.hp <= 0) { m.hp = HEALTH; m.cut = 0; } } move(m); return; }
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

/* The shootout ------------------------------------------------------------------------------------------ */
function shootout(g) {
  g.so.on = 1; g.so.n = 0; g.so.a = g.so.b = 0;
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
    if (g.half === 1) { g.half = 2; g.clock = Math.round(g.rules.minutes * 30 * RATE); halt(g, 0, 3 - g.first, 0, 0, .1); } else shootout(g);
  } else if (g.phase === PHASE.set && --g.left <= 0) {
    // Nobody moves: then it just goes.
    const i = g.set.by, keepers = isKeeper(i);
    g.men[i].act = keepers ? ACT.lob : ACT.pass;
    g.men[i].power = KINDS[g.set.kind] === "penalty" ? .4 + chance(g) * .5 : keepers ? .6 : .15;
    shoot(g, i, { x: 0, z: KINDS[g.set.kind] === "penalty" ? chance(g) * 2 - 1 : 0 });
  } else if (g.phase === PHASE.shot && --g.left <= 0) verdict(g, false);
  choose(g);
  for (let s = 0; s < SEATS; s += 1) g.held[s] = seats[s] ?? IDLE;
  const steered = Array(MEN).fill(-1);
  g.pick.forEach((i, s) => { if (g.people[s] && i >= 0) steered[i] = s; });
  if (g.phase !== PHASE.shot) {
    for (let i = 0; i < MEN; i += 1) {
      const m = g.men[i];
      if (!m.on || isKeeper(i)) continue;
      const s = steered[i], raw = s >= 0 ? g.held[s] : men?.[i] ?? m.was;
      walk(g, i, raw);
    }
  } else g.men.forEach((m, i) => { if (m.on && !isKeeper(i)) slow(m, 20); });
  keep(g, 0); keep(g, 11);
  meet(g);
  if (g.phase !== PHASE.set) { fly(g); roll(g); }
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
    if (g.half === 1) happen(g, "half"); else if (g.rules.mode === "both" && g.s1 === g.s2) happen(g, "draw"); else finish(g);
  }
}
// The ball is over the goal line: a goal, a corner or a goal kick.
function behind(g) {
  const { ball } = g, end = ball.x > 0 ? 1 : -1, defender = goalTeam(g, end), team = 3 - defender;
  if (Math.abs(ball.z) < PITCH.goal && ball.y < PITCH.bar + .1) {
    if (team === 1) g.s1 += 1; else g.s2 += 1;
    g.set.team = team;
    g.phase = PHASE.goal; g.left = Math.round(8.6 * RATE); g.hands = -1; g.flags = 0;
    if (g.aimed) count(g, team, "target");
    // A shot that goes in off the goalkeeper belongs to whoever took it.
    if (isKeeper(g.last) && teamOf(g.last) !== team && g.prev >= 0 && teamOf(g.prev) === team) g.last = g.prev;
    happen(g, "goal", g.last, team);
    return;
  }
  const side = Math.sign(ball.z) || 1;
  if (g.last >= 0 && teamOf(g.last) === defender) { count(g, team, "corners"); happen(g, "corner", -1, team); halt(g, 2, team, end * (PITCH.x - .3), side * (PITCH.z - .3), 1.8); } else { happen(g, "goalkick", -1, defender); halt(g, 3, defender, end * (PITCH.x - PITCH.small), side * 3, 1.4); }
}
function finish(g) {
  g.phase = PHASE.over;
  const a = g.s1 + (g.so.on ? g.so.a / 100 : 0), b = g.s2 + (g.so.on ? g.so.b / 100 : 0);
  happen(g, "over", -1, a > b ? 1 : b > a ? 2 : 0);
}

/* Over the network -------------------------------------------------------------------------------------- */
// Everything as whole numbers: centimetres, and hundredths of a radian or a metre per second.
const BALL = ["x", "y", "z", "vx", "vy", "vz", "wx", "wy", "wz", "r"];
const FINE = ["x", "y", "z", "vx", "vy", "vz", "a", "power"];
const COUNTS = ["on", "hold", "act", "ready", "slide", "jab", "down", "rest", "fuel", "call", "reel", "dance", "hp", "cut", "gun", "ammo", "cool", "load", "card", "was"];
const WHOLE = ["tick", "phase", "left", "clock", "half", "s1", "s2", "rng", "last", "prev", "hands", "to", "flags", "aimed", "count", "first"];
const hundred = value => Math.round(value * 100);
export const freeze = g => ({
  w: WHOLE.map(key => Math.round(g[key])), b: BALL.map(key => hundred(g.ball[key])),
  m: g.men.map(m => (m.on ? [...FINE.map(key => hundred(m[key])), ...COUNTS.map(key => Math.round(m[key])), Math.min(99, g.tick - m.ball)] : m.card)),
  p: g.pick, u: g.people, q: g.spots, i: g.held, t: g.stat,
  s: Object.values(g.set).map(hundred), o: Object.values(g.so).map(Math.round), k: g.rockets.map(item => item.map(hundred)), e: g.events
});
// Another browser's word for it. Anything that is not a sensible number is refused.
export function thaw(data, rules) {
  const list = (value, count) => Array.isArray(value) && value.length === count && value.every(item => Number.isFinite(item) && Math.abs(item) < 1e13);
  const size = FINE.length + COUNTS.length + 1;
  if (!data || !list(data.w, WHOLE.length) || !list(data.b, BALL.length) || !Array.isArray(data.m) || data.m.length !== MEN || !data.m.every(m => Number.isInteger(m) || list(m, size))
    || !list(data.p, SEATS) || !list(data.u, SEATS) || !list(data.q, SEATS) || !list(data.i, SEATS) || !list(data.t, STAT.length * 2) || !list(data.s, 6) || !list(data.o, 6)
    || !Array.isArray(data.e) || data.e.length > 14 || !data.e.every(e => Array.isArray(e) && e.length === 5 && /^[a-z]{1,10}$/.test(e[2]) && [e[0], e[1], e[3], e[4]].every(Number.isFinite))) return null;
  if (!Array.isArray(data.k) || data.k.length > 8 || !data.k.every(item => list(item, 9) && item[6] >= 0 && item[6] < MEN * 100)) return null;
  const g = createMatch({ ...rules, mode: "match", people: data.u, spots: data.q });
  g.rules.mode = rules.mode;
  WHOLE.forEach((key, i) => { g[key] = data.w[i]; });
  if (!Object.values(PHASE).includes(g.phase) || ![g.last, g.prev, g.hands, g.to].every(i => Number.isInteger(i) && i >= -1 && i < MEN) || !data.p.every(i => Number.isInteger(i) && i >= -1 && i < MEN)) return null;
  BALL.forEach((key, i) => { g.ball[key] = data.b[i] / 100; });
  g.ball.r = SIZE;
  g.men.forEach((m, i) => {
    const from = data.m[i];
    if (!Array.isArray(from)) { m.on = 0; m.card = from; return; }
    FINE.forEach((key, k) => { m[key] = from[k] / 100; });
    COUNTS.forEach((key, k) => { m[key] = from[FINE.length + k]; });
    m.on = 1;
    if (!GUNS[m.gun]) m.gun = 0;
    if (!(m.dance >= 0 && m.dance <= DANCES)) m.dance = 0;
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
