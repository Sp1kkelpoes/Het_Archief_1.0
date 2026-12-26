// The doll in the wardrobe. It is your own footballer: it dances, laughs when you tickle it, comes apart
// when you saw at it, and now and then a few hooligans drop by. It always grows back.
import { open, shoot, PLAIN } from "./plaatjes.js?v=editie-32";
import { kitsOf } from "../games/voetbal-veld.js?v=editie-32";
import { createBlood } from "../games/voetbal-bloed.js?v=editie-32";
import { createArsenal } from "../games/wapens.js?v=editie-32";
import { DANCE } from "../games/lijf.js?v=editie-32";
import { settings } from "../games/voetbal-instel.js?v=editie-32";

const english = () => window.ArchiveI18n?.getLanguage() === "en";
const sound = (name, options) => window.ArchiveSound?.play(name, { force: true, ...options });
const any = list => list[Math.floor(Math.random() * list.length)], some = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const SAYS = {
  tickle: [["HAHAHA", "NEE STOP", "HIHIHI", "GENADE!", "NIET DAAR", "IK KAN NIET MEER", "HOU OP JOH"], ["HAHAHA", "NO STOP", "HEEHEE", "MERCY!", "NOT THERE", "I CAN'T ANYMORE", "QUIT IT"]],
  knife: [["AU", "HIJ IS BOT!", "WAAROM", "DAT WAS MIJN GOEDE", "PAK DAN EEN ECHT MES", "IK VOEL TOCHT", "MAMA"], ["OW", "IT'S BLUNT!", "WHY", "THAT WAS MY GOOD ONE", "AT LEAST GET A REAL KNIFE", "I FEEL A DRAFT", "MUM"]],
  raid: [["KNOKPLOEG!", "OH NEE", "WIE ZIJN JULLIE"], ["HOOLIGANS!", "OH NO", "WHO ARE YOU"]],
  whole: [["ZO GOED ALS NIEUW", "DAAR BEN IK WEER", "LEKKER GESLAPEN"], ["GOOD AS NEW", "I'M BACK", "SLEPT WELL"]]
};
// The parts you can point at: from which point of the body to which, and which limb that is. -1: his belly.
const PARTS = [[0, 1, -1], [1, 2, -1], [2, 3, 4], [4, 6, 0], [5, 7, 1], [6, 8, 0], [7, 9, 1], [10, 12, 2], [11, 13, 3], [12, 14, 2], [13, 15, 3]];
const RAID = { chance: .012, quiet: 40, start: 1, floor: 2.7, arm: 3.1, leg: 3.8, head: 4.7, cheer: 4.9, away: 6, over: 8 };

// safe: nobody drops by unasked.
export async function createDoll(canvas, balloon, { safe = false } = {}) {
  const set = await open(), { THREE, bodies, renderer } = set, c = canvas.getContext("2d"), calm = window.matchMedia("(prefers-reduced-motion: reduce)"), touch = window.matchMedia("(pointer: coarse)").matches;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), doll = bodies.figure({ number: 10, kit: PLAIN, kind: 0 }), act = new THREE.Group(); doll.detail(true); doll.gore(true); act.add(doll.root);
  const box = new THREE.Box3(), litter = [], flecks = [], v1 = V(), v2 = V(), belly = out => doll.belly(out);
  let head = null, place = [.5, .5]; let kit = "", angle = -.35, drag = null, loop = 0, joy = 0, last = 0, lead = () => null, froth = 0, front = false, dancing = false, wide = 0, clock = 0, beatWas = -1;
  let blood = null, arsenal = null, butter = null, held = null, holds = "", mask = 0, says = 0, sounded = 0;
  const gory = () => settings.look.gore > 0;
  const fluid = () => (blood ||= createBlood(renderer, THREE, act, { small: touch, wide: 3.4, deep: 3.4, fine: 96, level: .003, links: 40, link: .04, thick: .016, bead: .75, tone: "#7a0309", glow: "#200003" }));
  const tools = () => (arsenal ||= createArsenal(THREE, renderer));
  function say(kind, always) { if (!always && clock < says) return; says = clock + some(1.1, 2.2); balloon.textContent = any(SAYS[kind][english() ? 1 : 0]); balloon.style.setProperty("--lean", `${some(-7, 7).toFixed(1)}deg`); balloon.classList.remove("hidden"); }
  const noise = (every, name, options) => { if (clock - sounded > every) { sounded = clock; sound(name, options); } };
  const spot = (at, w, h) => { v2.copy(at).project(set.camera); return [(v2.x * .5 + .5) * w, (.5 - v2.y * .5) * h]; };

  /* Things to hold --------------------------------------------------------------------------------- */
  const matte = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: .55, side: THREE.DoubleSide, ...more });
  // A butter knife, far too blunt for this and far too large.
  function cutlery() {
    const outline = new THREE.Shape(); outline.moveTo(0, -.022); outline.lineTo(.3, -.03); outline.quadraticCurveTo(.37, -.024, .37, .008); outline.quadraticCurveTo(.36, .034, .3, .03); outline.lineTo(0, .022);
    const group = new THREE.Group(), blade = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: .012, bevelEnabled: false }), matte("#dfe3e8", { roughness: .28, metalness: .5 })), grip = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .16, 4, 10), matte("#141414")), pat = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), matte("#ffd84a"));
    grip.rotation.z = Math.PI / 2; grip.position.set(-.11, 0, .006); pat.scale.set(1.5, .7, .8); pat.position.set(.27, .03, .008); group.add(blade, grip, pat); return group;
  }
  // The feather: its tip is where you point.
  function plume() {
    const group = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(.004, .009, .62, 6), matte("#1a1a1a")); stem.position.y = -.31; group.add(stem);
    for (const side of [-1, 1]) for (let i = 0; i < 15; i += 1) {
      const far = i / 14, long = .035 + Math.sin(Math.min(1, far * 1.5) * 1.9) * .1, barb = new THREE.Shape(); barb.moveTo(0, 0); barb.quadraticCurveTo(side * long * .6, .03, side * long, .075); barb.quadraticCurveTo(side * long * .5, .055, 0, .042);
      const piece = new THREE.Mesh(new THREE.ShapeGeometry(barb), matte(i % 5 === 3 ? "#111" : "#fff")); piece.position.set(0, -.06 - far * .4, (i % 2) * .003); piece.rotation.y = side * .25; group.add(piece);
    }
    return group;
  }
  // A sad little knife: short, bent, rusty, with nicks in it and tape around the handle.
  function stub() {
    const edge = new THREE.Shape(); edge.moveTo(0, .013); edge.lineTo(.1, .017); edge.lineTo(.148, -.004); [[.128, -.013], [.118, -.007], [.108, -.016], [.082, -.017], [.072, -.009], [.062, -.017], [.03, -.016], [.02, -.01], [0, -.013]].forEach(([x, y]) => edge.lineTo(x, y));
    const group = new THREE.Group(), blade = new THREE.Mesh(new THREE.ExtrudeGeometry(edge, { depth: .003, bevelEnabled: false }), matte("#a9a49b", { metalness: .35 })), handle = new THREE.Mesh(new THREE.CapsuleGeometry(.014, .085, 4, 8), matte("#6b3a1d")), tape = new THREE.Mesh(new THREE.CylinderGeometry(.0165, .0165, .022, 10), matte("#e8dfc8"));
    blade.rotation.z = -.12; handle.rotation.z = tape.rotation.z = Math.PI / 2; handle.position.x = -.058; tape.position.x = -.04;
    for (const [x, y, r] of [[.03, .004, .006], [.06, -.004, .008], [.095, .003, .005]]) { const rust = new THREE.Mesh(new THREE.CircleGeometry(r, 7), matte("#8a4a1e")); rust.position.set(x, y - x * .12, .0045); group.add(rust); }
    group.add(blade, handle, tape); group.scale.setScalar(1.55); const turned = new THREE.Group(); group.rotation.y = Math.PI / 2; turned.add(group); return turned;
  }
  function grip(kind) {
    if (holds === kind) return; holds = kind; held?.removeFromParent(); held = null;
    canvas.style.cursor = kind ? "none" : ""; canvas.style.touchAction = kind ? "none" : "";
    if (kind === "feather") held = plume();
    if (kind === "knife") held = stub();
    if (held) { held.visible = false; act.add(held); }
  }

  /* Coming apart ----------------------------------------------------------------------------------- */
  const throwOut = (piece, x, y, z, turn = 9) => { act.add(piece); litter.push({ piece, v: V(x, y, z), spin: V(some(-turn, turn), some(-turn, turn) * .6, some(-turn, turn)), drip: 0 }); };
  const meat = new THREE.IcosahedronGeometry(1, 1), meats = ["#7d0a10", "#a3121a", "#5e060b"].map(color => matte(color, { roughness: .25 })), bone = matte("#efe6d2");
  function scraps(at, count, force) { if (calm.matches) return; for (let i = 0; i < count; i += 1) { const piece = new THREE.Mesh(meat, i % 4 ? any(meats) : bone); piece.scale.set(some(.018, .045), some(.012, .028), some(.014, .03)); piece.position.copy(at); throwOut(piece, some(-1, 1) * force, some(1, 2.4), some(-1, 1) * force); } }
  function organs(at) { for (const [color, x, y, z] of [["#8c1018", .06, .07, .055], ["#5b0d12", .11, .045, .07], ["#a34a4e", .045, .06, .035], ["#a34a4e", .045, .06, .035]]) { const piece = new THREE.Mesh(meat, matte(color, { roughness: .18 })); piece.scale.set(x, y, z); piece.position.copy(at); throwOut(piece, some(.5, 1.3), some(.6, 1.6), some(-.7, .7), 5); } }
  // One limb or more off. hard: 0 sawn through, 1 torn off.
  function lose(next, hard = 1) {
    const fresh = next & ~mask; mask = next; const off = doll.cut(next);
    for (const piece of off) {
      const at = piece.position.clone(), side = at.z >= 0 ? 1 : -1, head = piece.userData.limb === 4;
      throwOut(piece, some(-.2, .9) * hard + .25, head ? 2 + hard * 1.6 : some(.8, 1.4) + hard * 1.5, side * (.35 + some(.2, .9) * hard), 3 + hard * 8);
      fluid().gush(at.x, at.y, at.z, 34 + hard * 60, 1.6 + hard * 2.2, .35, head ? 1 : .5, head ? 0 : side * .8, .6); scraps(at, 3 + Math.round(hard * 5), .7 + hard); doll.soak(1 + hard * 2); doll.hit(some(-2, 2), 1, -side * 3 * hard);
      sound(hard > .5 ? "rip" : "crack"); sound("splat");
    }
    return fresh;
  }
  function restore(quietly) {
    mask = 0; doll.cut(0); doll.wash(); blood?.clear(); own.fill(0); healAt = 0;
    litter.splice(0).forEach(({ piece }) => { piece.removeFromParent(); piece.userData.free?.(); });
    if (quietly) return;
    const middle = [canvas.width / 2, canvas.height * .5]; for (let i = 0; i < 44; i += 1) fleck(middle, 420, 40, 6, i % 2 ? ["#fff", "#050505"] : ["#111", "#fff"], .8);
  }
  function tumble(seconds) {
    for (const item of litter) {
      const { piece, v, spin } = item, low = piece.geometry === meat ? .02 : .09; if (item.still) continue;
      v.y -= 9 * seconds; piece.position.addScaledVector(v, seconds); piece.rotation.x += spin.x * seconds; piece.rotation.y += spin.y * seconds; piece.rotation.z += spin.z * seconds;
      if (piece.position.x > .55) { piece.position.x = .55; v.x *= -.3; } const edge = mix(.62, 1.1, wide); if (Math.abs(piece.position.z) > edge) { piece.position.z = Math.sign(piece.position.z) * edge; v.z *= -.3; }
      if (low > .05 && (item.drip += seconds) > .03) { item.drip = 0; fluid().gush(piece.position.x, piece.position.y, piece.position.z, 1, .7); }
      if (piece.position.y < low) { const hard = -v.y; piece.position.y = low; v.y = hard > 1.4 ? hard * .32 : 0; v.x *= .55; v.z *= .55; spin.multiplyScalar(.45); if (hard > .8) { fluid().splat(piece.position.x, piece.position.z, low > .05 ? .11 : .04, .35, v.x, v.z, 1.3); if (low > .05) sound("thud", { power: .3 }); } else if (spin.length() < .5) item.still = true; }
      else if (low > .05 && piece.position.y < .12) fluid().smear(piece.position.x, piece.position.z, v.x * seconds, v.z * seconds, .07);
    }
  }
  // It pumps out on the beat of his heart, or of the song.
  function bleed(seconds, pulse) { for (const at of doll.wounds()) { const side = at.z > 0 ? 1 : -1, n = Math.random() < seconds * (6 + pulse * 46) ? 3 : 0; if (n) fluid().gush(at.x, at.y, at.z, n, .8 + pulse * 1.5, .3, .45 + pulse * .4, side * .5, .4); } if (Math.random() < seconds * 5) { const at = belly(v1); fluid().splat(at.x + some(-.2, .2), at.z + some(-.2, .2), .09, .2); } }

  /* Foam, and the burst when he is whole again: flat, in ink --------------------------------------- */
  function fleck([x, y], hard, up, big, ink, life = 2.4) { const h = canvas.height, ratio = h / Math.max(1, canvas.clientHeight), way = some(0, 6.283), v = some(.25, 1) * hard * ratio; if (flecks.length < 160) flecks.push({ x, y, vx: Math.cos(way) * v, vy: Math.sin(way) * v - up * ratio, r: some(1.4, big) * ratio, life, floor: h * some(.86, .93), ink, ratio }); }
  function froths(seconds, more, w, h) {
    if (more && froth > .5 && !(mask & 16) && Math.random() < seconds * 34) { const [x, y] = spot(doll.face(v1), w, h); fleck([x, y + h * .018], 170, 70, 5, ["#fff", "#050505"]); }
    for (const f of flecks) {
      f.life -= seconds; if (f.y < f.floor) { f.vy += 620 * f.ratio * seconds; f.x += f.vx * seconds; f.y = Math.min(f.floor, f.y + f.vy * seconds); }
      const flat = f.y >= f.floor ? 1.7 : 1; c.globalAlpha = Math.min(1, f.life * 2); c.beginPath(); c.ellipse(f.x, f.y, f.r * flat, f.r / flat, 0, 0, 7); [c.fillStyle, c.strokeStyle] = f.ink; c.fill(); c.lineWidth = f.ratio; c.stroke();
    }
    c.globalAlpha = 1; for (let i = flecks.length - 1; i >= 0; i -= 1) if (flecks[i].life <= 0) flecks.splice(i, 1);
  }

  /* The butter knife that works by itself, in the dance ---------------------------------------------- */
  function saw(step, seconds) {
    const at = step?.knife; if (at === undefined || at > 4 || mask >> at & 1 && step.deep < 1) { if (butter) butter.visible = false; return; }
    if (!butter) act.add(butter = cutlery());
    const side = at % 2 ? 1 : at === 4 ? 1 : -1, stroke = Math.sin(step.beat * Math.PI * 2) * .09, { deep } = step, target = doll.at([4, 5, 10, 11, 2][at], v1), from = target.clone();
    // From the outside in, the handle away from him, a little lower with every stroke.
    target.x += .1; target.y += .05 - deep * .07 + (at === 4 ? .02 : 0); target.z += side * (.2 + stroke); if (deep > 1) { target.y -= (deep - 1) * 1.2; target.z += side * .25; }
    if (!butter.visible) { butter.visible = true; butter.position.copy(target).add(v2.set(.2, .8, side * .6)); }
    butter.position.lerp(target, Math.min(1, seconds * 14)); butter.rotation.set(0, side * Math.PI / 2, Math.sin(step.beat * Math.PI * 2) * .1);
    if (deep > .12 && deep <= 1) { if (Math.random() < seconds * 20 * deep) fluid().gush(from.x + .08, from.y, from.z, 2, 1, .4, .3, side * .5, .5); if (Math.random() < seconds * 2) doll.slit([4, 5, 10, 11, 2][at], [6, 7, 12, 13, 3][at], some(0, .12), .05 + deep * .07); }
  }

  /* Your own hand: a feather or a sad little knife --------------------------------------------------- */
  const pointer = { x: 0, y: 0, moved: 0, on: false, down: false, at: null }, own = new Float32Array(6); let ticklish = 0, sawn = 0, zone = 0, fun = 0, rolling = 0, pain = 0, healAt = 0, touched = -99;
  const aim = event => { const r = canvas.getBoundingClientRect(), x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height; pointer.moved += Math.hypot(x - pointer.x, (y - pointer.y) * r.height / r.width); pointer.x = x; pointer.y = y; pointer.on = x > 0 && x < 1 && y > 0 && y < 1; };
  // What is under it: the nearest part of him, as he stands on the screen.
  function under(w, h) {
    let best = null, near = h * .05; const x = pointer.x * w, y = pointer.y * h;
    for (const [a, b, limb] of PARTS) { if (limb >= 0 && mask >> limb & 1) continue; const p = spot(doll.at(a, v1), w, h), q = spot(doll.at(b, v1), w, h), dx = q[0] - p[0], dy = q[1] - p[1], k = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1)), d = Math.hypot(p[0] + dx * k - x, p[1] + dy * k - y) - (limb < 0 || limb === 4 ? h * .035 : 0); if (d < near) { near = d; best = { a, b, limb, k }; } }
    return best;
  }
  function handle(seconds, w, h) {
    const moved = pointer.moved; pointer.moved = 0; ticklish = Math.max(0, ticklish - seconds * .9); pain = Math.max(0, pain - seconds * 1.1); rolling = Math.max(0, rolling - seconds);
    if (!held) return;
    held.visible = pointer.on && !raid; if (!held.visible) return;
    const [, camera] = [0, set.camera], at = v1.set(pointer.x * 2 - 1, 1 - pointer.y * 2, 0).unproject(camera), way = v2.set(0, 0, -1).transformDirection(camera.matrixWorld), k = (.42 - at.x) / way.x; at.addScaledVector(way, k);
    held.position.copy(at); const hit = under(w, h), busy = hit && moved > .0015;
    if (holds === "feather") {
      held.rotation.set(-.5 + Math.sin(clock * 9) * .1 * (busy ? 1.6 : .3), Math.PI / 2, 0, "YXZ");
      if (!busy) { fun = Math.max(0, fun - seconds * .5); return; }
      touched = clock; zone = hit.limb < 0 ? 0 : hit.limb + 1; ticklish = Math.min(1, ticklish + moved * 3.2); fun += seconds; say("tickle"); noise(.95, "laugh", { power: .4 + ticklish * .5 });
      if (fun > 6 && !mask) { fun = 0; rolling = 3.2; say("tickle", true); }
      return;
    }
    held.rotation.set(0, 0, Math.sin(clock * 5) * .05); held.position.z += .02;
    if (!busy || !(pointer.down || !touch)) return;
    if (!pointer.down) return;
    touched = clock; healAt = clock + 9; const i = hit.limb < 0 ? 5 : hit.limb, was = own[i]; own[i] += moved * (i === 5 ? .5 : i === 4 ? .85 : 1); pain = Math.min(1, pain + moved * 4); say("knife"); noise(.5, any(["slice", "sob", "scream"]), { power: .4 });
    doll.at(hit.a, at).lerp(doll.at(hit.b, v2), hit.k); if ((sawn += moved) > .05) { sawn = 0; doll.slit(hit.a, hit.b, hit.k, .035 + own[i] * .07); doll.soak(.06); }
    if (Math.random() < seconds * 26) fluid().gush(at.x + .1, at.y, at.z, 2 + Math.round(own[i] * 6), .7 + own[i], .5, .25, some(-.4, .4), .5);
    if (i === 5) for (const [limit, act2] of [[.45, 0], [.9, 1], [1.35, 2]]) if (was < limit && own[5] >= limit) { const from = belly(V()); if (act2 === 1) organs(from); fluid().guts(from.x + .1, from.y, from.z, 1.2, some(-1, 1), belly); if (act2 === 2) { fluid().guts(from.x + .1, from.y, from.z, 1, some(-1, 1), belly); scraps(from, 8, 1); } fluid().gush(from.x + .1, from.y, from.z, 50, 2, .8, .3, 0, .6); sound("burstOpen"); }
    if (i < 5 && was < 1 && own[i] >= 1) { lose(mask | 1 << i, .12); say("knife", true); if (i === 4) healAt = clock + 3.5; }
  }

  /* Hooligans: every second a small chance ----------------------------------------------------------- */
  let raid = null, gang = null, dice = 0, quiet = 12;
  function crowd() {
    if (gang) return gang;
    const kits = ["#16171b", "#23262d", "#101114"].map(shirt => ({ shirt: { pattern: "plain", colors: [shirt, "#fff"] }, shorts: "#101114", socks: "#101114", ink: "#fff" }));
    return (gang = kits.map((look, i) => { const man = bodies.figure({ number: "", kit: look, kind: [0, 3, 8][i] }); man.detail(true); man.shape({ hood: 1, long: 1 }); man.hold(10, tools().weapon("bat")); man.root.visible = false; act.add(man.root); return { man, x: [.34, .26, -.62][i], z: [-.72, .74, .12][i], from: [-3.2, 3.2, 3.6][i], swing: 0, next: 0, combo: 0, hit: true }; }));
  }
  function startRaid() { crowd().forEach((g, i) => { g.man.root.visible = true; g.man.root.position.set(g.x, 0, g.from); g.next = RAID.start + i * .23; g.swing = 0; g.hit = true; }); fluid(); raid = { t: 0, was: 0, reel: 0 }; restore(true); say("raid", true); sound("riot"); }
  function fight(seconds) {
    raid.was = raid.t; raid.t += seconds; raid.reel = Math.max(0, raid.reel - seconds * 1.6); const { t, was } = raid, past = when => was < when && t >= when, down = t > RAID.floor;
    for (const g of gang) {
      const { root } = g.man, gone = t > RAID.away, to = gone ? g.from * 1.1 : g.z, d = to - root.position.z, step = Math.sign(d) * Math.min(Math.abs(d), seconds * 4.2); root.position.z += step;
      const running = Math.abs(d) > .05, look = running ? Math.atan2(-Math.sign(d), 0) : Math.atan2(root.position.z, -root.position.x), turn = Math.atan2(Math.sin(look - root.rotation.y), Math.cos(look - root.rotation.y)); root.rotation.y += turn * Math.min(1, seconds * 10);
      if (!running && !gone && t > g.next && t < RAID.cheer) { g.next = t + some(.52, .72); g.swing = 1; g.hit = false; g.combo = (g.combo + 1) % 3; }
      g.swing = Math.max(0, g.swing - seconds * 2.1);
      if (!g.hit && g.swing < .56) {
        g.hit = true; const x = -root.position.x, z = -root.position.z, l = Math.hypot(x, z) || 1, high = down ? .1 : some(.1, .6), at = doll.at(down ? any([0, 1, 2, 12, 13]) : any([1, 2, 3, 6, 7]), V());
        doll.hit(x / l * (down ? 4 : 8), down ? 2.5 : 1, z / l * (down ? 4 : 8), high); doll.wound(x / l, z / l, high, .1); doll.soak(.35); fluid().gush(at.x, at.y, at.z, 24, 2.6, x / l * .6, .6, z / l * .6, .7); g.man.soak(.12); raid.reel = 1; sound("bonk", { power: .7 }); if (Math.random() < .5) sound("crack");
      }
      const cheer = t > RAID.cheer && !gone; g.man.pose({ time: clock + g.z, seconds, weapon: cheer ? 0 : 10, recoil: g.swing, combo: g.combo, low: down ? 1 : 0, joy: cheer ? 1 : 0, eye: gone ? null : { x: 0, y: down ? .3 : 1.6, z: 0 } });
    }
    if (past(RAID.floor)) { sound("thud"); sound("groan"); }
    if (past(RAID.arm)) lose(mask | any([1, 2]), 1); if (past(RAID.leg)) { lose(mask | any([4, 8]), 1); const at = belly(V()); fluid().guts(at.x, at.y + .1, at.z, 1, some(-1, 1), belly); }
    if (past(RAID.head)) { lose(mask | 16, 1); sound("smash"); } if (past(RAID.cheer)) sound("crowd");
    if (past(RAID.over)) { gang.forEach(g => { g.man.root.visible = false; g.man.wash(); }); raid = null; quiet = RAID.quiet; restore(); say("whole", true); }
  }
  function trouble(seconds, busy) {
    quiet = Math.max(0, quiet - seconds); if (safe || raid || busy || quiet || calm.matches || !gory() || mask) return;
    if ((dice += seconds) < 1) return; dice = 0; if (Math.random() < RAID.chance) startRaid();
  }

  // His own picture as his face: a round cut-out that turns with the head.
  function portrait(w, h) {
    const top = doll.at(3, V()), neck = doll.at(2, V()), one = doll.at(4, V()), two = doll.at(5, V()), turned = (two.z - one.z) / (Math.hypot(two.z - one.z, two.x - one.x) || 1); if (turned < .15) return;
    const [x, y] = spot(top, w, h), [x2, y2] = spot(neck, w, h), size = Math.max(h * .045, Math.hypot(x - x2, y - y2) * .95), lean = Math.atan2(x - x2, y2 - y), edge = Math.min(head.naturalWidth, head.naturalHeight);
    c.save(); c.translate(x, y); c.rotate(lean); c.scale(.35 + .65 * turned, 1); c.beginPath(); c.arc(0, 0, size, 0, 7); c.fillStyle = "#fff"; c.fill(); c.lineWidth = size * .09; c.strokeStyle = "#050505"; c.stroke(); c.beginPath(); c.arc(0, 0, size * .93, 0, 7); c.clip();
    c.drawImage(head, (head.naturalWidth - edge) * place[0], (head.naturalHeight - edge) * place[1], edge, edge, -size, -size, size * 2, size * 2); c.restore();
  }

  /* Every frame ---------------------------------------------------------------------------------------- */
  function frame(time) {
    loop = requestAnimationFrame(frame);
    if (document.hidden || !canvas.isConnected || canvas.offsetParent === null) { last = time; return; }
    const seconds = Math.min(.1, Math.max(0, (time - last) / 1000)), ratio = Math.min(2, window.devicePixelRatio || 1), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    last = time; clock = time / 1000;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    handle(seconds, w, h);
    const poked = clock - touched < 1.3 || rolling > 0, song = lead(), step = raid || poked ? null : song; trouble(seconds, poked || clock - touched < 6);
    if (song && !dancing) front = true; dancing = !!song; if (raid || held) front = drag === null;
    // On stage he faces the room, until you turn him yourself.
    if (song || raid || held) { if (front && drag === null) angle += (Math.round(angle / 6.2832) * 6.2832 - angle) * Math.min(1, seconds * 5); }
    else if (drag === null && !calm.matches) angle += seconds * .45;
    froth = step?.foam ? Math.min(2.2, froth + seconds * 1.1) : Math.max(0, froth - seconds * .7); joy = Math.max(0, joy - seconds);
    if (raid) fight(seconds);
    else if (step?.cut !== undefined) {
      if (own.some(Boolean)) restore();
      if (step.cut & ~mask) { const hard = step.knife === undefined ? 1 : .12, more = lose(mask | step.cut, hard); if (more & 12 && (step.cut & 12) === 12) { const at = belly(V()); fluid().guts(at.x + .05, at.y, at.z, .9, some(-1, 1), belly); if (hard === 1) organs(at); } }
      else if (!step.cut && mask) restore();
      const whole = Math.floor(step.beat); if (whole !== beatWas) { beatWas = whole; if (step.cut && step.knife === undefined) { doll.wound(some(-1, 1), some(-1, 1), some(.05, .45), .09); const at = belly(v1); fluid().gush(at.x, at.y + .2, at.z, 10, 2.4, .5, .6, some(-.6, .6), .6); } }
    } else if (mask && !own.some(Boolean)) restore();
    else if (own.some(Boolean) && clock > healAt) { restore(); say("whole", true); }
    saw(step, seconds);
    if (mask) bleed(seconds, step ? Math.max(0, Math.cos(step.beat * 6.283)) : Math.max(0, Math.sin(clock * 7)) ** 3);
    if (litter.length) tumble(seconds); blood?.update(seconds);
    // A little further off, and more from above, when there is something on the floor to see.
    const messy = raid || mask || own[5] > .4 || litter.length; wide += ((raid ? 1 : messy ? .34 : 0) - wide) * Math.min(1, seconds * 3); canvas.parentElement.classList.toggle("is-gory", !!messy);
    box.min.set(-.4, -mix(.05, .2, wide), -mix(.62, 1.12, wide)); box.max.set(.4, mix(1.98, 2.3, wide), mix(.62, 1.12, wide));
    doll.root.rotation.y = angle; doll.shape({ foam: froth, body: Math.min(.4, (step?.swell || 0) + Math.max(0, own[5] - .4) * .25) });
    const pose = { time: clock, seconds, luck: 0 };
    if (raid) Object.assign(pose, raid.t > RAID.floor ? { limp: true, push: { x: 1.5, y: 1, z: some(-2, 2) }, spasm: raid.t > RAID.head && raid.t < RAID.head + 1.4 ? 1 : 0 } : raid.t > RAID.start ? { reel: Math.max(.35, raid.reel) } : { neck: 0, guard: 1 });
    else if (rolling > 0) Object.assign(pose, { dance: DANCE.tickle, beat: clock * 2.2, luck: 7.99 });
    else if (poked && holds === "feather" || (ticklish > .05 && !step)) Object.assign(pose, { dance: DANCE.tickle, beat: clock * 2.2, luck: zone + Math.min(.99, .25 + ticklish * .74) });
    else if (own.some(Boolean) || pain > .02) Object.assign(pose, { dance: DANCE.pain, beat: clock * 2, luck: Math.min(.99, .12 + pain * .87), spasm: pain * .5 });
    else if (step) Object.assign(pose, { dance: step.dance, beat: step.beat, luck: step.luck || 0, spasm: step.jolt || 0 });
    else pose.joy = joy && !calm.matches ? 1 : 0;
    doll.pose(pose);
    shoot(set, act, w, h, box, [8, mix(1.6, 3.1, wide), 0]);
    c.clearRect(0, 0, w, h); c.drawImage(renderer.domElement, 0, 0); if (head && !(mask & 16)) portrait(w, h); froths(seconds, step?.foam, w, h);
    if (clock > says - .5 || (mask & 16 && !raid && says)) balloon.classList.add("hidden"); else if (!balloon.classList.contains("hidden")) { const [x, y] = spot(doll.face(v1), w, h); balloon.style.left = `${clamp(x / w * 100, 26, 74)}%`; balloon.style.top = `${clamp(y / h * 100 - 13, 4, 80)}%`; }
  }

  canvas.addEventListener("pointerdown", event => { canvas.setPointerCapture(event.pointerId); aim(event); pointer.moved = 0; pointer.down = true; if (!held) drag = event.clientX; });
  canvas.addEventListener("pointermove", event => { aim(event); if (drag !== null) { front = false; angle += (event.clientX - drag) * .012; drag = event.clientX; } });
  ["pointerup", "pointercancel"].forEach(type => canvas.addEventListener(type, event => { drag = null; pointer.down = false; if (event.pointerType !== "mouse") pointer.on = false; }));
  canvas.addEventListener("pointerleave", () => { if (!pointer.down) pointer.on = false; });
  return {
    dress(outfit, cheer) { if (kit !== (outfit?.shirt || "")) { kit = outfit?.shirt || ""; doll.team(kitsOf([{ outfit }])[1]); } doll.dress(outfit); if (cheer) joy = 1.1; },
    // The profile picture on his shoulders, or nothing.
    portrait(url, at = "50% 50%") { head = null; place = at.split(" ").map(v => clamp((parseFloat(v) || 0) / 100)); if (!url) return; const picture = new Image(); picture.onload = () => { if (picture.naturalWidth) head = picture; }; picture.src = url; },
    turn: way => { front = false; angle += way * .6; },
    // ask: every frame, what he should be dancing: { dance, beat, foam, cut, knife } or nothing.
    follow: ask => { lead = ask; },
    // "", "feather" or "knife".
    tool: grip, holding: () => holds, raid: () => { if (!raid) startRaid(); }, get raided() { return !!raid; }, gory,
    run(on) { cancelAnimationFrame(loop); if (on) { last = performance.now(); loop = requestAnimationFrame(frame); } else balloon.classList.add("hidden"); }
  };
}
