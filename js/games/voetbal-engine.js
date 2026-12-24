// The rules and physics of SCHIZO VOETBAL: eleven against eleven. No DOM, clock or
// Math.random: the same state and the same input give the same match, so every browser can
// work ahead by itself and only has to be corrected now and then (see voetbal-net.js).
//
// Metres and seconds. x runs from goal to goal, z across, y up. Men 0-10 are team 1, men
// 11-21 team 2; 0 and 11 keep the goal. Seats are people: 0-3 play for team 1, 4-7 for
// team 2. A seat steers one man at a time (g.pick) and moves along with the ball.
export const RATE = 60;
const DT = 1 / RATE;
export const PITCH = { x: 42, z: 27, goal: 3.66, wide: 6.2, bar: 2.44, depth: 2.2, box: 13, boxZ: 16, small: 4.6, smallZ: 7.4, spot: 10, ring: 7.5, edgeX: 48, edgeZ: 31.5 };
export const MAN = { r: .42, h: 1.8 };
export const MEN = 22, SEATS = 8;
export const PHASE = { stop: 0, set: 1, play: 2, goal: 3, half: 4, shot: 5, over: 6 };
export const KINDS = ["kickoff", "throw", "corner", "goalkick", "free", "penalty"];
export const HOLD = 44;                    // ticks for a full shot
export const CARDS = ["", "maan", "reus", "glad", "magneet", "flip", "duiven", "doel", "pers", "trip", "omkoop", "shirts"];
const LASTS = [0, 9, 9, 8, 7, 6, 7, 10, 1, 7, 1, 9];   // seconds
// The articles that fall out of Wikipedia. The first is the joker.
export const ARTICLES = ["", "jaldabaoth", "munnekezijl", "stadsduif", "zwaartekracht", "olifanten", "magnetisme", "ijs", "nietapparaat", "demiurg"];
export const DRAW = { every: 4, joker: .001, other: .008 };   // seconds, and the chance per draw
const PRESS = 54, POST = .1;

export const teamOf = i => (i < 11 ? 1 : 2);
export const seatTeam = s => (s < 4 ? 1 : 2);
export const isKeeper = i => i === 0 || i === 11;
const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// 4-3-3, seen from your own goal: x -1 (own goal) to 1, z -1 to 1.
export const PLACES = [[-.97, 0], [-.55, -.72], [-.64, -.25], [-.64, .25], [-.55, .72], [-.2, -.38], [-.36, 0], [-.2, .38], [.22, -.66], [.3, 0], [.22, .66]];

/* Input: one small number per player ------------------------------------------------- */
export const pack = ({ x = 0, z = 0, kick = false, slide = false, card = 0 }) =>
  (Math.round(clamp(x, -1, 1) * 15) + 15) | (Math.round(clamp(z, -1, 1) * 15) + 15) << 5 | (kick ? 1024 : 0) | (slide ? 2048 : 0) | (card & 3) << 12;
export const IDLE = pack({});
export const valid = input => Number.isInteger(input) && input >= 0 && input < 16384;
const unpack = input => ({ x: ((input & 31) - 15) / 15, z: ((input >> 5 & 31) - 15) / 15, kick: !!(input & 1024), slide: !!(input & 2048), card: input >> 12 & 3 });

/* State -------------------------------------------------------------------------------- */
const man = () => ({ on: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, hold: 0, ready: 0, power: 0, slide: 0, down: 0, rest: 0, card: 0, ball: -999, was: IDLE });
// mode: "match", "pens" (only penalties) or "both" (penalties when it ends in a draw).
// people: which of the eight seats is a person. ref: 0 blind, 1 normal, 2 strict, 3 mad.
export function createMatch({ seed = 1, people = [1, 0, 0, 0, 0, 0, 0, 0], minutes = 4, mode = "both", offside = true, ref = 1, gravity = 1, ball = 1, cards = true, wiki = true } = {}) {
  const g = {
    rules: { minutes, mode, offside, ref, gravity, ball, cards, wiki },
    tick: 0, phase: PHASE.stop, left: 0, clock: Math.round(minutes * 30 * RATE), half: 1, s1: 0, s2: 0,
    rng: seed >>> 0 || 1, last: -1, prev: -1, hands: -1, flags: 0, count: 0, first: 0,
    ball: { x: 0, y: .22, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, r: .22 },
    men: Array.from({ length: MEN }, man),
    people: people.slice(0, SEATS).map(Number), pick: Array(SEATS).fill(-1), held: Array(SEATS).fill(IDLE), hand: Array(SEATS * 2).fill(0),
    set: { kind: 0, team: 1, x: 0, z: 0, by: -1, dir: 1 },
    so: { on: 0, n: 0, a: 0, b: 0, done: 0, aim: 0 },
    hex: Array(CARDS.length * 2).fill(0),  // card * 2 + (team - 1): lasts until this tick
    crate: { on: 0, x: 0, y: 0, z: 0, vy: 0, next: 9 * RATE },
    press: { left: 0, x: 0, z: 0, by: 0 },
    events: []
  };
  g.ball.r = sizeOf(g);
  if (cards) for (let s = 0; s < SEATS; s += 1) if (holds(g, s)) g.hand[s * 2] = draw(g);
  g.first = chance(g) < .5 ? 1 : 2;
  lineup(g);
  if (mode === "pens") shootout(g); else { halt(g, 0, g.first, 0, 0, 1.6); lineup(g); }
  return g;
}
export function copy(g) {
  return {
    ...g, ball: { ...g.ball }, men: g.men.map(m => ({ ...m })), people: g.people.slice(), pick: g.pick.slice(), held: g.held.slice(), hand: g.hand.slice(),
    set: { ...g.set }, so: { ...g.so }, hex: g.hex.slice(), crate: { ...g.crate }, press: { ...g.press }, events: g.events.slice()
  };
}
function chance(g) {
  g.rng = g.rng + 0x6D2B79F5 | 0;
  let t = Math.imul(g.rng ^ g.rng >>> 15, 1 | g.rng);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const draw = g => 1 + Math.floor(chance(g) * (CARDS.length - 1));
// by: a man (0-21), or for cards the seat that played it.
function happen(g, type, by = -1, value = 0) {
  g.count += 1;
  g.events.push([g.count, g.tick, type, by, value]);
  if (g.events.length > 12) g.events.shift();
}
// A team without people has a coach on the bench: its first seat.
export const coach = (g, team) => !g.people.some((yes, s) => yes && seatTeam(s) === team);
const holds = (g, s) => !!g.people[s] || (s % 4 === 0 && coach(g, seatTeam(s)));
// The direction this team attacks in. In a shootout everybody shoots at the same goal.
export const dirOf = (g, team) => (g.so.on ? (team === g.set.team ? 1 : -1) : (team === 1) === (g.half === 1) ? 1 : -1);
export const hexed = (g, card, team) => g.hex[CARDS.indexOf(card) * 2 + team - 1] > g.tick;
const either = (g, card) => hexed(g, card, 1) || hexed(g, card, 2);
export const mouth = (g, team) => (hexed(g, "doel", team) ? PITCH.wide : PITCH.goal);   // of the goal this team defends
export const pull = g => (either(g, "maan") || g.rules.gravity === 2 ? 4.4 : 14);
const sizeOf = g => (either(g, "reus") ? 1.25 : g.rules.ball === 2 ? .6 : .24);
export const seatOf = (g, i) => g.pick.findIndex((man, s) => man === i && g.people[s]);
export const owner = g => (g.last >= 0 && Math.hypot(g.men[g.last].x - g.ball.x, g.men[g.last].z - g.ball.z) < 2.4 ? g.last : -1);
// Minutes as on television.
export const minute = g => (g.half === 1 ? 0 : 45) + Math.min(45, Math.floor((1 - g.clock / (g.rules.minutes * 30 * RATE)) * 45) + 1);

/* Who steers whom ------------------------------------------------------------------------- */
const alive = (g, i) => i >= 0 && !!g.men[i].on;
function nearest(g, team, x, z, skip = () => false) {
  let best = -1, near = 1e9;
  for (let i = team === 1 ? 1 : 12; i < (team === 1 ? 11 : 22); i += 1) {
    const m = g.men[i], d = Math.hypot(m.x - x, m.z - z) + (m.down ? 6 : 0);
    if (m.on && d < near && !skip(i)) { near = d; best = i; }
  }
  return best;
}
const taken = (g, except = -1) => i => g.pick.some((man, s) => s !== except && g.people[s] && man === i);
function choose(g) {
  for (let s = 0; s < SEATS; s += 1) {
    if (!g.people[s]) { g.pick[s] = -1; continue; }
    if (!alive(g, g.pick[s]) || (isKeeper(g.pick[s]) && !keeping(g, s))) g.pick[s] = nearest(g, seatTeam(s), g.ball.x, g.ball.z, taken(g, s));
  }
}
// People save penalties themselves. Several people in one team take turns.
const turns = (g, team, n) => { const list = g.people.flatMap((yes, s) => (yes && seatTeam(s) === team ? [s] : [])); return list.length ? list[n % list.length] : -1; };
const keeping = (g, s) => KINDS[g.set.kind] === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot) && seatTeam(s) !== g.set.team;
// The ball came to one of yours: steer that one. A pass takes its giver along.
function follow(g, i) {
  if (isKeeper(i) || g.phase === PHASE.shot || taken(g)(i)) return;
  const team = teamOf(i), seats = g.people.flatMap((yes, s) => (yes && seatTeam(s) === team ? [s] : []));
  if (!seats.length) return;
  let to = seats.find(s => g.pick[s] === g.prev);
  if (to === undefined) to = seats.reduce((a, b) => { const d = s => { const m = g.men[g.pick[s]]; return m ? Math.hypot(m.x - g.ball.x, m.z - g.ball.z) : 99; }; return d(b) < d(a) ? b : a; });
  g.pick[to] = i;
}
function touch(g, i) {
  const m = g.men[i];
  m.ball = g.tick;
  if (g.last === i) return;
  g.prev = g.last;
  g.last = i;
  if (g.phase !== PHASE.play) return;
  if (g.flags) {
    // Only a team mate who was standing there when the ball was played.
    if (g.flags >> i & 1 && g.prev >= 0 && teamOf(g.prev) === teamOf(i)) { g.flags = 0; happen(g, "offside", i); halt(g, 4, 3 - teamOf(i), m.x, m.z, 2); return; }
    g.flags = 0;
  }
  follow(g, i);
}

/* Dead balls ---------------------------------------------------------------------------------- */
// The whistle: the ball rolls on for a moment, everybody walks to their place, and then the
// taker has it (see ready below).
function halt(g, kind, team, x, z, seconds) {
  Object.assign(g.set, { kind, team, x, z, by: -1, dir: dirOf(g, team) });
  g.phase = PHASE.stop;
  g.left = Math.round(seconds * RATE);
  g.hands = -1;
  g.flags = 0;
  g.press.left = 0;
}
function calm(m) { Object.assign(m, { vx: 0, vy: 0, vz: 0, y: 0, hold: 0, ready: 0, slide: 0, down: 0, rest: 0 }); }
function still(g, x, y, z) { Object.assign(g.ball, { x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }); }
// Everybody on their own half.
function lineup(g) {
  g.men.forEach((m, i) => {
    const [x, z] = PLACES[i % 11], dir = dirOf(g, teamOf(i));
    calm(m);
    m.x = isKeeper(i) ? -dir * (PITCH.x - 1) : dir * Math.min(-1.2, (x - .34) * PITCH.x * .8); m.z = z * PITCH.z * .85; m.a = dir > 0 ? 0 : Math.PI;
    if (teamOf(i) !== g.set.team && Math.hypot(m.x, m.z) < PITCH.ring) m.x = -dir * PITCH.ring;
  });
}
function ready(g) {
  const { set } = g, kind = KINDS[set.kind], r = g.ball.r;
  if (kind === "kickoff") lineup(g);
  const dir = set.dir, base = set.team === 1 ? 0 : 11, foe = 11 - base;
  if (kind === "goalkick") set.by = base;
  else if (kind === "penalty") {
    const s = turns(g, set.team, g.so.on ? g.so.n >> 1 : g.s1 + g.s2);
    const list = [9, 10, 8, 7, 5, 6, 4, 1, 3, 2].map(i => i + base).filter(i => g.men[i].on);
    set.by = g.so.on ? list[(g.so.n >> 1) % list.length] : list[0];
    if (s >= 0) g.pick[s] = set.by;
    const saver = turns(g, 3 - set.team, g.so.on ? g.so.n >> 1 : g.s1 + g.s2);
    if (saver >= 0) g.pick[saver] = foe;
    g.men.forEach((m, i) => {
      if (i === set.by || i === foe) return;
      if (g.so.on) { calm(m); m.x = -4 - (i % 11 % 3) * 1.6; m.z = (teamOf(i) === 1 ? -1 : 1) * (3 + (i % 11) * .9); } else if (m.x * dir > PITCH.x - PITCH.box - 1 && Math.abs(m.z) < PITCH.boxZ + 1) { calm(m); m.x = dir * (PITCH.x - PITCH.box - 1.4 - (i % 3)); }
    });
    if (g.so.on) { calm(g.men[base]); g.men[base].x = PITCH.x - 2; g.men[base].z = 12; }
    calm(g.men[foe]);
    Object.assign(g.men[foe], { x: dir * (PITCH.x - .3), z: 0, a: dir > 0 ? Math.PI : 0 });
  } else {
    set.by = nearest(g, set.team, set.x, set.z);
    // A person takes it, whoever is closest.
    if (set.by >= 0 && !taken(g)(set.by)) { const s = turns(g, set.team, g.count); if (s >= 0) g.pick[s] = set.by; }
  }
  if (set.by < 0) set.by = base;
  still(g, set.x, kind === "throw" ? 2.1 : r, set.z);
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
  // First the ball: nothing wrong. A blind referee sees nothing at all.
  if (g.phase !== PHASE.play || !ref || g.tick - a.ball < 24) return;
  const team = teamOf(k), dir = dirOf(g, team), depth = b.x * dir;
  const box = depth > PITCH.x - PITCH.box && Math.abs(b.z) < PITCH.boxZ;
  // From behind is worse, and so is stopping somebody who was through.
  const behind = Math.cos(turnTo(b.a, Math.atan2(a.vz, a.vx))) > .55, through = g.last === k && depth > 16
    && !g.men.some((m, n) => m.on && teamOf(n) !== team && n !== i && !isKeeper(n) && m.x * dir > depth);
  const dice = chance(g), hard = (ref === 1 ? .32 : .62) + (behind ? .28 : 0);
  happen(g, "foul", i, k);
  if (ref === 3 && dice < .4) {
    // The mad referee hears voices. Anybody can be the one.
    let who = Math.floor(chance(g) * MEN);
    while (isKeeper(who) || !g.men[who].on) who = (who + 1) % MEN;
    book(g, who, chance(g) < .2);
  } else if (through && dice < .75) book(g, i, true);
  else if (behind && dice < (ref === 1 ? .06 : .16)) book(g, i, true);
  else if (dice < hard) book(g, i, false);
  if (box) { happen(g, "penalty", k, team); halt(g, 5, team, dir * (PITCH.x - PITCH.spot), 0, 3); } else halt(g, 4, team, clamp(b.x, 1 - PITCH.x, PITCH.x - 1), clamp(b.z, .5 - PITCH.z, PITCH.z - .5), 2.4);
}

/* Cards ----------------------------------------------------------------------------------- */
function play(g, s, card) {
  const team = seatTeam(s), other = 3 - team, name = CARDS[card];
  happen(g, "card", s, card);
  if (name === "pers") {
    // It drops on whoever of the others is closest to the ball.
    const who = nearest(g, other, g.ball.x, g.ball.z), m = g.men[who];
    if (m) Object.assign(g.press, { left: PRESS, x: m.x + m.vx * .4, z: m.z + m.vz * .4, by: s });
  } else if (name === "omkoop") {
    let who = (other === 1 ? 1 : 12) + Math.floor(chance(g) * 10);
    for (let n = 0; n < 10 && !g.men[who].on; n += 1) who = who % 11 === 10 ? who - 9 : who + 1;
    book(g, who, false);
  } else g.hex[card * 2 + (name === "magneet" ? team : other) - 1] = g.tick + LASTS[card] * RATE;
}
function both(g, name, seconds) { const at = CARDS.indexOf(name) * 2; g.hex[at] = g.hex[at + 1] = g.tick + seconds * RATE; }
// Every few seconds something may fall out of Wikipedia. The joker hardly ever does.
function article(g) {
  if (!g.rules.wiki || g.tick % (DRAW.every * RATE)) return;
  const dice = chance(g);
  const which = dice < DRAW.joker ? 1 : dice < DRAW.joker + DRAW.other ? 2 + Math.floor((dice - DRAW.joker) / DRAW.other * (ARTICLES.length - 2)) : 0;
  if (which) reveal(g, which);
}
export function reveal(g, which) {
  happen(g, "wiki", -1, which);
  const name = ARTICLES[which];
  if (name === "jaldabaoth") { for (const card of ["maan", "reus", "trip", "duiven", "doel"]) both(g, card, 14); } else if (name === "munnekezijl" || name === "ijs") both(g, "glad", 10);
  else if (name === "stadsduif") both(g, "duiven", 9);
  else if (name === "zwaartekracht") both(g, "maan", 11);
  else if (name === "olifanten") both(g, "reus", 11);
  else if (name === "magnetisme") both(g, "magneet", 8);
  else if (name === "demiurg") both(g, "trip", 9);
  else if (name === "nietapparaat") Object.assign(g.press, { left: PRESS, x: g.ball.x, z: g.ball.z, by: -1 });
}
function knock(g, i, dx, dz, up, ticks, by) {
  const m = g.men[i];
  m.vx += dx; m.vz += dz; m.vy = Math.max(m.vy, up);
  m.y = Math.max(m.y, .02);
  if (!m.down) happen(g, "knock", i, by);
  m.down = Math.max(m.down, ticks);
  m.hold = m.ready = m.slide = 0;
}
function machinery(g) {
  const { crate, press, ball } = g;
  if (press.left > 0 && --press.left === 0) {
    happen(g, "press", press.by);
    g.men.forEach((m, i) => {
      const dx = m.x - press.x, dz = m.z - press.z, d = Math.hypot(dx, dz);
      if (m.on && d < 3.6 && !isKeeper(i)) knock(g, i, dx / (d || 1) * (9 - d * 1.6), dz / (d || 1) * (9 - d * 1.6), 8.5 - d, 95, -1);
    });
    const dx = ball.x - press.x, dz = ball.z - press.z, d = Math.hypot(dx, dz);
    if (d < 4 && g.hands < 0) { ball.vx += dx / (d || 1) * 9; ball.vz += dz / (d || 1) * 9; ball.vy += 9; ball.wx += 12; }
  }
  if (!g.rules.cards) return;
  if (!crate.on) {
    if (--crate.next <= 0) Object.assign(crate, { on: 1, x: (chance(g) * 2 - 1) * 30, z: (chance(g) * 2 - 1) * 20, y: 20, vy: 0, next: 22 * RATE });
    return;
  }
  crate.vy = Math.max(-9, crate.vy - pull(g) * DT);
  crate.y += crate.vy * DT;
  if (crate.y < .55) { crate.y = .55; crate.vy = crate.vy < -2 ? -crate.vy * .4 : 0; }
  if (--crate.next <= 0) { crate.on = 0; crate.next = 6 * RATE; return; }
  if (crate.y > 2) return;
  for (let i = 0; i < MEN; i += 1) {
    const m = g.men[i];
    if (!m.on || m.down || Math.hypot(m.x - crate.x, m.z - crate.z) > 1.3) continue;
    // For whoever steers this man, or else for a team mate with a free hand.
    const own = seatOf(g, i), list = [own, ...[0, 1, 2, 3].map(n => n + (teamOf(i) === 1 ? 0 : 4))].filter(s => s >= 0 && holds(g, s));
    const s = list.find(seat => !g.hand[seat * 2] || !g.hand[seat * 2 + 1]);
    if (s === undefined) continue;
    const card = draw(g);
    g.hand[s * 2 + (g.hand[s * 2] ? 1 : 0)] = card;
    crate.on = 0;
    crate.next = Math.round((9 + chance(g) * 8) * RATE);
    happen(g, "crate", s, card);
    return;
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
  const { ball } = g, down = pull(g), heavy = g.rules.ball === 3;
  // Growing and shrinking takes a moment, so a giant ball does not start inside somebody.
  ball.r += clamp(sizeOf(g) - ball.r, -.03, .03);
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  const drag = g.rules.ball === 2 ? .02 : .0048, parts = clamp(Math.ceil(speed * DT / Math.max(.12, ball.r * .5)), 1, 6), dt = DT / parts, curl = .013;
  // Drag, and the sideways force of a spinning ball.
  ball.vx += (-drag * speed * ball.vx + curl * (ball.wy * ball.vz - ball.wz * ball.vy)) * DT;
  ball.vy += (-down - drag * speed * ball.vy + curl * (ball.wz * ball.vx - ball.wx * ball.vz)) * DT;
  ball.vz += (-drag * speed * ball.vz + curl * (ball.wx * ball.vy - ball.wy * ball.vx)) * DT;
  ball.wx *= .996; ball.wy *= .992; ball.wz *= .996;
  for (let k = 0; k < parts; k += 1) {
    const before = Math.abs(ball.x);
    ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
    if (ball.y < ball.r) {
      ball.y = ball.r;
      const hit = -ball.vy;
      if (hit > 0) {
        const bounce = heavy ? .25 : g.rules.ball === 2 ? .78 : .58;
        ball.vy = hit > 1.3 ? hit * bounce : 0;
        grip(ball, .5 * (1 + bounce) * (hit > 1.3 ? hit : down * dt));
        if (hit > 4) happen(g, "bounce", -1, Math.round(hit));
      }
      const flat = Math.hypot(ball.vx, ball.vz), slow = Math.max(0, flat - (heavy ? 4 : 2) * dt) / (flat || 1);
      ball.vx *= slow; ball.vz *= slow;
    }
    const end = ball.x < 0 ? -1 : 1, wide = mouth(g, goalTeam(g, end)), depth = ball.x * end;
    if (depth > PITCH.x + ball.r * .5 && before < PITCH.x + PITCH.depth && Math.abs(ball.z) < wide + .3 && ball.y < PITCH.bar + .3 && g.phase !== PHASE.stop) {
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
// A body in the way. Keepers are wide, and wider while they dive.
function bump(g, i) {
  const { ball } = g, m = g.men[i], keeper = isKeeper(i), r = keeper ? (m.slide ? .85 : .55) : MAN.r, low = m.down || m.slide;
  const height = low ? r + .1 : keeper ? 2.15 : MAN.h, y = clamp(ball.y, m.y + r, m.y + Math.max(r, height - r));
  let dx = ball.x - m.x, dy = ball.y - y, dz = ball.z - m.z;
  const d = Math.hypot(dx, dy, dz), reach = r + ball.r;
  if (d >= reach) return;
  if (d < 1e-6) { dx = 1; dy = dz = 0; } else { dx /= d; dy /= d; dz /= d; }
  ball.x += dx * (reach - d); ball.z += dz * (reach - d);
  ball.y = Math.max(ball.r, ball.y + dy * (reach - d));
  // Seen from the moving body.
  ball.vx -= m.vx; ball.vy -= m.vy; ball.vz -= m.vz;
  const hit = strike(g, dx, dy, dz, keeper ? .3 : m.slide ? .45 : .22);
  ball.vx += m.vx; ball.vy += m.vy; ball.vz += m.vz;
  if (hit > .5) touch(g, i);
  if (keeper && hit > 7 && g.phase !== PHASE.goal) { happen(g, "save", i, Math.round(hit)); if (hit < 17) { ball.vx *= .45; ball.vz *= .45; } }
  // A hard ball, and certainly a giant one, pushes back.
  const weight = (g.rules.ball === 3 ? .3 : .05) * (ball.r > 1 ? 5 : 1);
  m.vx -= dx * hit * weight; m.vz -= dz * hit * weight;
  if (!keeper && hit > (ball.r > 1 ? 11 : 27) && !m.down && !m.slide) knock(g, i, -dx * 4, -dz * 4, 4, 60, g.prev);
}

/* People ------------------------------------------------------------------------------------------ */
// The mate a pass is meant for: roughly in that direction, not too far, and free.
export function mate(g, i, angle, cone, far) {
  const { ball } = g, team = teamOf(i), base = team === 1 ? 0 : 11;
  let best = -1, most = -1e9;
  for (let k = base; k < base + 11; k += 1) {
    const m = g.men[k], dx = m.x + m.vx * .4 - ball.x, dz = m.z + m.vz * .4 - ball.z, d = Math.hypot(dx, dz);
    if (k === i || !m.on || m.down || d < 2 || d > far) continue;
    const off = Math.abs(turnTo(angle, Math.atan2(dz, dx)));
    if (off > cone) continue;
    const worth = -off * 14 - Math.abs(d - far * .45) * .35;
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
  const { ball } = g, flat = Math.cos(lift) * speed;
  ball.vx = Math.cos(angle) * flat; ball.vz = Math.sin(angle) * flat; ball.vy = Math.sin(lift) * speed;
  ball.wx = ball.wy = ball.wz = 0;
  touch(g, i);
}
// How to throw or lob something so that it comes down there.
function lob(g, i, x, z, steep) {
  const { ball } = g, d = Math.hypot(x - ball.x, z - ball.z), speed = Math.sqrt(d * pull(g) / Math.sin(2 * steep)) * (1 + d * .0035);
  send(g, i, Math.atan2(z - ball.z, x - ball.x), steep, Math.min(34, speed));
}
function shoot(g, i, input) {
  const { ball } = g, m = g.men[i], power = m.power, team = teamOf(i), dir = dirOf(g, team), steer = Math.hypot(input.x, input.z);
  const kind = g.phase === PHASE.set ? KINDS[g.set.kind] : "", human = seatOf(g, i) >= 0;
  m.ready = 0; m.rest = Math.max(m.rest, 10);
  if (kind === "penalty") { spot(g, i, input, power); return; }
  if (kind) { g.phase = PHASE.play; follow(g, i); }
  let angle = steer > .25 ? Math.atan2(input.z, input.x) : m.a;
  const range = Math.hypot(dir * PITCH.x - ball.x, ball.z), short = power < .24;
  // Only a direct free kick or open play can be a shot.
  const goal = !short && !["throw", "goalkick", "corner"].includes(kind) && range < 30 && Math.abs(turnTo(angle, Math.atan2(-ball.z, dir * (PITCH.x + 1) - ball.x))) < 1.25;
  if (!["throw", "corner", "goalkick"].includes(kind)) flag(g, i);
  if (kind === "throw") {
    const to = mate(g, i, angle, 1.5, short ? 14 : 24), m2 = g.men[to];
    ball.y = 2.1;
    if (m2) lob(g, i, m2.x + m2.vx * .5, m2.z + m2.vz * .5, .5); else send(g, i, angle, .4, 11);
    happen(g, "kick", i, 20);
    return;
  }
  if (goal) {
    const wide = mouth(g, 3 - team) - .45, aim = clamp(steer > .25 ? input.z * wide * 1.25 : 0, -wide, wide);
    const at = Math.atan2(aim - ball.z, dir * (PITCH.x + .3) - ball.x), off = turnTo(angle, at);
    angle += off * (human ? (Math.abs(off) < .6 ? .85 : .6) : 1);
    const speed = 17 + 15 * power, time = range / speed, high = ball.y > 1.2;
    // Full power goes high. Too far away and it drops short, too close and it goes over.
    const height = .35 + power * power * 1.95, up = (height - ball.y + .5 * pull(g) * time * time) / time;
    send(g, i, angle, clamp(Math.atan2(up, speed), -.3, .5), speed);
    // Steering across the shot bends it.
    const across = -input.x * Math.sin(m.a) + input.z * Math.cos(m.a);
    ball.wy = -across * 16 * power;
    happen(g, high ? "volley" : power > .8 ? "blast" : "shot", i, Math.round(power * 100));
    return;
  }
  const to = mate(g, i, angle, short ? .75 : .6, short ? 26 : 48), m2 = g.men[to];
  if (short) {
    if (m2) {
      const d = Math.hypot(m2.x - ball.x, m2.z - ball.z), t = d / 17, x = m2.x + m2.vx * t, z = m2.z + m2.vz * t;
      send(g, i, Math.atan2(z - ball.z, x - ball.x), .03, clamp(8 + Math.hypot(x - ball.x, z - ball.z) * .55, 9, 23));
    } else send(g, i, angle, .03, 13);
    happen(g, "kick", i, 15);
  } else {
    if (m2) { const d = Math.hypot(m2.x - ball.x, m2.z - ball.z), t = d / 15; lob(g, i, m2.x + m2.vx * t * .8 + (kind ? 0 : dir * 1.5), m2.z + m2.vz * t * .8, kind === "corner" ? .55 : .62); } else send(g, i, angle, .5, 13 + 15 * power);
    happen(g, "lob", i, Math.round(power * 100));
  }
}
// From the spot. Left or right is where you point, the height is how long you held.
function spot(g, i, input, power) {
  const { ball, set } = g, dir = set.dir, keeper = teamOf(i) === 1 ? 11 : 0, wide = mouth(g, 3 - set.team);
  const z = clamp(input.z, -1, 1) * (wide - .42) + (chance(g) - .5) * (.25 + power * .55), height = ball.r + power * power * 2.05 + (chance(g) - .5) * .5;
  const speed = 18 + power * 11, time = PITCH.spot / speed;
  Object.assign(ball, { vx: dir * speed, vz: z / time * 1.02, vy: (height - ball.y + .5 * pull(g) * time * time) / time, wx: 0, wy: 0, wz: 0 });
  touch(g, i);
  happen(g, power > .8 ? "blast" : "shot", i, Math.round(power * 100));
  // The keeper goes at the same moment: where its person is pointing, or on a hunch.
  const s = seatOf(g, keeper), m = g.men[keeper], held = s >= 0 ? unpack(g.held[s]).z : 0;
  const side = s >= 0 ? (Math.abs(held) > .3 ? Math.sign(held) : 0) : chance(g) < .3 ? 0 : (chance(g) < .5 ? Math.sign(z) || 1 : chance(g) < .5 ? 1 : -1);
  if (side) { m.vz = side * (3.7 + chance(g) * 3); m.vy = 1.4 + chance(g) * 2.4; m.y = .01; m.slide = 34; m.rest = 60; happen(g, "dive", keeper); }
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
  m.vy -= pull(g) * DT; m.y += m.vy * DT;
  if (m.y <= 0) { m.y = 0; m.vy = m.down && m.vy < -4 ? -m.vy * .35 : 0; }
}
function walk(g, i, raw, human) {
  const m = g.men[i], { ball } = g, team = teamOf(i), was = unpack(m.was), input = unpack(raw), mine = taking(g, i);
  m.was = raw;
  if (human && hexed(g, "flip", team)) { input.x = -input.x; input.z = -input.z; }
  if (m.rest > 0) m.rest -= 1;
  if (m.ready > 0) m.ready -= 1;
  fall(g, m);
  const slippery = hexed(g, "glad", team), stopped = g.phase === PHASE.stop || g.phase === PHASE.goal || g.phase === PHASE.half || g.phase === PHASE.over;
  let steer = Math.hypot(input.x, input.z);
  if (steer > 1) { input.x /= steer; input.z /= steer; steer = 1; }
  if (mine) {
    // Taking a free kick: you turn on the spot.
    m.vx = m.vz = 0;
    if (steer > .15 && KINDS[g.set.kind] !== "penalty") m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.12, .12);
    if (input.kick) m.hold = Math.min(HOLD, m.hold + 1);
    else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; shoot(g, i, input); }
    return;
  }
  if (m.down > 0) { if (m.y === 0) { m.down -= 1; slow(m, slippery ? 2 : 11); } }
  else if (m.slide > 0) { m.slide -= 1; slow(m, slippery ? 1 : 9); }
  else {
    const near = Math.hypot(ball.x - m.x, ball.z - m.z) < 1.4 && ball.y < 1.2;
    const top = m.hold ? 5.6 : near ? 7.1 : 7.5, grab = (slippery ? 7 : 36) * DT;
    const dx = input.x * top - m.vx, dz = input.z * top - m.vz, d = Math.hypot(dx, dz);
    if (d > grab) { m.vx += dx / d * grab; m.vz += dz / d * grab; } else { m.vx += dx; m.vz += dz; }
    if (steer > .15) m.a += clamp(turnTo(m.a, Math.atan2(input.z, input.x)), -.22, .22);
    if (g.phase === PHASE.play) {
      if (input.kick) m.hold = Math.min(HOLD, m.hold + 1);
      else if (m.hold) { m.power = m.hold / HOLD; m.hold = 0; m.ready = 14; }
      if (input.slide && !was.slide && !m.rest) {
        const angle = steer > .25 ? Math.atan2(input.z, input.x) : m.a;
        m.a = angle; m.vx = Math.cos(angle) * 12; m.vz = Math.sin(angle) * 12;
        m.slide = 28; m.rest = 74; m.hold = m.ready = 0;
        happen(g, "slide", i);
      }
    } else m.hold = 0;
  }
  if (!m.down && g.phase === PHASE.play) handle(g, i, input);
  move(m);
  // Nobody comes near a free kick.
  if (g.phase === PHASE.set && team !== g.set.team) {
    const d = Math.hypot(m.x - g.set.x, m.z - g.set.z) || .01, far = KINDS[g.set.kind] === "throw" ? 2.5 : PITCH.ring;
    if (d < far) { m.x = g.set.x + (m.x - g.set.x) / d * far; m.z = g.set.z + (m.z - g.set.z) / d * far; }
  }
  if (stopped) m.hold = m.ready = 0;
}
// Ball at your feet: it is steered softly, never glued. Whoever is stronger pulls it away.
function handle(g, i, input) {
  const { ball } = g, m = g.men[i];
  if (g.hands >= 0) return;
  const dx = ball.x - m.x, dz = ball.z - m.z, d = Math.hypot(dx, dz), team = teamOf(i);
  if (m.ready && d < 1.3 + ball.r * .6 && ball.y < m.y + 2.5) { shoot(g, i, input); return; }
  if (hexed(g, "magneet", team) && d < 6 && d > .6) { ball.vx -= dx / d * 14 * DT; ball.vz -= dz / d * 14 * DT; }
  if (m.slide || m.rest > 64 || ball.r > 1 || d > 1.35 || ball.y > 1.1) return;
  const reach = MAN.r + ball.r + .14, tx = m.x + Math.cos(m.a) * reach, tz = m.z + Math.sin(m.a) * reach;
  const wx = m.vx + (tx - ball.x) * 9, wz = m.vz + (tz - ball.z) * 9, fast = Math.hypot(ball.vx - m.vx, ball.vz - m.vz);
  // The one who has it keeps the upper hand.
  const shield = g.last >= 0 && g.last !== i && teamOf(g.last) !== team && Math.hypot(ball.x - g.men[g.last].x, ball.z - g.men[g.last].z) < 1.35;
  const hold = m.rest ? 0 : shield ? .05 : fast > 17 ? .08 : .18;
  if (!hold) return;
  ball.vx += (wx - ball.vx) * hold; ball.vz += (wz - ball.vz) * hold;
  grip(ball, .4);
  if (!shield || d < .8) touch(g, i);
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
        if (a.slide > 6 && !b.slide && !b.down && !isKeeper(k) && !isKeeper(i)) { knock(g, k, a.vx * .5, a.vz * .5, 4.4, 62, i); foul(g, i, k); continue; }
        if (b.slide > 6 && !a.slide && !a.down && !isKeeper(i) && !isKeeper(k)) { knock(g, i, b.vx * .5, b.vz * .5, 4.4, 62, k); foul(g, k, i); continue; }
      }
      if (d >= .9) continue;
      // Keepers and whoever takes a free kick stand their ground.
      const share = isKeeper(i) || taking(g, i) ? 0 : isKeeper(k) || taking(g, k) ? 1 : .5, over = .9 - d, push = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      a.x -= nx * over * share; a.z -= nz * over * share; b.x += nx * over * (1 - share); b.z += nz * over * (1 - share);
      if (push < 0) { const j = -push * 1.2; a.vx -= nx * j * share; a.vz -= nz * j * share; b.vx += nx * j * (1 - share); b.vz += nz * j * (1 - share); }
    }
  }
}
// The goalkeepers think for themselves; only a penalty is saved by a person.
function keep(g, i) {
  const m = g.men[i], { ball } = g, team = teamOf(i), dir = dirOf(g, team), wide = mouth(g, team), home = -dir * (PITCH.x - .8);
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
      const to = mate(g, i, m.a, 1.25, chance(g) < .5 ? 30 : 52), m2 = g.men[to];
      flag(g, i);
      if (m2) lob(g, i, m2.x + m2.vx, m2.z + m2.vz, .6); else send(g, i, m.a, .6, 24);
      happen(g, "lob", i, 60);
    }
    return;
  }
  if (g.phase !== PHASE.play && g.phase !== PHASE.set) { slow(m, 30); move(m); return; }
  const penalty = g.phase === PHASE.set && KINDS[g.set.kind] === "penalty";
  if (penalty) { m.vx = m.vz = 0; return; }
  const toward = -ball.vx * dir, gap = Math.max(0, (ball.x - m.x) * dir), time = toward > 4 ? gap / toward : 9;
  // Where it is going to be, with a bit of doubt.
  const doubt = Math.sin(g.tick * .043 + i) * .5, land = time < 1.5 ? ball.z + ball.vz * time * .95 : clamp(ball.z * .16, -2.4, 2.4);
  const want = clamp(land + doubt, -wide + .4, wide - .4), off = want - m.z;
  if (time < .5 && Math.abs(land - m.z) > .7 && Math.abs(land) < wide + .5 && !m.rest) {
    const to = land > m.z ? 1 : -1, need = Math.abs(land - m.z) / Math.max(.18, time);
    m.vz = to * clamp(need, 4, 7.6); m.vx = 0; m.vy = ball.y + ball.vy * time > 1.4 ? 4 : 1.5; m.y = .01;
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
  if (g.phase === PHASE.play && !m.rest && inside && flat < 1.2 + ball.r * .5 && ball.y < 2.3 && Math.hypot(ball.vx, ball.vy, ball.vz) < 13 && ball.r < 1) {
    // Not when one of his own played it back: then he has to kick it.
    touch(g, i);
    if (g.phase !== PHASE.play) return;
    if (g.prev >= 0 && teamOf(g.prev) === team && g.men[g.prev].rest > 0) { m.rest = 30; send(g, i, dir > 0 ? (chance(g) - .5) : Math.PI + chance(g) - .5, .5, 25); happen(g, "lob", i, 70); } else { g.hands = i; g.left = Math.round(1.3 * RATE); happen(g, "catch", i); }
  }
  move(m);
}

/* The shootout ------------------------------------------------------------------------------------------ */
function shootout(g) {
  g.so.on = 1; g.so.n = 0; g.so.a = g.so.b = 0;
  g.hex.fill(0);
  Object.assign(g.crate, { on: 0, next: 1e9 });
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
// seats: the input of the eight people (a coach only plays cards). men: that of all others.
export function step(g, seats, men) {
  g.tick += 1;
  if (g.phase === PHASE.over) return;
  if (g.phase === PHASE.stop && --g.left <= 0) ready(g);
  else if (g.phase === PHASE.goal && --g.left <= 0) {
    halt(g, 0, 3 - g.set.team, 0, 0, .1);
  } else if (g.phase === PHASE.half && --g.left <= 0) {
    if (g.half === 1) { g.half = 2; g.clock = Math.round(g.rules.minutes * 30 * RATE); halt(g, 0, 3 - g.first, 0, 0, .1); } else shootout(g);
  } else if (g.phase === PHASE.set && --g.left <= 0) {
    // Nobody moves: then it just goes.
    const i = g.set.by, keepers = isKeeper(i);
    g.men[i].power = KINDS[g.set.kind] === "penalty" ? .4 + chance(g) * .5 : keepers ? .6 : .15;
    shoot(g, i, { x: 0, z: KINDS[g.set.kind] === "penalty" ? chance(g) * 2 - 1 : 0 });
  } else if (g.phase === PHASE.shot && --g.left <= 0) verdict(g, false);
  choose(g);
  for (let s = 0; s < SEATS; s += 1) {
    const raw = seats[s] ?? IDLE, now = unpack(raw), was = unpack(g.held[s]);
    g.held[s] = raw;
    if (!holds(g, s)) continue;
    if (g.phase === PHASE.play && g.rules.cards && now.card && !was.card) {
      const at = s * 2 + now.card - 1, card = g.hand[at];
      if (now.card < 3 && card) { g.hand[at] = 0; play(g, s, card); }
    }
    // Without the ball the kick button gives you the man closest to it.
    if (g.people[s] && g.phase === PHASE.play && now.kick && !was.kick) {
      const m = g.men[g.pick[s]], holder = owner(g);
      if (m && Math.hypot(m.x - g.ball.x, m.z - g.ball.z) > 5 && (holder < 0 || teamOf(holder) !== seatTeam(s))) {
        const next = nearest(g, seatTeam(s), g.ball.x + g.ball.vx * .4, g.ball.z + g.ball.vz * .4, i => taken(g, s)(i) || i === g.pick[s]);
        if (next >= 0) { g.pick[s] = next; g.men[next].was = raw; happen(g, "swap", s, next); }
      }
    }
    // Far away from everything: you get somebody who can do something about it.
    if (g.people[s] && g.phase === PHASE.play && !now.kick && g.tick % 20 === s) {
      const m = g.men[g.pick[s]], holder = owner(g), far = m ? Math.hypot(m.x - g.ball.x, m.z - g.ball.z) : 0;
      if (far > (now.x || now.z ? 21 : 12) && (holder < 0 || teamOf(holder) !== seatTeam(s))) {
        const next = nearest(g, seatTeam(s), g.ball.x, g.ball.z, taken(g, s));
        if (next >= 0 && next !== g.pick[s] && Math.hypot(g.men[next].x - g.ball.x, g.men[next].z - g.ball.z) < far - 7) { g.pick[s] = next; g.men[next].was = raw; happen(g, "swap", s, next); }
      }
    }
  }
  const steered = Array(MEN).fill(-1);
  g.pick.forEach((i, s) => { if (g.people[s] && i >= 0) steered[i] = s; });
  if (g.phase !== PHASE.shot) {
    for (let i = 0; i < MEN; i += 1) {
      const m = g.men[i];
      if (!m.on || isKeeper(i)) continue;
      const s = steered[i], raw = s >= 0 ? g.held[s] : men?.[i] ?? m.was;
      walk(g, i, raw, s >= 0);
    }
  } else g.men.forEach((m, i) => { if (m.on && !isKeeper(i)) slow(m, 20); });
  keep(g, 0); keep(g, 11);
  meet(g);
  if (g.phase !== PHASE.set) roll(g);
  if (g.phase === PHASE.set || g.phase === PHASE.over) return;
  const { ball } = g;
  if (g.phase === PHASE.shot) {
    const end = ball.x > 0 ? 1 : -1;
    if (ball.x * end > PITCH.x + ball.r * .9) verdict(g, Math.abs(ball.z) < mouth(g, 3 - g.set.team) && ball.y < PITCH.bar + .1);
    return;
  }
  if (g.phase !== PHASE.play) return;
  machinery(g);
  article(g);
  if (g.phase !== PHASE.play) return;
  if (Math.abs(ball.x) > PITCH.x + ball.r * .9) { behind(g); return; }
  if (Math.abs(ball.z) > PITCH.z + ball.r) {
    const team = g.last >= 0 ? 3 - teamOf(g.last) : 1;
    happen(g, "throw", -1, team);
    halt(g, 1, team, clamp(ball.x, 1 - PITCH.x, PITCH.x - 1), Math.sign(ball.z) * PITCH.z, 1.1);
    return;
  }
  if (g.clock > 0) g.clock -= 1;
  // The whistle waits a moment while somebody is about to score.
  else if (Math.abs(ball.x) < 27 || (g.left = g.hands < 0 ? g.left + 1 : 0) > 5 * RATE) {
    g.phase = PHASE.half; g.left = 4 * RATE;
    if (g.half === 1) happen(g, "half"); else if (g.rules.mode === "both" && g.s1 === g.s2) happen(g, "draw"); else finish(g);
  }
}
// The ball is over the goal line: a goal, a corner or a goal kick.
function behind(g) {
  const { ball } = g, end = ball.x > 0 ? 1 : -1, defender = goalTeam(g, end), team = 3 - defender;
  if (Math.abs(ball.z) < mouth(g, defender) && ball.y < PITCH.bar + .1) {
    if (team === 1) g.s1 += 1; else g.s2 += 1;
    g.set.team = team;
    g.phase = PHASE.goal; g.left = Math.round(5 * RATE); g.hands = -1; g.flags = 0;
    happen(g, "goal", g.last, team);
    return;
  }
  const side = Math.sign(ball.z) || 1;
  if (g.last >= 0 && teamOf(g.last) === defender) { happen(g, "corner", -1, team); halt(g, 2, team, end * (PITCH.x - .3), side * (PITCH.z - .3), 1.8); } else { happen(g, "goalkick", -1, defender); halt(g, 3, defender, end * (PITCH.x - PITCH.small), side * 3, 1.4); }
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
const COUNTS = ["on", "hold", "ready", "slide", "down", "rest", "card", "was"];
const WHOLE = ["tick", "phase", "left", "clock", "half", "s1", "s2", "rng", "last", "prev", "hands", "flags", "count", "first"];
const hundred = value => Math.round(value * 100);
export const freeze = g => ({
  w: WHOLE.map(key => Math.round(g[key])), b: BALL.map(key => hundred(g.ball[key])),
  m: g.men.map(m => (m.on ? [...FINE.map(key => hundred(m[key])), ...COUNTS.map(key => Math.round(m[key])), Math.min(99, g.tick - m.ball)] : m.card)),
  p: g.pick, u: g.people, k: g.hand, i: g.held,
  s: Object.values(g.set).map(hundred), o: Object.values(g.so).map(Math.round),
  h: g.hex.flatMap((until, i) => (until > g.tick ? [i, until] : [])),
  c: Object.values(g.crate).map(hundred), f: g.press.left ? Object.values(g.press).map(hundred) : 0, e: g.events
});
// Another browser's word for it. Anything that is not a sensible number is refused.
export function thaw(data, rules) {
  const list = (value, count) => Array.isArray(value) && value.length === count && value.every(item => Number.isFinite(item) && Math.abs(item) < 1e13);
  const size = FINE.length + COUNTS.length + 1;
  if (!data || !list(data.w, WHOLE.length) || !list(data.b, BALL.length) || !Array.isArray(data.m) || data.m.length !== MEN || !data.m.every(m => Number.isInteger(m) || list(m, size))
    || !list(data.p, SEATS) || !list(data.u, SEATS) || !list(data.k, SEATS * 2) || !list(data.i, SEATS) || !list(data.s, 6) || !list(data.o, 6)
    || !Array.isArray(data.h) || data.h.length > CARDS.length * 4 || !data.h.every(Number.isInteger) || !list(data.c, 6) || (data.f !== 0 && !list(data.f, 4))
    || !Array.isArray(data.e) || data.e.length > 14 || !data.e.every(e => Array.isArray(e) && e.length === 5 && /^[a-z]{1,10}$/.test(e[2]) && [e[0], e[1], e[3], e[4]].every(Number.isFinite))) return null;
  const g = createMatch({ ...rules, mode: "match", people: data.u });
  g.rules.mode = rules.mode;
  WHOLE.forEach((key, i) => { g[key] = data.w[i]; });
  if (!Object.values(PHASE).includes(g.phase) || ![g.last, g.prev, g.hands].every(i => Number.isInteger(i) && i >= -1 && i < MEN) || !data.p.every(i => Number.isInteger(i) && i >= -1 && i < MEN)) return null;
  BALL.forEach((key, i) => { g.ball[key] = data.b[i] / 100; });
  g.ball.r = clamp(g.ball.r, .1, 1.3);
  g.men.forEach((m, i) => {
    const from = data.m[i];
    if (!Array.isArray(from)) { m.on = 0; m.card = from; return; }
    FINE.forEach((key, k) => { m[key] = from[k] / 100; });
    COUNTS.forEach((key, k) => { m[key] = from[FINE.length + k]; });
    m.on = 1;
    m.ball = g.tick - from[size - 1];
  });
  g.pick = data.p.slice(); g.people = data.u.map(value => (value ? 1 : 0)); g.held = data.i.map(value => (valid(value) ? value : IDLE));
  g.hand = data.k.map(card => (CARDS[card] ? card : 0));
  Object.keys(g.set).forEach((key, i) => { g.set[key] = data.s[i] / 100; });
  if (!KINDS[g.set.kind] || ![1, 2].includes(g.set.team) || !(g.set.by >= -1 && g.set.by < MEN)) return null;
  Object.keys(g.so).forEach((key, i) => { g.so[key] = data.o[i]; });
  g.hex.fill(0);
  for (let i = 0; i + 1 < data.h.length; i += 2) if (data.h[i] >= 2 && data.h[i] < g.hex.length) g.hex[data.h[i]] = data.h[i + 1];
  Object.keys(g.crate).forEach((key, i) => { g.crate[key] = data.c[i] / 100; });
  g.press.left = 0;
  if (data.f) Object.keys(g.press).forEach((key, i) => { g.press[key] = data.f[i] / 100; });
  g.events = data.e.slice();
  return g;
}
