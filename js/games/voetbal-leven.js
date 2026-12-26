// What a body goes through besides football: dying for real unless somebody brings it round, being
// arrested, a full bladder, what is in its pockets, an evening in the pub, and one illness that
// ends with a bang. No drawing and no sound here; the engine hands over its own tools (see bottom of it).
const RATE = 60;
// A short order from somebody who plays himself: goes where the number of a dance normally is, above 100.
export const ORDER = { hit: 1, miss: 2, pub: 3, insulin: 4, scooter: 5, pee: 6, joint: 7, pill: 8, powder: 9 };
export const GONE = { cartel: 1, pub: 2, shop: 3, jail: 4 };
// How long somebody can still be saved, how many beats that takes, and how many may go wrong.
export const SOUL = 26 * RATE, BEATS = 8, FAULTS = 4;
export const HEAT = 12, MARCH = 7 * RATE, TRIP = 25 * RATE, RUSH = 12 * RATE, PENS = 3, FULL = 1000;
export const beatOf = m => ({ good: m.beat % 16, bad: Math.floor(m.beat / 16) });
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createLife({ PHASE, PITCH, MEN, MOB, REF, SORT, FUEL, alive, teamOf, isKeeper, seatOf, bodyOf, thugAt, robot, minute, happen, chance, spread, die, knock, hurt, push, crack, ail, enter, run, roam, letGo, holderOf, bail, closeSky, taking }) {
  const late = g => (g.so.on ? (g.half > 2 ? 121 : 91) + g.so.n : minute(g)), long = (g, minutes) => Math.round(g.rules.minutes * 30 * RATE * minutes / 45);
  const fat = (g, m) => (m.sugar ? clamp((late(g) - m.sugar + 1) / 70, 0, 1) : 0);
  const free = (g, i) => { const m = g.men[i]; return alive(m) && !m.down && !m.fit && !m.chute && !m.hung && !m.rise && !m.out && !m.cpr && g.bus.by !== i && g.skyBy !== i && !robot(g, i); };

  // Off the pitch for a while. Whoever plays himself goes on as somebody else in the meantime.
  function take(g, i, why, ticks) {
    const m = g.men[i], by = holderOf(g, i); if (why === GONE.shop) m.own = seatOf(g, i) + 1; if (by >= 0) letGo(g, by); if (m.grip) letGo(g, i);
    if (g.bus.by === i) bail(g); if (g.skyBy === i) closeSky(g); if (g.hands === i) g.hands = -1; if (g.last === i) g.last = -1; if (g.to === i) g.to = -1;
    Object.assign(m, { gone: why, away: ticks, out: 0, cpr: 0, x: clamp(m.x, -40, 40), z: (m.z > 0 ? 1 : -1) * 75, y: 0, vx: 0, vy: 0, vz: 0, down: 0, slide: 0, jab: 0, hold: 0, ready: 0, box: 0, cry: 0, pull: 0, flung: 0, wheeze: 0, belly: 0, wee: 0, mess: 0, burn: 0, dance: 0, bleed: 0, neck: 0, slap: 0, hung: 0, roll: 0 });
  }
  function back(g, i, x, z) { const m = g.men[i]; Object.assign(m, { gone: 0, away: 0, x, z, y: 0, vx: 0, vz: 0, vy: 0, hp: Math.max(60, m.hp), a: z > 0 ? -Math.PI / 2 : Math.PI / 2 }); }

  /* Dead, or nearly ------------------------------------------------------------------------------ */
  function fall(g, k, by) {
    if (by >= 0 && by < MEN && by !== k) crime(g, by, k === REF ? 6 : 3);
    if (k >= MEN) return; const m = g.men[k]; m.cpr = m.out = m.ride = m.wee = 0;
    if (!g.rules.forever || g.so.on || g.crater || m.soul || m.grave || isKeeper(k) || robot(g, k) || m.cut & 16 || m.hp < -70) return;
    // Some of them. A team that has lost five for good is left alone.
    if (chance(g) > .34 || g.men.filter((o, n) => o.grave && teamOf(n) === teamOf(k)).length > 4 || g.men.filter(o => o.soul).length > 1) return;
    m.soul = SOUL; m.beat = 0; happen(g, "critical", k, by);
  }
  const lost = (g, k) => { const m = g.men[k]; m.soul = m.beat = 0; m.grave = 1; happen(g, "grave", k); };
  function saving(g) {
    g.men.forEach((m, k) => {
      if (m.duty > 0) m.duty -= 1;
      if (!m.soul) return; if (m.hp > 0) { m.soul = 0; return; }
      if (g.so.on) { m.soul = 0; m.grave = 1; return; }
      if (m.hp < -180 || m.cut & 16) { lost(g, k); return; }
      const i = g.men.findIndex(o => o.cpr === k + 1), o = g.men[i];
      if (o && (!alive(o) || o.down || o.fit || o.hung)) { o.cpr = 0; return; }
      if (![PHASE.play, PHASE.stop, PHASE.set].includes(g.phase)) return;
      if (!o) {
        if (--m.soul <= 0) { lost(g, k); return; }
        if (m.y || m.down > 60 || g.tick % 12) return;
        const list = g.men.map((_, n) => n).filter(n => teamOf(n) === teamOf(k) && !isKeeper(n) && free(g, n) && !taking(g, n)).map(n => ({ n, d: Math.hypot(g.men[n].x - m.x, g.men[n].z - m.z) })).sort((a, b) => a.d - b.d);
        // Somebody who plays himself has to. Nobody asks whether it suits him.
        const pick = list.find(q => seatOf(g, q.n) >= 0 && !g.men[q.n].duty && q.d < 60) || list.find(q => seatOf(g, q.n) < 0 && q.d < 45); if (!pick) return;
        const h = g.men[pick.n]; h.cpr = k + 1; h.duty = 32 * RATE; m.beat = 0; h.hold = h.ready = h.slide = h.jab = h.box = h.cry = h.pull = 0; if (h.grip) letGo(g, pick.n); happen(g, "duty", pick.n, k); return;
      }
      // Machines do not feel the beat either, but they do count.
      if (kneels(g, i) && seatOf(g, i) < 0 && g.tick % 34 === 0) press(g, i, chance(g) < .74);
      if (!kneels(g, i) && g.tick % 3 === 0 && --m.soul <= 0) { o.cpr = 0; lost(g, k); }
    });
  }
  const kneels = (g, i) => { const m = g.men[i], o = g.men[m.cpr - 1]; return !!o && Math.hypot(o.x - m.x, o.z - m.z) < 1.15; };
  function press(g, i, good) {
    const m = g.men[i], k = m.cpr - 1, o = g.men[k]; if (!o?.soul || !kneels(g, i)) return;
    o.beat += good ? 1 : 16; const { good: hits, bad } = beatOf(o); happen(g, good ? "pump" : "offbeat", i, hits);
    if (bad >= FAULTS) { m.cpr = 0; lost(g, k); return; }
    if (hits < BEATS) return;
    m.cpr = 0; Object.assign(o, { hp: 60, soul: 0, beat: 0, down: 46, bleed: 0, burn: 0, neck: 0, fit: 0, foe: -1, wheeze: 0, belly: 0 }); happen(g, "revived", k, i);
  }

  /* Crimes --------------------------------------------------------------------------------------- */
  // Every blow is written down. When there is enough of it, they come for everybody on the list at once.
  function crime(g, i, weight) { const m = g.men[i]; if (!m || !g.rules.police) return; m.crime = Math.min(99, m.crime + weight); g.heat = Math.min(200, g.heat + weight); }
  const wanted = m => alive(m) && m.crime > 1 && !m.chute && !m.hung && !m.rise;
  function law(g) {
    if (g.police < 0) { g.police += 1; return; }
    if (!g.police) {
      // Somebody watches the whole match, second by second.
      if (!g.rules.police || g.tick % RATE || g.heat < HEAT || g.so.on || g.phase !== PHASE.play || g.tick < 30 * RATE || g.purge || g.crater || g.nuke > 0) return;
      const list = g.men.filter(wanted).length; if (!list) { g.heat = Math.max(0, g.heat - 1); return; }
      const count = clamp(6 + list * 2, 8, 18); let n = 0;
      for (let q = 54; q > 4 && n < count; q -= 1) { const j = thugAt(q); if (g.mob[j].on) continue; const sz = n % 2 ? 1 : -1; enter(g, j, SORT.police, clamp(g.ball.x + (n - count / 2) * 2.6, -50, 50), sz * (PITCH.edgeZ + 1.5), 0); n += 1; }
      if (n) { g.police = 1; g.caught = 0; happen(g, "police", -1, list); } return;
    }
    g.police += 1; if (g.so.on || g.crater) g.mob.forEach(m => { if (m.kind === SORT.police) m.on = 0; });
    if (g.police > 60 && !g.mob.some(m => m.on && m.kind === SORT.police && m.hp > 0)) { if (g.caught) happen(g, "caught", -1, g.caught); g.police = -75 * RATE; g.heat = 0; g.men.forEach(m => { m.crime = 0; }); }
  }
  function officer(g, m, j) {
    m.t += 1; const nobodyLeft = !g.men.some(wanted) && !g.mob.some(o => alive(o) && [SORT.thug, SORT.fan, SORT.front].includes(o.kind));
    if (m.t > 24 * RATE || m.mate || nobodyLeft) { if (run(m, m.x, m.z > 0 ? 44 : -44, m.mate ? 4.6 : 7) < 4) m.on = 0; return; }
    const ok = k => (k < MEN ? wanted(g.men[k]) && !isKeeper(k) : k >= 0 && alive(bodyOf(g, k)) && bodyOf(g, k).kind !== SORT.police);
    if (!ok(m.to) || (g.tick + j * 7) % 50 === 0) {
      let least = 1e9; m.to = -1; for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (!o.on || !ok(k) || k >= MEN && ![SORT.thug, SORT.fan, SORT.front].includes(o.kind)) continue; const d = Math.hypot(o.x - m.x, o.z - m.z) - (k < MEN ? Math.min(12, o.crime) : 0) + g.mob.filter(q => q !== m && q.on && q.kind === SORT.police && q.to === k).length * 5; if (d < least) { least = d; m.to = k; } }
    }
    const o = m.to >= 0 ? bodyOf(g, m.to) : null; if (!o) { run(m, 0, m.z * .5, 4); return; }
    if (run(m, o.x + o.vx * .2, o.z + o.vz * .2, 8.7) > 1.35 || o.y > .6 || m.reel || m.cool) return;
    if (m.to >= MEN) { happen(g, "cuffed", m.to, MEN + j); o.on = 0; m.mate = 1; return; }
    const k = m.to, team = teamOf(k); if (g.men.filter((q, n) => teamOf(n) === team && alive(q)).length < 5) { o.crime = 0; return; }
    // First the stick, then the van.
    if (!o.down) { knock(g, k, (o.x - m.x) * 2, (o.z - m.z) * 2, 1.4, 80, MEN + j); m.cool = 40; happen(g, "baton", k, MEN + j); return; }
    happen(g, "cuffed", k, MEN + j); o.crime = 0; g.caught += 1; m.mate = 1; take(g, k, GONE.jail, seatOf(g, k) >= 0 ? 16 * RATE : 24 * RATE);
  }

  /* The pub ----------------------------------------------------------------------------------------- */
  // A whole team walks off, stays away for ten minutes on the clock, and comes back in that state.
  function round(g) {
    for (const team of [1, 2]) {
      const key = `pub${team}`, mine = (m, i) => teamOf(i) === team; if (g[key] < 0) { g[key] += 1; continue; }
      if (!g[key]) { if (g.rules.pub && g.phase === PHASE.play && !g.so.on && g.tick > 25 * RATE && !g.people.some((yes, s) => yes && (s < 4 ? 1 : 2) === team) && chance(g) < 1 / (420 * RATE)) thirst(g, team, -1); continue; }
      g[key] += 1; const home = () => g.men.forEach((m, i) => { if (!mine(m, i)) return; m.out = 0; if (m.gone !== GONE.pub) return; back(g, i, PITCH.edgeX - 2, clamp((i % 11 - 5) * 1.3, -8, 8)); m.a = Math.PI; m.drunk = 66 * RATE; m.need = Math.max(m.need, 700); if (seatOf(g, i) >= 0 || i % 3 === 0) { m.weed += 1; m.pill += i % 2; m.powder += 1 - i % 2; } });
      if (g.so.on || g.crater) { home(); g[key] = -60 * RATE; continue; }
      if (g[key] === MARCH) g.men.forEach((m, i) => { if (mine(m, i) && m.out) { if (alive(m) && !m.fit && !m.chute && !m.cpr) take(g, i, GONE.pub, 0); m.out = 0; } });
      if (g[key] > MARCH + long(g, 10)) { home(); happen(g, "pubback", -1, team); g[key] = -90 * RATE; }
    }
  }
  function thirst(g, team, by) {
    const key = `pub${team}`; if (g[key] || !g.rules.pub || g.so.on || g.phase !== PHASE.play) { if (by >= 0) happen(g, "pubno", by, g[key] < 0 ? Math.ceil(-g[key] / RATE) : 0); return; }
    g[key] = 1; g.men.forEach((m, i) => { if (teamOf(i) === team && !isKeeper(i) && alive(m) && !m.fit && !robot(g, i)) { m.out = 1; m.cry = m.pull = m.box = 0; } }); happen(g, "pubgo", by, team);
  }

  /* What comes out ------------------------------------------------------------------------------------ */
  // kind: 0 solid, 1 what he had for lunch, 2 thin and yellow, 3 thin and brown. The oldest goes first.
  function mess(g, x, z, kind, by, size = 1) {
    const old = g.rockets.filter(item => item[8] === 15); if (old.length > 13) g.rockets.splice(g.rockets.indexOf(old[0]), 1);
    if (g.rockets.length < 30) g.rockets.push([clamp(x, -55, 55), 0, clamp(z, -36, 36), 0, kind, size, by, 0, 15]);
  }
  function bladder(g, m, i, person) {
    if (!g.rules.runs || g.so.on) { m.wee = 0; return; }
    if (g.tick % (person ? 6 : 34) === i % 6 && m.need < FULL) m.need += chance(g) < .8 ? 1 : 2;
    if (g.phase === PHASE.play && chance(g) < 1 / ((person ? 150 : 2400) * RATE)) { m.need = FULL; happen(g, "bladder", i); }
    if (!m.wee && m.need >= FULL) { m.wee = person || chance(g) < .4 ? 2 : 1; happen(g, m.wee === 2 ? "wetself" : "pee", i); }
    if (!m.wee) return; if (m.down || m.need <= 0) { m.wee = 0; return; }
    m.need = Math.max(0, m.need - 5); if (m.need % 110 < 5) { const far = m.wee === 2 ? .15 : 1.25; mess(g, m.x + Math.cos(m.a) * far + spread(g) * .2, m.z + Math.sin(m.a) * far + spread(g) * .2, 2, i, m.wee === 2 ? .7 : 1); }
  }

  /* Sugar -------------------------------------------------------------------------------------------- */
  function wheel(g) {
    if (!g.rules.sugar || g.rules.mode === "pens") return;
    if (g.tick === 24) g.pick.forEach((i, s) => { if (!g.people[s] || i < 0) return; const bad = chance(g) < .01; happen(g, "wheel", i, bad ? 1 : 0); if (bad) g.men[i].sugar = 1; });
    // One chance in five over the whole match, spread over its ninety minutes. One of the others as well.
    if (g.phase !== PHASE.play || g.so.on || g.clock % Math.round(g.rules.minutes * 30 * RATE / 45) !== 0) return;
    const fall2 = i => { if (i < 0 || !alive(g.men[i]) || g.men[i].sugar || isKeeper(i) || robot(g, i)) return; if (chance(g) < 1 - .8 ** (1 / 89)) sick(g, i); };
    g.pick.forEach((i, s) => { if (g.people[s]) fall2(i); }); const other = Math.floor(chance(g) * MEN); if (seatOf(g, other) < 0) fall2(other);
  }
  function sick(g, i) { Object.assign(g.men[i], { sugar: minute(g) + 1, glu: 90, puls: 80, pens: PENS }); happen(g, "sugar", i); }
  function illness(g, m, i, input, person) {
    const f = fat(g, m), fast = Math.hypot(m.vx, m.vz), runs = input.sprint && fast > 5; if (!m.puls) Object.assign(m, { puls: 80, glu: Math.max(90, m.glu), pens: PENS });
    if (g.tick % 6 === 0) {
      m.glu = clamp(m.glu + (person ? .9 : .5) + f * .5 - (fast > 3 ? .5 : 0), 10, 330); const want = 72 + fast * 6 + f * (28 + fast * 9) + (m.glu > 200 ? (m.glu - 200) * .22 : 0) + (m.rush ? 45 : 0); m.puls = clamp(m.puls + (want - m.puls) * .06, 40, 230);
      if (m.glu > 200 && m.need < FULL) m.need += 1;
    }
    if (f > .55) input.sprint = false; if (runs) m.fuel -= f * 3.4; if (m.ride) input.slide = input.jump = input.slap = false;
    if (g.tick % RATE === i) {
      if (!m.ride && f > .3 && fast > 3.5 && chance(g) < .01 + f * .045) { crack(g, i, -1, 1); happen(g, "creak", i); }
      if (f > .25 && m.puls > 168 && chance(g) < .03 + (m.puls - 168) * .002) { ail(g, i, true); return; }
      if (!person && m.glu > 210 && m.pens) order(g, m, i, ORDER.insulin); if (!person && f > .6 && !m.ride && chance(g) < .03) order(g, m, i, ORDER.scooter);
    }
    if (m.glu < 32 && !m.down) { m.glu = 75; m.down = 150; happen(g, "hypo", i); }
    if (f > .78 && !m.ride) { m.ride = 2; happen(g, "rollup", i); }
    // Round enough to roll, and hard to stop. Whoever stands in the way is a pin.
    if (m.ride === 2 && fast > 4.5) g.men.forEach((o, k) => { if (k !== i && alive(o) && !o.down && !o.y && Math.hypot(o.x - m.x, o.z - m.z) < 1.5) { knock(g, k, m.vx * .8, m.vz * .8, 2.6, 60, i); happen(g, "strike", i, k); } });
  }
  // After seventy minutes of it: everywhere at once, all of it.
  function burst(g) {
    if (g.boom > 0) g.boom = g.boom > 900 ? 0 : g.boom + 1; if (!g.rules.sugar || g.crater) return;
    const now = late(g), last = !g.so.on && now >= 90 && g.clock < 150 && !(g.rules.mode === "both" && g.s1 === g.s2);
    const i = g.men.findIndex(m => alive(m) && m.sugar && !m.chute && (now >= m.sugar + 69 && (!g.so.on || g.phase === PHASE.set) || last || g.so.on && g.so.n >= 2 && g.phase === PHASE.set)); if (i < 0 || g.phase !== PHASE.play && g.phase !== PHASE.set) return;
    const m = g.men[i], { x, z } = m; Object.assign(g, { boom: 1, boomX: Math.round(x * 10), boomZ: Math.round(z * 10) }); happen(g, "kaboom", i, Math.round((x + 60) * 10) * 1e4 + Math.round((z + 60) * 10));
    m.sugar = m.ride = 0; m.cut = 31; m.hp = -390; die(g, i, -1); m.soul = 0; if (g.rules.forever) m.grave = 1; m.y = .1; m.vy = 9;
    for (let k = 0; k < MEN + MOB; k += 1) { const o = bodyOf(g, k); if (k === i || !o.on || o.gone || k === g.bus.by) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || .1, near = Math.max(.1, 1 - d / 75); if (d < 9 && alive(o)) hurt(g, k, i < 0 ? -1 : -1, 34, 0, 0, 0, .1); knock(g, k, dx / d * 15 * near, dz / d * 15 * near, 2 + 6 * near, Math.round(50 + 80 * near), -1); }
    const dx = g.ball.x - x, dz = g.ball.z - z, d = Math.hypot(dx, dz) || 1; if (g.phase === PHASE.play) push(g, -1, dx / d * 26, 9, dz / d * 26);
    for (let n = 0; n < 13; n += 1) { const q = n * 2.4, r = 1 + n * 1.5; mess(g, x + Math.cos(q) * r, z + Math.sin(q) * r, n % 4, i, 1.6); }
  }

  /* Orders, and what they do to somebody ---------------------------------------------------------------- */
  function order(g, m, i, what) {
    if (what === ORDER.hit || what === ORDER.miss) { press(g, i, what === ORDER.hit); return; }
    if (m.hp <= 0) return; const empty = () => happen(g, "empty", i);
    if (what === ORDER.pub) thirst(g, teamOf(i), i);
    else if (what === ORDER.pee) { if (g.rules.runs && !m.wee && !m.down) { if (m.need > 120) { m.wee = 1; happen(g, "pee", i); } else happen(g, "nopee", i); } }
    else if (what === ORDER.insulin) { if (!m.sugar || m.pens < 1) { empty(); return; } m.pens -= 1; m.glu = Math.max(10, m.glu - 95); happen(g, "insulin", i, m.pens); }
    else if (what === ORDER.scooter) { if (!m.sugar || fat(g, m) < .35 || m.ride === 1 || g.so.on || g.phase !== PHASE.play || !free(g, i)) { happen(g, "taxino", i); return; } happen(g, "taxi", i); take(g, i, GONE.shop, long(g, 20)); }
    else if (!g.rules.booze || m.down) return;
    else if (what === ORDER.joint) { if (!m.weed) { empty(); return; } m.weed -= 1; m.high = Math.min(66 * RATE, m.high + 22 * RATE); m.hp = Math.min(100, m.hp + 15); happen(g, "smoke", i, Math.ceil(m.high / (22 * RATE))); }
    else if (what === ORDER.pill) { if (!m.pill) { empty(); return; } m.pill -= 1; m.trip = TRIP; happen(g, "pill", i); }
    else if (what === ORDER.powder) { if (!m.powder) { empty(); return; } m.powder -= 1; m.rush = RUSH; m.fuel = FUEL; happen(g, "powder", i); }
  }
  // Before he takes a step. True: he is busy with something else, and stays where he is.
  function steer(g, m, i, input, person) {
    if (m.trip > 0) { m.trip -= 1; if (!person && m.trip % 240 < 70) Object.assign(input, { x: 0, z: 0, act: 0, dance: 1 + i % 8 }); const q = Math.sin(g.tick * .06 + i) * .3, { x, z } = input; input.x = x * Math.cos(q) - z * Math.sin(q); input.z = x * Math.sin(q) + z * Math.cos(q); }
    if (m.rush > 0) { m.rush -= 1; m.fuel = Math.max(m.fuel, FUEL * .5); if (!m.rush) { m.fuel = -130; m.reel = 60; happen(g, "comedown", i); if (chance(g) < .16) ail(g, i, true); } }
    if (m.sugar && m.hp > 0 && !g.so.on) illness(g, m, i, input, person); if (m.hp > 0) bladder(g, m, i, person);
    if (m.wee === 1) { input.x *= .3; input.z *= .3; input.sprint = false; if (!person) input.x = input.z = 0; }
    if (m.out && !m.down) { const dx = PITCH.edgeX - m.x, dz = clamp(m.z, -3, 3) - m.z, d = Math.hypot(dx, dz) || 1; Object.assign(input, { x: dx / d, z: dz / d, sprint: true, act: 0, tackle: false, slide: false, dance: 0, aim: null }); m.fuel = Math.max(m.fuel, 300); if (m.x > PITCH.edgeX - 2.6) { take(g, i, GONE.pub, 0); return true; } return false; }
    if (!m.cpr) return false; const o = g.men[m.cpr - 1]; if (!o?.soul || m.down) { m.cpr = 0; return false; }
    if (g.phase !== PHASE.play && g.phase !== PHASE.stop && g.phase !== PHASE.set) return false;
    const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1; Object.assign(input, { x: dx / d, z: dz / d, sprint: d > 3, act: 0, tackle: false, slide: false, jump: false, slap: false, grab: false, dance: 0, aim: null }); m.fuel = Math.max(m.fuel, 200);
    if (d > 1.05) return false; m.a = Math.atan2(dz, dx); m.vx *= .6; m.vz *= .6; m.run = 0; return true;
  }
  const pace = (g, m) => { const f = fat(g, m); return (m.ride === 1 ? 1.12 : m.ride === 2 ? 1.25 : 1 - f * .68) * (m.trip ? 1.1 : 1) * (m.rush ? 1.36 : 1); };
  function live(g) {
    saving(g); law(g); round(g); wheel(g); burst(g);
    // Full pockets for whoever plays himself.
    if (g.tick === 20 && g.rules.booze) g.pick.forEach((i, s) => { if (g.people[s] && i >= 0) Object.assign(g.men[i], { weed: 2, pill: 1, powder: 1 }); });
    g.men.forEach((m, i) => { if (!m.away || !m.gone) return; m.away -= 1; if (m.away > 0 && !g.so.on && !g.crater) return; const shop = m.gone === GONE.shop, side = i % 2 ? 1 : -1; back(g, i, clamp(m.x, -40, 40), side * (PITCH.edgeZ - 2)); if (shop) m.ride = 1; happen(g, shop ? "scooter" : "freed", i); reclaim(g, m, i); });
    // Whoever rode off to the shop himself drives back onto the pitch himself.
    function reclaim(g2, m, i) { const s = m.own - 1; m.own = 0; if (s >= 0 && g2.people[s] && !g2.men[g2.pick[s]]?.grip && !g2.men[g2.pick[s]]?.cpr) { g2.pick[s] = i; m.was = g2.held[s]; } }
  }
  // Nobody left to play with, while half of them are only out for a moment: then they come back now.
  function recall(g, team) { let any = 0; g.men.forEach((m, i) => { if (teamOf(i) === team && m.on && m.hp > 0 && m.gone > 1) { const shop = m.gone === GONE.shop; back(g, i, clamp(m.x, -40, 40), (i % 2 ? 1 : -1) * (PITCH.edgeZ - 2)); if (shop) m.ride = 1; any += 1; } }); return any; }
  // Somebody goes on as another man: what he had, and what he has, goes along.
  function inherit(old, m) { for (const key of ["sugar", "glu", "puls", "pens", "weed", "beer", "pill", "powder", "duty"]) { m[key] = old[key]; old[key] = 0; } }
  return { fall, live, steer, order, officer, pace, fat, mess, crime, inherit, recall };
}
