// The bots of SCHIZO VOETBAL. They look at the match and press the same buttons a person has.
// Only the browser that runs the match lets them think (see voetbal-net.js); the others
// simply keep pressing what a bot pressed last until they hear more.
import { PITCH, PHASE, KINDS, HOLD, IDLE, MEN, PLACES, pack, teamOf, isKeeper, hexed, mouth, dirOf, line, owner, coach, seatOf } from "./voetbal-engine.js?v=editie-8";

// pace, ticks between thoughts, aim error, tackles, shoots from, cards per second
const LEVELS = [null, [.76, 22, .36, .12, 18, .03], [.88, 15, .22, .22, 22, .05], [.96, 11, .13, .28, 25, .08], [1, 8, .07, .34, 28, .11], [1, 8, .08, .3, 28, .11]];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createMinds(random = Math.random) {
  const minds = Array.from({ length: MEN }, () => ({ next: 0, x: 0, z: 0, shot: null, slide: 0 }));
  const teams = [null, { chase: -1, help: -1, times: [] }, { chase: -1, help: -1, times: [] }];
  const cards = [0, 0, 0];
  let planned = -99, since = 0;

  // The first moment this man could be at the ball, looking ahead in small steps.
  function reach(g, i, pace) {
    const { ball } = g, m = g.men[i], late = m.down / 60;
    for (let t = 0; t < 2.6; t += .13) {
      const roll = t * (1 - t * .11), x = ball.x + ball.vx * roll, z = ball.z + ball.vz * roll, y = ball.y + ball.vy * t - 7 * t * t;
      if (y < 2.2 && Math.hypot(x - m.x, z - m.z) < 7.2 * pace * (t - late) + .8) return { t, x, z };
    }
    return { t: 2.6 + far(ball, m) / 7 + late, x: ball.x, z: ball.z };
  }
  // Per team: who goes for the ball, who covers behind.
  function assign(g, levels) {
    for (const team of [1, 2]) {
      const base = team === 1 ? 0 : 11, list = [];
      for (let i = base + 1; i < base + 11; i += 1) {
        if (!g.men[i].on) continue;
        const at = reach(g, i, (LEVELS[levels[i]] || LEVELS[2])[0]), person = seatOf(g, i) >= 0;
        // A bot leaves the ball to the person next to it, but not when that person sleeps.
        list.push({ i, ...at, t: at.t - (person ? .3 : 0) - (teams[team].chase === i ? .15 : 0) });
      }
      list.sort((a, b) => a.t - b.t);
      Object.assign(teams[team], { times: list, chase: list[0]?.i ?? -1, help: list[1]?.i ?? -1 });
    }
  }

  // Where this man belongs right now.
  function home(g, i) {
    const team = teamOf(i), dir = dirOf(g, team), [px, pz] = PLACES[i % 11], bx = g.ball.x * dir, holder = owner(g), ours = holder >= 0 && teamOf(holder) === team;
    let x = px * 34 + bx * .55 + (ours ? (px > 0 ? 16 : px > -.4 ? 9 : 4) : -2), z = pz * 23 + g.ball.z * .28;
    if (g.phase === PHASE.set || g.phase === PHASE.stop) {
      const kind = KINDS[g.set.kind];
      if (kind === "kickoff") return { x: dir * Math.min(-1.5, (px - .34) * 33), z: pz * 23 };
      if (kind === "corner" && i % 11 > 1 && i % 11 !== 4) { const mine = g.set.team === team; x = (mine ? 1 : -1) * (PITCH.x - 4 - (i % 11) * .8); z = ((i * 7) % 11 - 5) * 1.5; }
      if (kind === "throw") { x = bx + (px * 16); z = g.set.z * .55 + pz * 12; }
    }
    // Not further than the line, and never all the way home.
    x = clamp(x, -PITCH.x + 6, Math.min(PITCH.x - 5, line(g, team) - (ours ? .4 : 1.2)));
    return { x: x * dir, z: clamp(z, -PITCH.z + 1.5, PITCH.z - 1.5) };
  }
  function go(g, i, x, z, near = .4) {
    const m = g.men[i], mind = minds[i], dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), size = d < near ? 0 : clamp(d / 2.4, .3, 1);
    mind.x = d ? dx / d * size : 0; mind.z = d ? dz / d * size : 0;
  }
  const press = (mind, part, angle) => { mind.shot = { left: Math.max(2, Math.round(HOLD * part)), x: Math.cos(angle), z: Math.sin(angle) }; };

  // How free is this team mate, and what is it worth to give it there?
  function options(g, i, dir) {
    const m = g.men[i], team = teamOf(i), base = team === 1 ? 0 : 11, limit = line(g, team), found = [];
    for (let k = base + 1; k < base + 11; k += 1) {
      const o = g.men[k], d = far(m, o);
      if (k === i || !o.on || o.down || d < 5 || d > 38 || (g.rules.offside && o.x * dir > limit + .2)) continue;
      let free = 9;
      const ux = (o.x - m.x) / d, uz = (o.z - m.z) / d;
      for (let f = team === 1 ? 11 : 0, end = f + 11; f < end; f += 1) {
        const foe = g.men[f];
        if (!foe.on || foe.down) continue;
        const along = clamp((foe.x - m.x) * ux + (foe.z - m.z) * uz, 0, d);
        free = Math.min(free, Math.hypot(foe.x - m.x - ux * along, foe.z - m.z - uz * along) - along * .05);
      }
      found.push({ k, d, free, ahead: (o.x - m.x) * dir, angle: Math.atan2(o.z + o.vz * .3 - m.z, o.x + o.vx * .3 - m.x) });
    }
    return found;
  }

  function ballAtFeet(g, i, dir, [, , error, , range], plan) {
    const m = g.men[i], mind = minds[i], team = teamOf(i), goal = dir * PITCH.x, away = Math.hypot(goal - m.x, m.z);
    let close = 9, block = null;
    for (let f = team === 1 ? 11 : 0, end = f + 11; f < end; f += 1) {
      const foe = g.men[f], d = far(foe, m);
      if (!foe.on || foe.down || isKeeper(f)) continue;
      if (d < close) close = d;
      if (d < 4 && (foe.x - m.x) * dir > -.2 && (!block || d < far(block, m))) block = foe;
    }
    const reachable = range + ((plan?.risk || 2) - 2) * 4, view = Math.abs(m.z) < 4 + (away * .75);
    if (away < reachable && view && (away < 14 || random() < .4)) {
      const wide = mouth(g, 3 - team) - .5, side = { boven: -1, midden: 0, onder: 1 }[plan?.zone] ?? (random() < .5 ? -1 : 1);
      const at = (side * wide * .9 + (random() - .5) * error * 9) / (mouth(g, 3 - team) - .45) / 1.25, angle = Math.atan2(-m.z, goal - m.x) + (random() - .5) * error;
      press(mind, clamp(away / 30 + .22 + (random() - .5) * error, .3, 1), angle);
      // Which corner: the sideways part of the stick.
      mind.shot.z = clamp(at, -1, 1); mind.shot.x = dir * .6;
      return;
    }
    const list = options(g, i, dir), worth = o => Math.min(o.free, 4) * 2.2 + o.ahead * .45 - Math.abs(o.d - 14) * .1;
    const best = list.filter(o => o.free > 1.1).sort((a, b) => worth(b) - worth(a))[0];
    if (best && (close < 1.7 ? random() < .5 : best.ahead > 7 && best.free > 2 ? random() < .36 : random() < .03)) {
      press(mind, best.d > 24 ? .5 : .1, best.angle + (random() - .5) * error * .6);
      return;
    }
    // Clear it when things get hot near your own goal.
    if (close < 1.8 && m.x * dir < -PITCH.x + 16) { press(mind, .7, dir > 0 ? (random() - .5) * .8 : Math.PI + (random() - .5) * .8); return; }
    // Otherwise run with it, round whoever is in the way.
    let tx = m.x + dir * 6, tz = away < 26 ? m.z * .7 : clamp(m.z, -PITCH.z + 4, PITCH.z - 4);
    if (block) { const over = m.z >= block.z ? 1 : -1; tz = m.z + over * 5; if (Math.abs(tz) > PITCH.z - 1.5) tz = m.z - over * 5; tx = m.x + dir * 3; }
    go(g, i, tx, tz);
  }

  // A free kick, corner, throw or kick-off.
  function restart(g, i, dir, [, , error], plan) {
    const mind = minds[i], m = g.men[i], kind = KINDS[g.set.kind];
    if (kind === "penalty") {
      const side = { boven: -1, midden: 0, onder: 1 }[plan?.zone] ?? (random() < .2 ? 0 : random() < .5 ? -1 : 1);
      mind.shot = { left: Math.round(HOLD * clamp(.62 + (random() - .5) * (.3 + error), .3, 1)), x: 0, z: clamp(side * (.86 + (random() - .5) * error), -1, 1) };
      return;
    }
    if (kind === "corner") { press(mind, .6, Math.atan2(-Math.sign(m.z) * (PITCH.z - 3 + random() * 4), -dir * (4 + random() * 5))); return; }
    if (kind === "goalkick") { press(mind, .7, (dir > 0 ? 0 : Math.PI) + (random() - .5)); return; }
    const away = Math.hypot(dir * PITCH.x - m.x, m.z);
    if (kind === "free" && away < 27 && Math.abs(m.z) < 15) { press(mind, clamp(away / 30 + .2, .4, .95), Math.atan2(-m.z, dir * PITCH.x - m.x)); mind.shot.z = random() < .5 ? -.7 : .7; return; }
    const list = options(g, i, dir).filter(o => o.d < (kind === "throw" ? 20 : 30)).sort((a, b) => Math.min(b.free, 4) * 2 + b.ahead * .15 - Math.min(a.free, 4) * 2 - a.ahead * .15);
    press(mind, list[0]?.d > 22 ? .5 : .1, list[0]?.angle ?? m.a);
  }

  function decide(g, i, level, plan) {
    const m = g.men[i], mind = minds[i], team = teamOf(i), dir = dirOf(g, team), skill = LEVELS[level] || LEVELS[2], { ball } = g, group = teams[team];
    const holder = owner(g), d = far(ball, m);
    if (g.phase !== PHASE.play || g.hands >= 0) { const at = home(g, i); go(g, i, at.x, at.z, 1); return; }
    if (d < 1.4 && ball.y < 2 && ball.r < 1) { ballAtFeet(g, i, dir, skill, plan); return; }
    if (g.crate.on && g.crate.y < 5 && far(g.crate, m) < 6 && d > 4) { go(g, i, g.crate.x, g.crate.z, 0); return; }
    const theirs = holder >= 0 && teamOf(holder) !== team;
    if (group.chase === i) {
      const at = group.times[0], foe = theirs ? g.men[holder] : null;
      if (foe && !m.rest && far(foe, m) < 2.6 && d < 2.8 && random() < skill[3] * (plan?.counter ? .3 : .16)) { go(g, i, ball.x + ball.vx * .15, ball.z + ball.vz * .15, 0); mind.slide = 3; return; }
      // Come from the side of your own goal, or you play it the wrong way.
      const wrong = (at.x - m.x) * dir < -.3 && d < 4 ? 1.2 : .25;
      go(g, i, at.x - dir * wrong, at.z + (wrong > 1 && Math.abs(at.z - m.z) < 1 ? 1.3 : 0), 0);
      return;
    }
    if (group.help === i && theirs) { go(g, i, ball.x - dir * 5, ball.z * .85, 1); return; }
    const at = home(g, i);
    // Defenders look for somebody to stand next to.
    if (theirs && i % 11 < 8) {
      let near = 9, foe = null;
      for (let f = team === 1 ? 12 : 1, end = f + 10; f < end; f += 1) { const o = g.men[f], gap = Math.hypot(o.x - at.x, o.z - at.z); if (o.on && f !== holder && gap < near) { near = gap; foe = o; } }
      if (foe && foe.x * dir < 5) { at.x = foe.x - dir * 1.6; at.z = foe.z * .93; }
    }
    go(g, i, at.x + (random() - .5), at.z + (random() - .5), .8);
  }

  // levels: how good each of the 22 is (5 is GEM). plans: what GEM wants, per team.
  return function think(g, levels, plans = []) {
    if (g.tick - planned >= 6 || g.tick < planned) { planned = g.tick; assign(g, levels); }
    const men = Array(MEN).fill(IDLE), seats = {};
    if (g.phase !== PHASE.set) since = g.tick;
    for (let i = 0; i < MEN; i += 1) {
      const m = g.men[i], mind = minds[i], level = levels[i], skill = LEVELS[level] || LEVELS[2], team = teamOf(i);
      if (!m.on || seatOf(g, i) >= 0) { mind.shot = null; continue; }
      const mine = g.phase === PHASE.set && g.set.by === i;
      if ((isKeeper(i) && !mine) || m.down) { mind.shot = null; continue; }
      if (mind.shot) {
        // A kick that has begun is finished, unless the ball is gone.
        const kick = --mind.shot.left > 0, gone = !mine && far(g.ball, m) > 2.4;
        men[i] = pack({ x: mind.shot.x, z: mind.shot.z, kick: kick && !gone });
        if (!kick || gone) { mind.shot = null; mind.next = g.tick + 8; }
        continue;
      }
      if (mine) {
        if (g.tick - since > (KINDS[g.set.kind] === "penalty" ? 100 : 48)) restart(g, i, dirOf(g, team), skill, level === 5 ? plans[team] : null);
        men[i] = pack({ x: 0, z: 0 });
        continue;
      }
      if (g.tick >= mind.next) {
        const busy = far(g.ball, m) < 9 || teams[team].chase === i;
        mind.next = g.tick + Math.round(skill[1] * (busy ? .7 : 1.6) * (.8 + random() * .5));
        decide(g, i, level, level === 5 ? plans[team] : null);
        // Pigeons and trips confuse bots as well.
        if (hexed(g, "duiven", team) || hexed(g, "trip", team)) { mind.x += (random() - .5) * .9; mind.z += (random() - .5) * .9; }
      }
      men[i] = pack({ x: mind.x * skill[0], z: mind.z * skill[0], slide: mind.slide > 0 });
      if (mind.slide) mind.slide -= 1;
    }
    // Without people the coach throws in the cards.
    for (const team of [1, 2]) {
      const s = team === 1 ? 0 : 4, level = levels[team === 1 ? 9 : 20];
      if (!coach(g, team)) continue;
      cards[team] = Math.max(0, cards[team] - 1);
      if (!cards[team] && g.phase === PHASE.play && (g.hand[s * 2] || g.hand[s * 2 + 1]) && random() < (LEVELS[level] || LEVELS[2])[5] / 60 * (level === 5 ? plans[team]?.risk || 2 : 2)) cards[team] = 4;
      seats[s] = pack({ card: cards[team] > 1 ? (g.hand[s * 2] ? 1 : 2) : 0 });
    }
    return { men, seats };
  };
}
