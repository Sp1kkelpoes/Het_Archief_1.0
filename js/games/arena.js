// Draws the TEGENSLAG field and reads the controls. Knows nothing about rules or
// scores: it gets positions in field units (1000 x 560) and always puts "me" on the
// left, or at the bottom when the screen is taller than it is wide.
import { FIELD } from "./tegenslag-engine.js?v=editie-22";
import { paintPattern, paintBall } from "./cosmetica.js?v=editie-22";

const INK = "#050505";
const RED = "#e5000f";
const PAPER = "#f6f3ec";
const GREY = "#8d8980";
// A critical hit: little crosses of pixels, white and black like every spark on the site.
const CROSS = ["X.....X", ".XX.XX.", ".XXXXX.", "..XXX..", ".XXXXX.", ".XX.XX.", "X.....X"]
  .flatMap((row, y) => [...row].flatMap((cell, x) => (cell === "X" ? [[x - 3.5, y - 3.5]] : [])));

// The only place on the site with these colours: somebody is not feeling well.
const WILD = ["#ff2e88", "#ffd500", "#00c8ff", "#7a2bff", "#2fe04f", "#ff7a00"];
const BIRD = Object.assign(new Image(), { src: new URL("../../assets/art/duif.svg", import.meta.url).href });
// The same number for the same input, between 0 and 1.
const fixed = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

// A wad of paper: uneven, but the same every time.
const WAD = Array.from({ length: 11 }, (_, i) => {
  const angle = i / 11 * Math.PI * 2;
  const size = [1.12, .94, 1.05, .9, 1.1, .97, 1.08, .88, 1.06, .95, 1.02][i];
  return [Math.cos(angle) * size, Math.sin(angle) * size];
});

// The pattern of a plate from the boxes: printed once, then only copied.
const prints = new Map();
function printed(look) {
  const key = JSON.stringify(look);
  if (!prints.has(key)) { const sheet = Object.assign(document.createElement("canvas"), { width: 40, height: 240 }); paintPattern(sheet.getContext("2d"), look, 40, 240); prints.set(key, sheet); }
  return prints.get(key);
}

export function createArena(canvas) {
  const ctx = canvas.getContext("2d");
  const paper = document.createElement("canvas");
  let scale = 1, left = 0, top = 0, upright = false, ratio = 1;
  let trails = new WeakMap();
  let shards = [];
  let crosses = [];
  let shake = 0;
  let turn = 0;
  let depths = new Map();
  const echo = document.createElement("canvas"); // the previous frame, for the trip
  let ill = { trip: 0, quake: 0, ink: 0, pigeons: 0 };
  let sway = 0, seeds = {};
  const ghosts = [{}, {}];

  const field = target => {
    if (upright) target.setTransform(0, -scale, scale, 0, left, top + FIELD.w * scale);
    else target.setTransform(scale, 0, 0, scale, left, top);
    if (sway && target === ctx) lean(target, FIELD.w / 2, FIELD.h / 2);
  };
  const lean = (target, x, y) => { target.translate(x, y); target.rotate(sway); target.scale(1 - .12 * ill.quake, 1 - .12 * ill.quake); target.translate(-x, -y); };
  const shape = (target, points) => {
    target.beginPath();
    points.forEach(([x, y], i) => (i ? target.lineTo(x, y) : target.moveTo(x, y)));
    target.closePath();
  };

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    upright = box.height > box.width;
    const margin = 14 * ratio;
    const wide = upright ? FIELD.h : FIELD.w;
    const high = upright ? FIELD.w : FIELD.h;
    scale = Math.min((canvas.width - margin * 2) / wide, (canvas.height - margin * 2) / high);
    left = (canvas.width - wide * scale) / 2;
    top = (canvas.height - high * scale) / 2;
    print();
  }

  // Everything that never moves is printed once.
  function print() {
    paper.width = echo.width = canvas.width;
    paper.height = echo.height = canvas.height;
    const p = paper.getContext("2d");
    field(p);
    shape(p, [[-11, -7], [430, -12], [1012, -6], [1008, 300], [1013, 568], [520, 572], [-9, 566], [-13, 240]]);
    p.fillStyle = PAPER; p.fill();
    p.fillStyle = "#0b0b0b"; p.fillRect(0, 0, FIELD.w, FIELD.h);
    p.save();
    p.beginPath(); p.rect(0, 0, FIELD.w, FIELD.h); p.clip();
    // two slabs that meet at the centre, barely lighter than the ink
    shape(p, [[0, 0], [540, 0], [460, 560], [0, 560]]); p.fillStyle = "#121212"; p.fill();
    // halftone growing towards both goals
    p.fillStyle = "#262626";
    for (let x = 8; x < FIELD.w; x += 14) {
      const near = Math.abs(x - FIELD.w / 2) / (FIELD.w / 2);
      const size = Math.max(0, near - .45) * 7;
      if (size < .4) continue;
      for (let y = 8 + (x / 14 % 2) * 7; y < FIELD.h; y += 14) { p.beginPath(); p.arc(x, y, size, 0, 7); p.fill(); }
    }
    p.restore();
  }

  function plate(y, half, face, back, lean, depth = 0, skin = null) {
    const x = (lean > 0 ? FIELD.plane : FIELD.w - FIELD.plane) - depth * 20 * lean;
    const at = points => points.map(([a, b]) => [x + a * lean, y + b]);
    shape(ctx, at([[-22, -half - 5], [3, -half - 1], [0, half + 4], [-25, half - 2]])); ctx.fillStyle = back; ctx.fill();
    shape(ctx, at([[-17, -half + 1], [0, -half], [-2, half], [-20, half - 5]])); ctx.fillStyle = face; ctx.fill();
    // Somebody's own plate. The edge keeps the colour that says whose it is.
    if (skin) { ctx.save(); ctx.clip(); ctx.drawImage(printed(skin), x - (lean > 0 ? 20 : 0), y - half - 1, 20, half * 2 + 2); ctx.restore(); }
  }

  // The mascot sits on the end of the plate, upright however the field lies.
  function mascot(image, x, y, lean) {
    ctx.save();
    ctx.translate(x - 10 * lean, y);
    if (upright) ctx.rotate(Math.PI / 2);
    if (lean < 0) ctx.scale(-1, 1);
    ctx.drawImage(image, -34, upright ? -34 : -58, 68, 68);
    ctx.restore();
  }

  /* Sabotage: everything here only changes what you see ------------------------------- */
  // Rings that crawl out of a wandering centre, with the last frame smeared over them.
  function swirl(clock) {
    const t = reduced.matches ? 0 : clock, power = ill.trip;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, FIELD.w, FIELD.h); ctx.clip();
    ctx.globalAlpha = Math.min(1, power * 1.15) * (reduced.matches ? .3 : .92);
    const cx = FIELD.w / 2 + Math.sin(t * .9) * 170, cy = FIELD.h / 2 + Math.cos(t * 1.3) * 90;
    const grow = t * 70, step = 44, shift = Math.floor(grow / step);
    for (let i = 17; i >= 0; i -= 1) {
      const base = i * step + grow % step, ring = i - shift;
      ctx.beginPath();
      for (let k = 0; k < 44; k += 1) {
        const angle = k / 44 * Math.PI * 2;
        const r = Math.max(0, base + Math.sin(angle * 5 + t * 1.7 + base * .012) * 24 + Math.sin(angle * 3 - t * 2.3) * 13);
        const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = ring % 2 ? "#0b0b0b" : WILD[((ring / 2 % WILD.length) + WILD.length) % WILD.length];
      ctx.fill();
    }
    ctx.restore();
    if (reduced.matches) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, canvas.width / 2, canvas.height / 2);
    ctx.rotate(.02 * Math.sin(t * .7)); ctx.scale(1.045, 1.045);
    ctx.globalAlpha = .45 * power;
    ctx.drawImage(echo, -canvas.width / 2, -canvas.height / 2);
    ctx.restore();
    field(ctx);
  }
  // The picture itself starts to wave.
  function melt(clock) {
    const e = echo.getContext("2d");
    e.clearRect(0, 0, echo.width, echo.height);
    e.drawImage(canvas, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const strips = 80, high = Math.ceil(canvas.height / strips);
    for (let i = 0; i < strips; i += 1) {
      const dx = (Math.sin(i * .21 + clock * 3.4) * 9 + Math.sin(i * .085 - clock * 2.1) * 7) * ill.trip * ratio;
      const y = i * high, tall = Math.min(high, canvas.height - y);
      if (tall > 0) ctx.drawImage(echo, 0, y, canvas.width, tall, dx, y, canvas.width, tall);
    }
  }
  function blots() {
    const seed = (seeds.ink || 0) % 9973;
    ctx.lineJoin = "round";
    for (let i = 0; i < 6; i += 1) {
      const x = 170 + (i % 3) * 155 + fixed(seed + i) * 70, y = (i < 3 ? 130 : 400) + (fixed(seed + i * 3.1) - .5) * 150;
      const size = (62 + fixed(seed + i * 7.7) * 46) * ill.ink;
      const edge = Array.from({ length: 18 }, (_, k) => { const angle = k / 18 * Math.PI * 2, r = size * (k % 2 ? .72 : .95 + fixed(seed + i * 31 + k) * .5); return [x + Math.cos(angle) * r, y + Math.sin(angle) * r]; });
      shape(ctx, edge); ctx.lineWidth = 9; ctx.strokeStyle = PAPER; ctx.stroke(); ctx.fillStyle = "#000"; ctx.fill();
      for (let k = 0; k < 4; k += 1) {
        const angle = fixed(seed + i * 5 + k) * 7, far = size * (1.5 + fixed(seed + k * 9 + i) * .5), r = 5 + fixed(seed + k + i * 13) * 9;
        ctx.beginPath(); ctx.arc(x + Math.cos(angle) * far, y + Math.sin(angle) * far, r * ill.ink, 0, 7); ctx.lineWidth = 6; ctx.stroke(); ctx.fill();
      }
    }
  }
  function flock(clock) {
    if (!BIRD.complete || !BIRD.naturalWidth) return;
    const t = reduced.matches ? 4 : clock, long = upright ? FIELD.h : FIELD.w, wide = upright ? FIELD.w : FIELD.h;
    ctx.save();
    if (upright) { ctx.translate(FIELD.w, 0); ctx.rotate(Math.PI / 2); }
    for (let i = 0; i < 11; i += 1) {
      const size = (105 + fixed(i + 1) * 95) * ill.pigeons;
      const x = (t * (150 + fixed(i * 3) * 190) + fixed(i * 7 + 2) * 1700) % (long + 400) - 200;
      const y = wide * (.06 + .84 * ((i * .37) % 1)) + Math.sin(t * 7 + i * 2) * 20;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 7 + i) * .16); ctx.drawImage(BIRD, -size / 2, -size / 2, size, size * 1.045); ctx.restore();
    }
    ctx.restore();
  }

  function draw(view, seconds) {
    if (!canvas.width) return;
    // A counter makes the field trip for a moment, most of all for whoever has to return it.
    const hot = view.balls.find(ball => ball.hot && !ball.waiting), hex = view.hex || {};
    const goal = { trip: hex.trip ? 1 : hot ? (hot.vx < 0 ? .8 : .5) : 0, quake: hex.quake ? 1 : 0, ink: hex.ink ? 1 : 0, pigeons: hex.pigeons ? 1 : 0 };
    for (const name of Object.keys(ill)) {
      ill[name] += (goal[name] - ill[name]) * Math.min(1, seconds * 6);
      if (!goal[name] && ill[name] < .015) ill[name] = 0;
      if (hex[name]) seeds[name] = hex[name];
    }
    sway = reduced.matches ? 0 : (Math.sin(view.time * 2.2) * .1 + Math.sin(view.time * 5.9) * .025) * ill.quake;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const jolt = reduced.matches ? 0 : shake;
    shake = Math.max(0, shake - seconds * 60);
    if (jolt) ctx.translate((Math.random() - .5) * jolt * ratio, (Math.random() - .5) * jolt * ratio);
    ctx.save();
    if (ill.quake) lean(ctx, canvas.width / 2, canvas.height / 2);
    ctx.drawImage(paper, 0, 0);
    ctx.restore();
    field(ctx);
    if (ill.trip) swirl(view.time);
    if (jolt) ctx.translate((Math.random() - .5) * jolt, (Math.random() - .5) * jolt);

    // Lamps along both goals carry the state: red is yours to return.
    const lamp = (x, color, wide) => { ctx.fillStyle = color; ctx.fillRect(x, 10, wide, FIELD.h - 20); };
    lamp(6, view.incoming ? RED : view.partner ? GREY : view.charged ? PAPER : "#3a3a3a", view.incoming || view.partner ? 12 : 6);
    lamp(FIELD.w - (view.outgoing ? 18 : 12), view.outgoing ? GREY : "#3a3a3a", view.outgoing ? 12 : 6);

    // The centre line is perforation that runs faster as the rally grows.
    const run = reduced.matches ? 0 : (view.time * (30 + view.tension * 170)) % 56;
    ctx.fillStyle = view.tension > .75 ? RED : "#5c5a55";
    for (let y = -56 + run; y < FIELD.h + 20; y += 56) {
      const from = Math.max(0, y), to = Math.min(FIELD.h, y + 30);
      if (to <= from) continue;
      const lean = at => FIELD.w / 2 + 40 - at / FIELD.h * 80;
      shape(ctx, [[lean(from) - 4, from], [lean(from) + 5, from], [lean(to) + 4, to], [lean(to) - 5, to]]); ctx.fill();
    }
    if (view.draft) {
      ctx.fillStyle = "#3b3a37";
      const way = Math.sign(view.draft);
      for (let i = 0; i < 6; i += 1) {
        const x = 200 + i * 120;
        const y = (((view.time * 90 * (reduced.matches ? 0 : way) + i * 97) % FIELD.h) + FIELD.h) % FIELD.h;
        shape(ctx, [[x - 16, y - 9 * way], [x, y + 9 * way], [x + 16, y - 9 * way], [x, y - 1 * way]]); ctx.fill();
      }
    }

    if (view.halves) {
      // where your part ends and your partner's begins
      ctx.fillStyle = "#77746c";
      for (const x of [14, 46, 78, 110]) for (const at of [x, FIELD.w - x - 20]) ctx.fillRect(at, FIELD.h / 2 - 2, 20, 4);
    }
    // Two or four plates. Yours is always drawn last and is the only one in paper white.
    const list = view.plates || [{ key: "foe", ...view.foe }, { key: "me", ...view.me, ours: true, me: true }];
    for (const item of [...list].sort((a, b) => !!a.me - !!b.me || !!b.back - !!a.back)) {
      const goal = item.back ? 1 : 0;
      const depth = reduced.matches ? goal : (depths.get(item.key) ?? goal) + (goal - (depths.get(item.key) ?? goal)) * Math.min(1, seconds * 16);
      depths.set(item.key, depth);
      if (item.me) plate(item.y, item.half, view.armed ? RED : item.back ? "#a8a59d" : PAPER, view.armed || view.charged ? PAPER : GREY, 1, depth, !view.armed && !item.back && item.skin);
      else if (item.ours) plate(item.y, item.half, item.back ? "#3f3d39" : "#77746c", "#2a2826", 1, depth, !item.back && item.skin);
      else plate(item.y, item.half, item.back ? "#5c0006" : RED, item.back ? "#6d6a63" : item.skin ? RED : PAPER, -1, depth, !item.back && item.skin);
      if (item.mascot && !item.back) mascot(item.mascot, item.me || item.ours ? FIELD.plane : FIELD.w - FIELD.plane, item.y - item.half - 2, item.me || item.ours ? 1 : -1);
      if (item.me && list.length > 2) {
        // a small arrow, so that you never mistake your partner for yourself
        ctx.fillStyle = item.back ? GREY : PAPER;
        const x = FIELD.plane + 30 - depth * 20;
        shape(ctx, [[x, item.y], [x + 17, item.y - 10], [x + 17, item.y + 10]]); ctx.fill();
      }
    }
    if (view.armed) {
      ctx.fillStyle = PAPER;
      const y = view.mine ?? view.me.y, x = FIELD.plane + 16;
      shape(ctx, [[x, y - 26], [x + 26, y - 4], [x + 13, y - 2], [x + 24, y + 26], [x - 4, y + 5], [x + 9, y + 2]]); ctx.fill();
    }

    turn += seconds;
    // Seeing triple: the real one is the only one in white or red.
    const seen = ill.trip < .6 || reduced.matches ? view.balls : [...view.balls.filter(ball => !ball.waiting).slice(0, 1).flatMap(ball => ghosts.map((key, i) =>
      ({ key, x: ball.x + Math.sin(view.time * 2 + i * 2) * 30, y: Math.max(20, Math.min(FIELD.h - 20, ball.y + Math.sin(view.time * 2.6 + i * Math.PI) * 120 * ill.trip)), vx: ball.vx, vy: ball.vy, ghost: WILD[i * 2] }))), ...view.balls];
    for (const ball of seen) {
      if (ball.waiting) {
        // where the next ball will start, and which way it goes
        const way = Math.sign(ball.vx);
        ctx.fillStyle = RED;
        shape(ctx, [[ball.x + way * 26, ball.y - 14], [ball.x + way * 52, ball.y], [ball.x + way * 26, ball.y + 14]]); ctx.fill();
      }
      const trail = trails.get(ball.key || ball) || [];
      trails.set(ball.key || ball, trail);
      if (!reduced.matches && !ball.waiting) {
        // the tail is as long as the ball flew in the last moment, at any frame rate
        trail.push([ball.x, ball.y, turn]);
        while (trail.length > 2 && turn - trail[0][2] > (ball.hot ? .22 : .12)) trail.shift();
        const speed = Math.hypot(ball.vx, ball.vy) || 1;
        const nx = -ball.vy / speed, ny = ball.vx / speed;
        if (trail.length > 2) {
          const [tx, ty] = trail[0];
          const bands = !ball.ghost && !ball.hot && ball.trail || [ball.ghost || (ball.hot ? RED : "#55524c")];
          bands.forEach((color, i) => { const from = 1 - 2 * i / bands.length, to = 1 - 2 * (i + 1) / bands.length; ctx.fillStyle = color; shape(ctx, [[tx, ty], [ball.x + nx * FIELD.r * from, ball.y + ny * FIELD.r * from], [ball.x + nx * FIELD.r * to, ball.y + ny * FIELD.r * to]]); ctx.fill(); });
        }
      } else trail.length = 0;
      const spin = reduced.matches ? 0 : turn * (ball.hot ? 22 : 9);
      // A hot ball is always red: that is a warning. Otherwise it is the ball of who hit it.
      if (ball.skin && !ball.hot && !ball.ghost) { paintBall(ctx, ball.skin, ball.x, ball.y, FIELD.r + 2, spin); continue; }
      const cos = Math.cos(spin), sin = Math.sin(spin);
      const size = FIELD.r + (ball.hot ? 5 : 2);
      const body = WAD.map(([x, y]) => [ball.x + (x * cos - y * sin) * size, ball.y + (x * sin + y * cos) * size]);
      shape(ctx, body); ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.strokeStyle = ball.hot ? PAPER : INK; ctx.stroke();
      ctx.fillStyle = ball.ghost || (ball.hot ? RED : PAPER); ctx.fill();
      ctx.fillStyle = ball.ghost ? INK : ball.hot ? "#8f0009" : "#c9c6be";
      shape(ctx, [body[0], body[2], [ball.x, ball.y]]); ctx.fill();
      shape(ctx, [body[5], body[7], [ball.x + 2, ball.y]]); ctx.fill();
    }

    if (view.fog) {
      // a sheet of halftone hides the middle of the field
      ctx.fillStyle = PAPER; shape(ctx, [[392, 0], [640, 0], [608, 560], [360, 560]]); ctx.fill();
      ctx.fillStyle = INK;
      for (let x = 366; x < 640; x += 15) for (let y = 6 + ((x - 366) / 15 % 2) * 7; y < FIELD.h; y += 15) {
        const slant = 32 * (1 - y / FIELD.h);
        if (x < 364 + slant || x > 604 + slant) continue;
        ctx.beginPath(); ctx.arc(x, y, 5.4, 0, 7); ctx.fill();
      }
    }

    if (ill.ink) blots();
    if (ill.pigeons) flock(view.time);

    shards = shards.filter(shard => (shard.life -= seconds) > 0);
    for (const shard of shards) {
      shard.x += shard.vx * seconds; shard.y += shard.vy * seconds; shard.r += shard.spin * seconds;
      const size = shard.size * Math.min(1, shard.life * 5);
      const cos = Math.cos(shard.r) * size, sin = Math.sin(shard.r) * size;
      ctx.fillStyle = shard.color;
      shape(ctx, [[shard.x + cos, shard.y + sin], [shard.x - sin * .5, shard.y + cos * .5], [shard.x - cos, shard.y - sin * .7]]); ctx.fill();
    }
    crosses = crosses.filter(cross => (cross.life -= seconds) > 0);
    for (const cross of crosses) {
      cross.vx *= Math.exp(-seconds * 3); cross.vy = cross.vy * Math.exp(-seconds * 3) + 260 * seconds;
      cross.x += cross.vx * seconds; cross.y += cross.vy * seconds;
      // Whole pixels only, and it shrinks in steps: it should look like a game from 2009.
      const size = Math.max(1, Math.round(cross.size * Math.min(1, cross.life * 3)));
      const x = Math.round(cross.x), y = Math.round(cross.y);
      ctx.fillStyle = cross.dark ? PAPER : INK;
      for (const [cx, cy] of CROSS) ctx.fillRect(x + cx * size - 2, y + cy * size - 2, size + 4, size + 4);
      ctx.fillStyle = cross.dark ? INK : "#fff";
      for (const [cx, cy] of CROSS) ctx.fillRect(x + cx * size, y + cy * size, size, size);
    }
    if (ill.trip && !reduced.matches) melt(view.time);
  }

  // Splinters are white and black, like everywhere on the site.
  function burst(x, y, strength = 1, direction = 1) {
    if (reduced.matches) return;
    shake = Math.min(14, shake + 3 * strength);
    for (let i = 0; i < 5 + strength * 5; i += 1) {
      const angle = (Math.random() - .5) * 2.2;
      const speed = (180 + Math.random() * 420) * (.7 + strength * .3);
      shards.push({ x, y, vx: Math.cos(angle) * speed * direction, vy: Math.sin(angle) * speed, r: Math.random() * 6, spin: 8 - Math.random() * 16, size: 6 + Math.random() * 12 * strength, life: .2 + Math.random() * .22, color: i % 3 ? PAPER : "#000" });
    }
    if (shards.length > 120) shards.splice(0, shards.length - 120);
  }

  function crit(x, y, amount = 8) {
    if (reduced.matches) return;
    for (let i = 0; i < amount; i += 1) {
      const angle = Math.random() * Math.PI * 2, speed = 120 + Math.random() * 460;
      crosses.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 90, size: 3 + Math.floor(Math.random() * 2), life: .45 + Math.random() * .4, dark: i % 4 === 3 });
    }
    if (crosses.length > 60) crosses.splice(0, crosses.length - 60);
  }

  const pointToField = event => {
    const box = canvas.getBoundingClientRect();
    const along = upright
      ? ((event.clientX - box.left) * ratio - left) / scale
      : ((event.clientY - box.top) * ratio - top) / scale;
    return Math.max(0, Math.min(FIELD.h, Math.round(along)));
  };

  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  resize();
  return {
    draw, burst, crit, resize, pointToField,
    isUpright: () => upright,
    trip: () => ill.trip,
    clear() { trails = new WeakMap(); depths = new Map(); shards = []; crosses = []; shake = 0; ill = { trip: 0, quake: 0, ink: 0, pigeons: 0 }; sway = 0; },
    destroy() { watch.disconnect(); }
  };
}

/* Controls: W/S or the arrow keys, mouse, or a finger anywhere on the field.
   Space, a right-hand button or a click prepares the counter. */
export function createControls(stage, arena, { armButton, onPause }) {
  let up = false, down = false, tap = 0, mirror = 0, target = FIELD.h / 2, arm = false, enabled = false, finger = null;
  const keyOf = event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "w" || key === "ArrowUp" || (arena.isUpright() && (key === "a" || key === "ArrowLeft"))) return "up";
    if (key === "s" || key === "ArrowDown" || (arena.isUpright() && (key === "d" || key === "ArrowRight"))) return "down";
    if (key === " " || key === "Enter") return "arm";
    if (key === "Escape" || key === "p") return "pause";
    return null;
  };
  // Mirrored controls: what goes up comes down. The number is top plus bottom of your part.
  const aim = event => { const y = arena.pointToField(event); return mirror ? Math.max(0, Math.min(FIELD.h, Math.round(mirror - y))) : y; };
  const abort = new AbortController();
  const listen = (node, type, handler, options = {}) => node.addEventListener(type, handler, { signal: abort.signal, ...options });
  listen(document, "keydown", event => {
    if (!enabled || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.("input, textarea, select, dialog")) return;
    const key = keyOf(event);
    if (!key) return;
    if (key === "arm" && event.key === "Enter" && event.target.closest?.("button")) return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === "up") { up = true; tap = -1; }
    if (key === "down") { down = true; tap = 1; }
    if (key === "arm") arm = true;
    if (key === "pause") onPause();
  });
  listen(document, "keyup", event => {
    const key = keyOf(event);
    if (key === "up") { up = false; target = null; }
    if (key === "down") { down = false; target = null; }
  });
  listen(window, "blur", () => { if (up || down) target = null; up = down = false; });
  listen(stage, "pointerdown", event => {
    if (!enabled) return;
    if (event.pointerType === "mouse") { arm = true; return; }
    if (finger === null) { finger = event.pointerId; target = aim(event); } else arm = true;
  });
  listen(stage, "pointermove", event => {
    if (!enabled) return;
    if (event.pointerType === "mouse" || event.pointerId === finger) target = aim(event);
  }, { passive: true });
  const lift = event => { if (event.pointerId === finger) finger = null; };
  listen(stage, "pointerup", lift);
  listen(stage, "pointercancel", lift);
  listen(armButton, "pointerdown", event => { event.preventDefault(); if (enabled) arm = true; });
  return {
    enable(value) { enabled = value; up = down = arm = false; tap = 0; finger = null; if (value) document.activeElement?.blur?.(); },
    // Where the plate should go, given where it is now.
    read(y) {
      // A tap shorter than one frame still nudges the plate.
      if (up !== down) { target = up === !mirror ? 0 : FIELD.h; tap = 0; }
      else if (tap) { target = Math.max(0, Math.min(FIELD.h, Math.round(y) + tap * (mirror ? -24 : 24))); tap = 0; }
      else if (target === null || up) target = Math.round(y);
      const armed = arm;
      arm = false;
      return { target, arm: armed };
    },
    reset(y = FIELD.h / 2) { target = y; },
    flip(value) { mirror = value; },
    destroy() { abort.abort(); }
  };
}
