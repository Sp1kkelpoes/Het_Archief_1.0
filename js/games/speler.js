// The footballer: a body with shoulders, elbows, hips and knees that runs, kicks, slides and
// dives. Used on the pitch and in the wardrobe. createTailor also makes the small 3D models
// for the pictures of what you can win.
import { lookOf, paintPattern } from "./cosmetica.js?v=editie-10";

// Three.js is only fetched when something in 3D is about to be shown.
const SOURCE = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
let library = null;
export const loadThree = () => (library ||= import(SOURCE).catch(error => { library = null; throw error; }));

const SKIN = ["#e8b98f", "#c68a5d", "#7d4e33", "#f0c8a4", "#53321f", "#a86f48"];
const HAIR = ["#1a1411", "#3b2416", "#6b4226", "#1a1411", "#0e0b0a", "#b98a48"];
// Without a choice everybody still looks like somebody.
const STYLES = ["kort", "fade", "krul", "kort", "fade", "lang", "kaal"];
const mix = (a, b, part) => a + (b - a) * part;

// Weapons, in the order of GUNS in voetbal-engine.js. The barrel points along x and 0 is the
// hand. Big on purpose: they have to read from the stand. Also drawn flat, for the wheel.
const WOOD = "#8a4a22", IRON = "#1c1e22", STEEL = "#4a4f58", ALONG = [0, 0, 1.5708];
export const ARMOURY = [null, [
  ["box", [.46, .1, .07], IRON, [.3, .03, 0]], ["box", [.34, .05, .06], STEEL, [.27, .1, 0]], ["cyl", [.019, .019, .56], IRON, [.78, .05, 0], ALONG], ["cyl", [.03, .03, .09], IRON, [1.08, .05, 0], ALONG],
  ["box", [.26, .09, .085], WOOD, [.62, .04, 0]], ["cyl", [.024, .024, .3], IRON, [.64, .115, 0], ALONG], ["box", [.03, .1, .02], IRON, [1, .11, 0]],
  ["box", [.36, .11, .06], WOOD, [-.13, -.01, 0], [0, 0, .12]], ["box", [.05, .16, .055], WOOD, [.09, -.08, 0], [0, 0, -.3]],
  ["box", [.1, .15, .055], STEEL, [.36, -.08, 0], [0, 0, .12]], ["box", [.1, .14, .055], STEEL, [.4, -.2, 0], [0, 0, .36]], ["box", [.095, .1, .055], STEEL, [.465, -.3, 0], [0, 0, .6]]
], [
  ["cyl", [.028, .028, .74], IRON, [.62, .07, .022], ALONG], ["cyl", [.028, .028, .74], IRON, [.62, .07, -.022], ALONG], ["box", [.24, .12, .08], STEEL, [.16, .04, 0]], ["box", [.24, .075, .1], WOOD, [.56, .015, 0]], ["box", [.36, .12, .065], WOOD, [-.12, -.02, 0], [0, 0, .18]]
], [
  ...[0, 1, 2, 3, 4, 5].map(i => ["cyl", [.02, .02, .8], i % 2 ? STEEL : IRON, [.72, .06 + Math.sin(i * 1.047) * .055, Math.cos(i * 1.047) * .055], ALONG]), ["cyl", [.09, .09, .05], IRON, [1.02, .06, 0], ALONG], ["cyl", [.1, .11, .3], STEEL, [.2, .06, 0], ALONG], ["box", [.24, .24, .17], "#4d5a36", [.12, -.14, 0]], ["box", [.05, .16, .05], IRON, [-.04, .0, 0]], ["box", [.2, .04, .04], IRON, [.2, .22, 0]]
], [
  ["box", [.5, .08, .06], "#3d4a33", [.2, .03, 0]], ["cyl", [.017, .017, .95], IRON, [.92, .05, 0], ALONG], ["cyl", [.032, .032, .13], IRON, [1.42, .05, 0], ALONG], ["cyl", [.035, .035, .34], IRON, [.22, .15, 0], ALONG], ["cyl", [.048, .04, .06], IRON, [.4, .15, 0], ALONG], ["box", [.38, .12, .055], "#3d4a33", [-.18, -.02, 0], [0, 0, .1]], ["box", [.02, .22, .02], STEEL, [.78, -.08, .05], [.3, 0, .1]], ["box", [.02, .22, .02], STEEL, [.78, -.08, -.05], [-.3, 0, .1]], ["box", [.07, .11, .045], IRON, [.28, -.06, 0]]
], [
  ["box", [.36, .085, .06], "#c9ced6", [.2, .08, 0]], ["box", [.26, .04, .05], STEEL, [.16, .03, 0]], ["box", [.09, .19, .055], IRON, [.02, -.05, 0], [0, 0, -.2]], ["box", [.05, .02, .02], IRON, [.12, -.03, 0]]
], [
  ["box", [.98, .05, .012], "#e9edf2", [.66, .015, 0]], ["box", [.98, .014, .016], "#9aa2ad", [.66, .043, 0]], ["cyl", [.06, .06, .02], "#c9a13a", [.16, .02, 0], ALONG], ["cyl", [.022, .022, .3], "#111318", [0, .02, 0], ALONG], ["box", [.05, .046, .046], "#e60012", [-.05, .02, 0]], ["box", [.05, .046, .046], "#e60012", [.05, .02, 0]]
], [
  ["ball", [.085, 1, 1.2, 1], "#3f5a2c", [.08, 0, 0]], ["cyl", [.03, .035, .05], STEEL, [.08, .12, 0]], ["box", [.03, .13, .03], STEEL, [.14, .07, 0], [0, 0, .5]]
], [
  ["cyl", [.1, .1, 1.15], "#4d5a36", [.3, .2, 0], ALONG], ["cyl", [.13, .1, .16], "#39432a", [-.33, .2, 0], ALONG], ["cyl", [.12, .12, .05], "#e60012", [.88, .2, 0], ALONG], ["cone", [.085, .26, 10], "#e60012", [1.02, .2, 0], [0, 0, -1.5708]], ["box", [.05, .18, .05], IRON, [.08, .03, 0]], ["box", [.05, .18, .05], IRON, [.42, .03, 0]], ["box", [.12, .1, .03], IRON, [.2, .33, .07]]
], [
  ["box", [.17, .05, .034], "#23150c", [0, 0, 0]], ["box", [.03, .1, .045], STEEL, [.095, .005, 0]], ["box", [.34, .062, .012], "#e9edf2", [.27, .012, 0]], ["box", [.34, .014, .015], "#9aa2ad", [.27, .046, 0]], ["cone", [.031, .09, 4], "#e9edf2", [.48, .012, 0], [0, 0, -1.5708]]
]];
// The same model from the side, as a small picture. White, or in its own colours.
export function drawArm(kind, wide = 240, high = 110, color = "") {
  const canvas = Object.assign(document.createElement("canvas"), { width: wide, height: high }), c = canvas.getContext("2d"), parts = ARMOURY[kind];
  let low = 9, top = -9, left = 9, right = -9;
  const flat = parts.map(([form, sizes, paint, [x, y] = [0, 0], turn = []]) => {
    const lying = form !== "box" && Math.abs(turn[2] || 0) > 1.5, w = form === "box" ? sizes[0] : form === "ball" ? sizes[0] * 2 : lying ? sizes[2] && form === "cyl" ? sizes[2] : sizes[1] : sizes[0] * 2, h = form === "box" ? sizes[1] : form === "ball" ? sizes[0] * 2 * (sizes[2] || 1) : lying ? sizes[0] * 2 : sizes[2] || sizes[1], q = form === "box" ? turn[2] || 0 : 0;
    left = Math.min(left, x - w / 2); right = Math.max(right, x + w / 2); low = Math.min(low, y - h / 2); top = Math.max(top, y + h / 2);
    return { form, w, h, x, y, q, paint };
  });
  const size = Math.min((wide - 12) / (right - left), (high - 12) / (top - low));
  c.translate(wide / 2, high / 2); c.scale(size, -size); c.translate(-(left + right) / 2, -(low + top) / 2);
  flat.forEach(({ form, w, h, x, y, q, paint }) => { c.save(); c.translate(x, y); c.rotate(q); c.fillStyle = color || paint; c.beginPath(); if (form === "ball") c.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); else if (form === "cone") { c.moveTo(-w / 2, h / 2); c.lineTo(w / 2, 0); c.lineTo(-w / 2, -h / 2); } else c.rect(-w / 2, -h / 2, w, h); c.fill(); c.restore(); });
  return canvas;
}

export function createTailor(THREE) {
  const shapes = new Map(), paints = new Map(), prints = new Map();
  const keep = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
  const shape = (form, sizes) => keep(shapes, form + sizes, () => {
    const [a, b, c] = sizes;
    if (form === "box" || form === "spin") return new THREE.BoxGeometry(a, b, c);
    if (form === "cyl") return new THREE.CylinderGeometry(a, b, c, 14);
    if (form === "cone") return new THREE.ConeGeometry(a, b, c || 12);
    if (form === "ring") return new THREE.TorusGeometry(a, b, 7, 24);
    if (form === "dome") return new THREE.SphereGeometry(a, 16, 9, 0, 6.2832, 0, 1.62);
    if (form === "limb") return new THREE.CapsuleGeometry(a, b, 3, 9);
    return new THREE.SphereGeometry(a, 16, 11);
  });
  const glossy = color => keep(paints, `wet${color}`, () => new THREE.MeshPhongMaterial({ color, specular: "#ffd9d2", shininess: 90 }));
  const paint = color => keep(paints, color, () => new THREE.MeshLambertMaterial({ color }));
  function canvasTexture(w, h, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext("2d"), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }
  const cloth = look => keep(prints, JSON.stringify(look), () => new THREE.MeshLambertMaterial({ map: canvasTexture(256, 128, (c, w, h) => paintPattern(c, look, w, h)) }));
  const digits = (number, color) => keep(prints, `#${number}${color}`, () => new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTexture(128, 128, c => {
    c.font = "400 108px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = color; c.fillText(number, 64, 70, 116);
  }) }));
  // A head: skin with a plain face, and the shadow of short hair painted on.
  const headPaint = (skin, hair, style) => keep(prints, `head${skin}${hair}${style}`, () => new THREE.MeshLambertMaterial({ map: canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = skin; c.fillRect(0, 0, w, h);
    if (style !== "kaal") { c.fillStyle = hair; c.globalAlpha = style === "fade" ? .55 : 1; c.fillRect(0, 0, w * .36, h * .56); c.fillRect(w * .64, 0, w * .36, h * .56); c.globalAlpha = 1; c.fillRect(0, 0, w, h * .24); }
    for (const s of [-1, 1]) {
      const x = w / 2 + s * 13;
      c.fillStyle = "#f7f4ee"; c.beginPath(); c.ellipse(x, 60, 6, 3.4, 0, 0, 7); c.fill();
      c.fillStyle = "#2a1c14"; c.beginPath(); c.arc(x - s * .4, 60, 2.9, 0, 7); c.fill();
      c.strokeStyle = hair; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x - 7, 53.5 + s); c.lineTo(x + 7, 53.5 - s); c.stroke();
    }
    c.strokeStyle = "rgba(60, 20, 10, .65)"; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2 - 7, 84); c.quadraticCurveTo(w / 2, 87, w / 2 + 7, 84); c.stroke();
  }) }));

  function build(parts) {
    const group = new THREE.Group();
    for (const [form, sizes, color, at = [0, 0, 0], turn = []] of parts) {
      const mesh = new THREE.Mesh(shape(form, form === "ball" ? sizes.slice(0, 1) : sizes), paint(color));
      mesh.position.set(...at);
      mesh.rotation.set(turn[0] || 0, turn[1] || 0, turn[2] || 0);
      if (form === "ball" && sizes.length > 1) mesh.scale.set(sizes[1], sizes[2], sizes[3]);
      group.add(mesh);
    }
    return group;
  }
  // Hair on a head of radius .115; y 0 is the middle of the head.
  const LOCKS = {
    kaal: () => [], fade: a => [["dome", [.119], a, [-.006, .035, 0], [0, 0, .16]]], kort: a => [["dome", [.127], a, [-.012, .018, 0], [0, 0, .26]]],
    krul: a => [["ball", [.125], a, [-.02, .07, 0]], ...[0, 1, 2, 3, 4, 5].map(i => ["ball", [.062], a, [Math.cos(i * 1.05) * .09 - .025, .085, Math.sin(i * 1.05) * .09]])],
    lang: a => [["dome", [.128], a, [-.014, .018, 0], [0, 0, .3]], ["ball", [.1, .62, 1.5, 1], a, [-.09, -.06, 0]]],
    knot: a => [["dome", [.126], a, [-.012, .018, 0], [0, 0, .26]], ["ball", [.05], a, [-.1, .1, 0]]],
    kuif: a => [["dome", [.122], a, [-.01, .022, 0], [0, 0, .2]], ["ball", [.07, 1.3, .7, 1], a, [.05, .125, 0], [0, 0, .35]]],
    hanenkam: a => [0, 1, 2, 3, 4].map(i => ["box", [.05, .075, .03], a, [.085 - i * .045, .135 - Math.abs(i - 1.6) * .014, 0], [0, 0, .5 - i * .28]]),
    vlechten: a => [["dome", [.124], a, [-.01, .02, 0], [0, 0, .24]], ...[-2, -1, 0, 1, 2].map(i => ["limb", [.017, .13], a, [-.115 + Math.abs(i) * .012, -.04, i * .038], [0, 0, -.12]])],
    band: (a, b = "#fff") => [["dome", [.127], a, [-.012, .02, 0], [0, 0, .26]], ["ring", [.114, .013], b, [0, .05, 0], [1.5708, .2, 0]]]
  };

  // A body that falls by itself: fifteen points tied together, thrown, pulled down and stopped
  // by the grass. The joints of the figure follow the points, and slide back when he gets up.
  // The belly is soft: every point of the torso hangs on its own spring. It lags behind when he
  // starts or stops, dents where he is hit and goes flat where he lies on the grass.
  const softened = [];
  function createFlesh(torso, squash) {
    const geometry = torso.geometry.clone(); torso.geometry = geometry; softened.push(geometry);
    const at = geometry.attributes.position, rest = Float32Array.from(at.array), count = at.count, off = new Float32Array(count * 3), pace = new Float32Array(count * 3), weight = new Float32Array(count), stiff = new Float32Array(count);
    for (let i = 0; i < count; i += 1) { const x = rest[i * 3], y = rest[i * 3 + 1]; weight[i] = Math.max(0, Math.min(1, (.5 - y) / .24)) * (y < 0 ? .55 : 1) * (x > 0 ? 1.15 : .85); stiff[i] = 150 + 70 * Math.sin(y * 15 + x * 6); }
    const last = new THREE.Vector3(), speed = new THREE.Vector3(), now = new THREE.Vector3(), pull = new THREE.Vector3(), turn = new THREE.Quaternion(), big = new THREE.Vector3(1, 1, 1);
    let first = true, press = 0, pressing = 0, asleep = 0;
    return {
      hit(x, y, z, high = .25) {
        asleep = 0; torso.getWorldQuaternion(turn).invert(); pull.set(x, y, z).applyQuaternion(turn);
        const force = Math.min(9, pull.length()); if (force < .01) return; pull.setLength(force * .75);
        // Where it lands on him: the side it came from.
        const hx = -pull.x / force * .14, hz = -pull.z / force * .18;
        for (let i = 0; i < count; i += 1) { const near = Math.exp(-((rest[i * 3] - hx) ** 2 + (rest[i * 3 + 1] - high) ** 2 + (rest[i * 3 + 2] - hz) ** 2) * 34); pace[i * 3] += pull.x * near; pace[i * 3 + 1] += pull.y * near; pace[i * 3 + 2] += pull.z * near; }
        pressing += force * .5;
      },
      update(seconds, amount) {
        if (!amount || seconds <= 0) { if (asleep < 9 && !amount) { at.array.set(rest); at.needsUpdate = true; squash(0); asleep = 9; off.fill(0); pace.fill(0); press = pressing = 0; } first = true; return; }
        torso.updateWorldMatrix(true, false);
        const e = torso.matrixWorld.elements;
        now.set(e[12], e[13], e[14]);
        if (first || now.distanceTo(last) > 2) { last.copy(now); speed.set(0, 0, 0); first = false; }
        // How much faster or slower than a moment ago, seen from the body, and where down is.
        pull.copy(now).sub(last).divideScalar(seconds); last.copy(now);
        const jump = pull.y - speed.y; big.copy(pull); pull.sub(speed).negate().multiplyScalar(Math.min(1, .016 / seconds) * 21).clampLength(0, 62); speed.lerp(big, .55); pull.y -= 13;
        torso.getWorldQuaternion(turn).invert(); pull.applyQuaternion(turn); pull.y += 13;
        const parts = Math.min(4, Math.ceil(seconds / .016)), dt = Math.min(.066, seconds) / parts, low = now.y < .75; let most = 0;
        pressing += -Math.max(-6, Math.min(6, jump)) * .35;
        for (let k = 0; k < parts; k += 1) {
          pressing += (-press * 240 - pressing * 7) * dt; press += pressing * dt;
          for (let i = 0; i < count; i += 1) {
            const w = weight[i] * amount, n = i * 3, s = stiff[i];
            pace[n] += (pull.x * w - off[n] * s - pace[n] * 5.5) * dt; pace[n + 1] += (pull.y * w * .7 - off[n + 1] * s - pace[n + 1] * 5.5) * dt; pace[n + 2] += (pull.z * w - off[n + 2] * s - pace[n + 2] * 5.5) * dt;
            off[n] += pace[n] * dt; off[n + 1] += pace[n + 1] * dt; off[n + 2] += pace[n + 2] * dt;
          }
        }
        for (let i = 0; i < count; i += 1) {
          const n = i * 3, size = Math.hypot(off[n], off[n + 1], off[n + 2]), cap = size > .13 ? .13 / size : 1;
          if (cap < 1) { off[n] *= cap; off[n + 1] *= cap; off[n + 2] *= cap; }
          let x = rest[n] + off[n], y = rest[n + 1] + off[n + 1], z = rest[n + 2] + off[n + 2];
          if (low) { const deep = .03 - (e[1] * x + e[5] * y + e[9] * z + e[13]); if (deep > 0) { x += e[1] * deep; y += e[5] * deep; z += e[9] * deep; const wide = 1 + Math.min(.3, deep * 1.6); x *= wide; z *= wide; } }
          at.array[n] = x; at.array[n + 1] = y; at.array[n + 2] = z; most = Math.max(most, size);
        }
        at.needsUpdate = true; asleep = 0;
        squash(Math.max(-.32, Math.min(.32, press * .8 * amount)));
      }
    };
  }
  function createDoll({ root, hips, head, arms, legs }) {
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
    // 0 pelvis 1 neck 2 head 3,4 shoulders 5,6 elbows 7,8 hands 9,10 hips 11,12 knees 13,14 feet
    const at = Array.from({ length: 15 }, V), old = Array.from({ length: 15 }, V), RADIUS = [.13, .1, .13, .08, .08, .05, .05, .05, .05, .1, .1, .07, .07, .06, .06];
    const LINKS = [[0, 1], [3, 4], [1, 3], [1, 4], [0, 3], [0, 4], [9, 10], [0, 9], [0, 10], [1, 9], [1, 10], [3, 10], [4, 9], [1, 2], [3, 5], [4, 6], [5, 7], [6, 8], [9, 11], [10, 12], [11, 13], [12, 14]];
    // These may not come closer than a part of their first distance.
    const APART = [[2, 0, .8], [2, 3, .75], [2, 4, .75], [7, 3, .45], [8, 4, .45], [13, 9, .42], [14, 10, .42], [11, 12, .5], [13, 14, .5], [5, 0, .5], [6, 0, .5], [11, 1, .5], [12, 1, .5]];
    const joints = [hips, head, ...arms.flatMap(arm => [arm.shoulder, arm.elbow]), ...legs.flatMap(leg => [leg.hip, leg.knee])], from = joints.map(Q), place = V(), a = V(), b = V(), c = V(), basis = new THREE.Matrix4(), base = Q(), body = Q(), turn = Q(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
    let on = false, back = 0, lengths = [], gaps = [], rest = 0;
    function begin(push, wild) {
      root.updateWorldMatrix(true, true);
      hips.getWorldPosition(at[0]); hips.localToWorld(at[1].set(0, .55, 0)); head.getWorldPosition(at[2]);
      arms.forEach((arm, s) => { arm.shoulder.getWorldPosition(at[3 + s]); arm.elbow.getWorldPosition(at[5 + s]); arm.elbow.localToWorld(at[7 + s].set(0, -.25, 0)); });
      legs.forEach((leg, s) => { leg.hip.getWorldPosition(at[9 + s]); leg.knee.getWorldPosition(at[11 + s]); leg.ankle.getWorldPosition(at[13 + s]); });
      lengths = LINKS.map(([i, k]) => at[i].distanceTo(at[k])); gaps = APART.map(([i, k, part]) => (i === 2 ? at[i].distanceTo(at[k]) : [7, 8].includes(i) ? .53 : [13, 14].includes(i) && k > 8 && k < 11 ? .88 : .5) * part);
      // The upper body goes further than the feet, so he turns over in the air.
      const spin = (Math.random() - .5) * 5 * wild, { x = 0, y = 0, z = 0 } = push || {};
      at.forEach((p, i) => { const high = p.y - .5, loose = i > 4 ? 1.8 * wild : .3; old[i].copy(p); old[i].x -= (x * (1 + high * .9) - z * spin * high * .16 + (Math.random() - .5) * loose) / 120; old[i].y -= (y + (Math.random() - .5) * loose) / 120; old[i].z -= (z * (1 + high * .9) + x * spin * high * .16 + (Math.random() - .5) * loose) / 120; });
      on = true; back = 0; rest = 0;
    }
    function step() {
      for (let i = 0; i < 15; i += 1) {
        const p = at[i], o = old[i], vx = (p.x - o.x) * .996, vy = (p.y - o.y) * .996, vz = (p.z - o.z) * .996;
        o.copy(p); p.x += vx; p.y += vy - 12 / 14400; p.z += vz;
      }
      // The engine decides where he lies; the body follows it without being nailed down.
      const dx = (root.position.x - at[0].x) * .07, dz = (root.position.z - at[0].z) * .07;
      for (let i = 0; i < 15; i += 1) { at[i].x += dx; at[i].z += dz; old[i].x += dx * .9; old[i].z += dz * .9; }
      const pull = (i, k, want, least) => { const p = at[i], q = at[k]; a.subVectors(q, p); const d = a.length() || 1e-4; if (least && d >= want) return; a.multiplyScalar((d - want) / d * .5); p.add(a); q.sub(a); };
      for (let n = 0; n < 5; n += 1) {
        LINKS.forEach(([i, k], j) => pull(i, k, lengths[j], false)); APART.forEach(([i, k], j) => pull(i, k, gaps[j], true));
        for (let i = 0; i < 15; i += 1) if (at[i].y < RADIUS[i]) { const p = at[i], o = old[i], fall = p.y - o.y; p.y = RADIUS[i]; if (n === 4) { o.x = p.x - (p.x - o.x) * .72; o.z = p.z - (p.z - o.z) * .72; o.y = p.y + Math.min(0, fall) * .32; } }
      }
    }
    // From points to joints: every bone points at the next point.
    function wear() {
      root.updateWorldMatrix(true, false); root.getWorldQuaternion(base).invert();
      b.subVectors(at[1], at[0]).normalize(); c.subVectors(at[4], at[3]).add(a.subVectors(at[10], at[9])).normalize();
      a.crossVectors(b, c).normalize(); c.crossVectors(a, b).normalize();
      body.setFromRotationMatrix(basis.makeBasis(a, b, c));
      hips.quaternion.copy(base).multiply(body); hips.position.copy(root.worldToLocal(a.copy(at[0])));
      const bone = (node, parent, i, k, axis) => { turn.copy(parent).invert(); a.subVectors(at[k], at[i]).normalize().applyQuaternion(turn); node.quaternion.setFromUnitVectors(axis, a); return parent.clone().multiply(node.quaternion); };
      bone(head, body, 1, 2, UP);
      arms.forEach((arm, s) => bone(arm.elbow, bone(arm.shoulder, body, 3 + s, 5 + s, DOWN), 5 + s, 7 + s, DOWN));
      legs.forEach((leg, s) => bone(leg.knee, bone(leg.hip, body, 9 + s, 11 + s, DOWN), 11 + s, 13 + s, DOWN));
    }
    return {
      active: () => on,
      update(limp, seconds, push, wild) {
        if (limp) {
          if (!on || Math.hypot(root.position.x - at[0].x, root.position.z - at[0].z) > 3.5) begin(push, wild);
          rest += Math.min(.05, seconds);
          while (rest >= 1 / 120) { rest -= 1 / 120; step(); }
          wear();
          return;
        }
        if (on) { on = false; back = 1; wear(); joints.forEach((node, i) => from[i].copy(node.quaternion)); place.copy(hips.position); return; }
        if (back <= 0) return;
        // Getting up: from how he lay there to how he should stand.
        back = Math.max(0, back - seconds * 2.1);
        const part = back * back * (3 - 2 * back);
        joints.forEach((node, i) => node.quaternion.slerp(from[i], part)); hips.position.lerp(place, part);
        if (!back) hips.position.x = hips.position.z = 0;
      },
      shove(x, y, z) { if (on) old.forEach((p, i) => { const k = i < 5 ? 1 : .6; p.x -= x * k / 120; p.y -= y * k / 120; p.z -= z * k / 120; }); }
    };
  }

  // kit: { shirt: { pattern, colors }, shorts, socks, ink }.
  function figure({ kit, number = 0, kind = 0, keeper = false }) {
    const root = new THREE.Group(), hips = new THREE.Group();
    root.add(hips);
    const skin = SKIN[kind * 5 % SKIN.length], flesh = paint(skin), hairColor = HAIR[(kind * 7 + 1) % HAIR.length], own = { kind: STYLES[kind * 3 % STYLES.length], colors: [hairColor] };
    const mesh = (geometry, material, x, y, z, parent = hips) => { const node = new THREE.Mesh(geometry, material); node.position.set(x, y, z); node.castShadow = true; parent.add(node); return node; };
    const joint = (x, y, z, parent) => { const node = new THREE.Group(); node.position.set(x, y, z); parent.add(node); return node; };
    const torso = mesh(keep(shapes, "torso", () => {
      const g = new THREE.LatheGeometry([[.1, -.06], [.158, -.04], [.15, .1], [.166, .28], [.192, .4], [.185, .46], [.13, .505], [.062, .53], [.05, .55]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
      // Broad and not deep, with the middle of the print in front.
      g.scale(1.04, 1, .66); g.rotateY(-Math.PI / 2); return g;
    }), null, 0, 0, 0);
    const back = mesh(keep(shapes, "number", () => new THREE.PlaneGeometry(.25, .27)), null, -.132, .26, 0); back.rotation.y = -Math.PI / 2; back.castShadow = false;
    const pelvis = mesh(shape("ball", [.15]), null, 0, -.02, 0); pelvis.scale.set(.74, .72, 1.06);
    mesh(shape("cyl", [.046, .052, .1]), flesh, 0, .57, 0);
    const head = joint(.012, .7, 0, hips), skull = mesh(shape("ball", [.115]), null, 0, 0, 0, head); skull.scale.set(1, 1.17, .87);
    mesh(shape("ball", [.02]), flesh, .115, -.012, 0, head).scale.set(1, 1.2, .8);
    const arms = [-1, 1].map(s => {
      const shoulder = joint(0, .435, s * .19, hips), elbow = joint(0, -.27, 0, shoulder);
      mesh(shape("limb", [.038, .2]), flesh, 0, -.14, 0, shoulder);
      const sleeve = mesh(shape("cyl", [.06, .058, .19]), null, 0, -.085, 0, shoulder), cap = mesh(shape("ball", [.062]), null, 0, .005, 0, shoulder);
      const lower = mesh(shape("limb", [.033, .18]), flesh, 0, -.11, 0, elbow), hand = mesh(shape("ball", [.04]), flesh, 0, -.25, 0, elbow); hand.scale.set(.8, 1.25, .6);
      return { shoulder, elbow, sleeve, cap, lower, hand, side: s };
    });
    const legs = [-1, 1].map(s => {
      const hip = joint(0, -.04, s * .088, hips), knee = joint(0, -.42, 0, hip), ankle = joint(0, -.42, 0, knee);
      mesh(shape("limb", [.062, .3]), flesh, 0, -.22, 0, hip);
      const short = mesh(shape("cyl", [.092, .1, .27]), null, 0, -.12, 0, hip), sock = mesh(shape("limb", [.05, .27]), null, 0, -.2, 0, knee);
      return { hip, knee, ankle, short, sock, side: s };
    });
    let worn = null, extras = [], stride = 0;
    // body lean x and z, height; then per leg hip x, hip z, knee; per arm x, z, elbow; head
    const now = new Float32Array(16), goal = new Float32Array(16), pace = new Float32Array(16);
    const doll = createDoll({ root, hips, head, arms, legs });
    let gun = null, armed = 0, lost = 0;
    const flesh2 = createFlesh(torso, press => { skull.scale.set(1 + press * .55, 1.17 * (1 - press), .87 * (1 + press * .55)); pelvis.scale.set(.74 * (1 + press * .5), .72 * (1 - press * .7), 1.06 * (1 + press * .5)); legs.forEach(leg => leg.short.scale.set(1 + press * .5, 1, 1 + press * .5)); arms.forEach(arm => arm.sleeve.scale.set(1 + press * .4, 1, 1 + press * .4)); });

    function team(next) {
      kit = next;
      torso.material = cloth(kit.shirt); back.material = digits(number, kit.ink); pelvis.material = paint(kit.shorts);
      arms.forEach(arm => { arm.sleeve.material = arm.cap.material = paint(kit.sleeve || kit.shirt.colors[0]); });
      legs.forEach(leg => { leg.short.material = paint(kit.shorts); leg.sock.material = paint(kit.socks); });
      worn = null;
    }
    // What this man wears of his own: hair, boots and something on his arms.
    function dress(outfit) {
      const key = JSON.stringify(outfit || {});
      if (key === worn) return;
      worn = key;
      extras.forEach(node => node.removeFromParent());
      extras = [];
      const put = (parts, parent) => { const node = build(parts); node.traverse(item => { item.castShadow = true; }); parent.add(node); extras.push(node); };
      const hair = lookOf(outfit, "haar") || own, color = hair.colors[0] || hairColor;
      skull.material = headPaint(skin, color, hair.kind === "hanenkam" ? "fade" : hair.kind);
      put((LOCKS[hair.kind] || LOCKS.kort)(color, hair.colors[1]), head);
      const [a, b] = lookOf(outfit, "schoenen")?.colors || ["#151515", "#f2f2f2"];
      legs.forEach(leg => put(boot([a, b]), leg.ankle));
      const arm = lookOf(outfit, "armen");
      const gloves = keeper ? "#f4f4f4" : arm?.kind === "handschoenen" ? arm.colors[0] : null;
      arms.forEach((item, i) => {
        item.hand.material = gloves ? paint(gloves) : flesh; item.hand.scale.set(...(keeper ? [1.1, 1.6, .9] : [.8, 1.25, .6]));
        item.lower.material = arm?.kind === "ondershirt" ? paint(arm.colors[0]) : keeper ? paint(kit.shirt.colors[0]) : flesh;
        if (arm?.kind === "polsband") put([["cyl", [.041, .041, .06], arm.colors[0], [0, -.19, 0]]], item.elbow);
        if (arm?.kind === "aanvoerder" && i === 0) put([["cyl", [.066, .065, .065], arm.colors[0], [0, -.1, 0]], ["cyl", [.0665, .0655, .02], arm.colors[1] || "#fff", [0, -.1, 0]]], item.shoulder);
      });
    }
    team(kit); dress(null);

    // Every frame: where all joints want to be, and a smooth way there.
    // speed in metres a second; the rest is 0 to 1 unless noted.
    // floppy: 0 stiff, 1 loose, 2 jelly. limp: the body falls by itself, push is how it is thrown.
    // The dances, in the order of DANCES in voetbal-instel.js. t: seconds since it began.
    // goal: 0 lean, 1 bow, 2 height, 3-8 legs (out, forward, knee), 9-14 arms (out, forward, elbow).
    function dancing(kind, t) {
      const arm = (s, out, way, bend) => { goal[9 + s * 3] = s ? -out : out; goal[10 + s * 3] = way; goal[11 + s * 3] = bend; }, leg = (s, out, way, bend) => { goal[3 + s * 3] = s ? -out : out; goal[4 + s * 3] = way; goal[5 + s * 3] = -bend; };
      goal[0] = goal[1] = goal[15] = 0;
      if (kind === 1) {
        // Floss: straight arms, both to the same side, one in front and one behind; the hips go the other way.
        const p = t * 2.1 % 4, side = Math.max(-1, Math.min(1, Math.sin(p * Math.PI) * 1.7)), front = p < 2 ? 1 : -1;
        goal[9] = goal[12] = side * .85; goal[10] = front * .42; goal[13] = -front * .42; goal[11] = goal[14] = .04;
        goal[0] = -side * .2; goal[3] = goal[6] = side * .2; goal[4] = goal[7] = .14; goal[5] = goal[8] = -.28; goal[2] = .925;
        return side * .16;
      }
      if (kind === 2) {
        // The juice press: squeeze something big from above your head down to your knees, then shake it off your feet.
        const p = t / 1.5 % 1, low = p < .55 ? Math.sin(p / .55 * 1.5708) : Math.max(0, 1 - (p - .55) * 6), foot = p > .66 ? Math.sin((p - .66) / .34 * 6.283 * 2) : 0, s = Math.floor(t / 1.5) % 2;
        arm(0, -.3, 2.8 - low * 1.9, .7); arm(1, -.3, 2.8 - low * 1.9, .7); leg(0, .28, low * .95, low * 1.7); leg(1, .28, low * .95, low * 1.7);
        goal[2] = .94 - low * .27; goal[1] = -low * .3; if (foot) { leg(s, .5 + foot * .3, .35, .3); goal[0] = (s ? 1 : -1) * .12; }
        return Math.sin(t * 8.4) * .28 * low;
      }
      if (kind === 3) {
        // Low down, arms folded, kick after kick.
        const p = t * 2.6, s = Math.floor(p) % 2, up = Math.sin(p % 1 * Math.PI);
        arm(0, -.5, 1.25, 1.5); arm(1, -.5, 1.05, 1.5); leg(s, .1, 1.45, 2.3 - up * 2.2); leg(1 - s, .3, 1.2, 2.1); goal[2] = .52 + up * .1; goal[1] = .12;
        return 0;
      }
      if (kind === 4) {
        // A robot: jerks from one square pose to the next.
        const k = Math.floor(t * 2.5), n = i => (k * 7 + i * 5 + (k >> 2) * 3) % 3;
        arm(0, 0, [0, 1.57, .8][n(1)], [1.57, 0, 1.57][n(2)]); arm(1, 0, [1.57, 0, 1.57][n(3)], [0, 1.57, 1.57][n(4)]); goal[1] = [-.12, 0, .1][n(5)]; goal[15] = [.25, 0, -.25][n(6)]; goal[2] = .95 - n(7) * .02;
        return [-.6, 0, .6][k % 3];
      }
      if (kind === 5) { arm(0, 1.55, 0, .05); arm(1, 1.55, 0, .05); leg(0, 0, .1, .2); leg(1, .55, .2, 1.1); goal[2] = .95 + Math.abs(Math.sin(t * 5)) * .05; goal[1] = -.12; return t * 10; }
      if (kind === 6) {
        // Flat on the belly, in waves.
        const w = t * 7; arm(0, .35, 2.4 + Math.sin(w) * .3, .5); arm(1, .35, 2.4 + Math.sin(w) * .3, .5); leg(0, .1, -.35 * Math.sin(w + 1), .5 + .5 * Math.sin(w + 2)); leg(1, .1, -.35 * Math.sin(w + 1), .5 + .5 * Math.sin(w + 2));
        goal[1] = -1.5 + Math.sin(w) * .24; goal[2] = .25 + Math.max(0, Math.sin(w + .8)) * .16; goal[15] = .5 + Math.sin(w) * .3; return 0;
      }
      if (kind === 7) { const s = Math.floor(t / .8) % 2; arm(s, 2.15, .15, .05); arm(1 - s, -.35, 1.75, 1.75); goal[0] = (s ? 1 : -1) * .22; goal[15] = -.55; leg(0, .16, .12, .24); leg(1, .16, .12, .24); goal[2] = .92; return (s ? -1 : 1) * .5; }
      // A bow for the crowd.
      const low = Math.max(0, Math.sin(t * 2.4)); arm(0, -.3, .75, 1.7); arm(1, .6 + low * .9, -.2, .15); goal[1] = -low * 1.15; goal[15] = -.3 * low; leg(0, .05, low * 1.05, .1); leg(1, .05, low * 1.05 - .15, .3); goal[2] = .93; return 0;
    }
    function pose({ reel = 0, floppy = 1, limp = false, push = null, weapon = 0, reload = 0, recoil = 0, jelly = 0, dance = 0, beat = 0, speed = 0, seconds = 0, time = 0, hold = 0, lift = 0, kick = 0, soft = false, head: nod = 0, slide = 0, jab = 0, down = 0, dive = 0, joy = 0, throwing = 0, holding = 0, stance = 0, still = false }) {
      const run = Math.min(1, speed / 7.4), move = Math.min(1, speed / 1.3);
      stride += speed * seconds * 6.283 / (1 + speed * .32);
      const swing = Math.sin(stride), idle = Math.sin(time * 1.7) * .02;
      goal[0] = 0; goal[1] = -(.03 + run * .2) * move; goal[2] = .955 - Math.abs(Math.cos(stride)) * .035 * move - (1 - move) * .012;
      for (const s of [0, 1]) {
        const way = s ? -1 : 1, forward = Math.cos(stride) * way;
        goal[3 + s * 3] = 0; goal[4 + s * 3] = way * swing * (.3 + run * .62) * move + run * .12; goal[5 + s * 3] = -(.1 + Math.max(0, forward) * (.45 + run * 1.25)) * move - .05;
        goal[9 + s * 3] = 0; goal[10 + s * 3] = -way * swing * (.3 + run * .75) * move + idle; goal[11 + s * 3] = .2 + (.35 + run * .9) * move;
      }
      goal[15] = nod ? -.4 : 0;
      if (stance) { goal[1] = -.22; goal[2] = .87; for (const s of [0, 1]) { goal[4 + s * 3] = .5 + goal[4 + s * 3] * .4; goal[5 + s * 3] = -.85; goal[3 + s * 3] = s ? -.16 : .16; goal[9 + s * 3] = s ? -.55 : .55; goal[10 + s * 3] = .45; goal[11 + s * 3] = .5; } }
      if (hold) { goal[7] = -.35 - hold * .6; goal[8] = -.5 - hold * 1.1; goal[1] = -.1 + hold * .16; goal[9] = .3 + hold * .5; goal[10] = .5 * hold; goal[13] = -.7 * hold; }
      if (kick && !nod) { const k = Math.sin(kick * 3.14) * .3 + kick; goal[7] = (soft ? .75 : 1.35) * k; goal[8] = -.08; goal[6] = soft ? -.25 : 0; goal[1] = soft ? -.05 : .12; goal[10] = .8 * kick; goal[13] = -.8 * kick; goal[9] = .5; }
      if (nod) { goal[1] = .28 - nod * .75; goal[9] = .7; goal[12] = -.7; }
      if (jab) { goal[7] = .95; goal[8] = -.2; goal[4] = -.25; goal[5] = -.7; goal[2] = .85; goal[1] = .08; goal[9] = .6; goal[12] = -.6; }
      if (joy) { const up = 2.55 + Math.sin(time * 9) * .25; goal[10] = goal[13] = up; goal[9] = .35; goal[12] = -.35; goal[11] = goal[14] = .15; if (speed < 1) goal[2] += Math.abs(Math.sin(time * 7)) * .2; }
      if (throwing) { goal[10] = goal[13] = kick ? 1.6 : 2.75; goal[11] = goal[14] = kick ? .1 : 1.1; goal[9] = -.12; goal[12] = .12; goal[1] = kick ? -.2 : .14; }
      if (holding) { goal[10] = goal[13] = .95; goal[11] = goal[14] = 1; goal[9] = -.2; goal[12] = .2; }
      if (slide) { goal[1] = 1.12; goal[2] = .24; goal[4] = -.5; goal[5] = -1.5; goal[7] = .42; goal[8] = -.05; goal[10] = -.9; goal[13] = -.7; goal[9] = .4; goal[12] = -.4; goal[15] = -.5; }
      if (dive) { goal[0] = dive * 1.32; goal[1] = 0; goal[2] = .62; goal[10] = goal[13] = 2.9; goal[9] = goal[12] = 0; goal[11] = goal[14] = .1; goal[4] = .25; goal[5] = -.5; goal[7] = -.15; goal[8] = -.25; }
      if (down) { const flat = Math.min(1, down / 16); goal[0] = 0; goal[1] = -1.45 * flat; goal[2] = mix(.8, .15, flat); goal[4] = .3; goal[5] = -.5 * flat; goal[7] = -.1; goal[8] = -.2; goal[10] = goal[13] = 1.6 * flat; goal[9] = .5; goal[12] = -.5; goal[11] = goal[14] = .9; }
      const yaw = dance && !down && !slide ? dancing(dance, beat) : 0;
      if (reel) { const sway = Math.sin(time * 13) * reel; goal[0] = sway * .42; goal[1] = -.34 * reel + Math.cos(time * 9) * .22 * reel; goal[9] = .5 + reel * .8; goal[12] = -.5 - reel * .8; goal[10] = Math.sin(time * 17) * 1.1 * reel; goal[13] = Math.cos(time * 15) * 1.1 * reel; goal[15] = Math.sin(time * 11) * .5 * reel; }
      if (weapon && !slide && !down) {
        // Left hand under the barrel, right hand at the trigger.
        const dip = reload ? Math.sin(reload * 3.14) : 0;
        goal[13] = .85 + recoil * .22 - dip * .35; goal[14] = .72 - dip * .2; goal[12] = -.1; goal[10] = 1.22 + recoil * .15 - dip * .6; goal[11] = .3 + dip * .7; goal[9] = -.34; goal[1] = goal[1] * .4 + recoil * .09; goal[15] = -.06;
        if (weapon === 5) { goal[13] = 1.25 + recoil * .5; goal[14] = .3; }
        if (weapon === 6) { goal[13] = 1.15; goal[14] = .5; goal[12] = recoil ? (recoil - .5) * 2.6 : -.55; goal[0] = recoil * .2; goal[10] = .5; goal[11] = .9; goal[9] = .3; }
        if (weapon === 9) { goal[13] = .55 + recoil * 1.15; goal[14] = 1.7 - recoil * 1.6; goal[0] = recoil * .3; goal[10] = .5; goal[11] = 1.1; }
        if (weapon === 7) { goal[13] = recoil ? .4 + recoil * 2.4 : 1.7; goal[14] = recoil ? .2 : 1.1; goal[10] = .9; goal[9] = .2; }
      }
      if (still || !floppy) { const part = still ? 1 : 1 - Math.exp(-seconds * (kick || jab || dive ? 30 : 17)); for (let i = 0; i < 16; i += 1) { now[i] += (goal[i] - now[i]) * part; pace[i] = 0; } } else {
        // Every joint hangs on a spring, so arms and head swing on after a stop or a turn.
        const parts = Math.min(6, Math.ceil(seconds / .012)), dt = Math.min(.1, seconds) / (parts || 1);
        for (let k = 0; k < parts; k += 1) for (let i = 0; i < 16; i += 1) {
          const quick = kick || jab || dive || weapon || dance, loose = i > 8 && !quick, stiff = quick ? 900 : loose ? (floppy > 1 ? 95 : 190) : i === 2 ? 420 : floppy > 1 ? 170 : 320, brake = 2 * Math.sqrt(stiff) * (quick ? .8 : i === 2 ? .8 : loose ? (floppy > 1 ? .2 : .36) : floppy > 1 ? .34 : .58);
          pace[i] += ((goal[i] - now[i]) * stiff - pace[i] * brake) * dt; now[i] += pace[i] * dt;
        }
      }
      hips.rotation.set(now[0], yaw, now[1]); hips.position.set(0, now[2] + lift, 0);
      legs.forEach((leg, s) => { leg.hip.rotation.set(now[3 + s * 3], 0, now[4 + s * 3]); leg.knee.rotation.z = now[5 + s * 3]; leg.ankle.rotation.z = -(now[4 + s * 3] + now[5 + s * 3]) * .5; });
      arms.forEach((arm, s) => { arm.shoulder.rotation.set(now[9 + s * 3] - (s ? 1 : -1) * .1, 0, now[10 + s * 3]); arm.elbow.rotation.z = now[11 + s * 3]; });
      head.rotation.set(floppy && !still ? -now[0] * .4 : 0, 0, now[15] - now[1] * .6);
      if (gun) { gun.position.x = -recoil * .05; gun.rotation.x = reload ? Math.sin(reload * 3.14) * .7 : 0; }
      doll.update(limp && !!floppy, seconds, push, floppy);
      flesh2.update(seconds, still ? 0 : jelly);
    }
    // Which limbs are gone (bits as LIMB in the engine). Returns copies of what just came off,
    // standing where it was, so the pitch can let them fly.
    const spots = [arms[0].shoulder, arms[1].shoulder, legs[0].hip, legs[1].hip, head], stumps = [];
    function cut(mask) {
      if (mask === lost) return [];
      const off = [];
      spots.forEach((node, i) => {
        const bit = 1 << i, gone = !!(mask & bit);
        if (gone && !(lost & bit)) {
          node.updateWorldMatrix(true, true);
          const piece = node.clone(true); node.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale); piece.visible = true; piece.userData.limb = i; off.push(piece);
          if (!stumps[i]) { const stump = new THREE.Group(), meat = new THREE.Mesh(shape("ball", [.062]), paint("#a3000f")), bone = new THREE.Mesh(shape("cyl", [.018, .018, .05]), paint("#efe6d2")); bone.position.y = i === 4 ? .045 : -.05; stump.add(meat, bone); stump.position.copy(i === 4 ? new THREE.Vector3(0, .59, 0) : node.position); hips.add(stump); stumps[i] = stump; }
        }
        node.visible = !gone; if (stumps[i]) stumps[i].visible = gone;
      });
      lost = mask;
      return off;
    }
    const where = new THREE.Vector3();
    // Blood on his clothes: wet spots that stay. More every time.
    const spots2 = [];
    let filth = 0;
    function soak(more) {
      filth = Math.min(11, filth + more);
      const at = torso.geometry.attributes.position, way = torso.geometry.attributes.normal;
      while (spots2.length < Math.floor(filth)) {
        const face = spots2.length % 4 === 3, spot = new THREE.Mesh(shape("ball", [.05]), glossy("#8d0009"));
        if (face) { const q = Math.random() * 2 - 1; spot.position.set(Math.cos(q) * .108, Math.random() * .12 - .04, Math.sin(q) * .096); where.copy(spot.position).normalize(); head.add(spot); }
        else { let i = 0; for (let n = 0; n < 30; n += 1) { i = Math.floor(Math.random() * at.count); const y = at.getY(i); if (y > .06 && y < .48) break; } spot.position.fromBufferAttribute(at, i); where.fromBufferAttribute(way, i); torso.add(spot); }
        spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), where); spot.scale.set(.7 + Math.random() * .9, .8 + Math.random() * 1.3, .2);
        spots2.push(spot);
      }
    }
    function wash() { filth = 0; spots2.splice(0).forEach(spot => spot.removeFromParent()); }
    // Where it bleeds, in the world.
    const wounds = () => spots.flatMap((node, i) => (lost >> i & 1 && stumps[i] ? [stumps[i].getWorldPosition(where).clone()] : []));
    // Something in his hands. The barrel follows the lower arm of his right hand.
    function hold(kind) {
      if (kind === armed) return;
      armed = kind;
      gun?.removeFromParent(); gun = null;
      if (!ARMOURY[kind]) return;
      gun = new THREE.Group();
      const model = build(ARMOURY[kind]); model.traverse(item => { item.castShadow = true; });
      model.rotation.z = -1.5708; gun.add(model); arms[1].elbow.add(gun);
    }
    pose({ still: true });
    return { root, head, team, dress, pose, hold, limp: () => doll.active(), shove: doll.shove, hit: flesh2.hit, cut, wounds, soak, wash, belly: v => hips.localToWorld(v.set(.13, .1, 0)) };
  }
  // One piece at a time, for the pictures of what you can win.
  const boot = ([a, b]) => [["ball", [.05, 2.45, .82, .95], a, [.055, -.012, 0]], ["ball", [.052, 1, 1, .95], a, [-.02, .02, 0]], ["box", [.21, .014, .078], b, [.05, -.05, 0]], ["box", [.075, .02, .1], b, [.04, .012, 0]]];
  function piece(slot, { kind, colors }) {
    if (slot === "schoenen") { // One boot from the side, the other one half behind it.
      const pair = new THREE.Group(); [[0, 0, 0], [-.17, .035, .075]].forEach((at, i) => { const one = build(boot(colors)); one.position.set(...at); one.rotation.set(0, Math.PI / 2 + .45 - i * .3, 0); pair.add(one); }); return pair; }
    const group = build((LOCKS[kind] || LOCKS.kort)(colors[0] || HAIR[1], colors[1]).concat([["cyl", [.05, .07, .12], SKIN[0], [0, -.15, 0]], ["ball", [.02, 1, 1.2, .8], SKIN[0], [.115, -.012, 0]]]));
    const skull = new THREE.Mesh(shape("ball", [.115]), headPaint(SKIN[0], colors[0] || HAIR[1], kind === "hanenkam" ? "fade" : kind)); skull.scale.set(1, 1.17, .87);
    group.add(skull); group.rotation.y = -.5;
    return group;
  }
  return {
    figure, piece, build, canvasTexture, paint, cloth,
    free() { softened.forEach(item => item.dispose()); softened.length = 0; [shapes, paints, prints].forEach(map => { for (const item of map.values()) { item.map?.dispose(); item.dispose(); } map.clear(); }); }
  };
}
