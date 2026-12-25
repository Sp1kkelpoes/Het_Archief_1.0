// Draws SLAGWERK: the hall behind it, the road the notes come over, and everything that flies off it.
const RED = "#e5000f", PAPER = "#f6f3ec", INK = "#050505", GOLD = "#ffd21f", SKY = "#19e3ff";
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, dice = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
export const COLORS = { 4: [RED, PAPER, PAPER, RED], 5: [RED, PAPER, SKY, PAPER, RED] };

export function createStage(back, road, { calm = false } = {}) {
  const b = back.getContext("2d", { alpha: false }), c = road.getContext("2d"), bits = [], rings = [], words = [];
  let W = 0, H = 0, ratio = 1, g = null, slow = 0, cap = 1.5, flash = 0, shake = 0, negative = 0, press = [], glow = [], people = [], heads = null;

  /* Where everything is ------------------------------------------------------------------------------- */
  function resize(lanes) {
    ratio = Math.min(cap, window.devicePixelRatio || 1); const w = Math.round(road.clientWidth * ratio), h = Math.round(road.clientHeight * ratio); if (!w || !h) return false;
    if (w !== W || h !== H || !g || g.lanes !== lanes) {
      for (const canvas of [back, road]) { canvas.width = w; canvas.height = h; } W = w; H = h; const tall = W < H * .85, hit = H * (tall ? .79 : .84), top = H * (tall ? .36 : .37), deep = tall ? 2.5 : 3.1, end = 1 / (1 + deep);
      const half = Math.min(W * .485, H * (tall ? .36 : .37) * (lanes === 5 ? 1.16 : 1)); g = { lanes, tall, hit, top, deep, half, wide: half * 2 / lanes, x: W / 2, away: (top - hit * end) / (1 - end) }; crowdOf();
    }
    return true;
  }
  // z: 0 on the line, 1 as far as you can see. Nearer than the line it is below 0.
  const scale = z => 1 / (1 + g.deep * Math.max(z, -.16)), yOf = s => g.away + (g.hit - g.away) * s, xOf = (lane, s) => g.x + (lane * g.wide - g.half) * s;
  const slab = (x0, x1, z0, z1, d = 0) => { const s0 = scale(z0), s1 = scale(z1); c.beginPath(); c.moveTo(xOf(x0, s0), yOf(s0) + d * s0); c.lineTo(xOf(x1, s0), yOf(s0) + d * s0); c.lineTo(xOf(x1, s1), yOf(s1) + d * s1); c.lineTo(xOf(x0, s1), yOf(s1) + d * s1); c.closePath(); };

  /* The hall ------------------------------------------------------------------------------------------- */
  function crowdOf() {
    people = []; const rows = g.tall ? 4 : 5;
    for (let r = 0; r < rows; r += 1) { const s = .34 + .66 * (r / (rows - 1)) ** 1.5, y = mix(g.top + H * .05, H * 1.03, (r / (rows - 1)) ** 1.35), size = H * .085 * s, edge = g.half * clamp((y - g.away) / (g.hit - g.away), 0, 1.2) + size * .4; for (let side = -1; side < 2; side += 2) for (let x = edge, i = 0; x < W / 2 + size; x += size * .92, i += 1) people.push({ x: g.x + side * x, y, size, seed: r * 97 + i * 13 + (side > 0 ? 5 : 0), row: r }); }
    heads = [0, 1].map(up => { const sprite = Object.assign(document.createElement("canvas"), { width: 100, height: 160 }), p = sprite.getContext("2d"); p.lineCap = p.lineJoin = "round"; for (const [color, more] of [["#c9c6be", 5], [INK, 0]]) { p.fillStyle = p.strokeStyle = color; p.lineWidth = more || .1; p.beginPath(); p.arc(50, 62, 17, 0, 7); p.fill(); p.stroke(); p.beginPath(); p.moveTo(18, 166); p.quadraticCurveTo(18, 88, 50, 84); p.quadraticCurveTo(82, 88, 82, 166); p.fill(); p.stroke(); if (up) { p.lineWidth = 11 + more; p.beginPath(); p.moveTo(26, 104); p.lineTo(12, 58); p.lineTo(24, 14); p.moveTo(74, 104); p.lineTo(88, 58); p.lineTo(78, 12); p.stroke(); } } return sprite; });
  }
  function hall({ beat, crowd, playing }, seconds) {
    const kick = calm || !playing ? 0 : Math.max(0, 1 - (beat - Math.floor(beat)) * 2.4) ** 2, dark = negative > .5; b.fillStyle = dark ? "#e9e5da" : "#8f0009"; b.fillRect(0, 0, W, H);
    // Rays that turn a notch on every beat.
    const n = 22, turn = calm ? 0 : (Math.floor(beat) + (1 - (1 - clamp((beat - Math.floor(beat)) * 5)) ** 2)) * .045, far = Math.hypot(W, H), cy = g.top - H * .06; b.fillStyle = dark ? "#cfcabd" : RED; b.beginPath();
    for (let i = 0; i < n; i += 1) { const a = turn + i / n * 6.2832; b.moveTo(g.x, cy); b.lineTo(g.x + Math.cos(a) * far, cy + Math.sin(a) * far); b.lineTo(g.x + Math.cos(a + 3.1416 / n) * far, cy + Math.sin(a + 3.1416 / n) * far); } b.fill();
    // Loudspeakers, a wall of them: they breathe with the beat.
    const side = g.tall ? W * .13 : Math.min(W * .1, H * .15), left = g.x - (g.tall ? W * .47 : H * .47), right = g.x + (g.tall ? W * .47 : H * .47) - side, base = g.top + H * .035;
    for (const x of [left, right]) for (let i = 0; i < 2; i += 1) { const size = side, y = base - size * 1.18 * (i + 1); b.fillStyle = PAPER; b.fillRect(x - 3 * ratio, y - 3 * ratio, size + 6 * ratio, size * 1.14 + 6 * ratio); b.fillStyle = INK; b.fillRect(x, y, size, size * 1.14); const r = size * (.33 + kick * .06); for (const [color, part] of [[PAPER, 1], [INK, .84], [dark ? INK : RED, .5 + kick * .14], [INK, .2]]) { b.fillStyle = color; b.beginPath(); b.arc(x + size / 2, y + size * .62, r * part, 0, 7); b.fill(); } b.fillStyle = PAPER; b.beginPath(); b.arc(x + size / 2, y + size * .14, size * .07, 0, 7); b.fill(); }
    // The boards he stands on.
    const floor = b.createLinearGradient(0, base, 0, H); floor.addColorStop(0, dark ? "#a8a395" : "#7a0008"); floor.addColorStop(1, dark ? "#d8d3c6" : "#2a0003"); b.fillStyle = floor; b.beginPath(); b.moveTo(0, base + H * .012); b.lineTo(W, base - H * .004); b.lineTo(W, H); b.lineTo(0, H); b.fill(); b.fillStyle = PAPER; b.beginPath(); b.moveTo(0, base + H * .012); b.lineTo(W, base - H * .004); b.lineTo(W, base + H * .006); b.lineTo(0, base + H * .024); b.fill();
    // As full as you are good: arms in the air when it goes well.
    const here = .25 + crowd * .75; for (const p of people) { if (dice(p.seed) > here) continue; const up = crowd > .45 && dice(p.seed + 1) < crowd - .1, jump = calm || !playing ? 0 : Math.abs(Math.sin((beat + dice(p.seed + 2) * .16) * 3.1416)) * p.size * (.05 + .3 * crowd) * (.5 + dice(p.seed + 3) * .5), x = p.x - p.size * .6, y = p.y - p.size * 1.3 - jump; b.drawImage(heads[up ? 1 : 0], x, y, p.size * 1.2, p.size * 1.92); }
    if (flash > 0) { flash = Math.max(0, flash - seconds * 3); b.globalAlpha = flash * (calm ? .15 : .5); b.fillStyle = "#fff"; b.fillRect(0, 0, W, H); b.globalAlpha = 1; }
  }

  /* The road ------------------------------------------------------------------------------------------ */
  function star(x, y, r, points = 5, inner = .45, turn = -1.5708) { c.beginPath(); for (let i = 0; i < points * 2; i += 1) { const a = turn + i * 3.14159 / points, l = i % 2 ? r * inner : r; c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } c.closePath(); }
  function note(item, z, colors, dark) {
    const s = scale(z), thick = .034 * (.55 + .45 * g.deep / 3), n = item.t * 31 + item.lane * 7, j = i => (dice(n + i) - .5) * .09, gold = item.gold !== undefined && !item.dull, l = item.lane, lift = H * .017;
    const color = gold ? GOLD : colors[l], z0 = z - thick * .5, z1 = z + thick * .5;
    slab(l + .07 + j(1), l + .93 + j(2), z0, z1, lift * .5); c.fillStyle = dark ? "#8d897e" : "#000"; c.fill();
    const top = i => -lift * i; c.beginPath(); { const a = scale(z0), d = scale(z1); c.moveTo(xOf(l + .07 + j(1), a), yOf(a) + top(.35) * a); c.lineTo(xOf(l + .93 + j(2), a), yOf(a) + top(.6) * a); c.lineTo(xOf(l + .93 + j(3), d), yOf(d) + top(.35) * d); c.lineTo(xOf(l + .07 + j(4), d), yOf(d) + top(.6) * d); c.closePath(); }
    c.fillStyle = color; c.fill(); c.lineWidth = Math.max(1, 3.2 * ratio * s); c.strokeStyle = color === PAPER || gold || color === SKY ? INK : PAPER; c.stroke();
    if (gold && s > .3) { const y = yOf(s) - lift * .5 * s; c.save(); c.translate(xOf(l + .5, s), y); c.scale(1, .55); star(0, 0, g.wide * .19 * s); c.fillStyle = INK; c.fill(); c.restore(); }
  }
  function trail(item, t, ahead, colors, live, dead) {
    const from = live ? 0 : (item.t - t) / ahead, to = Math.min(1, (item.end - t) / ahead); if (to <= from) return;
    const l = item.lane, gold = item.gold !== undefined && !item.dull, w = live ? .2 + Math.sin(t * 40) * .012 : .15; slab(l + .5 - w - .035, l + .5 + w + .035, from, to); c.fillStyle = dead ? "#3a3936" : INK; c.fill(); slab(l + .5 - w, l + .5 + w, from, to); c.fillStyle = dead ? "#5c5a54" : live ? "#fff" : gold ? GOLD : colors[l]; c.fill();
    // Small teeth, so you can see it run.
    if (!dead) { c.fillStyle = live ? colors[l] === PAPER ? RED : colors[l] : INK; const step = .16; for (let k = Math.ceil((t + Math.max(0, from) * ahead) / step); k * step < t + to * ahead; k += 2) { const z = (k * step - t) / ahead; slab(l + .5 - w * .5, l + .5 + w * .5, z, z + .02); c.fill(); } }
    if (item.lift && !dead && item.end - t < ahead) { const s = scale(to), x = xOf(l + .5, s), y = yOf(s), r = g.wide * .36 * s; c.fillStyle = SKY; c.strokeStyle = INK; c.lineWidth = Math.max(1, 3 * ratio * s); for (const up of [0, .55]) { c.beginPath(); c.moveTo(x - r, y - up * r); c.lineTo(x, y - r * .8 - up * r); c.lineTo(x + r, y - up * r); c.lineTo(x + r, y + r * .34 - up * r); c.lineTo(x, y - r * .42 - up * r); c.lineTo(x - r, y + r * .34 - up * r); c.closePath(); c.fill(); c.stroke(); } }
  }
  // state: { t, beat, notes, ahead, lanes, crowd, extra, pressed, labels, held, playing, marks(from, to) → [[second, whole bar]] }
  function draw(state, seconds) {
    if (!resize(state.lanes)) return;
    slow = mix(slow, seconds, .03); if (slow > .024 && cap > 1) { cap = 1; slow = .016; } if (press.length !== state.lanes) { press = Array(state.lanes).fill(0); glow = Array(state.lanes).fill(0); }
    negative += ((state.extra > 0 ? 1 : 0) - negative) * Math.min(1, seconds * 9); const dark = negative > .5, base = COLORS[state.lanes], colors = dark ? base.map(color => (color === PAPER ? INK : color)) : base;
    hall(state, seconds); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); if (shake > 0) { shake = Math.max(0, shake - seconds * 5); if (!calm) c.translate((Math.random() - .5) * 9 * ratio * shake, (Math.random() - .5) * 9 * ratio * shake); }
    const { lanes, t, ahead } = state;
    slab(-.09, lanes + .09, -.16, 1); c.fillStyle = dark ? RED : PAPER; c.fill(); slab(0, lanes, -.16, 1); const paint = c.createLinearGradient(0, g.top, 0, g.hit); paint.addColorStop(0, dark ? "#d8d3c6" : "#1c1a1a"); paint.addColorStop(1, dark ? PAPER : "#070707"); c.fillStyle = paint; c.fill();
    // Beats lie across it, the first of a bar the thickest.
    for (const [at, whole] of state.marks(t, t + ahead)) { const z = (at - t) / ahead; slab(0, lanes, z - (whole ? .006 : .0025), z + (whole ? .006 : .0025)); c.fillStyle = dark ? (whole ? "#8d897e" : "#bdb8ab") : whole ? "#63605a" : "#33312f"; c.fill(); }
    for (let i = 1; i < lanes; i += 1) { slab(i - .008, i + .008, -.16, 1); c.fillStyle = dark ? "#b3ae9f" : "#3b3936"; c.fill(); }
    for (let i = 0; i < lanes; i += 1) { press[i] += ((state.pressed[i] ? 1 : 0) - press[i]) * Math.min(1, seconds * 26); glow[i] = Math.max(0, glow[i] - seconds * 4); const v = Math.max(press[i] * .3, glow[i] * .75); if (v > .01) { slab(i, i + 1, 0, .75); const beam = c.createLinearGradient(0, g.hit, 0, yOf(scale(.75))); beam.addColorStop(0, colors[i]); beam.addColorStop(1, "transparent"); c.globalAlpha = v; c.fillStyle = beam; c.fill(); c.globalAlpha = 1; } }
    // The line, with the letters on it.
    for (let i = 0; i < lanes; i += 1) { const down = press[i], z = .024; slab(i + .05, i + .95, -z, z, H * .013); c.fillStyle = dark ? "#8d897e" : "#2b2a28"; c.fill(); slab(i + .05, i + .95, -z, z, H * .013 * down); c.fillStyle = down > .4 ? colors[i] : dark ? PAPER : INK; c.fill(); c.lineWidth = 3.4 * ratio; c.strokeStyle = colors[i]; c.stroke();
      if (state.labels) { const label = state.labels[i], size = Math.min(g.wide * .4, H * .05, g.wide * 1.1 / label.length); c.save(); c.translate(xOf(i + .5, 1), g.hit + H * .013 * down); c.scale(1, .82); c.font = `400 ${size}px Anton, Impact, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = down > .4 ? (colors[i] === PAPER || colors[i] === SKY ? INK : "#fff") : colors[i]; c.fillText(label, 0, size * .05); c.restore(); } }
    const live = [], far = []; for (const item of state.notes) { if (item.t - t > ahead) break; if ((item.end || item.t) - t < -.3 * ahead) continue; if (item.long) { if (item.done === 2) trail(item, t, ahead, colors, true); else if (item.done <= 0 || item.done === 4) trail(item, t, ahead, colors, false, item.done !== 0); } if (item.done === 0 || item.done === -1) far.push(item); if (item.done === 2) live.push(item); }
    for (let i = far.length - 1; i >= 0; i -= 1) { const item = far[i], z = (item.t - t) / ahead; if (z < -.15) continue; if (item.done === -1) c.globalAlpha = .3; note(item, z, colors, dark); c.globalAlpha = 1; }
    for (const item of live) if (Math.random() < seconds * 40) spray(item.lane, 1, 260, colors[item.lane]);
    fly(seconds);
  }

  /* What flies off --------------------------------------------------------------------------------------- */
  function spray(lane, many, hard, color) { for (let i = 0; i < many && bits.length < 260; i += 1) { const a = -1.5708 + (Math.random() - .5) * 2.5, v = hard * ratio * (.35 + Math.random()); bits.push({ x: xOf(lane + .2 + Math.random() * .6, 1), y: g.hit, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (3 + Math.random() * 7) * ratio, a: Math.random() * 6, w: (Math.random() - .5) * 18, life: .35 + Math.random() * .4, color: color || (i % 2 ? "#fff" : INK) }); } }
  function fly(seconds) {
    for (const ring of rings) { ring.life -= seconds * 3.6; const s = 1 - ring.life; if (ring.life <= 0) continue; c.save(); c.translate(ring.x, ring.y); c.scale(1, .5); star(0, 0, ring.r * (.5 + s * 1.1), 8, .62, ring.turn); c.lineWidth = 9 * ratio * ring.life; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5 * ratio * ring.life; c.strokeStyle = ring.color; c.stroke(); c.restore(); }
    for (const p of bits) { p.life -= seconds; p.vy += 900 * ratio * seconds; p.x += p.vx * seconds; p.y += p.vy * seconds; p.a += p.w * seconds; if (p.life <= 0) continue; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = Math.min(1, p.life * 5); c.fillStyle = p.color; c.beginPath(); c.moveTo(-p.r, -p.r * .4); c.lineTo(p.r, 0); c.lineTo(-p.r * .6, p.r * .6); c.closePath(); c.fill(); if (p.color === INK) { c.lineWidth = 1.4 * ratio; c.strokeStyle = "#fff"; c.stroke(); } c.restore(); }
    for (const w of words) { w.life -= seconds * w.fast; if (w.life <= 0) continue; const q = 1 - w.life, pop = calm ? 1 : q < .12 ? mix(1.7, 1, q / .12) : 1, size = w.size * pop; c.save(); c.translate(w.x, w.y - (calm ? 0 : q * H * .035)); c.rotate(w.lean); c.globalAlpha = Math.min(1, w.life * 4); c.font = `400 ${size}px Anton, Impact, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = size * .24; c.strokeStyle = INK; c.strokeText(w.text, 0, 0); c.fillStyle = w.color; c.fillText(w.text, 0, 0); c.restore(); }
    for (const list of [rings, bits, words]) for (let i = list.length - 1; i >= 0; i -= 1) if (list[i].life <= 0) list.splice(i, 1);
  }
  return {
    draw, resize,
    // Only the hall, for behind the menus.
    still(state, seconds) { if (!resize(4)) return; negative = 0; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); hall(state, seconds); },
    hit(lane, perfect, gold) { if (!g) return; glow[lane] = 1; const dark = negative > .5, color = gold ? GOLD : COLORS[g.lanes][lane] === PAPER ? (dark ? INK : "#fff") : COLORS[g.lanes][lane]; rings.push({ x: xOf(lane + .5, 1), y: g.hit, r: g.wide * .5, life: 1, turn: Math.random(), color }); spray(lane, calm ? 3 : perfect ? 11 : 5, perfect ? 620 : 420); },
    // One word about how that was; the newest pushes the last one away.
    word(text, { color = "#fff", big = 1, lane = null, fast = 1.9 } = {}) { if (!g) return; const small = lane !== null; if (small) for (let i = words.length - 1; i >= 0; i -= 1) if (words[i].lane === lane) words.splice(i, 1); if (!small) for (let i = words.length - 1; i >= 0; i -= 1) if (words[i].lane === null) words.splice(i, 1); const size = H * (small ? .034 : .085) * big; words.push({ text, color, lane, x: small ? xOf(lane + .5, 1) : g.x, y: small ? g.hit - H * .085 : mix(g.top, g.hit, .42), size: small ? size : Math.min(size, W * .92 / Math.max(3, text.length) * 1.9), life: 1, fast, lean: small ? (lane % 2 ? .06 : -.06) : -.07 }); },
    bump(much = 1) { shake = Math.min(1.4, shake + much); }, blink(much = 1) { flash = Math.max(flash, much); },
    laneAt(x) { return g ? clamp(Math.floor((x * ratio - (g.x - g.half)) / g.wide), 0, g.lanes - 1) : 0; },
    clear() { bits.length = rings.length = words.length = 0; negative = shake = flash = 0; }, get place() { return g && { top: g.top / ratio, tall: g.tall, x: g.x / ratio, high: H / ratio }; }
  };
}
