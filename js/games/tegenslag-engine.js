// TEGENSLAG rules. Pure and deterministic: no DOM, no clock, no Math.random and no
// trigonometry, so the same seed and the same input always give the same score.
// The endless mode is replayed with this very file by the edge function "game-score"
// (supabase/functions/game-score/engine.js must stay an exact copy).
export const VERSION = 1;
export const RATE = 120;            // steps per second
export const FIELD = { w: 1000, h: 560, r: 13, plane: 52, half: 56 };
export const PLATE_SPEED = 900;     // units per second, the same for everyone
export const SERVE_SPEED = 520;
export const MAX_SPEED = 1240;
export const SPEED_UP = 1.045;
export const COUNTER_SPEED = 1.4;   // a counter leaves faster ...
export const CHARGE = 4;            // ... and costs this many returns
export const ARM_STEPS = 42;        // how long a prepared counter stays ready
export const LIVES = 3;
export const MAX_STEPS = RATE * 60 * 40;

const DT = 1 / RATE;
const clamp = (value, low, high) => value < low ? low : value > high ? high : value;

// Where the ball goes after touching a plate. Shared with the duels (and mirrored
// in SQL as duel__bounce): the edge of the plate gives the angle, a counter mirrors it.
export function bounce({ speed, offset, direction, counter }) {
  const next = Math.min(MAX_SPEED, speed * SPEED_UP);
  const slope = clamp(offset, -1, 1) * (counter ? -1.15 : 1);
  const actual = next * (counter ? COUNTER_SPEED : 1);
  const vx = actual / Math.sqrt(1 + slope * slope);
  return { speed: next, vx: vx * direction, vy: vx * slope };
}

// Height of the ball after travelling in a straight line between two walls.
export function reflect(y, h = FIELD.h, r = FIELD.r) {
  const span = h - 2 * r;
  let at = (y - r) % (2 * span);
  if (at < 0) at += 2 * span;
  return r + (at > span ? 2 * span - at : at);
}

// Plate movement: straight to the target, never faster than PLATE_SPEED.
export function slide(y, target, seconds, half = FIELD.half) {
  const goal = clamp(target, half, FIELD.h - half);
  const step = PLATE_SPEED * seconds;
  const gap = goal - y;
  return gap > step ? y + step : gap < -step ? y - step : goal;
}

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Endless: every two points the press prints a new edition with a twist. */
export const TWISTS = ["clean", "narrow", "double", "fog", "draft"];
export function twistsFor(edition) {
  if (edition <= TWISTS.length) return edition === 1 ? [] : [TWISTS[edition - 1]];
  const first = 1 + (edition * 7) % 4;
  const second = 1 + (first - 1 + 1 + edition % 3) % 4;
  return [TWISTS[first], TWISTS[second]];
}

export function createEndless(seed) {
  const next = random(seed);
  const game = {
    step: 0, score: 0, edition: 1, twists: [], lives: LIVES, points: 0, rally: 0, bestRally: 0, hits: 0,
    charge: 0, armed: 0, over: false, wait: RATE * 1.2, half: FIELD.half, draft: 0,
    player: { y: FIELD.h / 2, target: FIELD.h / 2 },
    foe: { y: FIELD.h / 2, target: FIELD.h / 2, half: FIELD.half },
    balls: [], events: []
  };

  const foeSpeed = () => Math.min(800, 300 + game.edition * 42);
  // The press misjudges the landing point. Its error shrinks, but never disappears.
  const foeError = () => (next() * 2 - 1) * Math.max(34, 118 - game.edition * 7);

  function serve(direction, delay = 0) {
    const speed = Math.min(MAX_SPEED * .74, SERVE_SPEED + (game.edition - 1) * 22);
    const slope = (next() * 2 - 1) * .6;
    const vx = speed / Math.sqrt(1 + slope * slope);
    game.balls.push({ x: FIELD.w / 2, y: FIELD.h * (.3 + next() * .4), vx: vx * direction, vy: vx * slope, speed, hot: false, hold: delay, error: foeError() });
  }
  function rack(direction) {
    game.balls = [];
    game.wait = RATE * .9;
    serve(direction);
    if (game.twists.includes("double")) serve(-direction, RATE * .75);
  }
  function edition(number) {
    game.edition = number;
    game.twists = twistsFor(number);
    game.half = game.twists.includes("narrow") ? 40 : FIELD.half;
    game.draft = game.twists.includes("draft") ? (next() < .5 ? -150 : 150) : 0;
  }
  rack(-1);

  function returned(ball, mine, plate, half) {
    const offset = (ball.y - plate.y) / (half + FIELD.r);
    const counter = mine && game.armed > 0 && game.charge >= CHARGE;
    const out = bounce({ speed: ball.speed, offset, direction: mine ? 1 : -1, counter });
    ball.speed = out.speed; ball.vx = out.vx; ball.vy = out.vy; ball.hot = counter;
    ball.x = mine ? FIELD.plane + FIELD.r : FIELD.w - FIELD.plane - FIELD.r;
    ball.error = foeError() * (counter ? 1.7 : 1);
    if (mine) {
      game.hits += 1;
      game.rally += 1;
      if (game.rally > game.bestRally) game.bestRally = game.rally;
      game.score += 10 * Math.min(5, 1 + Math.floor(game.rally / 5));
      if (counter) { game.charge = 0; game.armed = 0; game.score += 50; } else if (game.charge < CHARGE) game.charge += 1;
    }
    game.events.push({ type: counter ? "counter" : "hit", mine, x: ball.x, y: ball.y, speed: ball.speed });
  }

  // One step. "target" is the height the player steers to, "arm" prepares a counter.
  function step(target, arm) {
    if (game.over) return game;
    game.events.length = 0;
    game.step += 1;
    if (game.step >= MAX_STEPS) { game.over = true; game.events.push({ type: "over" }); return game; }

    game.player.target = target;
    game.player.y = slide(game.player.y, target, DT, game.half);
    if (arm && game.charge >= CHARGE && game.armed === 0) { game.armed = ARM_STEPS; game.events.push({ type: "arm" }); }
    else if (game.armed > 0) game.armed -= 1;

    // The press follows the ball that reaches it first.
    let soonest = null;
    for (const ball of game.balls) if (ball.vx > 0 && ball.hold <= 0 && (!soonest || (FIELD.w - ball.x) / ball.vx < (FIELD.w - soonest.x) / soonest.vx)) soonest = ball;
    if (soonest && soonest.x > FIELD.w * .34) {
      const time = (FIELD.w - FIELD.plane - soonest.x) / soonest.vx;
      game.foe.target = reflect(soonest.y + soonest.vy * time) + soonest.error;
    } else if (!soonest) game.foe.target = FIELD.h / 2;
    const reach = foeSpeed() * DT;
    const gap = clamp(game.foe.target, game.foe.half, FIELD.h - game.foe.half) - game.foe.y;
    game.foe.y += clamp(gap, -reach, reach);

    if (game.wait > 0) { game.wait -= 1; return game; }

    for (const ball of game.balls) {
      if (ball.hold > 0) { ball.hold -= 1; continue; }
      const before = ball.x;
      ball.vy += game.draft * DT;
      ball.x += ball.vx * DT;
      ball.y += ball.vy * DT;
      if (ball.y < FIELD.r) { ball.y = 2 * FIELD.r - ball.y; ball.vy = Math.abs(ball.vy); game.events.push({ type: "wall", x: ball.x, y: 0 }); }
      else if (ball.y > FIELD.h - FIELD.r) { ball.y = 2 * (FIELD.h - FIELD.r) - ball.y; ball.vy = -Math.abs(ball.vy); game.events.push({ type: "wall", x: ball.x, y: FIELD.h }); }

      const left = FIELD.plane + FIELD.r;
      const right = FIELD.w - left;
      if (ball.vx < 0 && before >= left && ball.x < left) {
        if (Math.abs(ball.y - game.player.y) <= game.half + FIELD.r) returned(ball, true, game.player, game.half);
      } else if (ball.vx > 0 && before <= right && ball.x > right) {
        if (Math.abs(ball.y - game.foe.y) <= game.foe.half + FIELD.r) returned(ball, false, game.foe, game.foe.half);
      }

      if (ball.x < -40) {
        game.lives -= 1;
        game.rally = 0;
        game.armed = 0;
        game.events.push({ type: "miss", y: ball.y });
        if (game.lives <= 0) { game.over = true; game.events.push({ type: "over" }); return game; }
        rack(1);
        return game;
      }
      if (ball.x > FIELD.w + 40) {
        game.points += 1;
        game.score += 100 * game.edition;
        const fresh = game.points % 2 === 0;
        game.events.push({ type: "point", y: ball.y, hot: ball.hot });
        if (fresh) { edition(game.edition + 1); game.events.push({ type: "edition", number: game.edition, twists: game.twists }); }
        rack(-1);
        if (fresh) game.wait = RATE * 1.9;
        return game;
      }
    }
    return game;
  }

  return { game, step };
}

// Input is stored as changes only: [steps since the previous entry, target, arm].
export function createRecorder() {
  const log = [];
  let steps = 0;
  let target = FIELD.h / 2;
  return {
    log,
    add(newTarget, arm) {
      steps += 1;
      if (newTarget === target && !arm) return;
      log.push([steps, newTarget, arm ? 1 : 0]);
      steps = 0;
      target = newTarget;
    }
  };
}

// Plays a stored run again. Returns null when the input is not a finished, valid run.
export function replay(seed, log, totalSteps) {
  if (!Array.isArray(log) || !Number.isInteger(totalSteps) || totalSteps < 1 || totalSteps > MAX_STEPS) return null;
  const run = createEndless(seed);
  let target = FIELD.h / 2;
  let index = 0;
  let wait = log.length ? log[0]?.[0] : Infinity;
  for (let i = 0; i < totalSteps; i += 1) {
    let arm = false;
    wait -= 1;
    if (wait === 0) {
      const entry = log[index];
      if (!Array.isArray(entry) || !Number.isInteger(entry[1]) || entry[1] < 0 || entry[1] > FIELD.h) return null;
      target = entry[1];
      arm = entry[2] === 1;
      index += 1;
      wait = index < log.length ? log[index]?.[0] : Infinity;
      if (!(wait >= 1)) return null;
    }
    run.step(target, arm);
    if (run.game.over) {
      if (i !== totalSteps - 1) return null;
      break;
    }
  }
  const { score, edition, bestRally, hits, over } = run.game;
  return over ? { score, edition, bestRally, hits } : null;
}
