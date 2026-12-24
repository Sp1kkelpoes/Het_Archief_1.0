// The footballer: a body with shoulders, elbows, hips and knees that runs, kicks, slides and
// dives. Used on the pitch and in the wardrobe. createTailor also makes the small 3D models
// for the pictures of what you can win.
import { lookOf, paintPattern } from "./cosmetica.js?v=editie-9";

// Three.js is only fetched when something in 3D is about to be shown.
const SOURCE = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
let library = null;
export const loadThree = () => (library ||= import(SOURCE).catch(error => { library = null; throw error; }));

const SKIN = ["#e8b98f", "#c68a5d", "#7d4e33", "#f0c8a4", "#53321f", "#a86f48"];
const HAIR = ["#1a1411", "#3b2416", "#6b4226", "#1a1411", "#0e0b0a", "#b98a48"];
// Without a choice everybody still looks like somebody.
const STYLES = ["kort", "fade", "krul", "kort", "fade", "lang", "kaal"];
const mix = (a, b, part) => a + (b - a) * part;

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
    const now = new Float32Array(16), goal = new Float32Array(16);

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
    function pose({ speed = 0, seconds = 0, time = 0, hold = 0, lift = 0, kick = 0, soft = false, head: nod = 0, slide = 0, jab = 0, down = 0, dive = 0, joy = 0, throwing = 0, holding = 0, stance = 0, still = false }) {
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
      const part = still ? 1 : 1 - Math.exp(-seconds * (kick || jab || dive ? 30 : 17));
      for (let i = 0; i < 16; i += 1) now[i] += (goal[i] - now[i]) * part;
      hips.rotation.set(now[0], 0, now[1]); hips.position.y = now[2] + lift;
      legs.forEach((leg, s) => { leg.hip.rotation.set(now[3 + s * 3], 0, now[4 + s * 3]); leg.knee.rotation.z = now[5 + s * 3]; leg.ankle.rotation.z = -(now[4 + s * 3] + now[5 + s * 3]) * .5; });
      arms.forEach((arm, s) => { arm.shoulder.rotation.set(now[9 + s * 3] - (s ? 1 : -1) * .1, 0, now[10 + s * 3]); arm.elbow.rotation.z = now[11 + s * 3]; });
      head.rotation.z = now[15] - now[1] * .6;
    }
    pose({ still: true });
    return { root, head, team, dress, pose };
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
    free() { [shapes, paints, prints].forEach(map => { for (const item of map.values()) { item.map?.dispose(); item.dispose(); } map.clear(); }); }
  };
}
