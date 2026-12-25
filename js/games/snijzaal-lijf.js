// A body made of matter: a closed skin around points with weight. Points hang together in small
// lumps that try to keep their shape (loose flesh, stiff bones), so he is floppy by himself. A cut
// goes through skin and points anywhere, closes both sides, and what is loose falls off.
// No screen and no 3D library in here: this file can be tested on its own.
let data = null;
export const loadBody = () => (data ||= fetch("js/games/pop.bin?v=editie-28").then(answer => { if (!answer.ok) throw new Error(`pop.bin ${answer.status}`); return answer.arrayBuffer(); }).then(unpackBody).catch(error => { data = null; throw error; }));
export function unpackBody(buffer) {
  const long = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long)).trim()), from = 4 + long;
  const take = (Kind, [at, size]) => new Kind(buffer.slice(from + at, from + at + size * Kind.BYTES_PER_ELEMENT)), metres = list => Float32Array.from(take(Int16Array, list), v => v / 25000);
  return { ...head, at: metres(head.at), way: Float32Array.from(take(Int8Array, head.way), v => v / 127), part: take(Uint8Array, head.part), bone: take(Uint8Array, head.bone), dark: take(Uint8Array, head.dark), index: take(Uint16Array, head.index), depth: take(Uint8Array, head.depth), points: metres(head.points), size: Float32Array.from(take(Uint8Array, head.size), v => v / 2000), home: take(Uint8Array, head.home) };
}
export const BONE = { pelvis: 0, chest: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, fistL: 7, fistR: 8, thighL: 9, thighR: 10, shinL: 11, shinR: 12, footL: 13, footR: 14 };
const NEXT = [[1, 9, 10], [0, 2, 3, 4], [1], [1, 5], [1, 6], [3, 7], [4, 8], [5], [6], [0, 11], [0, 12], [9, 13], [10, 14], [11], [12]];
export const LAYER = { skin: 0, shorts: 1, eye: 2, inside: 3 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MAX_POINTS = 1500, MAX_CORNERS = 60000, MAX_SIDES = 110000;

// Ears off a flat outline with holes. Gives triples of numbers into the list of all points.
export function fill(outer, holes, X, Y) {
  const area = ring => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) a += X[ring[j]] * Y[ring[i]] - X[ring[i]] * Y[ring[j]]; return a; };
  const ring = area(outer) < 0 ? outer.slice().reverse() : outer.slice();
  const cross = (a, b, c) => (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
  // Every hole is tied to the outline with a bridge.
  for (const hole of holes.map(h => (area(h) > 0 ? h.slice().reverse() : h.slice())).sort((a, b) => Math.max(...b.map(i => X[i])) - Math.max(...a.map(i => X[i])))) {
    let far = 0; hole.forEach((p, i) => { if (X[p] > X[hole[far]]) far = i; });
    const p = hole[far]; let best = -1, least = Infinity;
    const free = q => { for (let i = 0; i < ring.length; i += 1) { const a = ring[i], b = ring[(i + 1) % ring.length]; if (a === q || b === q) continue; if (cross(p, q, a) * cross(p, q, b) < 0 && cross(a, b, p) * cross(a, b, q) < 0) return false; } return true; };
    const near = ring.map((q, i) => [(X[q] - X[p]) ** 2 + (Y[q] - Y[p]) ** 2, i]).sort((a, b) => a[0] - b[0]);
    for (const [d, i] of near) if (free(ring[i])) { best = i; least = d; break; }
    if (best < 0) best = near[0][1];
    void least; ring.splice(best + 1, 0, ...hole.slice(far), ...hole.slice(0, far + 1), ring[best]);
  }
  const out = [], n = ring.length, next = Int32Array.from({ length: n }, (_, i) => (i + 1) % n), prev = Int32Array.from({ length: n }, (_, i) => (i + n - 1) % n);
  let left = n, at = 0, tries = 0, strict = true;
  while (left > 3) {
    const a = prev[at], c = next[at], A = ring[a], B = ring[at], C = ring[c], turn = cross(A, B, C); let ear = turn > (strict ? 1e-12 : -1e-9);
    if (ear && strict) for (let k = next[c]; k !== a; k = next[k]) { const P = ring[k]; if (P === A || P === B || P === C) continue; if (cross(A, B, P) >= 0 && cross(B, C, P) >= 0 && cross(C, A, P) >= 0) { ear = false; break; } }
    if (ear || tries > left * 2) { out.push(A, B, C); next[a] = c; prev[c] = a; left -= 1; at = c; tries = 0; strict = true; } else { at = c; tries += 1; if (tries === left) strict = false; }
  }
  out.push(ring[prev[at]], ring[at], ring[next[at]]);
  return out;
}

export function createBody(source, { x = 0, z = 0, turn = 0, height = 0, random = Math.random } = {}) {
  const { joints } = source, floor = -Math.min(...(() => { let low = 9; for (let i = 1; i < source.at.length; i += 3) low = Math.min(low, source.at[i]); return [low]; })());
  /* The skin ---------------------------------------------------------------------------------- */
  let corners = source.at.length / 3, sides = source.index.length / 3;
  const F = n => new Float32Array(n), rest = F(MAX_CORNERS * 3), way = F(MAX_CORNERS * 3), at = F(MAX_CORNERS * 3), out = F(MAX_CORNERS * 3), part = new Uint8Array(MAX_CORNERS), dark = new Uint8Array(MAX_CORNERS), bone = new Uint8Array(MAX_CORNERS), weld = new Uint32Array(MAX_CORNERS), paint = new Uint8Array(MAX_CORNERS * 4), mark = new Uint8Array(MAX_CORNERS * 4), index = new Uint32Array(MAX_SIDES * 3), to = new Int16Array(MAX_CORNERS * 4), much = F(MAX_CORNERS * 4), piece = new Uint16Array(MAX_CORNERS);
  rest.set(source.at); way.set(source.way); part.set(source.part); dark.set(source.dark); bone.set(source.bone); index.set(source.index); for (let i = 0; i < corners; i += 1) weld[i] = i;

  /* The points inside ---------------------------------------------------------------------------- */
  let count = source.points.length / 3, pieces = 1;
  const home = F(MAX_POINTS * 3), p = F(MAX_POINTS * 3), old = F(MAX_POINTS * 3), v = F(MAX_POINTS * 3), size = F(MAX_POINTS), light = F(MAX_POINTS), quat = F(MAX_POINTS * 4), of = new Uint16Array(MAX_POINTS), limb = new Uint8Array(MAX_POINTS), move = F(MAX_POINTS * 3), hits = F(MAX_POINTS), heat = F(MAX_POINTS), cold = F(MAX_POINTS), damp = F(MAX_POINTS), fire = F(MAX_POINTS), stuck = new Uint8Array(MAX_POINTS);
  home.set(source.points); size.set(source.size); limb.set(source.home);
  const kind = (a, b) => limb[a] === limb[b] || NEXT[limb[a]].includes(limb[b]);
  let ties = [], lumps = [];
  const cosT = Math.cos(turn), sinT = Math.sin(turn);
  for (let i = 0; i < count; i += 1) { p[i * 3] = x + home[i * 3] * cosT + home[i * 3 + 2] * sinT; p[i * 3 + 1] = height + floor + home[i * 3 + 1]; p[i * 3 + 2] = z - home[i * 3] * sinT + home[i * 3 + 2] * cosT; light[i] = clamp((.055 / size[i]) ** 3, .35, 3); quat[i * 4 + 1] = Math.sin(turn / 2); quat[i * 4 + 3] = Math.cos(turn / 2); }
  const apart = (a, b) => Math.hypot(home[a * 3] - home[b * 3], home[a * 3 + 1] - home[b * 3 + 1], home[a * 3 + 2] - home[b * 3 + 2]);
  for (let i = 0; i < count; i += 1) for (let j = i + 1; j < count; j += 1) if (kind(i, j)) { const d = apart(i, j); if (d < (size[i] + size[j]) * .86) ties.push([i, j, d]); }
  // A lump: some points and the shape they had. own: the point whose turning it gives.
  function lump(list, stiff, own = -1, name = "") {
    const n = list.length, shape = F(n * 3), q = F(4), c = [0, 0, 0]; let all = 0;
    for (const i of list) { const m = 1 / light[i]; all += m; c[0] += home[i * 3] * m; c[1] += home[i * 3 + 1] * m; c[2] += home[i * 3 + 2] * m; }
    c.forEach((value, k) => { c[k] = value / all; });
    list.forEach((i, k) => { shape[k * 3] = home[i * 3] - c[0]; shape[k * 3 + 1] = home[i * 3 + 1] - c[1]; shape[k * 3 + 2] = home[i * 3 + 2] - c[2]; });
    const from = own >= 0 ? own : list[0]; for (let k = 0; k < 4; k += 1) q[k] = quat[from * 4 + k];
    return { list: Int16Array.from(list), shape, q, all, stiff, own, name };
  }
  let near = Array.from({ length: count }, () => []);
  ties.forEach(([a, b]) => { near[a].push(b); near[b].push(a); });
  for (let i = 0; i < count; i += 1) lumps.push(lump([i, ...near[i]], .22, i));
  // Bones: every limb keeps its own shape, much stiffer than the flesh between them.
  const STIFF = [.8, .72, .95, .9, .9, .92, .92, .8, .8, .9, .9, .92, .92, .85, .85];
  for (let b = 0; b < 15; b += 1) { const list = []; for (let i = 0; i < count; i += 1) if (limb[i] === b) list.push(i); if (list.length > 2) lumps.push(lump(list, STIFF[b], -1, `bot${b}`)); }

  /* Which points carry which corner ---------------------------------------------------------------- */
  const pick = [[], []];
  function bind(i, allowed) {
    const X = rest[i * 3], Y = rest[i * 3 + 1], Z = rest[i * 3 + 2], [who, how] = pick; who.length = how.length = 0;
    for (let k = 0; k < count; k += 1) {
      const dx = home[k * 3] - X, dy = home[k * 3 + 1] - Y, dz = home[k * 3 + 2] - Z, d = dx * dx + dy * dy + dz * dz;
      if (who.length === 5 && d >= how[4] || !allowed(k)) continue;
      let s = who.length < 5 ? who.length : 4; while (s > 0 && how[s - 1] > d) { who[s] = who[s - 1]; how[s] = how[s - 1]; s -= 1; } who[s] = k; how[s] = d;
    }
    if (!who.length) return false;
    const reach = (who.length > 4 ? how[4] : how[who.length - 1] * 1.4) + 1e-7; let sum = 0;
    for (let k = 0; k < 4; k += 1) { const w = k < who.length ? (1 - Math.min(1, how[k] / reach)) ** 2 + 1e-5 : 0; to[i * 4 + k] = k < who.length ? who[k] : who[0]; much[i * 4 + k] = w; sum += w; }
    for (let k = 0; k < 4; k += 1) much[i * 4 + k] /= sum;
    return true;
  }
  for (let i = 0; i < corners; i += 1) bind(i, k => bone[i] === limb[k] || NEXT[bone[i]].includes(limb[k]));

  const M = F(MAX_POINTS * 9);
  function wear() {
    for (let i = 0; i < count; i += 1) { const a = quat[i * 4], b = quat[i * 4 + 1], c = quat[i * 4 + 2], d = quat[i * 4 + 3], o = i * 9; M[o] = 1 - 2 * (b * b + c * c); M[o + 1] = 2 * (a * b - c * d); M[o + 2] = 2 * (a * c + b * d); M[o + 3] = 2 * (a * b + c * d); M[o + 4] = 1 - 2 * (a * a + c * c); M[o + 5] = 2 * (b * c - a * d); M[o + 6] = 2 * (a * c - b * d); M[o + 7] = 2 * (b * c + a * d); M[o + 8] = 1 - 2 * (a * a + b * b); }
    for (let i = 0; i < corners; i += 1) {
      const i3 = i * 3, i4 = i * 4, X = rest[i3], Y = rest[i3 + 1], Z = rest[i3 + 2], nx = way[i3], ny = way[i3 + 1], nz = way[i3 + 2]; let ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
      for (let k = 0; k < 4; k += 1) { const w = much[i4 + k]; if (w === 0) continue; const j = to[i4 + k], j3 = j * 3, o = j * 9, dx = X - home[j3], dy = Y - home[j3 + 1], dz = Z - home[j3 + 2]; ax += w * (p[j3] + M[o] * dx + M[o + 1] * dy + M[o + 2] * dz); ay += w * (p[j3 + 1] + M[o + 3] * dx + M[o + 4] * dy + M[o + 5] * dz); az += w * (p[j3 + 2] + M[o + 6] * dx + M[o + 7] * dy + M[o + 8] * dz); bx += w * (M[o] * nx + M[o + 1] * ny + M[o + 2] * nz); by += w * (M[o + 3] * nx + M[o + 4] * ny + M[o + 5] * nz); bz += w * (M[o + 6] * nx + M[o + 7] * ny + M[o + 8] * nz); }
      at[i3] = ax; at[i3 + 1] = ay; at[i3 + 2] = az; out[i3] = bx; out[i3 + 1] = by; out[i3 + 2] = bz;
    }
  }

  /* Moving ----------------------------------------------------------------------------------------- */
  const LOW = 1e-9;
  function shape(item, share) {
    const { list, shape: s, q } = item, n = list.length; let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < n; k += 1) { const i = list[k], m = 1 / light[i]; cx += p[i * 3] * m; cy += p[i * 3 + 1] * m; cz += p[i * 3 + 2] * m; } cx /= item.all; cy /= item.all; cz /= item.all;
    let a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0, c0 = 0, c1 = 0, c2 = 0;
    for (let k = 0; k < n; k += 1) { const i = list[k], m = 1 / light[i], x0 = (p[i * 3] - cx) * m, y0 = (p[i * 3 + 1] - cy) * m, z0 = (p[i * 3 + 2] - cz) * m, sx = s[k * 3], sy = s[k * 3 + 1], sz = s[k * 3 + 2]; a0 += x0 * sx; a1 += y0 * sx; a2 += z0 * sx; b0 += x0 * sy; b1 += y0 * sy; b2 += z0 * sy; c0 += x0 * sz; c1 += y0 * sz; c2 += z0 * sz; }
    let X = q[0], Y = q[1], Z = q[2], W = q[3], r0, r1, r2, r3, r4, r5, r6, r7, r8;
    // The turning that fits best, a few steps on from last time.
    for (let turnNo = 0; ; turnNo += 1) {
      r0 = 1 - 2 * (Y * Y + Z * Z); r1 = 2 * (X * Y - Z * W); r2 = 2 * (X * Z + Y * W); r3 = 2 * (X * Y + Z * W); r4 = 1 - 2 * (X * X + Z * Z); r5 = 2 * (Y * Z - X * W); r6 = 2 * (X * Z - Y * W); r7 = 2 * (Y * Z + X * W); r8 = 1 - 2 * (X * X + Y * Y);
      if (turnNo === 3) break;
      const ox = r3 * a2 - r6 * a1 + r4 * b2 - r7 * b1 + r5 * c2 - r8 * c1, oy = r6 * a0 - r0 * a2 + r7 * b0 - r1 * b2 + r8 * c0 - r2 * c2, oz = r0 * a1 - r3 * a0 + r1 * b1 - r4 * b0 + r2 * c1 - r5 * c0, down = 1 / (Math.abs(r0 * a0 + r3 * a1 + r6 * a2 + r1 * b0 + r4 * b1 + r7 * b2 + r2 * c0 + r5 * c1 + r8 * c2) + LOW);
      const wx = ox * down, wy = oy * down, wz = oz * down, w = Math.hypot(wx, wy, wz); if (w < 1e-5) break;
      const half = Math.min(w, 1.2) / 2, f = Math.sin(half) / w, e0 = wx * f, e1 = wy * f, e2 = wz * f, e3 = Math.cos(half), n0 = e3 * X + e0 * W + e1 * Z - e2 * Y, n1 = e3 * Y - e0 * Z + e1 * W + e2 * X, n2 = e3 * Z + e0 * Y - e1 * X + e2 * W, n3 = e3 * W - e0 * X - e1 * Y - e2 * Z, l = 1 / Math.hypot(n0, n1, n2, n3); X = n0 * l; Y = n1 * l; Z = n2 * l; W = n3 * l;
    }
    q[0] = X; q[1] = Y; q[2] = Z; q[3] = W;
    if (item.own >= 0) { const o = item.own * 4; quat[o] = X; quat[o + 1] = Y; quat[o + 2] = Z; quat[o + 3] = W; }
    const stiff = item.stiff * share;
    for (let k = 0; k < n; k += 1) { const i = list[k], sx = s[k * 3], sy = s[k * 3 + 1], sz = s[k * 3 + 2], f = stiff + (1 - stiff) * cold[i] * .8; move[i * 3] += (cx + r0 * sx + r1 * sy + r2 * sz - p[i * 3]) * f * item.pull; move[i * 3 + 1] += (cy + r3 * sx + r4 * sy + r5 * sz - p[i * 3 + 1]) * f * item.pull; move[i * 3 + 2] += (cz + r6 * sx + r7 * sy + r8 * sz - p[i * 3 + 2]) * f * item.pull; hits[i] += item.pull; }
  }
  const weigh = () => lumps.forEach(item => { item.pull = item.own >= 0 ? 1 : 9; }); weigh();
  // world: gravity, boxes [x0, y0, z0, x1, y1, z1] to lie on, half (size of the room), other bodies.
  let bump = [];
  function step(dt, world) {
    const boxes = world.boxes || [], half = world.half || 5, g = world.gravity ?? 9.8, parts = world.parts || 4, h = dt / parts;
    if (world.crowd !== false) bump = touching(world.others || []);
    for (let s = 0; s < parts; s += 1) {
      for (let i = 0; i < count; i += 1) { const a = i * 3; if (stuck[i]) { v[a] = v[a + 1] = v[a + 2] = 0; } v[a + 1] -= g * h; old[a] = p[a]; old[a + 1] = p[a + 1]; old[a + 2] = p[a + 2]; const fast = Math.hypot(v[a], v[a + 1], v[a + 2]), keep = (1 - .25 * h) * (fast > 24 ? 24 / fast : 1); v[a] *= keep; v[a + 1] *= keep; v[a + 2] *= keep; p[a] += v[a] * h; p[a + 1] += v[a + 1] * h; p[a + 2] += v[a + 2] * h; }
      if (hold) hold.forEach(item => { const a = item.i * 3; for (let k = 0; k < 3; k += 1) p[a + k] += (item.goal[k] + item.off[k] - p[a + k]) * item.force; });
      // Muscles: every point has a place it would like to be.
      if (world.pull) { const { goal, force } = world.pull; for (let i = 0; i < count; i += 1) if (force[i] > 0) { const a = i * 3, f = force[i]; p[a] += (goal[a] - p[a]) * f; p[a + 1] += (goal[a + 1] - p[a + 1]) * f; p[a + 2] += (goal[a + 2] - p[a + 2]) * f; } }
      for (const [a, b, long] of ties) { const A = a * 3, B = b * 3, dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], dz = p[B + 2] - p[A + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || LOW, f = (d - long) / d * .42 / (light[a] + light[b]), wa = f * light[a], wb = f * light[b]; p[A] += dx * wa; p[A + 1] += dy * wa; p[A + 2] += dz * wa; p[B] -= dx * wb; p[B + 1] -= dy * wb; p[B + 2] -= dz * wb; }
      move.fill(0, 0, count * 3); hits.fill(0, 0, count);
      for (const item of lumps) shape(item, 1);
      for (let i = 0; i < count; i += 1) if (hits[i]) { const f = 1 / hits[i], a = i * 3; p[a] += move[a] * f; p[a + 1] += move[a + 1] * f; p[a + 2] += move[a + 2] * f; }
      for (const [b, i, j, long] of bump) { const q = b.p, A = i * 3, B = j * 3, dx = q[B] - p[A], dy = q[B + 1] - p[A + 1], dz = q[B + 2] - p[A + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= long * long || d2 < 1e-10) continue; const d = Math.sqrt(d2), f = (d - long) / d * .3; p[A] += dx * f; p[A + 1] += dy * f; p[A + 2] += dz * f; q[B] -= dx * f; q[B + 1] -= dy * f; q[B + 2] -= dz * f; }
      for (let i = 0; i < count; i += 1) {
        const a = i * 3, r = size[i] * .82; let land = false;
        if (p[a + 1] < r) { p[a + 1] = r; land = true; }
        for (const box of boxes) {
          if (p[a] < box[0] - r || p[a] > box[3] + r || p[a + 2] < box[2] - r || p[a + 2] > box[5] + r || p[a + 1] > box[4] + r || p[a + 1] < box[1] - r) continue;
          // Out through the side it came in.
          const up = box[4] + r - p[a + 1], low = p[a + 1] - box[1] + r, l = p[a] - box[0] + r, m = box[3] + r - p[a], n = p[a + 2] - box[2] + r, o = box[5] + r - p[a + 2], least = Math.min(up, low, l, m, n, o);
          if (least === up) { p[a + 1] += up; land = true; } else if (least === low) p[a + 1] -= low; else if (least === l) p[a] -= l; else if (least === m) p[a] += m; else if (least === n) p[a + 2] -= n; else p[a + 2] += o;
        }
        p[a] = clamp(p[a], r - half, half - r); p[a + 2] = clamp(p[a + 2], r - half, half - r); if (world.roof && p[a + 1] > world.roof - r) p[a + 1] = world.roof - r;
        if (stuck[i]) { p[a] = old[a]; p[a + 1] = old[a + 1]; p[a + 2] = old[a + 2]; }
        if (land) { const rub = Math.exp(-(world.slip ? 4 : 26) * h); p[a] = old[a] + (p[a] - old[a]) * rub; p[a + 2] = old[a + 2] + (p[a + 2] - old[a + 2]) * rub; }
        v[a] = (p[a] - old[a]) / h; v[a + 1] = (p[a + 1] - old[a + 1]) / h; v[a + 2] = (p[a + 2] - old[a + 2]) / h;
      }
      // Flesh swallows movement between neighbours: no endless shivering.
      const thick = 1 - Math.exp(-7 * h); for (const [a, b] of ties) { const A = a * 3, B = b * 3; for (let k = 0; k < 3; k += 1) { const d = (v[B + k] - v[A + k]) * thick * .5; v[A + k] += d; v[B + k] -= d; } }
    }
  }
  // Points that touch without belonging together: arm on belly, or somebody else.
  const cells = new Map(), CELL = .13, key = (a, b, c) => (Math.floor(a / CELL) + 512) * 1048576 + (Math.floor(b / CELL) + 512) * 1024 + Math.floor(c / CELL) + 512;
  function grid() { cells.clear(); for (let i = 0; i < count; i += 1) { const k = key(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); const c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]); } return cells; }
  function touching(others) {
    grid(); const list = [];
    const look = (body, i, j) => { const A = i * 3, B = j * 3, q = body.p, long = (size[i] + body.size[j]) * .5, dx = q[B] - p[A], dy = q[B + 1] - p[A + 1], dz = q[B + 2] - p[A + 2]; if (dx * dx + dy * dy + dz * dz < (long + .04) ** 2) list.push([body, i, j, long]); };
    for (const body of [api, ...others]) {
      const map = body === api ? cells : body.grid();
      for (let i = 0; i < count; i += 1) for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) for (let c = -1; c < 2; c += 1) { const found = map.get(key(p[i * 3] + a * CELL, p[i * 3 + 1] + b * CELL, p[i * 3 + 2] + c * CELL)); if (found) for (const j of found) { if (body === api && (j <= i || (of[i] === of[j] && apart(i, j) < (size[i] + size[j]) * 1.25))) continue; look(body, i, j); } }
    }
    return list;
  }

  /* Cutting ---------------------------------------------------------------------------------------- */
  const find = (up, i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  // plane: n and d in the room (n·x = d). inside(x, y, z): does the blade reach there. Returns what
  // was cut through and how much of a cut stayed shallow.
  function cut({ n, d, inside, least = .55 }) {
    const [nx, ny, nz] = n, far = new Map(), side = i => { const w = weld[i]; let s = far.get(w); if (s === undefined) { s = at[w * 3] * nx + at[w * 3 + 1] * ny + at[w * 3 + 2] * nz - d; if (Math.abs(s) < 1e-6) s = 1e-6; far.set(w, s); } return s; };
    // Where the plane goes through the skin, as closed rings.
    const spots = new Map(), PX = [], PY = [], where = [], links = [], crossed = [];
    const ux = Math.abs(ny) < .9 ? [nz, 0, -nx] : [0, -nz, ny], ul = Math.hypot(...ux), U = ux.map(c => c / ul), V = [ny * U[2] - nz * U[1], nz * U[0] - nx * U[2], nx * U[1] - ny * U[0]];
    const spot = (a, b) => { const A = weld[a], B = weld[b], k = A < B ? A * 131072 + B : B * 131072 + A; let s = spots.get(k); if (s === undefined) { s = PX.length; spots.set(k, s); const i = Math.min(A, B), j = Math.max(A, B), f = side(i) / (side(i) - side(j)), c = [0, 1, 2].map(m => at[i * 3 + m] + (at[j * 3 + m] - at[i * 3 + m]) * f); where.push(c); PX.push(c[0] * U[0] + c[1] * U[1] + c[2] * U[2]); PY.push(c[0] * V[0] + c[1] * V[1] + c[2] * V[2]); links.push([]); } return s; };
    for (let t = 0; t < sides; t += 1) {
      const a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2], sa = side(a) > 0, sb = side(b) > 0, sc = side(c) > 0;
      if (sa === sb && sb === sc) continue;
      // Which way round the skin goes tells which way round the ring goes.
      const alone = sa === sb ? [c, a, b, sc] : sb === sc ? [a, b, c, sa] : [b, c, a, sb], q1 = spot(alone[0], alone[1]), q2 = spot(alone[0], alone[2]);
      const from = alone[3] ? q1 : q2, to2 = alone[3] ? q2 : q1; crossed.push([t, from, to2, -1]); if (from !== to2) links[from].push(crossed.length - 1);
    }
    if (!crossed.length) return { rings: 0, grazed: [], pieces: [] };
    const rings = [], group = Uint32Array.from({ length: PX.length }, (_, i) => i);
    for (const [, a, b] of crossed) group[find(group, a)] = find(group, b);
    for (const start of crossed) {
      if (start[3] >= 0 || start[1] === start[2]) continue;
      const ring = []; let now = start; start[3] = rings.length; links[start[1]].splice(links[start[1]].indexOf(crossed.indexOf(start)), 1);
      for (;;) { ring.push(now[1]); const next = links[now[2]].pop(); if (next === undefined) break; now = crossed[next]; now[3] = rings.length; }
      rings.push(ring);
    }
    const within = (q, ring) => { let yes = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) { const a = ring[i], b = ring[j]; if (PY[a] > PY[q] !== PY[b] > PY[q] && PX[q] < (PX[b] - PX[a]) * (PY[q] - PY[a]) / (PY[b] - PY[a]) + PX[a]) yes = !yes; } return yes; };
    // Outlines run one way round and holes the other. A hole (his mouth) goes with the outline around it.
    const area = ring => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) a += PX[ring[j]] * PY[ring[i]] - PX[ring[i]] * PY[ring[j]]; return a / 2; };
    const wide = rings.map(area), total = wide.reduce((a, b) => a + b, 0) < 0 ? -1 : 1, hollow = wide.map(a => a * total < 0), pieceOf = rings.map(() => 0);
    for (const [t, , , r] of crossed) if (r >= 0) pieceOf[r] = piece[index[t * 3]];
    const reach = rings.map(ring => ring.reduce((sum, i) => sum + (inside(...where[i]) ? 1 : 0), 0) / ring.length), chosen = rings.map((ring, i) => !hollow[i] && reach[i] >= least), holes = rings.map(() => []);
    rings.forEach((ring, i) => {
      if (!hollow[i]) return;
      let own = -1; rings.forEach((other, j) => { if (hollow[j] || pieceOf[j] !== pieceOf[i] || Math.abs(wide[j]) < Math.abs(wide[i])) return; const step2 = Math.max(1, Math.floor(ring.length / 7)); let yes = 0, all = 0; for (let k = 0; k < ring.length; k += step2) { all += 1; if (within(ring[k], other)) yes += 1; } if (yes * 2 > all && (own < 0 || Math.abs(wide[j]) < Math.abs(wide[own]))) own = j; });
      if (own >= 0) { holes[own].push(i); if (chosen[own]) chosen[i] = true; }
    });
    // Rings that touch each other can only be cut together.
    { const with2 = new Set(rings.flatMap((ring, i) => (chosen[i] ? [find(group, ring[0])] : []))); rings.forEach((ring, i) => { if (!chosen[i] && with2.has(find(group, ring[0]))) { chosen[i] = true; holes[i].forEach(k => { chosen[k] = true; }); } }); }
    const picked = new Set(rings.flatMap((ring, i) => (chosen[i] ? [find(group, ring[0])] : []))), grazed = rings.flatMap((ring, i) => (!chosen[i] && reach[i] > 0 && !hollow[i] ? [ring.filter(k => inside(...where[k])).map(k => where[k])] : []));
    if (!chosen.some(Boolean) || corners + PX.length * 6 > MAX_CORNERS || sides + PX.length * 6 > MAX_SIDES) return { rings: 0, grazed, pieces: [] };

    // New corners on the cut: one for each side, tied to nothing on the other side.
    const made = new Map(), seam = [new Map(), new Map()];
    const corner = (a, b, s) => {
      const lo = Math.min(a, b), hi = Math.max(a, b), k = (lo * 131072 + hi) * 2 + s; let i = made.get(k); if (i !== undefined) return i;
      const f = side(lo) / (side(lo) - side(hi)), q = spot(a, b); i = corners; corners += 1; made.set(k, i);
      for (let m = 0; m < 3; m += 1) { rest[i * 3 + m] = rest[lo * 3 + m] + (rest[hi * 3 + m] - rest[lo * 3 + m]) * f; way[i * 3 + m] = way[lo * 3 + m] + (way[hi * 3 + m] - way[lo * 3 + m]) * f; at[i * 3 + m] = at[lo * 3 + m] + (at[hi * 3 + m] - at[lo * 3 + m]) * f; }
      for (let m = 0; m < 4; m += 1) { paint[i * 4 + m] = paint[lo * 4 + m] + (paint[hi * 4 + m] - paint[lo * 4 + m]) * f; mark[i * 4 + m] = mark[lo * 4 + m] + (mark[hi * 4 + m] - mark[lo * 4 + m]) * f; }
      const near2 = f < .5 ? lo : hi; part[i] = part[near2]; dark[i] = dark[near2]; bone[i] = bone[near2]; piece[i] = piece[near2];
      for (let m = 0; m < 4; m += 1) { to[i * 4 + m] = to[near2 * 4 + m]; much[i * 4 + m] = much[near2 * 4 + m]; }
      const first = seam[s].get(q); if (first === undefined) { seam[s].set(q, i); weld[i] = i; far.set(i, s ? 1e-6 : -1e-6); } else weld[i] = first;
      return i;
    };
    const add = (a, b, c) => { index[sides * 3] = a; index[sides * 3 + 1] = b; index[sides * 3 + 2] = c; sides += 1; };
    for (const [t, q] of crossed) {
      if (!picked.has(find(group, q))) continue;
      let [a, b, c] = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]]; const sa = side(a) > 0, sb = side(b) > 0, sc = side(c) > 0;
      // Turn it so that a is alone on its side.
      if (sa === sc) [a, b, c] = [b, c, a]; else if (sa === sb) [a, b, c] = [c, a, b];
      const s = side(a) > 0 ? 1 : 0, o = 1 - s, ab = corner(a, b, s), ac = corner(a, c, s), ba = corner(a, b, o), ca = corner(a, c, o);
      index[t * 3] = a; index[t * 3 + 1] = ab; index[t * 3 + 2] = ac; add(ba, b, c); add(ba, c, ca);
    }
    // Close both sides. The new face looks along the plane, in the shape he had at rest.
    const faces = [];
    rings.forEach((ring, i) => {
      if (!chosen[i] || holes.some(list => list.includes(i))) return;
      const all = [...ring, ...holes[i].flatMap(k => rings[k])], tri = fill(ring, holes[i].map(k => rings[k]), PX, PY), caps = [0, 1].map(s => {
        const own = new Map(), list = [];
        for (const q of all) {
          const from = seam[s].get(q); if (from === undefined) continue; const k = corners; corners += 1; own.set(q, k); list.push(k);
          for (let m = 0; m < 3; m += 1) { rest[k * 3 + m] = rest[from * 3 + m]; at[k * 3 + m] = at[from * 3 + m]; }
          const o = to[from * 4] * 9, w = s ? -1 : 1, X = nx * w, Y = ny * w, Z = nz * w; way[k * 3] = M[o] * X + M[o + 3] * Y + M[o + 6] * Z; way[k * 3 + 1] = M[o + 1] * X + M[o + 4] * Y + M[o + 7] * Z; way[k * 3 + 2] = M[o + 2] * X + M[o + 5] * Y + M[o + 8] * Z;
          part[k] = LAYER.inside; dark[k] = 128; bone[k] = bone[from]; piece[k] = piece[from]; weld[k] = weld[from]; paint.fill(0, k * 4, k * 4 + 4); mark.fill(0, k * 4, k * 4 + 4); for (let m = 0; m < 4; m += 1) { to[k * 4 + m] = to[from * 4 + m]; much[k * 4 + m] = much[from * 4 + m]; }
        }
        return { own, list };
      });
      for (let k = 0; k < tri.length; k += 3) { const [a, b, c] = [tri[k], tri[k + 1], tri[k + 2]]; if (a === b || b === c || a === c) continue; for (const s of [0, 1]) { const { own } = caps[s]; if (own.has(a) && own.has(b) && own.has(c)) if (s) add(own.get(a), own.get(c), own.get(b)); else add(own.get(a), own.get(b), own.get(c)); } }
      faces.push({ ring, caps: caps.map(cap => cap.list), wide: Math.sqrt(Math.abs(ring.reduce((sum, a, k) => { const b = ring[(k + 1) % ring.length]; return sum + PX[a] * PY[b] - PX[b] * PY[a]; }, 0)) / 2 / Math.PI) });
    });

    // A tie that ran through the cut is gone.
    const plane = i => p[i * 3] * nx + p[i * 3 + 1] * ny + p[i * 3 + 2] * nz - d, dist = F(count); for (let i = 0; i < count; i += 1) dist[i] = plane(i) || 1e-7;
    const through = (ax, ay, az, sa2, bx, by, bz, sb2) => { if (sa2 > 0 === sb2 > 0) return false; const f = sa2 / (sa2 - sb2), cx = ax + (bx - ax) * f, cy = ay + (by - ay) * f, cz = az + (bz - az) * f, q = PX.length; PX[q] = cx * U[0] + cy * U[1] + cz * U[2]; PY[q] = cx * V[0] + cy * V[1] + cz * V[2]; const yes = faces.some(face => within(q, face.ring)); PX.length = PY.length = q; return yes; };
    const cutTie = (a, b) => through(p[a * 3], p[a * 3 + 1], p[a * 3 + 2], dist[a], p[b * 3], p[b * 3 + 1], p[b * 3 + 2], dist[b]);
    ties = ties.filter(([a, b]) => !cutTie(a, b));

    // What still hangs together, first the skin and then the points under it.
    const up = new Uint32Array(corners); for (let i = 0; i < corners; i += 1) up[i] = weld[i];
    for (let i = 0; i < corners; i += 1) up[i] = i; for (let i = 0; i < corners; i += 1) up[find(up, i)] = find(up, weld[i]);
    for (let t = 0; t < sides; t += 1) { const a = find(up, index[t * 3]); up[find(up, index[t * 3 + 1])] = a; up[find(up, index[t * 3 + 2])] = a; }
    // Eyes sit loose in their sockets, but they do belong to the face around them.
    for (const [a, b] of glued) if (!(side(a) > 0 !== side(b) > 0 && through(at[a * 3], at[a * 3 + 1], at[a * 3 + 2], side(a), at[b * 3], at[b * 3 + 1], at[b * 3 + 2], side(b)))) up[find(up, a)] = find(up, b);
    const numbers = new Map(), before = pieces, fresh = new Set(), owner = new Map(), sizes = new Map(); for (let i = 0; i < corners; i += 1) { const r = find(up, i); sizes.set(r, (sizes.get(r) || 0) + 1); }
    for (const [r] of [...sizes].sort((a, b) => b[1] - a[1])) { const was = piece[r]; let id = was; if (owner.has(was)) { id = pieces; pieces += 1; fresh.add(id); } else owner.set(was, r); numbers.set(r, id); }
    const seen = new Uint16Array(corners); for (let i = 0; i < corners; i += 1) seen[i] = numbers.get(find(up, i));
    const parents = new Set(faces.flatMap(face => face.caps.flatMap(list => (list.length ? [piece[list[0]]] : []))));
    // Every point goes with the skin nearest to it on its own side.
    const lists = new Map(); for (let i = 0; i < corners; i += 1) if (parents.has(piece[i]) && part[i] !== LAYER.eye) { if (!lists.has(piece[i])) lists.set(piece[i], []); lists.get(piece[i]).push(i); }
    const thin = new Map(); lists.forEach((list, id) => { const by = Math.ceil(list.length / 2200); thin.set(id, by < 2 ? list : list.filter((i, k) => k % by === 0)); });
    for (let k = 0; k < count; k += 1) {
      const list = thin.get(of[k]); if (!list) continue; let best = -1, least2 = Infinity;
      for (const i of list) { const dx = at[i * 3] - p[k * 3], dy = at[i * 3 + 1] - p[k * 3 + 1], dz = at[i * 3 + 2] - p[k * 3 + 2], e = dx * dx + dy * dy + dz * dz; if (e < least2 && !((side(i) > 0) !== (dist[k] > 0) && through(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], dist[k], at[i * 3], at[i * 3 + 1], at[i * 3 + 2], side(i)))) { least2 = e; best = i; } }
      if (best >= 0) of[k] = seen[best] | 32768;
    }
    for (let k = 0; k < count; k += 1) of[k] &= 32767;
    piece.set(seen);
    ties = ties.filter(([a, b]) => of[a] === of[b]);
    // A slice too thin to hold a point gets some of its own.
    const have = new Map(); for (let k = 0; k < count; k += 1) have.set(of[k], (have.get(of[k]) || 0) + 1);
    const members = new Map(); for (let i = 0; i < corners; i += 1) if (parents.has(piece[i]) || fresh.has(piece[i])) { if (!members.has(piece[i])) members.set(piece[i], []); members.get(piece[i]).push(i); }
    const added = [];
    for (const [id, list] of members) {
      const need = Math.min(6, list.length) - (have.get(id) || 0); if (need <= 0 || have.get(id) > 3 || count + 8 > MAX_POINTS) continue;
      const c = [0, 0, 0]; list.forEach(i => { for (let m = 0; m < 3; m += 1) c[m] += rest[i * 3 + m] / list.length; });
      // The outermost corners, each a bit inwards: they hold the shape of the slice.
      const chosen2 = []; for (let r = 0; r < 6; r += 1) { let best = -1, most = -1; for (const i of list) { let e = Infinity; for (const j of chosen2) e = Math.min(e, (rest[i * 3] - rest[j * 3]) ** 2 + (rest[i * 3 + 1] - rest[j * 3 + 1]) ** 2 + (rest[i * 3 + 2] - rest[j * 3 + 2]) ** 2); if (!chosen2.length) e = (rest[i * 3] - c[0]) ** 2 + (rest[i * 3 + 1] - c[1]) ** 2 + (rest[i * 3 + 2] - c[2]) ** 2; if (e > most) { most = e; best = i; } } if (best >= 0 && most > 1e-7) chosen2.push(best); }
      const mine = []; for (const i of chosen2) { const k = count; count += 1; for (let m = 0; m < 3; m += 1) { home[k * 3 + m] = rest[i * 3 + m] + (c[m] - rest[i * 3 + m]) * .25; } size[k] = clamp(Math.hypot(rest[i * 3] - c[0], rest[i * 3 + 1] - c[1], rest[i * 3 + 2] - c[2]) * .8, .008, .04); light[k] = 2.4; of[k] = id; limb[k] = bone[i]; heat[k] = cold[k] = damp[k] = fire[k] = stuck[k] = 0; const from = to[i * 4]; for (let m = 0; m < 4; m += 1) quat[k * 4 + m] = quat[from * 4 + m]; const o = from * 9; for (let m = 0; m < 3; m += 1) { const dx = home[k * 3] - rest[i * 3], dy = home[k * 3 + 1] - rest[i * 3 + 1], dz = home[k * 3 + 2] - rest[i * 3 + 2]; p[k * 3 + m] = at[i * 3 + m] + M[o + m * 3] * dx + M[o + m * 3 + 1] * dy + M[o + m * 3 + 2] * dz; v[k * 3 + m] = v[from * 3 + m]; } mine.push(k); }
      for (let k = 0; k < count; k += 1) if (of[k] === id && !mine.includes(k)) mine.push(k);
      mine.forEach((a, i) => mine.slice(i + 1).forEach(b => ties.push([a, b, apart(a, b)])));
      mine.forEach(k => lumps.push(lump(mine, .5, k))); added.push(...mine);
    }
    near = Array.from({ length: count }, () => []); ties.forEach(([a, b]) => { near[a].push(b); near[b].push(a); });
    // Lumps fall apart along the same line.
    lumps = lumps.flatMap(item => {
      if (![...item.list].some(i => parents.has(of[i]) || fresh.has(of[i]))) return [item];
      const left = new Set(item.list), groups = []; while (left.size) { const first = left.values().next().value, group = [first]; left.delete(first); for (let k = 0; k < group.length; k += 1) for (const j of near[group[k]]) if (left.has(j)) { left.delete(j); group.push(j); } groups.push(group); }
      if (groups.length === 1) return [item];
      return groups.filter(group => group.length > 1 && (item.own < 0 ? group.length > 2 : group.includes(item.own))).map(group => lump(group, item.stiff, item.own, item.name));
    });
    for (let k = 0; k < count; k += 1) if (!lumps.some(item => item.own === k)) lumps.push(lump([k, ...near[k]], .3, k));
    weigh();
    // Corners that hung on a point across the cut look for new ones.
    for (let i = 0; i < corners; i += 1) {
      if (!parents.has(piece[i]) && !fresh.has(piece[i])) continue;
      const s = side(i) > 0; let wrong = false;
      for (let k = 0; k < 4 && !wrong; k += 1) if (much[i * 4 + k] > 0) { const j = to[i * 4 + k]; wrong = of[j] !== piece[i] || (j < dist.length && dist[j] > 0 !== s && through(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], side(i), p[j * 3], p[j * 3 + 1], p[j * 3 + 2], dist[j])); }
      if (!wrong) continue;
      const own = part[i] === LAYER.eye ? () => true : k => bone[i] === limb[k] || NEXT[bone[i]].includes(limb[k]);
      if (!bind(i, k => of[k] === piece[i] && own(k) && (k >= dist.length || dist[k] > 0 === s))) if (!bind(i, k => of[k] === piece[i] && own(k))) bind(i, k => of[k] === piece[i]);
    }
    routes = null; changed += 1;
    return { rings: faces.length, grazed, pieces: [...fresh], faces: faces.map(face => ({ caps: face.caps, wide: face.wide })), before };
  }
  // The eyes hang on the face next to them.
  const glued = [];
  for (let i = 0; i < corners; i += 1) if (part[i] === LAYER.eye && !glued.some(([a]) => Math.abs(rest[a * 3 + 2] - rest[i * 3 + 2]) < .03)) { let best = 0, least = Infinity; for (let j = 0; j < corners; j += 1) if (part[j] === LAYER.skin && bone[j] === 2) { const e = Math.hypot(rest[j * 3] - rest[i * 3], rest[j * 3 + 1] - rest[i * 3 + 1], rest[j * 3 + 2] - rest[i * 3 + 2]); if (e < least) { least = e; best = j; } } glued.push([i, best]); }

  /* Over the skin ---------------------------------------------------------------------------------- */
  let routes = null, changed = 0;
  // For every corner the corners around it: blood looks for its way down along them.
  function paths() {
    if (routes) return routes;
    const from = new Uint32Array(corners + 1), pairs = sides * 6; for (let t = 0; t < sides * 3; t += 1) from[weld[index[t]] + 1] += 2; for (let i = 0; i < corners; i += 1) from[i + 1] += from[i];
    const list = new Uint32Array(pairs), at2 = from.slice(); for (let t = 0; t < sides; t += 1) for (let k = 0; k < 3; k += 1) { const a = weld[index[t * 3 + k]], b = weld[index[t * 3 + (k + 1) % 3]], c = weld[index[t * 3 + (k + 2) % 3]]; list[at2[a]] = b; at2[a] += 1; list[at2[a]] = c; at2[a] += 1; }
    return (routes = { from, list });
  }
  // A ray against the skin, as it is now. Gives the nearest spot, or null.
  function ray(ox, oy, oz, dx, dy, dz, farthest = 50, only = null) {
    let best = null, far = farthest;
    for (let t = 0; t < sides; t += 1) {
      const a = index[t * 3] * 3, b = index[t * 3 + 1] * 3, c = index[t * 3 + 2] * 3, ax = at[a], ay = at[a + 1], az = at[a + 2], e1x = at[b] - ax, e1y = at[b + 1] - ay, e1z = at[b + 2] - az, e2x = at[c] - ax, e2y = at[c + 1] - ay, e2z = at[c + 2] - az, hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz;
      if (det < 1e-12) continue; const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) / det; if (w < 0 || u + w > 1) continue;
      const l = (e2x * qx + e2y * qy + e2z * qz) / det; if (l > 1e-5 && l < far && (!only || only(piece[index[t * 3]]))) { far = l; best = [t, u, w]; }
    }
    if (!best) return null;
    const [t, u, w] = best, k = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]], f = [1 - u - w, u, w], mix = list => [0, 1, 2].map(m => list[k[0] * 3 + m] * f[0] + list[k[1] * 3 + m] * f[1] + list[k[2] * 3 + m] * f[2]), corner = k[f.indexOf(Math.max(...f))];
    return { far, spot: mix(at), rest: mix(rest), way: mix(out), corner, piece: piece[corner], part: part[corner], bone: bone[corner], point: to[corner * 4] };
  }
  // A direction in the room, as it was when he stood there untouched.
  function back(point, x0, y0, z0) { const o = point * 9; return [M[o] * x0 + M[o + 3] * y0 + M[o + 6] * z0, M[o + 1] * x0 + M[o + 4] * y0 + M[o + 7] * z0, M[o + 2] * x0 + M[o + 5] * y0 + M[o + 8] * z0]; }
  const depthAt = (X, Y, Z) => { const { dim, low, step: s, depth } = source, a = Math.round((X - low[0]) / s), b = Math.round((Y - low[1]) / s), c = Math.round((Z - low[2]) / s); return a < 0 || b < 0 || c < 0 || a >= dim[0] || b >= dim[1] || c >= dim[2] ? .1 : (depth[c * dim[0] * dim[1] + b * dim[0] + a] - 128) / 1000; };
  // A push in the room, strongest in the middle.
  function push(x0, y0, z0, fx, fy, fz, wide = .12, only = null) { for (let i = 0; i < count; i += 1) { if (only !== null && of[i] !== only) continue; const a = i * 3, e = ((p[a] - x0) ** 2 + (p[a + 1] - y0) ** 2 + (p[a + 2] - z0) ** 2) / (wide * wide); if (e > 6) continue; const f = Math.exp(-e); v[a] += fx * f; v[a + 1] += fy * f; v[a + 2] += fz * f; } }
  let hold = null;
  const api = {
    source, rest, way, at, out, part, dark, bone, weld, paint, mark, index, piece, to, much, home, p, v, size, light, quat, of, limb, heat, cold, damp, fire, stuck, joints, floor,
    get corners() { return corners; }, get sides() { return sides; }, get count() { return count; }, get pieces() { return pieces; }, get ties() { return ties; }, get lumps() { return lumps; }, get changed() { return changed; }, get near() { return near; },
    wear, step, cut, ray, back, push, paths, grid, depthAt,
    // Take hold of him: the points around a spot follow the goal.
    grab(spot, only, wide = .09, force = .35) { const list = []; for (let i = 0; i < count; i += 1) { if (of[i] !== only) continue; const off = [0, 1, 2].map(m => p[i * 3 + m] - spot[m]), e = Math.hypot(...off); if (e < wide + size[i] * .5) list.push({ i, off, goal: spot.slice(), force: force * Math.max(.2, 1 - e / (wide * 1.6)) }); } if (!list.length) return null; hold = [...(hold || []), ...list]; return { move(goal) { list.forEach(item => { item.goal = goal; }); }, drop() { hold = hold?.filter(item => !list.includes(item)) || null; if (!hold?.length) hold = null; }, list }; },
    // Break a bone near a spot: that lump becomes as soft as the rest there.
    snap(point) { const hit = lumps.find(item => item.own < 0 && item.list.includes(point)); if (!hit || hit.stiff < .3) return false; hit.stiff = .08; return true; },
    stiffen(k) { lumps.forEach(item => { if (item.own >= 0) item.stiff = k; }); }
  };
  wear();
  return api;
}
