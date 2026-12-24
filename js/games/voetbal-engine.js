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
export const STAT = ["shots", "target", "passes", "good", "time", "fouls", "corners", "tackles"];
const POST = .06, GRAVITY = 12, SIZE = .2;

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
export const pack = ({ x = 0, z = 0, pass = false, shoot = false, lob = false, sprint = false }) =>
  (Math.round(clamp(x, -1, 1) * 15) + 15) | (Math.round(clamp(z, -1, 1) * 15) + 15) << 5 | (pass ? 1024 : 0) | (shoot ? 2048 : 0) | (lob ? 4096 : 0) | (sprint ? 8192 : 0);
export const IDLE = pack({});
export const valid = input => Number.isInteger(input) && input >= 0 && input < 16384;
const unpack = input => ({ x: ((input & 31) - 15) / 15, z: ((input >> 5 & 31) - 15) / 15, act: input & 2048 ? ACT.shoot : input & 4096 ? ACT.lob : input & 1024 ? ACT.pass : 0, sprint: !!(input & 8192) });

/* State -------------------------------------------------------------------------------- */
const man = () => ({ on: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, hold: 0, act: 0, ready: 0, power: 0, slide: 0, jab: 0, down: 0, rest: 0, fuel: FUEL, call: 0, card: 0, ball: -999, was: IDLE });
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
    events: []
  };
  g.first = chance(g) < .5 ? 1 : 2;
  lineup(g);
  if (mode === "pens") shootout(g); else { halt(g, 0, g.first, 0, 0, 1.6); lineup(g); }
  choose(g);
  return g;
}
export function copy(g) {
  return { ...g, ball: { ...g.ball }, men: g.men.map(m => ({ ...m })), people: g.people.slice(), spots: g.spots.slice(), pick: g.pick.slice(), held: g.held.slice(), set: { ...g.set }, so: { ...g.so }, stat: g.stat.slice(), events: g.events.slice() };
}
function chance(g) {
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
export const owner = g => (g.hands >= 0 ? g.hands : g.last >= 0 && Math.hypot(g.men[g.last].x - g.ball.x, g.men[g.last].z - g.ball.z) < 2.2 && g.ball.y < 1.6 ? g.last : -1);
// Minutes as on television.
export const minute = g => (g.half === 1 ? 0 : 45) + Math.min(45, Math.floor((1 - g.clock / (g.rules.minutes * 30 * RATE)) * 45) + 1);

/* Who is who ------------------------------------------------------------------------------ */
function nearest(g, team, x, z, skip = () => false) {
  let best = -1, near = 1e9;
  for (let i = team === 1 ? 1 : 12; i < (team === 1 ? 11 : 22); i += 1) {
    const m = g.men[i], d = Math.hypot(m.x - x, m.z - z) + (m.down ? 6 : 0);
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
function calm(m) { Object.assign(m, { vx: 0, vy: 0, vz: 0, y: 0, hold: 0, act: 0, ready: 0, slide: 0, jab: 0, down: 0, rest: 0, call: 0 }); }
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
  m.hold = m.ready = m.slide = m.jab = 0;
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
  const foe = g.men[g.last], kept = foe && g.last !== i && teamOf(g.last) !== teamOf(i) && !foe.rest && hit < 5 && Math.hypot(ball.x - foe.x, ball.z - foe.z) < 1.25;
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
  let angle = steer > .25 ? Math.atan2(input.z, input.x) : m.a;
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
    const goal = range < 40 && Math.abs(turnTo(angle, at)) < 1.35, speed = (high ? .66 : 1) * (18 + 13.5 * power), wild = nerves(g, i, at) * (1 + Math.max(0, power - .8) * 2.5);
    if (goal) {
      const wide = PITCH.goal - (human ? .85 : .55), aim = clamp(steer > .25 ? input.z * wide * 1.25 : 0, -wide, wide), target = Math.atan2(aim - ball.z, dir * (PITCH.x + .3) - ball.x), off = turnTo(angle, target);
      angle += off - (human ? clamp(off * .06, -.03, .03) : 0);
    }
    // Full power goes high. Too far away and it drops short, too close and it goes over.
    const time = Math.min(range, 40) / speed, height = .35 + power * power * 1.75, up = (height - ball.y + .5 * GRAVITY * time * time) / time;
    send(g, i, angle + spread(g) * wild * 1.5, clamp(Math.atan2(up, speed), -.35, .42) + spread(g) * wild * .55, speed);
    // Steering across the shot bends it.
    ball.wy = -(-input.x * Math.sin(m.a) + input.z * Math.cos(m.a)) * 12 * power;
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
        const worth = deep * .3 - Math.abs(o.z) * .4 + (steer > .25 ? -Math.abs(turnTo(angle, Math.atan2(o.z - ball.z, o.x - ball.x))) * 9 : 0);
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
  fall(g, m);
  let steer = Math.hypot(input.x, input.z);
  if (steer > 1) { input.x /= steer; input.z /= steer; steer = 1; }
  if (mine) {
    // Taking a free kick: you turn on the spot.
    m.vx = m.vz = 0;
    if (steer > .15 && KINDS[g.set.kind] !== "penalty") m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.12, .12);
    if (input.act) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; shoot(g, i, input); }
    return;
  }
  const near = Math.hypot(ball.x - m.x, ball.z - m.z), sprint = input.sprint && steer > .5 && m.fuel > 0 && !m.hold;
  m.fuel = sprint ? m.fuel - 1 : Math.min(FUEL, m.fuel + (steer > .3 ? .5 : 1));
  // Out of breath: walk for a moment before you can sprint again.
  if (sprint && m.fuel <= 1) m.fuel = -90;
  if (m.down > 0) { if (m.y === 0) { m.down -= 1; slow(m, 11); } } else if (m.slide > 0) { m.slide -= 1; slow(m, 9); } else if (m.jab > 0) { m.jab -= 1; slow(m, 5); if (m.jab === 9) poke(g, i); } else {
    const own = g.last === i && near < 1.7, top = (sprint ? 8.1 : 5.9) * (m.hold ? .78 : own ? .97 : 1) * (m.rest > 20 ? .7 : 1);
    // Turning at full speed takes room.
    const grab = (Math.hypot(m.vx, m.vz) > 6.4 ? 19 : 27) * DT, dx = input.x * top - m.vx, dz = input.z * top - m.vz, d = Math.hypot(dx, dz);
    if (d > grab) { m.vx += dx / d * grab; m.vz += dz / d * grab; } else { m.vx += dx; m.vz += dz; }
    if (steer > .15) m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.2, .2);
    else if (near > 2) m.a += clamp(turnTo(m.a, Math.atan2(ball.z - m.z, ball.x - m.x)), -.07, .07);
    if (g.phase === PHASE.play) buttons(g, i, input, was, near, steer, sprint); else m.hold = m.ready = 0;
  }
  if (!m.down && g.phase === PHASE.play) handle(g, i, input, sprint);
  move(m);
  // Nobody comes near a free kick.
  if (g.phase === PHASE.set && team !== g.set.team) {
    const d = Math.hypot(m.x - g.set.x, m.z - g.set.z) || .01, far = KINDS[g.set.kind] === "throw" ? 2.5 : PITCH.ring;
    if (d < far) { m.x = g.set.x + (m.x - g.set.x) / d * far; m.z = g.set.z + (m.z - g.set.z) / d * far; }
  }
}
// The same buttons do different things with and without the ball.
function buttons(g, i, input, was, near, steer, sprint) {
  const m = g.men[i], team = teamOf(i), holder = owner(g), pressed = input.act && input.act !== was.act;
  if (holder >= 0 && holder !== i && teamOf(holder) !== team && !m.ready) {
    // The other side has it: win it back, standing or sliding.
    m.hold = 0;
    if (!pressed || m.rest || input.act === ACT.pass) return;
    const angle = steer > .25 ? Math.atan2(input.z, input.x) : Math.atan2(g.ball.z - m.z, g.ball.x - m.x);
    m.a = angle;
    if (input.act === ACT.shoot && !sprint && near < 2.6) { m.jab = 18; m.rest = 48; m.vx += Math.cos(angle) * 2.4; m.vz += Math.sin(angle) * 2.4; happen(g, "jab", i); return; }
    m.vx = Math.cos(angle) * 10.5; m.vz = Math.sin(angle) * 10.5;
    m.slide = 28; m.rest = 80;
    happen(g, "slide", i);
    return;
  }
  // Ask for it. The one who has the ball hears you.
  if (pressed && holder >= 0 && holder !== i && teamOf(holder) === team) { m.call = 100; if (seatOf(g, i) >= 0) happen(g, "call", i); }
  if (input.act) { m.act = input.act; m.hold = Math.min(HOLD, m.hold + 1); } else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; m.ready = holder >= 0 && holder !== i ? 0 : 20; }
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
  const foe = g.men[g.last], shield = foe && g.last !== i && teamOf(g.last) !== team && !foe.rest && Math.hypot(ball.x - foe.x, ball.z - foe.z) < 1.3;
  // Whoever the pass is meant for takes it with one touch; somebody in between has to be lucky.
  const hold = m.rest ? 0 : shield ? .015 : g.to === i || g.last === i ? .24 : fast > 15 ? .07 : .17;
  if (!hold) return;
  ball.vx += (wx - ball.vx) * hold; ball.vz += (wz - ball.vz) * hold;
  grip(ball, .4);
  if (!shield || d < .55) touch(g, i);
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
        if (a.slide > 6 && !b.slide && !b.down && !isKeeper(k) && !isKeeper(i)) { knock(g, k, a.vx * .4, a.vz * .4, 1.3, 50, i); foul(g, i, k); continue; }
        if (b.slide > 6 && !a.slide && !a.down && !isKeeper(i) && !isKeeper(k)) { knock(g, i, b.vx * .4, b.vz * .4, 1.3, 50, k); foul(g, k, i); continue; }
      }
      if (d >= .9) continue;
      // Keepers and whoever takes a free kick stand their ground.
      const share = isKeeper(i) || taking(g, i) ? 0 : isKeeper(k) || taking(g, k) ? 1 : .5, over = .9 - d, push = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      a.x -= nx * over * share; a.z -= nz * over * share; b.x += nx * over * (1 - share); b.z += nz * over * (1 - share);
      if (push < 0) { const j = -push * 1.2; a.vx -= nx * j * share; a.vz -= nz * j * share; b.vx += nx * j * (1 - share); b.vz += nz * j * (1 - share); }
    }
  }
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
  fall(g, m);
  if (taking(g, i)) { m.vx = m.vz = 0; return; }
  if (m.slide > 0) { m.slide -= 1; slow(m, 7); if (!m.slide) m.down = 26; move(m); return; }
  if (m.down > 0) { m.down -= 1; slow(m, 20); move(m); return; }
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
const COUNTS = ["on", "hold", "act", "ready", "slide", "jab", "down", "rest", "fuel", "call", "card", "was"];
const WHOLE = ["tick", "phase", "left", "clock", "half", "s1", "s2", "rng", "last", "prev", "hands", "to", "flags", "aimed", "count", "first"];
const hundred = value => Math.round(value * 100);
export const freeze = g => ({
  w: WHOLE.map(key => Math.round(g[key])), b: BALL.map(key => hundred(g.ball[key])),
  m: g.men.map(m => (m.on ? [...FINE.map(key => hundred(m[key])), ...COUNTS.map(key => Math.round(m[key])), Math.min(99, g.tick - m.ball)] : m.card)),
  p: g.pick, u: g.people, q: g.spots, i: g.held, t: g.stat,
  s: Object.values(g.set).map(hundred), o: Object.values(g.so).map(Math.round), e: g.events
});
// Another browser's word for it. Anything that is not a sensible number is refused.
export function thaw(data, rules) {
  const list = (value, count) => Array.isArray(value) && value.length === count && value.every(item => Number.isFinite(item) && Math.abs(item) < 1e13);
  const size = FINE.length + COUNTS.length + 1;
  if (!data || !list(data.w, WHOLE.length) || !list(data.b, BALL.length) || !Array.isArray(data.m) || data.m.length !== MEN || !data.m.every(m => Number.isInteger(m) || list(m, size))
    || !list(data.p, SEATS) || !list(data.u, SEATS) || !list(data.q, SEATS) || !list(data.i, SEATS) || !list(data.t, STAT.length * 2) || !list(data.s, 6) || !list(data.o, 6)
    || !Array.isArray(data.e) || data.e.length > 14 || !data.e.every(e => Array.isArray(e) && e.length === 5 && /^[a-z]{1,10}$/.test(e[2]) && [e[0], e[1], e[3], e[4]].every(Number.isFinite))) return null;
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
    m.ball = g.tick - from[size - 1];
  });
  g.pick = data.p.slice(); g.people = data.u.map(value => (value ? 1 : 0)); g.held = data.i.map(value => (valid(value) ? value : IDLE));
  g.stat = data.t.slice();
  Object.keys(g.set).forEach((key, i) => { g.set[key] = data.s[i] / 100; });
  if (!KINDS[g.set.kind] || ![1, 2].includes(g.set.team) || !(g.set.by >= -1 && g.set.by < MEN)) return null;
  Object.keys(g.so).forEach((key, i) => { g.so[key] = data.o[i]; });
  g.events = data.e.slice();
  return g;
}
