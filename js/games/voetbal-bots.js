// The footballers nobody steers. They look at the match and press the same buttons a person
// has, so they cannot do anything a person could not. Only the browser that runs the match
// lets them think (see voetbal-net.js); the others keep pressing what a bot pressed last
// until they hear more.
import { PITCH, PHASE, KINDS, HOLD, IDLE, MEN, PLACES, ACT, pack, teamOf, isKeeper, dirOf, line, owner, seatOf, seatTeam, passSpeed, alive } from "./voetbal-engine.js?v=editie-33";

// pace, ticks between thoughts, aim error, tackles, how well they judge a situation
const LEVELS = [null,
  { pace: .84, delay: 24, error: .2, tackle: .3, sense: .55 }, { pace: .92, delay: 16, error: .12, tackle: .5, sense: .78 }, { pace: .97, delay: 12, error: .07, tackle: .68, sense: .92 },
  { pace: 1, delay: 9, error: .04, tackle: .85, sense: 1 }, { pace: 1, delay: 9, error: .04, tackle: .85, sense: 1 }];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const PRESS = { [ACT.pass]: "pass", [ACT.shoot]: "shoot", [ACT.lob]: "lob" };

export function createMinds(random = Math.random) {
  const minds = Array.from({ length: MEN }, () => ({ next: 0, x: 0, z: 0, sprint: false, act: null, push: "", spotAt: 0, spot: null, run: 0 }));
  const teams = [null, { chase: -1, cover: -1, times: [] }, { chase: -1, cover: -1, times: [] }];
  let planned = -99, since = 0, celebrate = 0;
  const skillOf = level => LEVELS[level] || LEVELS[2];
  const foesOf = team => (team === 1 ? 11 : 0), baseOf = team => (team === 1 ? 0 : 11);

  // The first moment this man could be at the ball, looking ahead in small steps.
  function reach(g, i, pace) {
    const { ball } = g, m = g.men[i], late = m.down / 60 + (m.slide ? .4 : 0) + (m.reel ? .2 : 0), flat = Math.hypot(ball.vx, ball.vz) || 1;
    for (let t = 0; t < 3.2; t += .14) {
      const rolled = Math.max(0, flat * t - 1.3 * t * t) / flat, x = ball.x + ball.vx * rolled, z = ball.z + ball.vz * rolled, y = ball.y + ball.vy * t - 6 * t * t;
      if (y < 2.1 && Math.hypot(x - m.x, z - m.z) < 8.4 * pace * Math.max(0, t - late - .1) + .9) return { t, x, z };
    }
    return { t: 3.2 + far(ball, m) / 8.4 + late, x: ball.x, z: ball.z };
  }
  // Per team: who goes for the ball, who covers behind him.
  function assign(g, levels) {
    for (const team of [1, 2]) {
      const base = baseOf(team), list = [], dir = dirOf(g, team), ownGoal = -dir * PITCH.x;
      let person = null;
      for (let i = base + 1; i < base + 11; i += 1) {
        const m = g.men[i];
        if (!alive(m) || m.fit) continue;
        const at = reach(g, i, skillOf(levels[i]).pace), entry = { i, ...at, t: at.t - (teams[team].chase === i ? .2 : 0) - (g.to === i ? .7 : 0) };
        if (seatOf(g, i) < 0) list.push(entry); else if (!person || at.t < person.t) person = { ...entry, going: m.vx * (at.x - m.x) + m.vz * (at.z - m.z) > 0 || far(m, g.ball) < 3 };
      }
      list.sort((a, b) => a.t - b.t);
      // A bot leaves the ball to a person who is on his way to it, and to whom it was passed.
      const holder = owner(g), theirs = holder >= 0 && teamOf(holder) !== team;
      const leave = person && !theirs && (g.to === person.i || (person.going && person.t < (list[0]?.t ?? 9) + .25));
      const cover = list.filter(item => item.i !== list[0]?.i).sort((a, b) => far(g.men[a.i], { x: (g.ball.x + ownGoal) / 2, z: g.ball.z / 2 }) - far(g.men[b.i], { x: (g.ball.x + ownGoal) / 2, z: g.ball.z / 2 }))[0];
      Object.assign(teams[team], { chase: leave ? -1 : list[0]?.i ?? -1, at: list[0], cover: cover?.i ?? -1 });
    }
  }

  /* Without the ball --------------------------------------------------------------------- */
  // Where this man belongs in the shape of the team right now.
  function home(g, i) {
    const team = teamOf(i), dir = dirOf(g, team), [px, pz] = PLACES[i % 11], bx = g.ball.x * dir, last = g.last >= 0 ? teamOf(g.last) : 0, ours = last === team;
    const role = px < -.5 ? 0 : px < 0 ? 1 : 2;       // defence, midfield, attack
    if (g.phase === PHASE.set || g.phase === PHASE.stop) {
      const kind = KINDS[g.set.kind], mine = g.set.team === team;
      if (kind === "kickoff") return { x: dir * Math.min(-1.5, (px - .34) * PITCH.x * .8), z: pz * 27 };
      // Corner: the tall ones in the box, one short, two stay behind.
      if (kind === "corner") {
        if (mine) { if (role === 0 && i % 11 !== 2 && i % 11 !== 3) return { x: dir * 6, z: pz * 14 }; const n = i % 11; return { x: dir * (PITCH.x - [0, 0, 8, 10, 0, 17, 21, 14, 5.5, 7, 9.5][n]), z: [0, 0, -4, 5, 0, -8, 1, 9, 3, -1, -6][n] * Math.sign(g.set.z || 1) }; }
        const n = i % 11;
        return n === 9 ? { x: dir * -8, z: 0 } : { x: -dir * (PITCH.x - [0, 3.5, 5, 6.5, 3.5, 9, 12, 9, 15, 0, 15][n]), z: [0, -3.4, -2, 2, 3.4, -5, 0, 5, -10, 0, 10][n] };
      }
      if (kind === "throw") return { x: clamp((bx + px * 26 + 6 * (mine ? 1 : -.4)), -PITCH.x + 5, PITCH.x - 6) * dir, z: clamp(g.set.z * .6 + pz * 13, 2 - PITCH.z, PITCH.z - 2) };
    }
    let x = ours ? bx * .72 + [-15, 4, 23][role] + (role === 1 && i % 11 !== 6 ? 5 : 0) : bx * .55 + [-22, -11, 9][role] - (i % 11 === 6 ? 3 : 0);
    const z = ours ? pz * 29 + g.ball.z * .14 : pz * 20 + g.ball.z * .36;
    // The backs come along when the ball is far up the pitch.
    if (ours && Math.abs(pz) > .7 && role === 0 && bx > 5) x += 9;
    // Not further than the line, and never all the way home.
    x = clamp(x, -PITCH.x + 6, Math.min(PITCH.x - 5, line(g, team) - (ours ? .7 : 2)));
    return { x: x * dir, z: clamp(z, 2 - PITCH.z, PITCH.z - 2) };
  }
  function go(g, i, x, z, near = .4, sprint = false) {
    const m = g.men[i], mind = minds[i], dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), size = d < near ? 0 : clamp(d / 2, .35, 1);
    mind.x = d ? dx / d * size : 0; mind.z = d ? dz / d * size : 0;
    mind.sprint = sprint && d > 3;
  }
  const crowd = (g, foes, x, z) => { let near = 12; for (let f = foes + 1; f < foes + 11; f += 1) { const o = g.men[f]; if (alive(o)) near = Math.min(near, Math.hypot(o.x - x, o.z - z)); } return near; };
  // Along the way of a pass: how much sooner the ball is there than the closest opponent, in
  // seconds. Below zero somebody gets in between.
  function margin(g, team, from, x, z, air = false) {
    const d = Math.hypot(x - from.x, z - from.z), foes = foesOf(team), speed = air ? 14 : passSpeed(d) * .86;
    let least = 2;
    for (let f = foes; f < foes + 11; f += 1) {
      const o = g.men[f];
      if (!alive(o) || o.down) continue;
      // Somebody right in front of the foot.
      const ox = o.x - from.x, oz = o.z - from.z, along = (ox * (x - from.x) + oz * (z - from.z)) / (d || 1);
      if (along > .2 && along < 3.2 && Math.abs(ox * (z - from.z) - oz * (x - from.x)) / (d || 1) < .75 + along * .16) least = Math.min(least, air ? -.05 : -.6);
      for (const part of air ? [1] : [.25, .45, .65, .85, 1]) {
        const px = from.x + (x - from.x) * part, pz = from.z + (z - from.z) * part, gap = Math.max(0, Math.hypot(o.x + o.vx * .2 - px, o.z + o.vz * .2 - pz) - .9) / 7 + .12;
        least = Math.min(least, gap - d * part / speed);
      }
    }
    return least;
  }
  // Look for room: a spot around your place where you can be reached and nobody stands.
  function room(g, i, at, dir) {
    const mind = minds[i], team = teamOf(i), limit = line(g, team) - .7, holder = g.men[g.last];
    if (mind.spot && g.tick < mind.spotAt) return { x: at.x + mind.spot.x, z: at.z + mind.spot.z };
    let best = null, most = -1e9;
    for (let k = 0; k < 8; k += 1) {
      const q = random() * 6.28, r = k ? 3 + random() * 7 : 0, x = at.x + Math.cos(q) * r, z = clamp(at.z + Math.sin(q) * r, 1.5 - PITCH.z, PITCH.z - 1.5);
      if (x * dir > limit || Math.abs(x) > PITCH.x - 2) continue;
      const worth = Math.min(7, crowd(g, foesOf(team), x, z)) * 1.1 + clamp(margin(g, team, holder, x, z), -1, .6) * 5 + (x - at.x) * dir * .12 - r * .16;
      if (worth > most) { most = worth; best = { x: x - at.x, z: z - at.z }; }
    }
    mind.spot = best; mind.spotAt = g.tick + 45 + random() * 40;
    return best ? { x: at.x + best.x, z: at.z + best.z } : at;
  }

  /* With the ball --------------------------------------------------------------------------- */
  // What it is worth to have the ball there: closer to goal is better, the middle even more.
  function worthAt(x, z, dir) { const up = (x * dir + PITCH.x) / (PITCH.x * 2), goal = Math.hypot(PITCH.x - x * dir, z); return up * 1.3 + Math.max(0, 1 - goal / 36) * .7 - Math.abs(z) / PITCH.z * .05; }
  const press = (mind, act, power, angle) => { mind.act = { act, left: Math.max(2, Math.round(HOLD * power)), x: Math.cos(angle), z: Math.sin(angle) }; };

  function passes(g, i, dir, skill) {
    const m = g.men[i], team = teamOf(i), base = baseOf(team), limit = line(g, team), found = [];
    for (let k = base; k < base + 11; k += 1) {
      const o = g.men[k], d = far(m, o);
      if (k === i || !alive(o) || o.down || d < 5 || d > 44 || (g.rules.offside && o.x * dir > limit + .1) || (isKeeper(k) && m.x * dir > -18)) continue;
      const t = d / 13, x = clamp(o.x + o.vx * t, 1 - PITCH.x, PITCH.x - 1), z = clamp(o.z + o.vz * t, 1 - PITCH.z, PITCH.z - 1), running = o.vx * dir > 4.5 && x * dir > o.x * dir;
      const call = o.call > 0 ? .3 : 0, person = seatOf(g, k) >= 0 ? .08 : 0;
      for (const air of d > 17 ? [false, true] : [false]) {
        const clear = margin(g, team, m, x, z, air) - (air ? .25 : 0), sure = 1 / (1 + Math.exp(-(clear + .18) * 6)) * (air ? .82 : 1);
        const open = Math.min(6, crowd(g, foesOf(team), x, z)) / 6;
        const value = sure * (worthAt(x, z, dir) + open * .09 + call + person + (running ? .14 : 0)) - (1 - sure) * (.16 + worthAt(-m.x, m.z, dir) * .35) - (isKeeper(k) ? .06 : 0);
        found.push({ k, d, air, sure, value: value + (random() - .5) * .2 * (1 - skill.sense), angle: Math.atan2(z - m.z, x - m.x) });
      }
    }
    return found.sort((a, b) => b.value - a.value);
  }
  function shotWorth(g, i, dir) {
    const m = g.men[i], team = teamOf(i), away = Math.hypot(dir * PITCH.x - m.x, m.z), foes = foesOf(team);
    if (away > 32) return 0;
    const seen = Math.abs(Math.atan2(PITCH.goal - m.z, PITCH.x - m.x * dir) - Math.atan2(-PITCH.goal - m.z, PITCH.x - m.x * dir));
    let blocked = 0;
    for (let f = foes + 1; f < foes + 11; f += 1) {
      const o = g.men[f], part = ((o.x - m.x) * (dir * PITCH.x - m.x) - (o.z - m.z) * m.z) / (away * away);
      if (alive(o) && part > 0 && part < 1 && Math.hypot(m.x + (dir * PITCH.x - m.x) * part - o.x, m.z * (1 - part) - o.z) < .9 + part * 1.2) blocked += 1;
    }
    return clamp(seen * .85 * Math.exp(-away * .028), 0, .8) * (blocked ? .45 ** blocked : 1);
  }
  function shootNow(g, i, dir, skill, plan) {
    const m = g.men[i], mind = minds[i], keeper = g.men[foesOf(teamOf(i))], away = Math.hypot(dir * PITCH.x - m.x, m.z);
    // The corner the keeper is furthest from, unless GEM has other ideas.
    const side = { boven: -1, midden: 0, onder: 1 }[plan?.zone] ?? (random() < .75 ? (keeper.z > 0 ? -1 : 1) : (random() < .5 ? -1 : 1));
    press(mind, ACT.shoot, clamp(.32 + away / 52 + (random() - .5) * skill.error * 2, .2, .95), 0);
    mind.act.z = clamp(side * .82 + (random() - .5) * skill.error * 5, -1, 1); mind.act.x = dir * .7;
  }
  function ballAtFeet(g, i, dir, skill, plan) {
    const m = g.men[i], mind = minds[i], team = teamOf(i), foes = foesOf(team), close = crowd(g, foes, m.x, m.z), bold = ((plan?.risk || 2) - 2) * .03;
    const chanceToScore = shotWorth(g, i, dir), away = Math.hypot(dir * PITCH.x - m.x, m.z), here = worthAt(m.x, m.z, dir);
    if (chanceToScore > .08 - bold || (chanceToScore > (away > 23 ? .055 : .04) - bold && random() < .3) || (away < 27 && chanceToScore > .05 && random() < .05)) { shootNow(g, i, dir, skill, plan); return; }
    // Out wide and deep: bring it in front of the goal.
    const wide = m.x * dir > PITCH.x - 19 && Math.abs(m.z) > 12;
    if (wide && random() < (close < 3 ? .5 : .16)) {
      const box = g.men.filter((o, k) => teamOf(k) === team && k !== i && alive(o) && o.x * dir > PITCH.x - 18 && Math.abs(o.z) < 12).length;
      if (box) { press(mind, ACT.lob, .45, Math.atan2(-m.z, dir * (PITCH.x - 8) - m.x)); return; }
    }
    const list = passes(g, i, dir, skill), best = list[0], give = o => press(mind, o.air ? ACT.lob : ACT.pass, o.air ? clamp((o.d - 16) / 32, .05, 1) : clamp((o.d - 10) / 34, .04, .9), o.angle + (random() - .5) * skill.error);
    // Somebody is asking for it and can be reached: he gets it.
    const asks = list.find(o => g.men[o.k].call > 0 && o.sure > .42);
    if (asks) { give(asks); return; }
    // Seven ways to run with it.
    let run = null, most = -1e9;
    for (let k = -3; k <= 3; k += 1) {
      const q = (dir > 0 ? 0 : Math.PI) + k * .5, dx = Math.cos(q), dz = Math.sin(q), x = m.x + dx * 6, z = m.z + dz * 6;
      if (Math.abs(z) > PITCH.z - 1 || Math.abs(x) > PITCH.x - 1) continue;
      let space = 14;
      for (let f = foes + 1; f < foes + 11; f += 1) { const o = g.men[f], ox = o.x + o.vx * .3 - m.x, oz = o.z + o.vz * .3 - m.z, along = ox * dx + oz * dz; if (alive(o) && !o.down && along > -.5 && along < 14 && Math.abs(ox * dz - oz * dx) < 1.2 + along * .32) space = Math.min(space, Math.max(0, along)); }
      const value = worthAt(x, z, dir) + space * .02 - (space < 3 ? .12 : 0);
      if (value > most) { most = value; run = { q, space, value }; }
    }
    // Keep it, or give it away? Less patience with somebody on your heels.
    const patience = close < 2 ? -.08 : close < 3.5 ? 0 : .05;
    if (best && best.sure > .58 && best.value + bold > (run ? Math.max(here, run.value * .92) : here) + patience) { give(best); return; }
    // Clear it when things get hot near your own goal.
    if (close < 2 && m.x * dir < -PITCH.x + 20) { press(mind, ACT.lob, .8, (dir > 0 ? 0 : Math.PI) + (m.z > 0 ? 1 : -1) * dir * (.3 + random() * .5)); return; }
    if (best && close < 1.8 && random() < .4) { press(mind, ACT.pass, clamp((best.d - 10) / 34, .04, .9), best.angle); return; }
    const q = run?.q ?? (dir > 0 ? 0 : Math.PI);
    mind.x = Math.cos(q); mind.z = Math.sin(q); mind.sprint = (run?.space || 0) > 4.5;
  }

  // A free kick, corner, throw or kick-off.
  function restart(g, i, dir, skill, plan) {
    const mind = minds[i], m = g.men[i], kind = KINDS[g.set.kind];
    if (kind === "penalty") {
      const side = { boven: -1, midden: 0, onder: 1 }[plan?.zone] ?? (random() < .16 ? 0 : random() < .5 ? -1 : 1);
      mind.act = { act: ACT.shoot, left: Math.round(HOLD * clamp(.6 + (random() - .5) * (.3 + skill.error * 2), .3, 1)), x: 0, z: clamp(side * (.86 + (random() - .5) * skill.error * 3), -1, 1) };
      return;
    }
    if (kind === "corner") { press(mind, ACT.lob, .5, Math.atan2(-m.z, dir * (PITCH.x - 9) - m.x)); return; }
    const away = Math.hypot(dir * PITCH.x - m.x, m.z);
    if (kind === "free" && away < 29 && Math.abs(m.z) < 17) { shootNow(g, i, dir, skill, plan); return; }
    const list = passes(g, i, dir, skill), best = list.find(o => !o.air && o.d < (kind === "throw" ? 22 : 34)) || list[0];
    if (kind === "goalkick" && (!best || best.sure < .8)) { press(mind, ACT.lob, .7, (dir > 0 ? 0 : Math.PI) + (random() - .5)); return; }
    press(mind, best?.air ? ACT.lob : ACT.pass, clamp(((best?.d || 12) - (best?.air ? 16 : 10)) / 33, .05, kind === "goalkick" ? .28 : 1), best?.angle ?? m.a);
  }

  /* Decide -------------------------------------------------------------------------------------- */
  function decide(g, i, level, plan) {
    const m = g.men[i], mind = minds[i], team = teamOf(i), dir = dirOf(g, team), skill = skillOf(level), { ball } = g, group = teams[team], foes = foesOf(team);
    const holder = owner(g), d = far(ball, m), at = home(g, i);
    if (g.phase === PHASE.goal) {
      // The scorer runs to the corner, his team after him; the others walk back.
      if (team === g.set.team) { const x = dir * (PITCH.x - 5), z = Math.sign(g.men[celebrate]?.z || 1) * (PITCH.z - 4); go(g, i, i === celebrate ? x : x - dir * (2 + i % 4), i === celebrate ? z : z * .9 + (i % 5 - 2) * 1.4, 1.4); } else { go(g, i, at.x, at.z, 2); mind.x *= .45; mind.z *= .45; }
      return;
    }
    if (g.phase !== PHASE.play) { const d2 = Math.hypot(at.x - m.x, at.z - m.z); go(g, i, at.x, at.z, 1, d2 > 14); return; }
    if (g.hands >= 0) { go(g, i, at.x, at.z, 1, Math.hypot(at.x - m.x, at.z - m.z) > 16); return; }
    const theirs = holder >= 0 && teamOf(holder) !== team, ours = holder >= 0 && !theirs;
    if (d < 1.6 && ball.y < 1.3 && !theirs) { ballAtFeet(g, i, dir, skill, plan); return; }
    const away = Math.hypot(dir * PITCH.x - m.x, m.z);
    // A ball through the air in front of the goal: head it, or hit it at once.
    if (d < 3.2 && ball.y > 1 && !theirs && group.chase === i) {
      if (away < 15) { press(mind, ACT.shoot, .3, 0); mind.act.z = (random() < .5 ? -1 : 1) * .7; mind.act.x = dir * .7; mind.act.keep = true; return; }
      if (m.x * dir < -PITCH.x + 18) { press(mind, ACT.lob, .7, dir > 0 ? 0 : Math.PI); mind.act.keep = true; return; }
    }
    if (group.chase === i || g.to === i) {
      const best = reach(g, i, skill.pace);
      if (theirs) {
        // Come from the side of your own goal, and wait for the moment.
        const foe = g.men[holder], goalX = -dir * PITCH.x, back = Math.hypot(goalX - foe.x, foe.z) || 1, off = d < 3.5 ? .5 : 1.8;
        if (d < 1.9 && !m.rest && random() < skill.tackle * (plan?.counter ? .3 : .2)) { mind.push = "tackle"; mind.sprint = false; mind.x = (ball.x + ball.vx * .12 - m.x) / (d || 1); mind.z = (ball.z + ball.vz * .12 - m.z) / (d || 1); return; }
        // Sliding is for when he gets away, and not in your own box.
        const lost = (foe.x - m.x) * dir < -.6 && d < 3.4 && d > 1.8, box = Math.abs(goalX - m.x) < PITCH.box + 2;
        if (lost && !box && !m.rest && random() < skill.tackle * (plan?.counter ? .1 : .05)) { mind.push = "slide"; mind.x = (ball.x + ball.vx * .25 - m.x) / (d || 1); mind.z = (ball.z + ball.vz * .25 - m.z) / (d || 1); return; }
        go(g, i, ball.x + ball.vx * .25 + (goalX - foe.x) / back * off, ball.z + ball.vz * .25 - foe.z / back * off, 0, d > 4);
        return;
      }
      const wrong = (best.x - m.x) * dir < -.3 && best.t < .5 ? 1 : 0;
      go(g, i, best.x - dir * wrong, best.z + (wrong && Math.abs(best.z - m.z) < 1 ? 1.2 : 0), 0, best.t > .5 || holder < 0);
      return;
    }
    if (theirs) {
      const goalX = -dir * PITCH.x, foe = g.men[holder];
      if (group.cover === i) { go(g, i, foe.x + (goalX - foe.x) * .22, foe.z * .8, 1, d > 12); return; }
      // Everybody else holds the shape, and the defence stands with whoever comes into it.
      if (i % 11 < 8) {
        let near = i % 11 < 5 ? 11 : 7, mark = null;
        for (let f = foes + 1; f < foes + 11; f += 1) { const o = g.men[f], gap = Math.hypot(o.x - at.x, o.z - at.z) - (o.x * -dir > 20 ? 4 : 0); if (alive(o) && f !== holder && gap < near) { near = gap; mark = o; } }
        if (mark && mark.x * dir < 6) { const part = mark.x * dir < -PITCH.x + 24 ? .85 : .35; at.x += (mark.x + (goalX - mark.x) * .07 - at.x) * part; at.z += (mark.z * .94 - at.z) * part; }
      }
      const gap = Math.hypot(at.x - m.x, at.z - m.z);
      go(g, i, at.x, at.z, .9, gap > 9 || ((ball.x - m.x) * dir < -4 && i % 11 < 8 && gap > 4));
      return;
    }
    if (ours) {
      const limit = line(g, team), front = m.x * dir > limit - 9 && i % 11 > 4, ready = g.men[holder].x * dir > -14 && crowd(g, foes, g.men[holder].x, g.men[holder].z) > 2.4;
      // A run behind the defence, when the man with the ball has time to see it.
      if (mind.run > g.tick) { go(g, i, m.x + dir * 12, m.z * (Math.abs(m.z) > 10 ? .8 : 1), 0, true); if (m.x * dir > limit - .3 && g.flags === 0 && g.to !== i) mind.run = 0; return; }
      if (front && ready && m.x * dir < limit - 1.5 && m.fuel > 140 && random() < .24 * skill.sense) { mind.run = g.tick + 95; return; }
      const box = g.men[holder].x * dir > PITCH.x - 22 && Math.abs(g.men[holder].z) > 10 && i % 11 > 6 && i !== holder;
      if (box) { at.x = dir * Math.min(limit - .5, PITCH.x - [9, 0, 0, 0, 0, 0, 0, 15, 7, 8, 10][i % 11]); at.z = [0, 0, 0, 0, 0, 0, 0, 3, -5, 0, 5][i % 11]; }
      const to = box ? at : room(g, i, at, dir);
      go(g, i, to.x, to.z, .8, Math.hypot(to.x - m.x, to.z - m.z) > 8);
      return;
    }
    go(g, i, at.x, at.z, .9, Math.hypot(at.x - m.x, at.z - m.z) > 10);
  }

  // levels: how good each of the 22 is (5 is GEM). plans: what GEM wants, per team.
  return function think(g, levels, plans = []) {
    if (g.tick - planned >= 6 || g.tick < planned) { planned = g.tick; assign(g, levels); }
    if (g.phase !== PHASE.set) since = g.tick;
    if ((g.phase === PHASE.play || g.phase === PHASE.goal) && g.last >= 0) celebrate = g.last;
    const men = Array(MEN).fill(IDLE);
    for (let i = 0; i < MEN; i += 1) {
      const m = g.men[i], mind = minds[i], level = levels[i], skill = skillOf(level), plan = level === 5 ? plans[teamOf(i)] : null;
      if (!alive(m) || seatOf(g, i) >= 0) { mind.act = null; continue; }
      const mine = g.phase === PHASE.set && g.set.by === i;
      if ((isKeeper(i) && !mine) || m.down) { mind.act = null; continue; }
      if (mind.act) {
        // A kick that has begun is finished, unless the ball is gone.
        const { act } = mind, kick = --act.left > 0, gone = !mine && far(g.ball, m) > (act.keep ? 4.5 : 2.4);
        men[i] = pack({ x: act.x, z: act.z, [PRESS[act.act]]: kick && !gone });
        if (!kick || gone) { mind.act = null; mind.next = g.tick + 10; }
        continue;
      }
      if (mine) {
        if (g.tick - since > (KINDS[g.set.kind] === "penalty" ? 100 : g.people.some((yes, s) => yes && seatTeam(s) !== teamOf(i)) ? 165 : 55)) restart(g, i, dirOf(g, teamOf(i)), skill, plan);
        // Now and then he just walks off with it himself.
        men[i] = !mind.act && KINDS[g.set.kind] === "kickoff" && g.tick - since > 40 && g.set.x === 0 && (i * 7 + g.s1 * 3 + g.s2 * 5 + g.half) % 3 === 0 ? pack({ x: dirOf(g, teamOf(i)) * .8, z: .35 }) : IDLE;
        continue;
      }
      // Somebody asks for it: look up at once.
      if (g.last === i && g.men.some((o, k) => o.call > 88 && teamOf(k) === teamOf(i))) mind.next = Math.min(mind.next, g.tick + 6);
      if (g.tick >= mind.next) {
        const busy = far(g.ball, m) < 7 || teams[teamOf(i)].chase === i || g.to === i;
        mind.next = g.tick + Math.round(skill.delay * (busy ? .6 : 1.5) * (.8 + random() * .4));
        decide(g, i, level, plan);
        if (mind.act) continue;
      }
      const size = Math.max(1, Math.hypot(mind.x, mind.z));
      men[i] = pack({ x: mind.x / size * skill.pace, z: mind.z / size * skill.pace, sprint: mind.sprint, [mind.push || "none"]: !!mind.push });
      mind.push = "";
    }
    return { men };
  };
}
