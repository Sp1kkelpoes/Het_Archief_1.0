// Draws SCHIZO VOETBAL in 3D: the field, the men, the ball and everything that explodes.
// Knows nothing about rules; it shows what the engine says.
import { PITCH, PHASE, KINDS, MEN, HOLD, teamOf, isKeeper, hexed, mouth, dirOf, taking } from "./voetbal-engine.js?v=editie-8";
import { createTailor } from "./poppetje.js?v=editie-8";

const RED = "#e60012", INK = "#0b0b0c", PAPER = "#f6f3ec";
const KITS = [null,
  { shirt: { pattern: "sash", colors: [RED, "#fff"] }, shorts: INK, ink: "#fff" },
  { shirt: { pattern: "sash", colors: ["#f6f3ec", INK] }, shorts: "#f6f3ec", ink: INK }];
const GOALIE = [null, { pattern: "hoops", colors: [INK, RED] }, { pattern: "hoops", colors: ["#7d7a74", "#fff"] }];
const BOARDS = ["HET ARCHIEF", "GERRIT & ZN. DUIVEN", "MUNNEKEZIJL", "BUITENSPEL IS EEN MENING", "NIETJES 2 HALEN 1 BETALEN", "DE BAL WEET HET", "ROEKOE FM", "TE HUUR: DIT BORD"];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const mix = (a, b, part) => a + (b - a) * part;

export function createField(canvas, THREE, { calm = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor("#0b0b0c");
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 400), tailor = createTailor(THREE);
  scene.fog = new THREE.Fog("#0b0b0c", 95, 190);
  const sun = new THREE.DirectionalLight("#fff", 2.6);
  sun.position.set(-14, 30, 22);
  scene.add(sun, new THREE.AmbientLight("#fff", 1.35));
  const flat = (color, more) => new THREE.MeshBasicMaterial({ color, ...more });
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

  /* The stadium -------------------------------------------------------------------------- */
  const M = 20;                                // pixels per metre on the grass
  const grass = tailor.canvasTexture(2 * 50 * M, 2 * 33 * M, (c, w, h) => {
    const x = v => w / 2 + v * M, z = v => h / 2 + v * M;
    c.fillStyle = "#161618"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i += 1) { c.fillStyle = i % 2 ? "#2b2b2f" : "#232326"; c.fillRect(x(-PITCH.x + i * PITCH.x / 6), z(-PITCH.z), PITCH.x / 6 * M + 1, PITCH.z * 2 * M); }
    // Printed, not grown: a halftone that gets heavier towards the corners.
    c.fillStyle = "rgba(230, 0, 18, .34)";
    for (let i = 0; i < 100; i += 1) for (let k = 0; k < 66; k += 1) { const a = i - 49.5, b = k - 32.5, r = Math.max(0, Math.hypot(a / 50, b / 33) - .55) * 9; if (r > .5) { c.beginPath(); c.arc(x(a + (k % 2) / 2), z(b), r, 0, 7); c.fill(); } }
    c.strokeStyle = c.fillStyle = PAPER; c.lineWidth = 3.4;
    const box = (a, b, wide, high) => c.strokeRect(x(a), z(b), wide * M, high * M), ring = (a, b, r, from = 0, to = 7) => { c.beginPath(); c.arc(x(a), z(b), r * M, from, to); c.stroke(); };
    box(-PITCH.x, -PITCH.z, PITCH.x * 2, PITCH.z * 2);
    c.beginPath(); c.moveTo(x(0), z(-PITCH.z)); c.lineTo(x(0), z(PITCH.z)); c.stroke();
    ring(0, 0, PITCH.ring); c.beginPath(); c.arc(x(0), z(0), 6, 0, 7); c.fill();
    for (const s of [-1, 1]) {
      const at = s < 0 ? -PITCH.x : PITCH.x - PITCH.box, small = s < 0 ? -PITCH.x : PITCH.x - PITCH.small, spot = s * (PITCH.x - PITCH.spot), q = Math.acos((PITCH.box - PITCH.spot) / 7);
      box(at, -PITCH.boxZ, PITCH.box, PITCH.boxZ * 2); box(small, -PITCH.smallZ, PITCH.small, PITCH.smallZ * 2);
      c.beginPath(); c.arc(x(spot), z(0), 6, 0, 7); c.fill();
      ring(spot, 0, 7, s < 0 ? -q : Math.PI - q, s < 0 ? q : Math.PI + q);
      for (const t of [-1, 1]) ring(s * PITCH.x, t * PITCH.z, 1, 0, 7);
    }
  });
  const ground = add(new THREE.PlaneGeometry(100, 66), flat("#fff", { map: grass }));
  ground.rotation.x = -Math.PI / 2;
  const outer = add(new THREE.PlaneGeometry(420, 320), flat("#0b0b0c"), 0, -.06, 0);
  outer.rotation.x = -Math.PI / 2;
  const boards = tailor.canvasTexture(2048, 128, (c, w, h) => {
    const wide = w / 4;
    for (let i = 0; i < 8; i += 1) {
      const y = i < 4 ? 0 : h / 2;
      c.fillStyle = [RED, INK, PAPER, "#1c1c1f"][(i * 3) % 4]; c.fillRect(i % 4 * wide, y, wide, h / 2);
      c.fillStyle = [PAPER, RED, INK, PAPER][(i * 3) % 4]; c.font = "400 44px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(BOARDS[i], (i % 4 + .5) * wide, y + h / 4 + 3, wide - 30);
    }
  });
  function board(length, x, z, turn, row) {
    const map = boards.clone(); map.needsUpdate = true; map.wrapS = THREE.RepeatWrapping; map.repeat.set(length / 56, .5); map.offset.set(row * .19, row % 2 ? 0 : .5);
    const mesh = add(new THREE.PlaneGeometry(length, 1.3), flat("#fff", { map, side: THREE.DoubleSide }), x, .65, z); mesh.rotation.y = turn; return mesh;
  }
  board(96, 0, -PITCH.edgeZ, 0, 0); board(63, -PITCH.edgeX, 0, Math.PI / 2, 1); board(63, PITCH.edgeX, 0, -Math.PI / 2, 2);
  // A crowd of paper heads that jumps when something happens.
  const crowd = tailor.canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = "#0b0b0c"; c.fillRect(0, 0, w, h);
    for (let row = 0; row < 9; row += 1) for (let i = 0; i < 44; i += 1) {
      const x = (i + (row % 2) / 2) * w / 44 + (i * 37 % 7), y = 22 + row * 27, tone = (i * 7 + row * 13) % 9;
      c.fillStyle = tone < 2 ? RED : tone < 5 ? "#8d8980" : tone < 7 ? "#4a4844" : PAPER;
      c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillRect(x - 9, y + 8, 18, 16);
      if (tone === 3) { c.fillStyle = RED; c.fillRect(x - 13, y - 22, 26, 13); }
    }
  });
  const stands = [];
  function stand(length, x, z, turn) {
    const map = crowd.clone(); map.needsUpdate = true; map.wrapS = THREE.RepeatWrapping; map.repeat.set(length / 48, 1);
    const pivot = new THREE.Group(); pivot.position.set(x, 1, z); pivot.rotation.y = turn; scene.add(pivot);
    const mesh = add(new THREE.PlaneGeometry(length, 17), flat("#fff", { map }), 0, 6.5, -5, pivot); mesh.rotation.x = -.62; stands.push(mesh);
    add(new THREE.BoxGeometry(length, .5, .6), flat(RED), 0, 13.8, -10.4, pivot);
  }
  stand(110, 0, -34, 0); stand(70, -51, 0, Math.PI / 2); stand(70, 51, 0, -Math.PI / 2);
  // The sky: slow red beams behind the far stand.
  const beams = new THREE.Group(); beams.position.set(0, 4, -78); scene.add(beams);
  for (let i = 0; i < 18; i += 1) { const wedge = new THREE.Shape(); wedge.moveTo(0, 0); wedge.lineTo(150, -13); wedge.lineTo(150, 13); const mesh = add(new THREE.ShapeGeometry(wedge), flat(i % 2 ? "#8f000c" : RED, { fog: false }), 0, 0, 0, beams); mesh.rotation.z = i * Math.PI / 9; }

  /* Goals ------------------------------------------------------------------------------------ */
  const goals = [-1, 1].map(end => {
    const group = new THREE.Group(); group.position.set(end * PITCH.x, 0, 0); scene.add(group);
    const pole = new THREE.CylinderGeometry(.09, .09, PITCH.bar, 10), white = flat("#fff");
    const posts = [-1, 1].map(s => add(pole, white, 0, PITCH.bar / 2, s, group)), bar = add(new THREE.CylinderGeometry(.09, .09, 1, 10), white, 0, PITCH.bar, 0, group);
    bar.rotation.x = Math.PI / 2;
    const points = [], d = PITCH.depth * end, h = PITCH.bar;
    for (let i = 0; i <= 24; i += 1) { const z = i / 12 - 1; points.push(d, 0, z, d, h * .8, z, d, h * .8, z, 0, h, z); }
    for (let i = 0; i <= 9; i += 1) { const y = h * .8 * i / 9; points.push(d, y, -1, d, y, 1); for (const z of [-1, 1]) points.push(0, h * i / 9, z, d, y, z); }
    for (let i = 1; i < 7; i += 1) { const x = d * i / 7; points.push(x, h - h * .2 * i / 7, -1, x, h - h * .2 * i / 7, 1); for (const z of [-1, 1]) points.push(x, 0, z, x, h - h * .2 * i / 7, z); }
    const net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3)), new THREE.LineBasicMaterial({ color: "#cfcac0", transparent: true, opacity: .55 }));
    group.add(net);
    return { end, posts, bar, net, wide: PITCH.goal, shake: 0 };
  });

  /* Ball, shadows, markers ----------------------------------------------------------------------- */
  const leather = tailor.canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.fillStyle = INK;
    for (let i = 0; i < 12; i += 1) { const x = (i % 4 + (Math.floor(i / 4) % 2) / 2 + .25) * w / 4, y = (Math.floor(i / 4) + .5) * h / 3; c.beginPath(); for (let k = 0; k < 5; k += 1) c.lineTo(x + Math.cos(k * 1.257) * 15, y + Math.sin(k * 1.257) * 15); c.fill(); }
    c.fillStyle = RED; c.fillRect(0, h / 2 - 3, w, 5);
  });
  const ball = add(new THREE.SphereGeometry(1, 22, 14), new THREE.MeshToonMaterial({ map: leather, gradientMap: tailor.steps }));
  const halo = add(new THREE.SphereGeometry(1, 16, 10), flat("#050505", { side: THREE.BackSide }));
  const blob = new THREE.CircleGeometry(1, 18), shade = flat("#000", { transparent: true, opacity: .5, depthWrite: false });
  const shadow = (x = 1) => { const mesh = add(blob, shade); mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(x); mesh.renderOrder = 1; return mesh; };
  const ballShadow = shadow();
  const ring = new THREE.RingGeometry(.62, .82, 28);
  const TRAIL = 26, trailGeometry = new THREE.BufferGeometry(), trailAt = new Float32Array(TRAIL * 6), trailColor = new Float32Array(TRAIL * 6), past = [];
  trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailAt, 3)); trailGeometry.setAttribute("color", new THREE.BufferAttribute(trailColor, 3));
  trailGeometry.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const trail = new THREE.Mesh(trailGeometry, flat("#fff", { vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .85, depthWrite: false, blending: THREE.NormalBlending }));
  trail.frustumCulled = false; scene.add(trail);

  /* The men ---------------------------------------------------------------------------------------- */
  const men = Array.from({ length: MEN }, (_, i) => {
    const kit = KITS[teamOf(i)], figure = tailor.figure({ shirt: isKeeper(i) ? GOALIE[teamOf(i)] : kit.shirt, shorts: kit.shorts, ink: isKeeper(i) ? "#fff" : kit.ink, number: i % 11 + 1, kind: i });
    figure.root.scale.setScalar(1.14);
    scene.add(figure.root);
    return { figure, shadow: shadow(.5), x: 0, z: 0, kick: 0, swapped: false, sign: "" };
  });
  function label(text, color, back) {
    const texture = tailor.canvasTexture(512, 128, (c, w) => {
      c.font = "400 74px Anton, Impact, sans-serif"; const wide = Math.min(w - 60, c.measureText(text).width) + 46, x = (w - wide) / 2;
      c.fillStyle = back; c.beginPath(); c.moveTo(x, 20); c.lineTo(x + wide, 8); c.lineTo(x + wide - 12, 106); c.lineTo(x + 9, 116); c.fill();
      c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, 65, w - 70);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true })); sprite.scale.set(4.4, 1.1, 1); sprite.renderOrder = 6;
    return sprite;
  }
  const seats = Array.from({ length: 8 }, (_, s) => {
    const own = add(ring, flat(s < 4 ? "#ff3b48" : "#fff", { transparent: true, opacity: .95, depthWrite: false, side: THREE.DoubleSide })); own.rotation.x = -Math.PI / 2; own.visible = false; own.renderOrder = 2;
    return { ring: own, sprite: null, name: "" };
  });
  const arrow = add(new THREE.ConeGeometry(.26, .5, 4), flat("#fff", { depthTest: false })); arrow.rotation.x = Math.PI; arrow.renderOrder = 7; arrow.visible = false;
  const bar = new THREE.Group(); scene.add(bar);
  const barBack = add(new THREE.PlaneGeometry(1.9, .3), flat(INK, { depthTest: false }), 0, 0, 0, bar), barFill = add(new THREE.PlaneGeometry(1.8, .2), flat(RED, { depthTest: false }), 0, 0, 0, bar);
  barBack.renderOrder = 8; barFill.renderOrder = 9;
  // Penalty: where the ball will go if you let go now. Red means over the bar.
  const aim = add(new THREE.RingGeometry(.2, .32, 24), flat("#ffe14d", { depthTest: false, transparent: true, side: THREE.DoubleSide })); aim.rotation.y = Math.PI / 2; aim.renderOrder = 7; aim.visible = false;
  const pointer = add(new THREE.ConeGeometry(.3, .9, 3), flat("#ffe14d", { depthTest: false })); pointer.renderOrder = 7; pointer.visible = false;

  /* Sabotage --------------------------------------------------------------------------------------------- */
  const crate = new THREE.Group(); scene.add(crate);
  const wrap = tailor.canvasTexture(128, 128, c => { c.fillStyle = RED; c.fillRect(0, 0, 128, 128); c.fillStyle = "#fff"; c.fillRect(0, 0, 128, 9); c.fillRect(0, 119, 128, 9); c.fillRect(0, 0, 9, 128); c.fillRect(119, 0, 9, 128); c.font = "400 100px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", 64, 70); });
  add(new THREE.BoxGeometry(1.1, 1.1, 1.1), flat("#fff", { map: wrap }), 0, 0, 0, crate);
  const chute = add(new THREE.ConeGeometry(1.5, 1, 7, 1, true), flat(PAPER, { side: THREE.DoubleSide }), 0, 2.4, 0, crate);
  const crateShadow = shadow(.8);
  const slab = add(new THREE.CylinderGeometry(3.2, 3.2, 5, 8), new THREE.MeshToonMaterial({ color: "#1c1c1f", gradientMap: tailor.steps })), sole = add(new THREE.CylinderGeometry(3.35, 3.35, .5, 8), flat(RED), 0, -2.6, 0, slab);
  const target = add(new THREE.RingGeometry(2.7, 3.4, 30), flat(RED, { transparent: true, opacity: .9, depthWrite: false })); target.rotation.x = -Math.PI / 2; target.renderOrder = 2;
  const sheen = add(new THREE.PlaneGeometry(PITCH.x * 2, PITCH.z * 2), flat("#9fe8ff", { transparent: true, opacity: 0, depthWrite: false }), 0, .03, 0); sheen.rotation.x = -Math.PI / 2;

  /* Bursts ------------------------------------------------------------------------------------------------- */
  const BITS = calm ? 40 : 260, bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.16), flat("#fff"), BITS), live = Array.from({ length: BITS }, () => ({ t: 0 })), matrix = new THREE.Object3D(), tint = new THREE.Color();
  bits.frustumCulled = false; for (let i = 0; i < BITS; i += 1) bits.setColorAt(i, tint.set("#fff")); scene.add(bits);
  let nextBit = 0;
  function burst(x, y, z, count, force, colors = ["#fff", INK, RED]) {
    for (let i = 0; i < (calm ? count / 5 : count); i += 1) {
      const bit = live[nextBit], q = Math.random() * 6.28, up = Math.random();
      Object.assign(bit, { x, y, z, vx: Math.cos(q) * force * (1 - up * .6), vy: up * force + 2, vz: Math.sin(q) * force * (1 - up * .6), t: .7 + Math.random() * .7, s: .6 + Math.random() * 1.8, r: Math.random() * 9 });
      bits.setColorAt(nextBit, tint.set(colors[i % colors.length]));
      nextBit = (nextBit + 1) % BITS;
    }
    bits.instanceColor.needsUpdate = true;
  }
  const spike = new THREE.Shape();
  for (let i = 0; i < 22; i += 1) { const r = i % 2 ? .42 : .8 + (i * 7 % 5) * .08, q = i * Math.PI / 11; spike[i ? "lineTo" : "moveTo"](Math.cos(q) * r, Math.sin(q) * r); }
  const starShape = new THREE.ShapeGeometry(spike), stars = Array.from({ length: 8 }, () => { const group = new THREE.Group(); [[1.25, "#fff"], [1, INK], [.72, RED]].forEach(([s, color], i) => { const mesh = add(starShape, flat(color, { depthTest: false, transparent: true }), 0, 0, i * .01, group); mesh.scale.setScalar(s); mesh.renderOrder = 10 + i; }); group.visible = false; scene.add(group); return { group, t: 0, size: 1 }; });
  let nextStar = 0;
  function star(x, y, z, size) { const item = stars[nextStar++ % stars.length]; item.group.position.set(x, y, z); item.group.rotation.z = Math.random() * 6; item.t = .26; item.size = size; item.group.visible = true; }
  const waves = Array.from({ length: 6 }, () => { const mesh = add(new THREE.RingGeometry(.86, 1, 40), flat("#fff", { transparent: true, depthWrite: false, side: THREE.DoubleSide })); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; return { mesh, t: 0, size: 5 }; });
  let nextWave = 0;
  function wave(x, z, size, color = "#fff") { const item = waves[nextWave++ % waves.length]; item.mesh.position.set(x, .06, z); item.mesh.material.color.set(color); item.t = .5; item.size = size; item.mesh.visible = true; }

  let jolt = 0, cheer = 0, view = { x: 0, y: 24, z: 34, tx: 0, ty: 0, tz: 0, fov: 36 }, cut = -1, clock = 0, slowFrames = 0, ratio = Math.min(1.75, window.devicePixelRatio || 1), width = 1, height = 1, heroAt = -1, heroFor = 0;
  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    width = Math.max(1, box.width); height = Math.max(1, box.height);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas.parentElement);
  resize();

  // What just happened, for the eye.
  function react(type, by, value, g) {
    const { x, y, z } = g.ball, m = g.men[by];
    if (type === "blast" || type === "shot" || type === "volley") { men[by].kick = 1; star(x, y + .3, z, type === "shot" ? 1 : 1.7); burst(x, y, z, type === "shot" ? 8 : 22, 6); if (type !== "shot") { jolt = Math.max(jolt, .35); wave(x, z, 5); } } else if (type === "kick" || type === "lob") { if (m) men[by].kick = 1; } else if (type === "knock" && m) { star(m.x, 1.2, m.z, 1.2); burst(m.x, 1, m.z, 14, 6); jolt = Math.max(jolt, .22); } else if (type === "save" && m) { star(x, y, z, 1.6); burst(x, y, z, 16, 6); jolt = Math.max(jolt, .25); } else if (type === "post") { star(x, y, z, 2.2); burst(x, y, z, 26, 8); jolt = Math.max(jolt, .5); goals[x < 0 ? 0 : 1].shake = 1; } else if (type === "press") { jolt = 1.1; burst(g.press.x, .4, g.press.z, 60, 13); wave(g.press.x, g.press.z, 13, RED); wave(g.press.x, g.press.z, 8); } else if (type === "crate") { burst(g.crate.x, 1, g.crate.z, 30, 7, ["#fff", RED, "#ffb300"]); wave(g.crate.x, g.crate.z, 4); } else if (type === "goal" || type === "scored") { jolt = 1; cheer = 4; goals[x < 0 ? 0 : 1].shake = 2.4; wave(x, z, 24, RED); wave(x, z, 15); for (let i = 0; i < 4; i += 1) burst(x, 1 + i, z, 45, 9 + i * 3); heroAt = by; heroFor = type === "goal" ? 3.6 : 1.2; } else if (type === "card" || type === "wiki") { jolt = Math.max(jolt, .4); burst(x, 1, z, 24, 9, ["#ff2bd6", "#00e5ff", "#ffb300", "#fff"]); } else if (type === "slide" && m) burst(m.x, .1, m.z, 6, 3, ["#4a4844", "#8d8980"]);
  }

  function lens(g, seat, seconds) {
    const kind = KINDS[g.set.kind], portrait = camera.aspect < 1, ballX = g.ball.x, ballZ = g.ball.z;
    let shot = 0, to;
    const penalty = kind === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot || (g.phase === PHASE.stop && g.so.on && g.so.n > 0 && g.left < 24));
    heroFor -= seconds;
    if (heroFor > 0 && heroAt >= 0 && !calm && !g.so.on) {
      const m = men[heroAt], q = clock * .7; shot = 2;
      to = { x: m.x + Math.cos(q) * 6, y: 2.6, z: m.z + Math.abs(Math.sin(q)) * 5 + 3, tx: m.x, ty: 1.5, tz: m.z, fov: 42 };
    } else if (penalty) {
      const d = g.set.dir, back = portrait ? 13 : 7.6; shot = 1;
      to = { x: g.set.x - d * back, y: portrait ? 5 : 3.1, z: 1.7, tx: d * PITCH.x, ty: portrait ? .6 : 1.3, tz: 0, fov: portrait ? 52 : 40 };
    } else {
      // Close enough to see the men, far enough to see a pass coming.
      const own = men[g.pick[seat]], lead = clamp(g.ball.vx * .28, -4, 4), x = clamp(mix(ballX + lead, own?.x ?? ballX, .18), portrait ? -40 : -31, portrait ? 40 : 31), z = clamp(ballZ, -20, 20), size = portrait ? 1.16 : 1;
      to = { x, y: 14.5 * size, z: z * .66 + 27 * size, tx: x, ty: .4, tz: z * .66 - 2.6, fov: portrait ? 44 : 33 };
    }
    const part = shot !== cut ? 1 : 1 - Math.exp(-seconds * (shot === 2 ? 5 : 4.2));
    cut = shot;
    for (const key in to) view[key] = mix(view[key], to[key], part);
    jolt *= Math.exp(-seconds * 5);
    const wild = calm ? 0 : jolt, tripping = !calm && (hexed(g, "trip", seat < 4 ? 1 : 2) || hexed(g, "maan", seat < 4 ? 1 : 2) && Math.sin(clock) > 2);
    camera.position.set(view.x + Math.sin(clock * 71) * wild * .5, view.y + Math.sin(clock * 83) * wild * .5, view.z + Math.cos(clock * 67) * wild * .3);
    camera.fov = view.fov + (tripping ? Math.sin(clock * 2.1) * 6 : 0);
    camera.up.set(tripping ? Math.sin(clock * 1.3) * .22 : 0, 1, 0);
    camera.lookAt(view.tx, view.ty, view.tz);
    camera.updateProjectionMatrix();
  }

  // people: per seat { name, face, outfit } or null; gem(i): is this man GEM?
  function draw({ game: g, drift, seat }, seconds, people, gem) {
    clock += seconds;
    const at = (from, i) => { const d = drift[i]; return d ? [from.x + d[0], Math.max(0, from.y + d[1]), from.z + d[2]] : [from.x, from.y, from.z]; };
    const shirts = hexed(g, "shirts", 1) || hexed(g, "shirts", 2), steered = Array(MEN).fill(-1);
    g.pick.forEach((i, s) => { if (g.people[s] && i >= 0) steered[i] = s; });
    g.men.forEach((m, i) => {
      const item = men[i], { figure } = item, [x, y, z] = at(m, i + 1);
      figure.root.visible = item.shadow.visible = !!m.on;
      if (!m.on) return;
      const moved = seconds > 0 ? Math.min(12, Math.hypot(x - item.x, z - item.z) / seconds) : 0;
      item.x = x; item.z = z;
      figure.root.position.set(x, y, z);
      figure.root.rotation.y = -m.a;
      item.shadow.position.set(x, .025, z); item.shadow.scale.setScalar(.55 / (1 + y * .3));
      item.kick = Math.max(0, item.kick - seconds * 5);
      const keeper = isKeeper(i), scorer = g.phase === PHASE.goal && teamOf(i) === g.set.team && !keeper;
      figure.pose({ speed: item.speed = mix(item.speed || 0, moved, .3), seconds, time: clock + i, slide: keeper ? 0 : m.slide, down: keeper && m.down ? 0 : m.down, air: y, hold: m.hold / HOLD, kick: item.kick, dive: keeper && (m.slide || m.down) ? (Math.sign(m.vz) || item.side || 1) * (Math.cos(m.a) >= 0 ? 1 : -1) : 0, joy: scorer ? 1 : 0 });
      if (keeper && m.slide) item.side = Math.sign(m.vz);
      if (shirts !== item.swapped) { item.swapped = shirts; const kit = KITS[shirts ? 1 : teamOf(i)]; if (!keeper) figure.team(kit.shirt, kit.shorts, kit.ink); item.sign = ""; }
      // A person's own little man: their face and clothes move along with the ball.
      const s = steered[i], person = s >= 0 ? people[s] : null, sign = person ? `${s}${person.face}${JSON.stringify(person.outfit)}` : gem(i) ? "gem" : "bot";
      if (sign !== item.sign) { item.sign = sign; figure.dress(person ? (shirts ? { ...person.outfit, shirt: undefined } : person.outfit) : gem(i) ? { hoofd: "folie" } : null); figure.face(person ? person.face : gem(i) ? "./assets/art/gem.svg?v=editie-8" : null); }
    });
    seats.forEach((item, s) => {
      const i = g.people[s] ? g.pick[s] : -1, m = i >= 0 && g.men[i].on ? men[i] : null, person = people[s];
      item.ring.visible = !!m;
      if (person && item.name !== person.name) { item.sprite?.removeFromParent(); item.sprite?.material.map.dispose(); item.name = person.name; item.sprite = label(person.name.slice(0, 16), s < 4 ? "#fff" : INK, s < 4 ? RED : "#fff"); scene.add(item.sprite); }
      if (item.sprite) item.sprite.visible = !!m && s !== seat;
      if (!m) return;
      item.ring.position.set(m.x, .05, m.z); item.ring.scale.setScalar(s === seat ? 1.25 + Math.sin(clock * 6) * .08 : 1);
      item.sprite?.position.set(m.x, 3.1, m.z);
    });
    // Your own man: an arrow, and how hard you are about to kick.
    const mine = g.people[seat] ? men[g.pick[seat]] : null, body = g.men[g.pick[seat]];
    arrow.visible = !!mine && !!body?.on && !cut;
    aim.visible = !!mine && KINDS[g.set.kind] === "penalty" && g.phase === PHASE.set && g.set.by === g.pick[seat];
    if (aim.visible) { const part = body.hold / HOLD, side = ((g.held[seat] >> 5 & 31) - 15) / 15, high = .24 + part * part * 2.05; aim.position.set(g.set.dir * PITCH.x, high, side * (PITCH.goal - .42)); aim.material.color.set(high > PITCH.bar - .25 ? RED : "#ffe14d"); aim.scale.setScalar(1 + Math.sin(clock * 9) * .12); }
    if (mine) { arrow.position.set(mine.x, 2.95 + Math.sin(clock * 7) * .12, mine.z); arrow.rotation.y = clock * 2; }
    bar.visible = !!body?.hold && !!mine && cut !== 2;
    if (bar.visible) { const part = body.hold / HOLD; bar.position.set(mine.x, cut === 1 ? 2.75 : 3.6, mine.z); bar.quaternion.copy(camera.quaternion); barFill.scale.x = Math.max(.02, part); barFill.position.x = -.9 * (1 - part); barFill.material.color.set(part > .85 ? "#ffe14d" : RED); }
    pointer.visible = !!body && taking(g, g.pick[seat]) && KINDS[g.set.kind] !== "penalty";
    if (pointer.visible) { pointer.position.set(mine.x + Math.cos(body.a) * 2.6, .5, mine.z + Math.sin(body.a) * 2.6); pointer.rotation.set(Math.PI / 2, 0, -body.a - Math.PI / 2, "YXZ"); pointer.rotation.set(0, -body.a, -Math.PI / 2); }

    const [bx, by, bz] = at(g.ball, 0), r = g.ball.r * (g.ball.r < .4 ? 1.35 : 1);
    ball.position.set(bx, Math.max(r, by), bz); ball.scale.setScalar(r); halo.position.copy(ball.position); halo.scale.setScalar(r + .05);
    if (seconds) { const spin = Math.hypot(g.ball.vx, g.ball.vz) / g.ball.r * seconds; if (spin > .001) ball.rotateOnWorldAxis(new THREE.Vector3(g.ball.vz, 0, -g.ball.vx).normalize(), Math.min(1.2, spin)); }
    ballShadow.position.set(bx, .03, bz); ballShadow.scale.setScalar(r * 1.2 / (1 + by * .12));
    const speed = Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz), colors = people[g.pick.indexOf(g.last)]?.trail || ["#fff", RED];
    past.unshift([bx, Math.max(r, by), bz, speed > 13 ? Math.min(1, (speed - 13) / 12) : 0]); past.length = Math.min(past.length, TRAIL);
    for (let i = 0; i < TRAIL; i += 1) {
      const spot = past[Math.min(i, past.length - 1)], wide = r * .85 * spot[3] * (1 - i / TRAIL); tint.set(colors[Math.floor(i / 4) % colors.length]);
      trailAt.set([spot[0], spot[1] + wide, spot[2], spot[0], spot[1] - wide, spot[2]], i * 6); trailColor.set([tint.r, tint.g, tint.b, tint.r, tint.g, tint.b], i * 6);
    }
    trailGeometry.attributes.position.needsUpdate = trailGeometry.attributes.color.needsUpdate = true;

    for (const goal of goals) {
      const team = dirOf(g, 1) === goal.end ? 2 : 1;
      goal.wide = mix(goal.wide, mouth(g, g.so.on ? 3 - g.set.team : team), Math.min(1, seconds * 9)); goal.shake = Math.max(0, goal.shake - seconds * 2.2);
      goal.posts[0].position.z = -goal.wide; goal.posts[1].position.z = goal.wide; goal.bar.scale.y = goal.wide * 2; goal.net.scale.z = goal.wide;
      goal.net.position.x = goal.end * Math.sin(clock * 40) * goal.shake * .16; goal.net.scale.x = 1 + goal.shake * .12;
    }
    crate.visible = crateShadow.visible = !!g.crate.on;
    if (g.crate.on) { crate.position.set(g.crate.x, g.crate.y, g.crate.z); crate.rotation.y = clock * 1.6; chute.visible = g.crate.y > 1.2; crateShadow.position.set(g.crate.x, .03, g.crate.z); }
    slab.visible = target.visible = g.press.left > 0;
    if (slab.visible) { slab.position.set(g.press.x, 2.9 + (g.press.left > 12 ? 26 : g.press.left * 2.1), g.press.z); target.position.set(g.press.x, .05, g.press.z); target.material.opacity = g.press.left % 10 < 5 ? .95 : .4; }
    const own = seat < 4 ? 1 : 2, ice = hexed(g, "glad", 1) || hexed(g, "glad", 2);
    sheen.material.opacity = mix(sheen.material.opacity, ice ? .3 + Math.sin(clock * 3) * .06 : 0, Math.min(1, seconds * 5)); sheen.visible = sheen.material.opacity > .01;

    live.forEach((bit, i) => {
      if (bit.t > 0) { bit.t -= seconds; bit.vy -= 22 * seconds; bit.x += bit.vx * seconds; bit.y = Math.max(.05, bit.y + bit.vy * seconds); bit.z += bit.vz * seconds; matrix.position.set(bit.x, bit.y, bit.z); matrix.rotation.set(bit.r + bit.t * 9, bit.r, bit.t * 7); matrix.scale.setScalar(bit.t > 0 ? bit.s * Math.min(1, bit.t * 3) : 0); } else matrix.scale.setScalar(0);
      matrix.updateMatrix(); bits.setMatrixAt(i, matrix.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
    for (const item of stars) if (item.t > 0) { item.t -= seconds; const part = 1 - Math.max(0, item.t) / .26; item.group.scale.setScalar(item.size * (part < .3 ? part * 4.6 : 1.4)); item.group.quaternion.copy(camera.quaternion); item.group.visible = item.t > 0; }
    for (const item of waves) if (item.t > 0) { item.t -= seconds; const part = 1 - Math.max(0, item.t) / .5; item.mesh.scale.setScalar(.3 + item.size * Math.sqrt(part)); item.mesh.material.opacity = 1 - part; item.mesh.visible = item.t > 0; }
    cheer = Math.max(0, cheer - seconds);
    stands.forEach((mesh, i) => { mesh.position.y = 6.5 + (calm ? 0 : Math.abs(Math.sin(clock * (cheer ? 11 : 2) + i * 2)) * (cheer ? .7 : .1)); });
    if (!calm) beams.rotation.z += seconds * (cheer ? .5 : .04);
    // The moon cards make the world look like it; the trip turns it inside out.
    scene.fog.color.set(hexed(g, "trip", own) ? "#3b0a4a" : "#0b0b0c");

    lens(g, seat, seconds);
    renderer.render(scene, camera);
    // A slow computer gets fewer pixels instead of fewer frames.
    if (!document.hidden && seconds > .03) slowFrames += 1; else slowFrames = Math.max(0, slowFrames - .5);
    if (slowFrames > 40 && ratio > .7) { ratio = Math.max(.7, ratio * .8); slowFrames = 0; resize(); }
  }
  // Where a point of the field is on the screen, from 0 to 1.
  function place(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, seen: v.z < 1 }; }

  return {
    draw, react, resize, place, shot: () => cut,
    free() { watcher.disconnect(); tailor.free(); scene.traverse(node => { node.geometry?.dispose?.(); const list = node.material ? [node.material].flat() : []; list.forEach(item => { item.map?.dispose?.(); item.dispose(); }); }); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
}
