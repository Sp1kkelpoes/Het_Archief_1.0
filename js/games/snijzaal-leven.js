// Whoever lies here: heart, blood, pain, standing and falling, wounds, fire, frost and acid.
// It knows nothing of the screen. Whatever flies away or makes a sound goes through `on`.
import { BONE, LAYER } from "./snijzaal-lijf.js?v=editie-16";
export const WOUNDS = 72;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, f = 1) => [a[0] + b[0] * f, a[1] + b[1] * f, a[2] + b[2] * f];
const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turnV = (q, v) => { const [x, y, z, w] = q, a = [y * v[2] - z * v[1] + w * v[0], z * v[0] - x * v[2] + w * v[1], x * v[1] - y * v[0] + w * v[2]]; return [v[0] + 2 * (y * a[2] - z * a[1]), v[1] + 2 * (z * a[0] - x * a[2]), v[2] + 2 * (x * a[1] - y * a[0])]; };
const fromTo = (a, b) => { const u = unit(a), v = unit(b), c = cross(u, v), w = 1 + dot(u, v); if (w < 1e-5) return [0, 0, 1, 0]; const l = Math.hypot(...c, w); return [c[0] / l, c[1] / l, c[2] / l, w / l]; };
const axis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const slerp = (a, b, f) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * f), l = Math.hypot(...q); return q.map(v => v / l); };
// The turning that brings x, y and z onto three directions at right angles.
export function frame(x, y, z) {
  const t = x[0] + y[1] + z[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  const l = Math.hypot(...q); return q.map(v => v / l);
}
const HEART = { spot: [.035, .335, -.028], size: [.052, .068, .054] }, inEgg = (r, e, more = 0) => ((r[0] - e.spot[0]) / (e.size[0] + more)) ** 2 + ((r[1] - e.spot[1]) / (e.size[1] + more)) ** 2 + ((r[2] - e.spot[2]) / (e.size[2] + more)) ** 2 < 1;
const NOTHING = () => {};

export function createLife(body, { on = {}, random = Math.random, stand = true, x = 0, z = 0, turn = 0 } = {}) {
  const say = (name, ...rest) => (on[name] || NOTHING)(...rest), { joints } = body, J = body.joints, MAX = body.part.length;
  const s = { alive: true, blood: 1, heart: 74, beat: 0, pain: 0, volts: 0, asleep: 0, down: 0, up: stand ? 1 : 0, want: stand, fit: 0, coagulant: 0, adrenaline: 0, helium: 0, jelly: false, bomb: 0, bombAt: null, cause: "", age: 0, reach: null, arrest: 0, wounds: [], stumps: [], main: 0, headOn: true, legs: true, temp: 37, breath: 0, freed: 0 };
  const root = { x, z, turn, step: 0, q: [0, 0, 0, 1], from: null, lift: 0 }, wet = new Float32Array(MAX), acid = new Float32Array(body.heat.length), pull = { goal: new Float32Array(body.p.length), force: new Float32Array(body.size.length) };
  let known = body.corners, painted = true, tick = 0, slow = 0, live = new Set();

  /* Where a spot of the body is now --------------------------------------------------------------- */
  const at = i => [body.at[i * 3], body.at[i * 3 + 1], body.at[i * 3 + 2]], out = i => [body.out[i * 3], body.out[i * 3 + 1], body.out[i * 3 + 2]];
  const most = list => { const n = new Map(); let best = 0, top = 0; for (const v of list) { const c = (n.get(v) || 0) + 1; n.set(v, c); if (c > top) { top = c; best = v; } } return best; };
  const pointsOf = (...bones) => { const list = []; for (let i = 0; i < body.count; i += 1) if (bones.includes(body.limb[i])) list.push(i); return list; };
  function count() {
    const chest = pointsOf(1).filter(i => body.home[i * 3 + 1] > .22), head = pointsOf(2).filter(i => body.home[i * 3 + 1] > .7), hips = pointsOf(0);
    s.main = most(chest.map(i => body.of[i])); const headPiece = most(head.map(i => body.of[i])); s.headOn = head.length > 0 && headPiece === s.main; s.headPiece = headPiece;
    const whole = b => { const list = pointsOf(b); return list.length > 2 && list.filter(i => body.of[i] === s.main).length > list.length * .7; };
    s.legs = most(hips.map(i => body.of[i])) === s.main && [9, 10, 11, 12, 13, 14].every(whole); s.arms = [[3, 5], [4, 6]].map(list => list.every(whole));
    if (s.alive && !s.headOn) die("onthoofd"); else if (s.alive && most(hips.map(i => body.of[i])) !== s.main) { s.pain = 3; s.arrest = Math.max(s.arrest, .6); }
  }
  function die(cause) { if (!s.alive) return; s.alive = false; s.cause = cause; s.down = 1e9; s.up = 0; say("died", cause); }
  function hurt(much, fall = 0) { if (!s.alive) return; s.pain = Math.min(3, s.pain + much); if (fall || s.pain > 2.3) { s.down = Math.max(s.down, fall || 2 + random() * 2); } if (much > .25 && !s.asleep) say("cry", much); }

  /* Wounds ---------------------------------------------------------------------------------------- */
  // spot and directions at rest. size: half long, half deep, half thin. corner: where it bleeds.
  function wound({ spot, long, deep, size, rough = .003, corner, bleed = .5, spurt = 0 }) {
    let y = unit(deep), x = sub(long, y.map(v => v * dot(long, y))); if (len(x) < 1e-3) x = cross(y, Math.abs(y[1]) < .9 ? [0, 1, 0] : [1, 0, 0]); x = unit(x);
    const item = { spot, turn: frame(x, y, cross(x, y)), size, rough, corner, bleed, spurt, age: 0, long: x };
    if (s.wounds.length >= WOUNDS) s.wounds.splice(s.wounds.findIndex(w => w.bleed < .05) + 1 || 1, 1); s.wounds.push(item);
    const reach = Math.max(...size) + .012; for (let i = 0; i < body.corners; i += 1) if (body.part[i] < LAYER.inside && Math.hypot(body.rest[i * 3] - spot[0], body.rest[i * 3 + 1] - spot[1], body.rest[i * 3 + 2] - spot[2]) < reach + .03) body.mark[i * 4 + 3] = 255;
    painted = true; s.holes = true; return item;
  }
  // What a path through the body meets on its way.
  function organs(from, way, far, wide = .004) {
    const hit = { skull: false, heart: false, bone: -1, lung: false, spine: false };
    for (let t = 0; t <= far; t += .004) { const r = add(from, way, t), d = -body.depthAt(...r); if (d < 0) continue; if (inEgg(r, HEART, wide)) hit.heart = true; if (r[1] > J.head[1] + .01 && d > .012 && Math.abs(r[2]) < .1) hit.skull = true; if (r[1] > J.neck[1] - .02 && r[1] < J.head[1] + .02 && Math.hypot(r[0] - (J.neck[0] - .02), r[2]) < .02 + wide) hit.spine = true; if (r[1] > .24 && r[1] < J.neck[1] - .06 && Math.abs(r[2]) < .16 && d > .03) hit.lung = true; }
    return hit;
  }
  function vital(hit, much) {
    if (!s.alive) return; if (hit.skull) die("hersenen"); else if (hit.spine && much > .5) die("nek"); else if (hit.heart) { s.arrest = Math.max(s.arrest, .8); hurt(1.6, 6); } else if (hit.lung) hurt(.5);
  }
  function soak(corner, much, wide = .03) { const X = body.at[corner * 3], Y = body.at[corner * 3 + 1], Z = body.at[corner * 3 + 2], id = body.piece[corner]; for (let i = 0; i < body.corners; i += 1) { if (body.piece[i] !== id) continue; const d = Math.hypot(body.at[i * 3] - X, body.at[i * 3 + 1] - Y, body.at[i * 3 + 2] - Z); if (d < wide) { const w = body.weld[i]; wet[w] = Math.min(1.6, wet[w] + much * (1 - d / wide)); live.add(w); } } }

  /* Something goes through or along him -------------------------------------------------------------- */
  const pressure = () => (s.alive ? clamp(s.heart / 74, .25, 2) * clamp(s.blood * 1.3 - .2) : .1);
  function gush(p, way, much, force = 2.2, loose = .5) { const flow = Math.round(much * 26); for (let i = 0; i < flow; i += 1) { const f = force * (.3 + random() * .9), r = () => (random() + random() - 1) * loose * force; say("drop", ...p, way[0] * f + r(), way[1] * f + r() * .8, way[2] * f + r(), random() < .12 ? .008 + random() * .008 : .0018 + random() ** 2 * .006); } }
  // hit: what body.ray gave. way: direction in the room.
  function bullet(hit, way, { size = .0055, push = 1.6, exit = 1.7, power = 1 } = {}) {
    const k = hit.point, inward = unit(body.back(k, ...way)); let far = 0, inside = 0; for (let t = .004; t < .6; t += .004) { const d = -body.depthAt(...add(hit.rest, inward, t)); if (d > 0) { inside = t; far = 0; } else if ((far += .004) > .03) break; }
    const stop = Math.min(inside, .06 + power * .22), through = stop >= inside - .004, bone = body.limb[k];
    wound({ spot: add(hit.rest, inward, stop / 2), long: cross(inward, [.3, .8, .5]), deep: inward, size: [size, stop / 2 + .012, size * .92], rough: size * .55, corner: hit.corner, bleed: .55 + power * .5, spurt: power > .8 ? .5 : .2 });
    wound({ spot: add(hit.rest, inward, .001), long: cross(inward, [.3, .8, .5]), deep: inward, size: [size * 1.5, size * 1.2, size * 1.5], rough: size * .9, corner: hit.corner, bleed: 0 });
    if (through) { const spot = add(hit.rest, inward, inside); wound({ spot, long: cross(inward, [.3, .8, .5]), deep: inward, size: [size * exit * 1.3, size * 2.4, size * exit], rough: size * 1.5, corner: nearest(spot, body.piece[hit.corner]), bleed: .7 + power * .5, spurt: .3 }); }
    body.push(...hit.spot, way[0] * push, way[1] * push, way[2] * push, .11, body.of[k]); soak(hit.corner, .5 + power * .3, .02 + power * .015);
    gush(hit.spot, hit.way, .35 + power * .5, 1.6, .7); if (through) gush(add(hit.spot, way, inside + .02), way, .7 + power * .9, 3.2 + power * 1.4, .42);
    vital(organs(hit.rest, inward, stop, size), power); if (bone >= BONE.thighL && power > .3) hurt(.7, 3.5); else hurt(.5 + power * .25, power > .9 && bone < 3 ? 3 : 0);
    s.reach = { rest: hit.rest, corner: hit.corner, t: 4 }; if (hard(k)) shatter(k); if (power > .75) body.snap(k);
    return { through, spot: add(hit.spot, way, inside + .02) };
  }
  function nearest(rest, piece, skin = true) { let best = 0, least = Infinity; for (let i = 0; i < body.corners; i += 1) { if (body.piece[i] !== piece || (skin && body.part[i] > 1)) continue; const d = (body.rest[i * 3] - rest[0]) ** 2 + (body.rest[i * 3 + 1] - rest[1]) ** 2 + (body.rest[i * 3 + 2] - rest[2]) ** 2; if (d < least) { least = d; best = i; } } return best; }
  function stab(hit, way, { deep = .14, wide = .013 } = {}, along = [0, 1, 0]) {
    const k = hit.point, inward = unit(body.back(k, ...way)), long = body.back(k, ...along);
    wound({ spot: add(hit.rest, inward, deep / 2 - .004), long, deep: inward, size: [wide, deep / 2 + .006, wide * .24], rough: .0016, corner: hit.corner, bleed: .85, spurt: .35 });
    body.push(...hit.spot, way[0] * 1.3, way[1] * 1.3, way[2] * 1.3, .09, body.of[k]); soak(hit.corner, .7, .028); gush(hit.spot, hit.way, .5, 1.5, .6); vital(organs(hit.rest, inward, deep, wide * .5), .7); hurt(.7, random() < .25 ? 2.5 : 0); s.reach = { rest: hit.rest, corner: hit.corner, t: 4 }; if (hard(k)) shatter(k);
  }
  // A cut along the skin: from one spot to the next. last: the piece before it, to grow on.
  function slice(a, b, { deep = .012, wide = .0024 } = {}, last = null) {
    const id = body.piece[a.corner]; if (id !== body.piece[b.corner]) return null; const way = sub(b.rest, a.rest), l = len(way); if (l < .002) return last; if (l > .12) return null;
    const inner = unit([0, 1, 2].map(m => -(body.way[a.corner * 3 + m] + body.way[b.corner * 3 + m])));
    if (last && last.id === id && dot(last.long, unit(way)) > .94 && last.size[0] < .055) { const start = last.start, whole = sub(b.rest, start); last.spot = add(add(start, whole, .5), last.inner, -.001); last.size[0] = len(whole) / 2 + .006; const y = last.inner, x = unit(sub(whole, y.map(v => v * dot(whole, y)))); last.turn = frame(x, y, cross(x, y)); last.long = x; last.size[1] = Math.max(last.size[1], deep); s.holes = true; markNear(last); soak(b.corner, .4, .018); hurt(.02); return last; }
    const item = wound({ spot: add(add(a.rest, way, .5), inner, -.001), long: way, deep: inner, size: [l / 2 + .006, deep, wide], rough: .0011, corner: a.corner, bleed: .3 + deep * 14, spurt: 0 }); Object.assign(item, { start: a.rest, inner, id }); soak(b.corner, .8, .022); vital(organs(a.rest, inner, deep, .002), .6); hurt(last ? .07 : .35); s.reach = { rest: b.rest, corner: b.corner, t: 3 }; return item;
  }
  function markNear(w) { const reach = w.size[0] + .02; for (let i = 0; i < body.corners; i += 1) if (body.part[i] < LAYER.inside && Math.hypot(body.rest[i * 3] - w.spot[0], body.rest[i * 3 + 1] - w.spot[1], body.rest[i * 3 + 2] - w.spot[2]) < reach) body.mark[i * 4 + 3] = 255; painted = true; }
  function blunt(hit, way, force = 1) {
    const k = hit.point, id = body.of[k]; body.push(...hit.spot, way[0] * 4 * force, way[1] * 4 * force, way[2] * 4 * force, .15, id);
    for (let i = 0; i < body.corners; i += 1) { if (body.piece[i] !== body.piece[hit.corner]) continue; const d = Math.hypot(body.at[i * 3] - hit.spot[0], body.at[i * 3 + 1] - hit.spot[1], body.at[i * 3 + 2] - hit.spot[2]); if (d < .075) body.mark[i * 4] = Math.min(255, body.mark[i * 4] + 190 * force * (1 - d / .075)); } painted = true;
    const inward = unit(body.back(k, ...way)); if (force > .7) { const snapped = body.snap(k); if (snapped) say("crack"); wound({ spot: add(hit.rest, inward, -.004), long: [0, 1, 0], deep: inward, size: [.017 * force, .011 * force, .014 * force], rough: .008, corner: hit.corner, bleed: .4 }); soak(hit.corner, .5, .03); gush(hit.spot, hit.way, .5 * force, 2.4, .9); }
    if (body.limb[k] === 2) { s.asleep = Math.max(s.asleep, 3 + force * 3); if (force > 1.05 && random() < .5) die("schedel"); } hurt(.6 * force, 2); if (hard(k)) shatter(k); s.reach = { rest: hit.rest, corner: hit.corner, t: 3 };
  }
  // Right through. plane: { n, d, inside }.
  function sever(plane, { spray = 1, apart = .5, deep = .035 } = {}) {
    body.wear(); const done = body.cut(plane); if (!done.rings) { for (const list of done.grazed) if (list.length > 1) gash(list, plane, deep); return done; }
    after(); const { n } = plane;
    done.faces.forEach(({ caps, wide }) => caps.forEach((list, side) => {
      if (!list.length) return; const middle = [0, 1, 2].map(m => list.reduce((a, i) => a + body.at[i * 3 + m], 0) / list.length), rest = [0, 1, 2].map(m => list.reduce((a, i) => a + body.rest[i * 3 + m], 0) / list.length), w = side ? -1 : 1, face = n.map(v => v * w), id = body.piece[list[0]], neck = rest[1] > J.neck[1] - .08 && Math.abs(rest[2]) < .09, cold = body.cold[body.to[list[0] * 4]] > .55;
      s.stumps.push({ list: list.filter((_, i) => i % Math.max(1, Math.floor(list.length / 24)) === 0), wide, id, artery: neck ? 1.6 : wide > .03 ? 1 : .4, age: 0, flow: cold ? .05 : 1, face, home: rest, side: w }); if (s.stumps.length > 26) s.stumps.shift();
      if (!cold) { gush(middle, face, clamp(wide * 16, .4, 2.6) * spray, 1.7, .6); for (const i of list) { const c = body.weld[i]; wet[c] = Math.min(1.5, wet[c] + .3 + random() * .5); live.add(c); } }
      if (rest[1] < .24 && rest[1] > .02 && Math.abs(rest[2]) < .17 && wide > .07 && !cold && face[1] < .75) say("guts", middle, face, list[0]);
      const push = apart * (.4 + Math.min(1, .05 / Math.max(.02, wide))); for (let k = 0; k < body.count; k += 1) if (body.of[k] === id) { const e = Math.hypot(body.p[k * 3] - middle[0], body.p[k * 3 + 1] - middle[1], body.p[k * 3 + 2] - middle[2]); if (e < .16) for (let m = 0; m < 3; m += 1) body.v[k * 3 + m] -= face[m] * push * (1 - e / .16); }
      if (s.alive) { if (inEgg(rest, HEART, .03) && wide > .06) s.arrest = 1; if (rest[1] > J.head[1] + .01 && wide > .045) die("hersenen"); }
    }));
    hurt(1.8, 5); say("cut", done); return done;
  }
  function gash(list, plane, deep) {
    const middle = [0, 1, 2].map(m => list.reduce((a, q) => a + q[m], 0) / list.length); let far = list[0]; for (const q of list) if (len(sub(q, middle)) > len(sub(far, middle))) far = q; const half = len(sub(far, middle)); if (half < .006) return;
    let corner = 0, least = Infinity; for (let i = 0; i < body.corners; i += 1) { if (body.part[i] > 1) continue; const e = (body.at[i * 3] - middle[0]) ** 2 + (body.at[i * 3 + 1] - middle[1]) ** 2 + (body.at[i * 3 + 2] - middle[2]) ** 2; if (e < least) { least = e; corner = i; } }
    const k = body.to[corner * 4], o = out(corner); let inward = o.map(v => -v); inward = unit(sub(inward, plane.n.map(v => v * dot(inward, plane.n)))); const r = body.back(k, ...inward), l = body.back(k, ...sub(far, middle)), home = [body.rest[corner * 3], body.rest[corner * 3 + 1], body.rest[corner * 3 + 2]], off = body.back(k, ...sub(middle, at(corner)));
    wound({ spot: add(home, off), long: l, deep: r, size: [Math.min(.12, half + .004), deep, .0038], rough: .0022, corner, bleed: 1, spurt: .3 }); soak(corner, .9, .04); gush(at(corner), o, .8, 1.8, .6); vital(organs(home, unit(r), deep, .004), .8); hurt(.9, random() < .4 ? 3 : 0);
  }
  // After a cut there are new corners, and maybe new pieces.
  function after() { for (let i = known; i < body.corners; i += 1) wet[i] = body.paint[i * 4] / 255; known = body.corners; painted = true; s.stumps.forEach(item => { item.id = body.piece[item.list[0]]; }); s.holes = true; count(); }
  // Random planes through one place: what is there flies apart.
  function burst(spot, radius = .13, many = 3, force = 3) {
    let loose = 0; for (let i = 0; i < many; i += 1) { const n = unit([random() - .5, random() - .5, random() - .5]), q = add(spot, [random() - .5, random() - .5, random() - .5], radius * .7), done = sever({ n, d: dot(n, q), inside: (a, b, c) => Math.hypot(a - spot[0], b - spot[1], c - spot[2]) < radius * 1.25, least: .5 }, { spray: 1.2, apart: 1 }); loose += done.rings; body.wear(); }
    for (let i = 0; i < body.count; i += 1) { const e = sub([body.p[i * 3], body.p[i * 3 + 1], body.p[i * 3 + 2]], spot), l = len(e); if (l < radius * 2.4) for (let m = 0; m < 3; m += 1) body.v[i * 3 + m] += (e[m] / (l + .03) + (random() - .5) * .5) * force * (1 - l / (radius * 2.4)); }
    gush(spot, [0, .7, 0], 3, 3.2, 1.1); return loose;
  }
  const hard = k => body.cold[k] > .72;
  function shatter(k) { const spot = [body.p[k * 3], body.p[k * 3 + 1], body.p[k * 3 + 2]], n = burst(spot, .34, 6, 1.6); if (n) say("glass", spot); }
  function blast(spot, power = 1) {
    let near = Infinity, first = -1; for (let i = 0; i < body.count; i += 1) { const e = [body.p[i * 3] - spot[0], body.p[i * 3 + 1] - spot[1], body.p[i * 3 + 2] - spot[2]], l = len(e); if (l < near) { near = l; first = i; } const f = power * 9 * Math.exp(-((l / .75) ** 2)); for (let m = 0; m < 3; m += 1) body.v[i * 3 + m] += e[m] / (l + .05) * f + (m === 1 ? f * .35 : 0); if (l < .5 * power) { body.heat[i] = Math.max(body.heat[i], .8); } }
    if (near < .55 * power) { const q = [body.p[first * 3], body.p[first * 3 + 1], body.p[first * 3 + 2]]; burst(q, .16 + .1 * power, Math.round(3 + 3 * power * (1 - near / .55)), 4 * power); } 
    for (let i = 0; i < body.corners; i += 1) { const l = Math.hypot(body.at[i * 3] - spot[0], body.at[i * 3 + 1] - spot[1], body.at[i * 3 + 2] - spot[2]); if (l < .6 * power) { const f = 1 - l / (.6 * power); body.paint[i * 4 + 1] = Math.max(body.paint[i * 4 + 1], 235 * f); body.mark[i * 4 + 1] = Math.max(body.mark[i * 4 + 1], 200 * f); } } painted = true;
    if (near < .9) hurt(2.4, 6); if (near < .3 && s.alive && random() < .8) die("ontploffing");
  }

  /* Fire, water, frost and acid -------------------------------------------------------------------------- */
  // Everything within reach of a spot in the room gets some of it.
  function expose(kind, spot, much, reach = .1) { let any = false; for (let i = 0; i < body.count; i += 1) { const d = Math.hypot(body.p[i * 3] - spot[0], body.p[i * 3 + 1] - spot[1], body.p[i * 3 + 2] - spot[2]) - body.size[i] * .5; if (d > reach) continue; any = true; const f = much * (1 - Math.max(0, d) / reach);
    if (kind === "fire") { body.cold[i] = Math.max(0, body.cold[i] - f); body.heat[i] = Math.min(1.4, body.heat[i] + f * (1 - body.damp[i] * .85)); if (body.heat[i] > .55 && body.damp[i] < .5 && body.fire[i] === 0) body.fire[i] = .2; }
    else if (kind === "water") { body.damp[i] = Math.min(1, body.damp[i] + f * 1.6); body.fire[i] = Math.max(0, body.fire[i] - f * 3); if (!body.fire[i]) body.heat[i] = Math.max(0, body.heat[i] - f * 1.4); }
    else if (kind === "frost") { body.cold[i] = Math.min(1, body.cold[i] + f * (1 + body.damp[i])); body.fire[i] = 0; body.heat[i] = 0; }
    else if (kind === "acid") acid[i] = Math.min(1, acid[i] + f); } if (any) { if (kind === "fire") hurt(much * .5); else if (kind === "frost") hurt(much * .1); else if (kind === "acid") hurt(much * .6); } return any; }
  function wash(spot, reach, much) { for (let i = 0; i < body.corners; i += 1) { if (Math.hypot(body.at[i * 3] - spot[0], body.at[i * 3 + 1] - spot[1], body.at[i * 3 + 2] - spot[2]) > reach) continue; body.paint[i * 4 + 3] = Math.min(255, body.paint[i * 4 + 3] + much * 500); const w = body.weld[i]; if (wet[w] > 0) { if (random() < much * .5 && wet[w] > .15) say("drop", ...at(i), 0, -.4, 0, .003); wet[w] = Math.max(0, wet[w] - much * 1.6); live.add(w); } } painted = true; }
  function elements(dt) {
    let burning = 0, any = false; const { fire, heat, cold, damp } = body;
    for (let i = 0; i < body.count; i += 1) {
      if (fire[i] > 0) { any = true; burning += fire[i]; fire[i] = Math.min(1, fire[i] + dt * .7); heat[i] = Math.min(1.4, heat[i] + dt); if (damp[i] > .55) fire[i] = 0; if (random() < dt * .9 * fire[i]) { const list = body.near[i], j = list[Math.floor(random() * list.length)]; if (j !== undefined && !fire[j] && damp[j] < .4 && cold[j] < .3 && (burnt[j] || 0) < 9) fire[j] = .12; } burnt[i] = (burnt[i] || 0) + dt * fire[i]; if (burnt[i] > 11) fire[i] = 0; } else if (heat[i] > 0) heat[i] = Math.max(0, heat[i] - dt * .16);
      if (cold[i] > 0) { any = true; cold[i] = Math.max(0, cold[i] - dt * .018 - heat[i] * dt); } if (damp[i] > 0) { any = true; damp[i] = Math.max(0, damp[i] - dt * (.03 + heat[i] * .3)); } if (acid[i] > 0) { any = true; acid[i] = Math.max(0, acid[i] - dt * .16); }
    }
    s.burning = burning; if (burning) { hurt(dt * Math.min(1.4, burning * .12)); s.cooked = (s.cooked || 0) + dt * burning; if (s.cooked > 260) die("verbrand"); }
    let frozen = 0; for (let i = 0; i < body.count; i += 1) frozen += body.cold[i]; s.frozen = frozen / body.count; if (s.frozen > .6 && s.alive) { s.arrest = Math.max(s.arrest, .02); s.pain *= .9; }
    if (!any && !s.holes && slow % 4) return;
    for (let i = 0; i < body.corners; i += 1) {
      const k = body.to[i * 4], o = i * 4; if (fire[k] > 0 || heat[k] > .3) { const f = Math.max(fire[k], heat[k] * .5); body.paint[o + 1] = Math.min(255, body.paint[o + 1] + dt * 26 * f * (.6 + (i * 7919 % 13) / 16)); body.mark[o + 1] = Math.max(body.mark[o + 1], Math.min(255, heat[k] * 215)); const w = body.weld[i]; if (wet[w] > 0) wet[w] = Math.max(0, wet[w] - dt * .3 * f); } else if (body.mark[o + 1] > 120) body.mark[o + 1] -= Math.min(body.mark[o + 1] - 120, dt * 40);
      const ice = cold[k] * 255; if (body.paint[o + 2] !== ice) body.paint[o + 2] += (ice - body.paint[o + 2]) * .3; if (body.paint[o + 3] > 0) body.paint[o + 3] = Math.max(damp[k] * 200, body.paint[o + 3] - dt * 14); if (acid[k] > .02) body.mark[o + 2] = Math.min(255, body.mark[o + 2] + dt * 95 * acid[k] * (.5 + (i * 7919 % 17) / 17));
    }
    painted = true;
  }
  const burnt = [];

  /* Blood that runs down ------------------------------------------------------------------------------------- */
  function run(dt) {
    if (!live.size) return; const { from, list } = body.paths(), y = body.at, next = new Set();
    for (const i of live) {
      if (i >= from.length - 1) continue; const have = wet[i]; if (have <= .002) { wet[i] = 0; mirror.push(i); continue; }
      const film = .2 + ((i * 7919) % 11) / 60, spare = have - film; mirror.push(i); if (spare <= .01) continue; next.add(i);
      let low = -1, down = y[i * 3 + 1] - .0008; for (let k = from[i]; k < from[i + 1]; k += 1) { const j = list[k]; if (y[j * 3 + 1] < down) { down = y[j * 3 + 1]; low = j; } }
      if (low >= 0) { const go = Math.min(spare, spare * dt * 9 + .004); wet[i] -= go; wet[low] = Math.min(2, wet[low] + go * .93); next.add(low); }
      else if (spare > .14) { const o = out(i); wet[i] -= .13; say("drop", y[i * 3] + o[0] * .002, y[i * 3 + 1] - .003, y[i * 3 + 2] + o[2] * .002, 0, -.05, 0, .0034 + random() * .003); }
    }
    live = next;
  }
  let mirror = [];
  function bleed(dt) {
    const push = pressure(), clot = s.coagulant > 0 ? .06 : 1; let lost = 0;
    for (const w of s.wounds) { w.age += dt; if (w.bleed <= 0) continue; const id = body.piece[w.corner], fresh = Math.exp(-w.age / (s.alive ? 38 : 9)), f = w.bleed * fresh * clot * (id === s.main ? push : .12), c = body.weld[w.corner]; if (f < .01) continue; wet[c] = Math.min(1.8, wet[c] + f * dt * 6); live.add(c); lost += f * (id === s.main ? 1 : 0) * .0042; if (w.spurt && s.pulse && random() < w.spurt * f) gush(at(w.corner), out(w.corner), .3 * w.spurt * f, 1.1 + push * .8, .25); }
    for (const item of s.stumps) {
      item.age += dt; const on2 = item.id === s.main, f = item.flow * clot * Math.exp(-item.age / (on2 ? 26 : 5)) * (on2 ? push : .3) * item.artery; if (f < .015) continue;
      const i = item.list[Math.floor(random() * item.list.length)], c = body.weld[i]; for (let k = 0; k < 3; k += 1) { const e = body.weld[item.list[Math.floor(random() * item.list.length)]]; wet[e] = Math.min(1.8, wet[e] + f * dt * 9); live.add(e); }
      if (on2) lost += f * .013; const face = out(i); if (random() < dt * 60 * f * .5) { const m = middleOf(item); say("drop", m[0] + (random() - .5) * item.wide, m[1], m[2] + (random() - .5) * item.wide, face[0] * .4, face[1] * .5, face[2] * .4, .004 + random() * .004); }
      if (on2 && s.pulse && f > .12) { const m = middleOf(item), q = add(m, [random() - .5, random() - .5, random() - .5], item.wide * .5); gush(q, face, .55 * Math.min(1.4, f), 1.2 + 1.7 * push * Math.min(1.3, item.artery), .16); } void c;
    }
    s.blood = Math.max(0, s.blood - lost * dt * 2.2); s.pulse = false;
  }
  const middleOf = item => [0, 1, 2].map(m => item.list.reduce((a, i) => a + body.at[i * 3 + m], 0) / item.list.length);

  /* Standing, falling and getting up ------------------------------------------------------------------------------ */
  const D = (a, b) => sub(J[b], J[a]), R = { arm: D("shoulder", "elbow"), fore: D("elbow", "wrist"), thigh: D("hip", "knee"), shin: D("knee", "ankle") }, mirrorZ = v => [v[0], v[1], -v[2]], L = Object.fromEntries(Object.entries(R).map(([k, v]) => [k, len(v)]));
  const lump = b => body.lumps.find(item => item.name === `bot${b}`), centre = b => { const list = pointsOf(b).filter(i => body.of[i] === s.main); if (!list.length) return null; return [0, 1, 2].map(m => list.reduce((a, i) => a + body.p[i * 3 + m], 0) / list.length); };
  const pose = { hips: centre(0) || [x, 0, z], q: [0, 0, 0, 1] };
  function muscles(dt) {
    const { goal, force } = pull; force.fill(0, 0, body.count); s.age += dt; s.breath += dt * (s.alive ? (1.3 + s.pain * 1.2 + (s.adrenaline > 0 ? 1.4 : 0)) : 0);
    const awake = s.alive && s.asleep <= 0 && s.volts <= 0 && s.frozen < .5, can = awake && s.legs && s.want && !s.jelly && s.blood > .52 && !s.helium; s.down = Math.max(0, s.down - dt * (s.adrenaline > 0 ? 3 : 1));
    const hips = centre(0), chest = centre(1); if (!hips || !chest) return;
    if (can && !s.down) { if (s.up === 0) { const q = lump(0)?.q, f = q ? turnV([...q], [1, 0, 0]) : [1, 0, 0]; root.from = q ? [...q] : null; root.turn = Math.atan2(-f[2], f[0]); root.x = hips[0]; root.z = hips[2]; root.lift = hips[1]; } s.up = Math.min(1, s.up + dt / (s.adrenaline > 0 ? .7 : 1.7)); } else s.up = 0;
    if (awake && s.up === 0) { // Lying there: breathing, squirming, a hand to where it hurts.
      if (s.pain > .4 && random() < dt * 3.4 * Math.min(1.5, s.pain)) { const b = 3 + Math.floor(random() * 12), list = pointsOf(b).filter(i => body.of[i] === s.main), f = [random() - .5, random() * .8, random() - .5].map(v => v * 2.4 * Math.min(1.4, s.pain)); for (const i of list) for (let m = 0; m < 3; m += 1) body.v[i * 3 + m] += f[m]; }
      return; }
    if (!s.up) return;
    if (s.up > .98 && (Math.hypot(chest[0] - pose.hips[0], chest[2] - pose.hips[2]) > .42 || hips[1] < pose.hips[1] - .33)) { s.down = 1 + random(); s.up = 0; return; }
    const e = s.up * s.up * (3 - 2 * s.up), weak = clamp(1.25 - s.pain * .35, .45, 1) * clamp(s.blood * 1.6 - .5, .4, 1); const dx = hips[0] - root.x, dz = hips[2] - root.z, off = Math.hypot(dx, dz), stepping = off > .075 ? 1 : 0, far = stepping * Math.min(1, dt * 6) * (off - .06) / (off || 1); root.x += dx * far; root.z += dz * far; root.step += dt * 9 * stepping; root.move = (root.move || 0) + (stepping - (root.move || 0)) * Math.min(1, dt * 8);
    const sway = Math.sin(s.age * 1.1) * .012 + Math.sin(s.age * 2.3) * .006 * (1 + s.pain * 3), tremble = s.pain > .5 ? Math.sin(s.age * 41) * .003 * s.pain : 0, upright = axis(0, 1, 0, root.turn), lean = mulQ(upright, axis(0, 0, 1, -.04 - .2 * clamp(s.pain - .3) + sway)), hipQ = root.from ? slerp(root.from, lean, Math.min(1, e * 1.25)) : lean;
    const stride = Math.sin(root.step) * .34 * root.move, high = body.floor + body.size[0] * 0, base = support(), sink = .012 + .05 * clamp(s.pain - .4) + (1 - Math.cos(stride)) * .4, hipY = root.lift + (base + high - sink - root.lift) * e; pose.hips = [root.x + sway * .5, hipY + tremble, root.z]; pose.q = hipQ;
    const aim = (rest, want) => fromTo(rest, want), place = (origin, q, joint, r) => add(origin, turnV(q, sub(r, joint)));
    const chestQ = mulQ(hipQ, axis(0, 0, 1, -.03 + Math.sin(s.breath) * .012)), headQ = s.gaze ? mulQ(chestQ, axis(0, 1, 0, clamp(s.gaze[0], -.9, .9))) : mulQ(chestQ, axis(0, 1, 0, Math.sin(s.age * .37) * .3)), headQ2 = mulQ(headQ, axis(0, 0, 1, (s.gaze ? clamp(s.gaze[1], -.4, .4) : 0) - .22 * clamp(s.pain - .5))), O = pose.hips, spine = [0, .1, 0];
    const chestAt = r => add(place(O, hipQ, [0, 0, 0], spine), turnV(chestQ, sub(r, spine)));
    // A hand goes round the chest to a wound, never through it.
    const mid = place(O, hipQ, [0, 0, 0], spine), inFront = p => { const r = add(turnV([-chestQ[0], -chestQ[1], -chestQ[2], chestQ[3]], sub(p, mid)), spine); if (Math.abs(r[2]) < .34 && r[1] < J.neck[1]) r[0] = Math.max(r[0] + .03, .17 - Math.max(0, Math.abs(r[2]) - .16) * .5); return chestAt(r); };
    const limbs = [-1, 1].map(side => {
      const flip = v => (side > 0 ? v : mirrorZ(v)), swing = stride * side, thighQ = mulQ(hipQ, aim(flip(R.thigh), flip([.02 + Math.sin(swing) * .5 + sink * .9, -1, .05]))), hip = place(O, hipQ, [0, 0, 0], flip(J.hip)), knee = add(hip, turnV(thighQ, flip(R.thigh))), shinQ = mulQ(hipQ, aim(flip(R.shin), flip([-.05 - Math.max(0, -Math.sin(swing)) * .5 - sink * 1.5, -1, .01]))), ankle = add(knee, turnV(shinQ, flip(R.shin)));
      const shoulder = chestAt(flip(J.shoulder)); let armD = [.06 - Math.sin(swing) * .4 + .1 * clamp(s.pain), -1, .24], foreD = [.34 + .3 * clamp(s.pain), -1, .08]; const mine = s.reach && s.reach.t > 0 && s.reach.rest[0] > -.03 && (s.reach.rest[2] * side < .02 || Math.abs(s.reach.rest[2]) < .06), armQ0 = mulQ(chestQ, aim(flip(R.arm), flip(armD))); let armQ = armQ0, foreQ = mulQ(chestQ, aim(flip(R.fore), flip(foreD)));
      if (mine && s.arms?.[side > 0 ? 1 : 0] !== false) { const goal2 = inFront([body.at[s.reach.corner * 3], body.at[s.reach.corner * 3 + 1], body.at[s.reach.corner * 3 + 2]]), t = sub(goal2, shoulder), far = Math.min(len(t), L.arm + L.fore - .01), dir = unit(t), bend = Math.acos(clamp((L.arm ** 2 + far ** 2 - L.fore ** 2) / (2 * L.arm * far), -1, 1)), outw = unit(cross(dir, cross(turnV(chestQ, flip([.35, -.7, .7])), dir))), ad = add(dir.map(v => v * Math.cos(bend)), outw, Math.sin(bend)); armQ = aim(flip(R.arm), ad); const el = add(shoulder, turnV(armQ, flip(R.arm))); foreQ = aim(flip(R.fore), sub(goal2, el)); }
      const elbow = add(shoulder, turnV(armQ, flip(R.arm))); return { hip, knee, ankle, shoulder, elbow, thighQ, shinQ, armQ, foreQ, flip, footQ: slerp(hipQ, upright, .8), mine };
    });
    const neck = [J.neck[0], J.neck[1], 0], neckAt = chestAt(neck), strong = .16 * e * weak;
    for (let i = 0; i < body.count; i += 1) {
      if (body.of[i] !== s.main || body.stuck[i]) continue; const b = body.limb[i], r = [body.home[i * 3], body.home[i * 3 + 1], body.home[i * 3 + 2]], l = limbs[b > 2 && b % 2 ? 0 : 1], f = l.flip; let g, w = strong;
      if (b === 0) g = add(O, turnV(hipQ, r)); else if (b === 1) g = chestAt(r); else if (b === 2) { g = add(neckAt, turnV(headQ2, sub(r, neck))); w *= .7; } else if (b < 5) { g = add(l.shoulder, turnV(l.armQ, sub(r, f(J.shoulder)))); w *= .4; } else if (b < 9) { g = add(l.elbow, turnV(l.foreQ, sub(r, f(J.elbow)))); w *= l.mine ? .5 : .24; } else if (b < 11) { g = add(l.hip, turnV(l.thighQ, sub(r, f(J.hip)))); } else if (b < 13) { g = add(l.knee, turnV(l.shinQ, sub(r, f(J.knee)))); } else g = add(l.ankle, turnV(l.footQ, sub(r, f(J.ankle))));
      goal[i * 3] = g[0]; goal[i * 3 + 1] = g[1]; goal[i * 3 + 2] = g[2]; force[i] = w;
    }
  }
  // Every point with the arms along the body, for lying down straight.
  function straight(i) { const r = [body.home[i * 3], body.home[i * 3 + 1], body.home[i * 3 + 2]], b = body.limb[i]; if (b < 3 || b > 8) return { spot: r, q: [0, 0, 0, 1] }; const flip = v => (b % 2 ? mirrorZ(v) : v), s2 = flip(J.shoulder), e = flip(J.elbow), a = fromTo(flip(R.arm), flip([.02, -1, .16])), f = fromTo(flip(R.fore), flip([.05, -1, .02])); if (b < 5) return { spot: add(s2, turnV(a, sub(r, s2))), q: a }; return { spot: add(add(s2, turnV(a, flip(R.arm))), turnV(f, sub(r, e))), q: f }; }
  let ledge = () => 0; const support = () => ledge(root.x, root.z);

  /* The clock ----------------------------------------------------------------------------------------------------------- */
  function update(dt) {
    if (s.reach) { s.reach.t -= dt; if (s.reach.t <= 0) s.reach = null; } for (const k of ["asleep", "coagulant", "adrenaline", "helium", "volts"]) s[k] = Math.max(0, s[k] - dt);
    if (s.alive) {
      s.pain = Math.max(0, s.pain - dt * (s.adrenaline > 0 ? .5 : .1)); const want = 72 + s.pain * 38 + (s.adrenaline > 0 ? 58 : 0) + (1 - s.blood) * 70 - (s.asleep > 0 ? 18 : 0) - s.frozen * 60; s.heart += (Math.max(22, want) - s.heart) * dt * .8;
      if (s.arrest > 0) { s.arrest += dt * .06; s.heart *= 1 - dt * s.arrest * .9; if (s.heart < 16) die("hartstilstand"); } if (s.blood < .56 && s.asleep <= 0) s.asleep = 2; if (s.blood < .36) die("bloedverlies");
      s.beat += dt * s.heart / 60; if (s.beat >= 1) { s.beat -= 1; s.pulse = true; say("beat", s.heart); }
    } else s.heart = Math.max(0, s.heart - dt * 60);
    // Every part jerks its own way; together they push nowhere, so he shakes and does not take off.
    if (s.volts > 0 && random() < dt * 34) { const jerk = Array.from({ length: 15 }, () => [random() - .5, random() - .5, random() - .5].map(v => v * 3.4)), mean = [0, 1, 2].map(m => jerk.reduce((t, f) => t + f[m], 0) / 15); for (let b = 0; b < 15; b += 1) { const f = sub(jerk[b], mean); for (const i of pointsOf(b)) if (body.of[i] === s.main) for (let m = 0; m < 3; m += 1) body.v[i * 3 + m] += f[m]; } }
    if (s.helium > 0) for (let i = 0; i < body.count; i += 1) body.v[i * 3 + 1] += 11.4 * dt; if (s.bomb > 0 && (s.bomb -= dt) <= 0) { const k = s.bombAt; const q = [body.p[k * 3], body.p[k * 3 + 1], body.p[k * 3 + 2]]; say("boom", q); }
    muscles(dt);
  }
  function skin(dt) {
    tick += dt; if (tick < .045) return painted; const t = Math.min(.1, tick); tick = 0; slow += 1; bleed(t); run(t); elements(t);
    if (mirror.length) { for (const i of mirror) body.paint[i * 4] = Math.min(255, wet[i] * 210); if (body.corners > body.source.at.length / 3) for (let i = body.source.at.length / 3; i < body.corners; i += 1) if (body.weld[i] !== i || body.part[i] === LAYER.inside) body.paint[i * 4] = Math.min(255, wet[body.weld[i]] * (body.part[i] === LAYER.inside ? 120 : 210)); mirror = []; painted = true; }
    return painted;
  }
  // The heart starts again, if there is something to start.
  function revive({ blood = .85 } = {}) { count(); if (!s.headOn) return false; Object.assign(s, { alive: true, cause: "", arrest: 0, down: 1.6, asleep: .8, pain: .6, heart: 60, want: true }); s.blood = Math.max(s.blood, blood); s.wounds.forEach(w => { w.age += 30; }); s.stumps.forEach(w => { w.age += 40; }); if (s.cooked) s.cooked = Math.min(s.cooked, 60); return true; }
  count(); s.frozen = 0;
  return { s, body, root, pull, wet, straight, turning: mulQ, live: () => live, wound, bullet, stab, slice, blunt, sever, burst, blast, expose, wash, shatter, soak, gush, hurt, die, revive, count, nearest, update, skin, at, out, organs, painted: () => { const was = painted; painted = false; return was; }, holes: () => { const was = s.holes; s.holes = false; return was; }, setLedge(f) { ledge = f; }, middleOf };
}
