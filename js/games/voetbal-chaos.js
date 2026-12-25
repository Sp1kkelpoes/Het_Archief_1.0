// Everything that has no business being on a football pitch: the pick-up of the cartel, cranes and
// a data centre, drones, bees, a bomb or two, and the pub where one stand used to be. Only draws;
// what happens is decided in the engine. Nothing is made before the first time it is needed.
import { PITCH, MEN, SIREN, BUILT, AWAY, craneAt, droneAt, barAt, robot } from "./voetbal-engine.js?v=editie-23";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value)), some = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export function createChaos({ THREE, scene, add, flat, matte, tailor, bodies, arsenal, glow, small, calm, stands, fans, south, sky, hemi, renderer, burst, flame, shine, gush, smear }) {
  const made = {}, once = (name, make) => made[name] ||= (() => { const node = make(); scene.add(node); return node; })(), hide = name => { if (made[name]) made[name].visible = false; };
  const place = new THREE.Object3D(), ink = new THREE.Color(), words = (w, h, back, front, text, size, sub = "") => tailor.canvasTexture(w, h, c => { c.fillStyle = back; c.fillRect(0, 0, w, h); c.fillStyle = front; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `400 ${size}px Anton, Impact, sans-serif`; c.fillText(text, w / 2, h * (sub ? .4 : .54), w - 40); if (sub) { c.font = `400 ${Math.round(size * .42)}px Anton, Impact, sans-serif`; c.fillText(sub, w / 2, h * .8, w - 60); } });
  const swarm = (geometry, material, count) => { const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.frustumCulled = false; return mesh; };
  const put = (mesh, i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { place.position.set(x, y, z); place.rotation.set(rx, ry, rz); place.scale.set(sx, sy, sz); place.updateMatrix(); mesh.setMatrixAt(i, place.matrix); };
  const halo = (color, size, opacity = .8) => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, fog: false, transparent: true, depthWrite: false, opacity, blending: THREE.AdditiveBlending })); sprite.scale.setScalar(size); return sprite; };
  let clock = 0;

  /* One stand had to go: the pub -------------------------------------------------------------- */
  { const pub = new THREE.Group(); pub.position.set(59.5, 0, 0); scene.add(pub);
    const brick = tailor.canvasTexture(512, 256, (c, w, h) => { c.fillStyle = "#6d2f25"; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y += 1) for (let x = -1; x < 16; x += 1) { c.fillStyle = `hsl(${8 + some(x + y * 17) * 8}, 46%, ${24 + some(x * 3 + y) * 10}%)`; c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }); brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(5, 2);
    const dark = matte("#15171c"), lit = flat("#ffc963"), wood = matte("#3c2415");
    add(new THREE.BoxGeometry(10, 8, 34), matte("#fff", { map: brick }), 6, 4, 0, pub); const roof = add(new THREE.CylinderGeometry(4.2, 7.4, 35, 4, 1), matte("#23262e"), 6, 10.2, 0, pub); roof.rotation.set(Math.PI / 2, Math.PI / 4, 0); roof.scale.set(1, 1, .62);
    add(new THREE.BoxGeometry(.2, 3.4, 4.6), flat("#070604"), .92, 1.7, 0, pub); for (const z of [-2.5, 2.5]) { const door = add(new THREE.BoxGeometry(.16, 3.4, 2.1), wood, -.1, 1.7, z * 1.12, pub); door.rotation.y = z > 0 ? 1.1 : -1.1; }
    for (const z of [-13.4, -9.4, -5.6, 5.6, 9.4, 13.4]) { add(new THREE.BoxGeometry(.16, 2.1, 2.5), lit, .94, 2.3, z, pub); add(new THREE.BoxGeometry(.2, .12, 2.6), dark, .9, 2.3, z, pub); add(new THREE.BoxGeometry(.2, 2.2, .12), dark, .9, 2.3, z, pub); }
    const sign = add(new THREE.PlaneGeometry(17, 2.5), flat("#fff", { map: words(1024, 150, "#0b0b0d", "#ffcf4a", "KROEG DE DERDE HELFT", 104) }), .85, 6, 0, pub); sign.rotation.y = -Math.PI / 2;
    for (const z of [-24, 24]) { add(new THREE.BoxGeometry(.3, 3.4, 13), dark, .6, 1.7, z, pub); const slogan = add(new THREE.PlaneGeometry(12.4, 2.4), flat("#fff", { map: words(768, 150, "#c8102e", "#fff", z < 0 ? "HALVE LITERS, HELE GEKKEN" : "GEEN VOORZITTER, WEL BITTERBALLEN", 74) }), .42, 1.8, z, pub); slogan.rotation.y = -Math.PI / 2; }
    for (const z of [-19, 19]) { add(new THREE.CylinderGeometry(.05, .05, 2.6, 6), dark, -.6, 1.3, z * .82, pub); add(new THREE.ConeGeometry(1.7, .7, 8), matte(z < 0 ? "#c8102e" : "#f4f4f1"), -.6, 2.8, z * .82, pub); }
    made.pub = pub; stands.push(pub); }

  /* The pick-up ------------------------------------------------------------------------------- */
  const truckOf = () => { const car = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: "#0c0d10", roughness: .3, metalness: .5, envMap: arsenal.envMap, envMapIntensity: .8 }), dark = matte("#101216"), steel = matte("#8a919c"), glass = new THREE.MeshStandardMaterial({ color: "#05070a", roughness: .05, metalness: .7, envMap: arsenal.envMap });
    const side = new THREE.Shape(); [[-2.7, .55], [2.6, .55], [2.72, 1.05], [2.5, 1.28], [1.2, 1.36], [.55, 2.05], [-.75, 2.08], [-.95, 1.3], [-2.75, 1.3]].forEach(([x, y], i) => side[i ? "lineTo" : "moveTo"](x, y));
    const shell = new THREE.ExtrudeGeometry(side, { depth: 1.9, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); shell.translate(0, 0, -.95); add(shell, paint, 0, 0, 0, car).castShadow = true;
    for (const z of [-1.01, 1.01]) { add(new THREE.BoxGeometry(1.35, .5, .02), glass, -.05, 1.7, z, car); } const pane = add(new THREE.BoxGeometry(.04, .8, 1.7), glass, .98, 1.7, 0, car); pane.rotation.z = .72;
    add(new THREE.BoxGeometry(1.7, .1, 1.6), dark, -1.85, 1.31, 0, car); add(new THREE.BoxGeometry(.2, .3, 2.1), steel, 2.8, .7, 0, car); const rack = add(new THREE.CylinderGeometry(.04, .04, 1.8, 7), steel, -.95, 2.25, 0, car); rack.rotation.x = Math.PI / 2;
    car.userData.lamps = [-.6, 0, .6].map(z => { const lamp = halo("#fff2c4", 1.1); lamp.position.set(-.85, 2.35, z); car.add(lamp); return lamp; }); for (const z of [-.7, .7]) { const lamp = halo("#ffe9b0", 1.7); lamp.position.set(2.85, 1.02, z); car.add(lamp); }
    // Two of them in the back, with a bag over the head. They never say anything.
    for (const z of [-.5, .5]) { add(new THREE.CapsuleGeometry(.23, .55, 4, 10), dark, -1.5, 1.85, z, car); add(new THREE.SphereGeometry(.17, 12, 10), matte("#c9b48a"), -1.5, 2.45, z, car); for (const q of [-.06, .06]) add(new THREE.SphereGeometry(.028, 6, 6), flat("#000"), -1.35, 2.48, z + q, car); }
    const prey = new THREE.Group(); add(new THREE.CapsuleGeometry(.24, 1.1, 4, 10), matte("#7a6a48"), 0, 0, 0, prey).rotation.x = Math.PI / 2; prey.position.set(-2.2, 1.55, 0); car.add(prey); car.userData.prey = prey;
    car.userData.wheels = [[-1.75, -.95], [-1.75, .95], [1.75, -.95], [1.75, .95]].map(([x, z]) => { const wheel = new THREE.Group(); wheel.position.set(x, .44, z); car.add(wheel); add(new THREE.CylinderGeometry(.44, .44, .3, 18), dark, 0, 0, 0, wheel).rotation.x = Math.PI / 2; for (let i = 0; i < 3; i += 1) add(new THREE.BoxGeometry(.5, .08, .32), steel, 0, 0, 0, wheel).rotation.z = i * 1.047; return wheel; });
    const text = words(512, 96, "#0c0d10", "#d8a512", "HET KARTEL", 74); for (const z of [-1.02, 1.02]) { const plate = add(new THREE.PlaneGeometry(1.6, .3), flat("#fff", { map: text }), -1.9, 1, z, car); if (z < 0) plate.rotation.y = Math.PI; }
    return car; };
  function truckAt(g, seconds) {
    if (!(g.cartel > 0) || g.cartel >= AWAY && g.cartel < 1500) { hide("truck"); return; }
    const car = once("truck", truckOf), x = g.kx / 100, z = g.kz / 100, v = g.kv / 100, a = -g.ka / 100, turn = Math.atan2(Math.sin(a - car.rotation.y), Math.cos(a - car.rotation.y));
    car.position.set(x, Math.abs(Math.sin(clock * 23)) * Math.min(.03, v * .002), z); car.rotation.y += car.visible ? turn * Math.min(1, seconds * 14) : turn; car.rotation.x = clamp(turn * 3, -.12, .12); car.visible = true; car.userData.wheels.forEach(wheel => { wheel.rotation.z -= v * seconds / .44; });
    car.userData.prey.visible = g.cartel >= 600 && g.cartel < AWAY || g.cartel >= 1500 && g.cartel < 2000 && g.prize > 0; car.userData.prey.rotation.y = Math.sin(clock * 17) * .25;
    if (!calm && v > 3 && Math.random() < seconds * 40) burst(x - Math.cos(g.ka / 100) * 2.2, .1, z - Math.sin(g.ka / 100) * 2.2, 3, 2.6, ["#3d8f3f", "#2a6a2e", "#6b5a34"], 13, .6);
  }

  /* Cranes, and what they build ----------------------------------------------------------------- */
  const craneOf = n => { const at = craneAt(n), sx = Math.sign(at.x), sz = Math.sign(at.z), node = new THREE.Group(), paint = matte("#f2b705"), dark = matte("#1c1f26"), foot = { x: sx * 54, z: sz * 35.6 }, far = Math.hypot(foot.x - at.x, foot.z - at.z), way = Math.atan2(foot.z - at.z, foot.x - at.x);
    for (const [a, b] of [[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]]) add(new THREE.BoxGeometry(.18, 27, .18), paint, foot.x + a, 13.5, foot.z + b, node); for (let i = 0; i < 13; i += 1) for (const s of [-1, 1]) { const rung = add(new THREE.BoxGeometry(2.5, .1, .1), paint, foot.x, 1 + i * 2, foot.z + s * .8, node); rung.rotation.z = i % 2 ? .75 : -.75; const rung2 = add(new THREE.BoxGeometry(.1, .1, 2.5), paint, foot.x + s * .8, 1 + i * 2, foot.z, node); rung2.rotation.x = i % 2 ? .75 : -.75; }
    const jib = new THREE.Group(); jib.position.set(foot.x, 26, foot.z); jib.rotation.y = -way + Math.PI; node.add(jib); add(new THREE.BoxGeometry(far + 9, .3, .3), paint, far / 2 - 1, 0, -.6, jib); add(new THREE.BoxGeometry(far + 9, .3, .3), paint, far / 2 - 1, 0, .6, jib); add(new THREE.BoxGeometry(far + 6, .2, .2), paint, far / 2, 1.4, 0, jib); add(new THREE.BoxGeometry(2.4, 2.2, 2.2), dark, -4.4, -.8, 0, jib);
    // The cabin hangs far too low. Somebody saved money on the cable.
    add(new THREE.CylinderGeometry(.05, .05, 26 - at.y - 1.3, 6), dark, at.x, (26 + at.y + 1.3) / 2, at.z, node); const cabin = new THREE.Group(); cabin.position.set(at.x, at.y, at.z); node.add(cabin); node.userData.cabin = cabin;
    add(new THREE.BoxGeometry(2.9, .25, 2.9), paint, 0, -1.3, 0, cabin); add(new THREE.BoxGeometry(2.9, .3, 2.9), paint, 0, 1.3, 0, cabin); for (const a of [-1.35, 1.35]) for (const b of [-1.35, 1.35]) add(new THREE.BoxGeometry(.18, 2.4, .18), paint, a, 0, b, cabin); add(new THREE.BoxGeometry(2.6, 2.3, 2.6), new THREE.MeshBasicMaterial({ color: "#9fd4ff", transparent: true, opacity: .2, depthWrite: false }), 0, 0, 0, cabin);
    const man = new THREE.Group(); add(new THREE.CapsuleGeometry(.36, .7, 4, 10), matte("#ff7a1a"), 0, -.2, 0, man); add(new THREE.SphereGeometry(.28, 14, 10), matte("#d9a07a"), 0, .62, 0, man); add(new THREE.SphereGeometry(.31, 14, 8, 0, 7, 0, 1.4), matte("#ffe14d"), 0, .68, 0, man); cabin.add(man); node.userData.man = man;
    const mark = add(new THREE.TorusGeometry(2.5, .14, 8, 36), flat("#ff2136", { fog: false, transparent: true, opacity: .9 }), 0, 0, 0, cabin); node.userData.mark = mark;
    const load = new THREE.Group(); load.position.set(at.x + (foot.x - at.x) * .45, 0, at.z + (foot.z - at.z) * .45); add(new THREE.BoxGeometry(1.2, 3.4, 1.6), matte("#14171f"), 0, 0, 0, load); for (let i = 0; i < 6; i += 1) add(new THREE.BoxGeometry(1.24, .08, 1.3), flat(i % 2 ? "#37e08a" : "#3ab8ff"), 0, -1.2 + i * .45, 0, load); add(new THREE.CylinderGeometry(.03, .03, 24, 5), dark, 0, 13.6, 0, load); node.add(load); node.userData.load = load; return node; };
  let worker = null, told = 0;
  function cranesAt(g, seconds, camera) {
    const t = g.crane % 1000, hit = g.crane ? Math.floor(g.crane / 1000) : -1, on = (g.data > 0 && g.data < BUILT) || t > 0 && t < 400;
    for (let n = 0; n < 4; n += 1) {
      const name = `crane${n}`; if (!on) { hide(name); continue; } const node = once(name, () => craneOf(n)), { cabin, man, mark, load } = node.userData, sink = Math.max(0, 1 - g.data / 200) * 30 + Math.max(0, (t - 260) / 140) * 34; node.visible = true; node.position.y = -sink;
      man.visible = hit !== n; man.rotation.y = clock * .4 + n; cabin.rotation.set(Math.sin(clock * 1.1 + n) * .03 + (hit === n ? Math.sin(t * .3) * Math.exp(-t / 60) * .5 : 0), 0, Math.cos(clock * .9 + n) * .03); mark.visible = !t; mark.lookAt(camera.position); mark.scale.setScalar(1 + Math.sin(clock * 6) * .07); load.position.y = 6 + Math.sin(clock * .5 + n * 2) * 4;
    }
    if (!t || t >= 400) { if (worker) worker.root.visible = false; told = 0; return; }
    if (!worker) { worker = bodies.figure({ kit: { shirt: { pattern: "plain", colors: ["#ff7a1a", "#ff7a1a"] }, shorts: "#27374f", socks: "#222", ink: "#111", trim: "#ffe14d", sleeve: "#ff7a1a" }, number: "", kind: 7, keeper: false }); scene.add(worker.root); }
    const at = craneAt(hit), s = t / 60, y = at.y - 1 - 4.9 * s * s, x = at.x - Math.sign(at.x) * Math.min(s, 1.35) * 1.4; worker.root.visible = true; if (t < 4) { worker.cut(0); worker.wash(); }
    worker.root.position.set(x, 0, at.z); worker.pose({ limp: true, floppy: 2, jelly: 1, seconds, time: clock, down: 90, pins: y > .3 ? [[0, 0, y / 1.2 + .3, 0, .8]] : null, push: { x: 0, y: 0, z: 0 } });
    if (y <= .3 && !told) { told = 1; worker.soak(2); gush(x, .4, at.z, 90, 5.5, 0, .9, 0, 1); smear(x, at.z, 1.1); burst(x, .1, at.z, 30, 5, ["#3d8f3f", "#6b5a34"]); }
  }
  const rackCount = () => Math.floor(108 / 2.1) * 2 + Math.floor(70 / 2.1) * 2;
  const centreOf = () => { const node = new THREE.Group(), face = tailor.canvasTexture(128, 256, (c, w, h) => { c.fillStyle = "#0b0d13"; c.fillRect(0, 0, w, h); for (let y = 0; y < 20; y += 1) { c.fillStyle = "#171b25"; c.fillRect(6, 6 + y * 12.4, w - 12, 10); for (let x = 0; x < 9; x += 1) { c.fillStyle = ["#37e08a", "#3ab8ff", "#d97757", "#12151d", "#12151d"][Math.floor(some(x + y * 9) * 5)]; c.fillRect(12 + x * 11, 9 + y * 12.4, 5, 4); } } });
    const racks = swarm(new THREE.BoxGeometry(1.9, 4.6, 1.5), flat("#fff", { map: face }), rackCount()); node.add(racks); node.userData.racks = racks;
    const tiles = tailor.canvasTexture(256, 256, (c, w) => { c.fillStyle = "#11151f"; c.fillRect(0, 0, w, w); c.strokeStyle = "#2d86b8"; c.lineWidth = 5; c.strokeRect(0, 0, w, w); c.strokeStyle = "#1b2a3d"; c.lineWidth = 2; for (let i = 1; i < 4; i += 1) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, w); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } }); tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(26, 18);
    const floor = add(new THREE.PlaneGeometry(114, 76), matte("#fff", { map: tiles, transparent: true, opacity: 0, depthWrite: false }), 0, .008, 0, node); floor.rotation.x = -Math.PI / 2; floor.renderOrder = 0; floor.receiveShadow = true; node.userData.floor = floor;
    const lines = []; const box = (x, z, w, d) => lines.push(x, 0, z, x + w, 0, z, x + w, 0, z, x + w, 0, z + d, x + w, 0, z + d, x, 0, z + d, x, 0, z + d, x, 0, z); box(-PITCH.x, -PITCH.z, 100, 64); for (const s of [-1, 1]) box(s < 0 ? -PITCH.x : PITCH.x - PITCH.box, -PITCH.boxZ, PITCH.box, PITCH.boxZ * 2); lines.push(0, 0, -PITCH.z, 0, 0, PITCH.z); for (let i = 0; i < 40; i += 1) for (const q of [i, i + 1]) lines.push(Math.cos(q * .15708) * PITCH.ring, 0, Math.sin(q * .15708) * PITCH.ring);
    const chalk = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: "#7fe0ff" })); chalk.position.y = .03; node.add(chalk); node.userData.chalk = chalk;
    const ceiling = tailor.canvasTexture(512, 512, (c, w) => { c.fillStyle = "#0d1018"; c.fillRect(0, 0, w, w); for (let i = 0; i < 8; i += 1) { c.fillStyle = "#e9f6ff"; c.fillRect(20, i * 64 + 26, w - 40, 7); c.fillStyle = "#1c2433"; c.fillRect(0, i * 64 + 56, w, 5); } }), wall = matte("#1a2130", { side: THREE.BackSide }), hall = add(new THREE.BoxGeometry(122, 19, 84), [wall, wall, flat("#fff", { map: ceiling, side: THREE.BackSide }), flat("#000", { visible: false }), wall, wall], 0, 9.4, 0, node); node.userData.hall = hall;
    const name = add(new THREE.PlaneGeometry(44, 5.6), flat("#fff", { map: words(1536, 196, "#d97757", "#fdf6ee", "ANTROPISCH DATACENTER", 110, "STILTE A.U.B. HIER WORDT NAGEDACHT") }), 0, 10.4, -41.7, node); node.userData.name = name; return node; };
  function centreAt(g, seconds, tv) {
    if (!(g.data > 0)) { hide("centre"); return 0; }
    const node = once("centre", centreOf), { racks, floor, chalk, hall, name } = node.userData, part = clamp(g.data / BUILT, 0, 1), done = g.data >= BUILT, away = g.crane ? g.crane % 1000 / 400 : 0; node.visible = true;
    floor.material.opacity = done ? 1 : 0; floor.visible = chalk.visible = hall.visible = name.visible = done;
    if (!done || node.userData.stood !== (tv ? 2 : 1)) { node.userData.stood = done ? (tv ? 2 : 1) : 0; let i = 0; const all = rackCount(), rack = (x, z, turn, off) => { const born = .08 + i / all * .86, fall = clamp((part - born) * 22, 0, 1), y = 2.3 + (1 - fall * fall) * 26 + away * away * 40; put(racks, i, x, y, z, 0, turn, 0, off || fall <= 0 ? 0 : 1); i += 1; }; for (const s of [-1, 1]) for (let k = 0; k < Math.floor(108 / 2.1); k += 1) rack(-53 + k * 2.1, s * 38.6, s > 0 ? Math.PI : 0, tv && s > 0); for (const s of [-1, 1]) for (let k = 0; k < Math.floor(70 / 2.1); k += 1) rack(s * 57.6, -34 + k * 2.1, s > 0 ? -Math.PI / 2 : Math.PI / 2); racks.instanceMatrix.needsUpdate = true; }
    if (done) racks.material.color.setScalar(.85 + Math.sin(clock * 7) * .07 + (Math.random() < .04 ? .25 : 0)); return done ? 1 : 0;
  }
  /* Robots: seven parts each, all of them drawn in seven goes --------------------------------------- */
  const PARTS = [["box", .52, .62, .34], ["box", .36, .3, .34], ["eyes", .04, .07, .24], ["limb", .13, .58, .13], ["limb", .13, .58, .13], ["limb", .16, .78, .18], ["limb", .16, .78, .18]];
  function robotsAt(g, men, kits, seconds) {
    if (g.data < BUILT) { hide("robots"); return; }
    const node = once("robots", () => { const all = new THREE.Group(); all.userData.parts = PARTS.map(([kind, x, y, z]) => { const geometry = new THREE.BoxGeometry(x, y, z); if (kind === "limb") geometry.translate(0, -y / 2, 0); const mesh = swarm(geometry, kind === "eyes" ? flat("#fff", { fog: false }) : new THREE.MeshStandardMaterial({ color: "#fff", metalness: .55, roughness: .35, envMap: arsenal.envMap, envMapIntensity: .8 }), MEN); mesh.castShadow = kind !== "eyes"; all.add(mesh); return mesh; }); return all; }); node.visible = true; const { parts } = node.userData;
    g.men.forEach((m, i) => {
      const item = men[i], on = m.on && !m.gone && robot(g, i); if (on) { item.figure.root.visible = false; if (item.tag) item.tag.visible = item.tag.visible && m.hp > 0; }
      if (!on) { parts.forEach(mesh => put(mesh, i, 0, -50, 0, 0, 0, 0, 0)); return; }
      const v = Math.hypot(m.vx, m.vz); item.walk = (item.walk || 0) + v * seconds * 2.3; const swing = Math.sin(item.walk) * Math.min(.95, v / 7), dead = m.hp <= 0, lies = m.down > 0 || dead ? 1 : 0; item.lay = (item.lay || 0) + (lies - (item.lay || 0)) * Math.min(1, seconds * 9);
      const lay = item.lay, kick = item.kick * 1.5, jerk = Math.round(Math.sin(clock * 5 + i) * 3) / 3, base = new THREE.Matrix4(); place.position.set(item.x, Math.max(0, m.y) + .16 * lay, item.z); place.rotation.set(0, -m.a, 0); place.scale.setScalar(1); place.updateMatrix(); base.copy(place.matrix); place.position.set(0, 0, 0); place.rotation.set(0, 0, (m.slide || lay > .02 ? 1 : 0) * (m.slide ? 1.15 : lay * 1.5)); place.updateMatrix(); base.multiply(place.matrix);
      const part = (n, x, y, z, rz = 0, ry = 0) => { place.position.set(x, y, z); place.rotation.set(0, ry, rz); place.scale.setScalar(1.12); place.updateMatrix(); place.matrix.premultiply(base); parts[n].setMatrixAt(i, place.matrix); };
      const lean = -Math.min(.24, v * .025), off = m.cut || 0; part(0, 0, 1.24, 0, lean); part(1, .06 + v * .012, 1.78, 0, dead ? .5 : 0, off & 16 ? 0 : jerk * .3); part(2, .27 + v * .012, 1.8, 0, 0, jerk * .3); part(3, 0, 1.54, -.36, -swing * .9 - (item.punch || 0) * 1.6); part(4, 0, 1.54, .36, swing * .9); part(5, 0, .92, -.15, swing); part(6, 0, .92, .15, -swing + kick);
      [[1, 16], [2, 16], [3, 1], [4, 2], [5, 4], [6, 8]].forEach(([n, bit]) => { if (off & bit) put(parts[n], i, 0, -50, 0, 0, 0, 0, 0); });
      const kit = kits[i > 10 ? 2 : 1]?.shirt.colors || ["#c8102e", "#fff"]; parts.forEach((mesh, n) => mesh.setColorAt(i, ink.set(n === 2 ? (dead ? "#222" : i > 10 ? "#3ab8ff" : "#ff4a3a") : n === 0 ? kit[0] : n > 4 ? "#8d96a5" : "#cfd5de")));
      if (dead && Math.random() < seconds * 3) burst(item.x, .5, item.z, 5, 3, ["#ffe14d", "#7fd4ff", "#fff"], 9, .4);
    }); parts.forEach(mesh => { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; });
  }

  /* Drones, bees, and somebody from above ------------------------------------------------------------ */
  function dronesAt(g, seconds) {
    if (!(g.drones > 0)) { hide("drones"); return; }
    const node = once("drones", () => { const all = new THREE.Group(), body = matte("#1b1e25"), prop = flat("#aeb6c2", { transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false }); for (let n = 0; n < 5; n += 1) { const one = new THREE.Group(); add(new THREE.BoxGeometry(1.1, .3, .7), body, 0, 0, 0, one); add(new THREE.SphereGeometry(.2, 10, 8), matte("#0a0a0c"), .5, -.18, 0, one); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const arm = add(new THREE.BoxGeometry(1.2, .09, .09), body, x * .45, .06, z * .45, one); arm.rotation.y = -x * z * .785; const disc = add(new THREE.CircleGeometry(.52, 16), prop, x * .85, .2, z * .85, one); disc.rotation.x = -Math.PI / 2; } const lamp = halo("#ff2136", 1.6); lamp.position.y = -.3; one.add(lamp); one.userData.lamp = lamp; one.scale.setScalar(1.3); all.add(one); } return all; });
    node.visible = true; node.children.forEach((one, n) => { const at = droneAt(g.drones, n), next = droneAt(g.drones + 4, n); one.position.set(at.x, at.y, at.z); one.rotation.set((next.z - at.z) * .5, -Math.atan2(next.z - at.z, next.x - at.x), -.12); one.userData.lamp.visible = Math.sin(clock * 12 + n) > 0; });
  }
  function beesAt(g) {
    if (!(g.bees > 0)) { hide("bees"); return; }
    const N = small ? 50 : 130, mesh = once("bees", () => swarm(new THREE.IcosahedronGeometry(1, 0), flat("#fff"), N)); mesh.visible = true; const size = g.hornet ? .085 : .05;
    if (mesh.userData.kind !== g.hornet) { mesh.userData.kind = g.hornet; for (let i = 0; i < N; i += 1) mesh.setColorAt(i, ink.set(i % 2 ? "#0d0b08" : g.hornet ? "#ff8a1a" : "#ffd21a")); mesh.instanceColor.needsUpdate = true; }
    for (let i = 0; i < N; i += 1) { const q = clock * (3 + some(i) * 5) + i, r = .3 + some(i, 2) * 1.4; put(mesh, i, g.bx / 100 + Math.cos(q) * r, 1.3 + Math.sin(q * 1.3 + i) * .9, g.bz / 100 + Math.sin(q * .9) * r, 0, q, 0, size * 1.7, size, size); } mesh.instanceMatrix.needsUpdate = true;
  }
  const beams = [];
  function heavenAt(g, men) {
    const up = g.men.map((m, i) => (m.rise ? i : -1)).filter(i => i >= 0).slice(0, 3);
    for (let n = 0; n < 3; n += 1) { const i = up[n]; if (i === undefined) { if (beams[n]) beams[n].visible = false; continue; }
      const beam = beams[n] ||= (() => { const node = new THREE.Group(), light = tailor.canvasTexture(8, 256, (c, w, h) => { const grad = c.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, "rgba(255,255,255,.95)"); grad.addColorStop(1, "rgba(255,240,190,.12)"); c.fillStyle = grad; c.fillRect(0, 0, w, h); }); add(new THREE.CylinderGeometry(1.1, 2.6, 34, 24, 1, true), new THREE.MeshBasicMaterial({ map: light, color: "#fff3c8", transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), 0, 17, 0, node);
        // Somebody made of light, with open arms. Who it is, he does not say.
        const shape = tailor.canvasTexture(256, 384, (c, w, h) => { c.clearRect(0, 0, w, h); c.shadowColor = "#fff2b8"; c.shadowBlur = 30; c.fillStyle = "#fffbe8"; c.beginPath(); c.arc(128, 74, 27, 0, 7); c.fill(); c.beginPath(); c.moveTo(108, 104); c.lineTo(148, 104); c.lineTo(236, 176); c.lineTo(222, 204); c.lineTo(158, 164); c.lineTo(182, 360); c.lineTo(74, 360); c.lineTo(98, 164); c.lineTo(34, 204); c.lineTo(20, 176); c.closePath(); c.fill(); c.strokeStyle = "#ffe27a"; c.lineWidth = 7; c.beginPath(); c.ellipse(128, 32, 38, 10, 0, 0, 7); c.stroke(); });
        const angel = new THREE.Sprite(new THREE.SpriteMaterial({ map: shape, fog: false, transparent: true, depthWrite: false })); angel.scale.set(5, 7.5, 1); node.add(angel); node.userData.angel = angel; const sun = halo("#fff0b8", 13, .55); node.add(sun); node.userData.sun = sun; scene.add(node); return node; })();
      const m = g.men[i], part = Math.min(1, m.rise / 40); beam.visible = true; beam.position.set(men[i].x, 0, men[i].z); beam.scale.set(part, 1, part); const high = Math.max(9.4 + Math.max(0, 1 - m.rise / 55) ** 2 * 14, m.y + 5) + Math.sin(clock * 1.4) * .3; beam.userData.angel.position.set(0, high, 0); beam.userData.sun.position.set(0, high + .4, 0); if (!calm && Math.random() < .5) burst(men[i].x, m.y + 1, men[i].z, 1, 1.4, ["#fff6d2", "#fff"], .3, 1.2);
    }
  }

  /* The end of the world, and the hole --------------------------------------------------------------- */
  const puffs = [], dusk = new THREE.Color(); let wrecked = false;
  function bombAt(g, seconds) {
    const t = g.nuke, x = g.nukeX / 10, z = g.nukeZ / 10, since = t >= SIREN ? (t - SIREN) / 60 : -1, after = t < 0 ? 1 : since >= 0 ? Math.min(1, since / 2) : 0;
    if (t > SIREN - 110 && t < SIREN) { const bomb = once("bomb", () => { const node = new THREE.Group(), olive = matte("#4d5638"); add(new THREE.CapsuleGeometry(1, 3.2, 6, 16), olive, 0, 0, 0, node); add(new THREE.CylinderGeometry(1.04, 1.04, .5, 16), flat("#ffe14d"), 0, 1, 0, node); for (const q of [0, 1.571]) add(new THREE.BoxGeometry(3, 1.4, .1), olive, 0, 2.6, 0, node).rotation.y = q; return node; }); bomb.visible = true; bomb.position.set(x, 2 + (SIREN - t) * 1.1, z); bomb.rotation.y = clock * 2; } else hide("bomb");
    renderer.toneMappingExposure = 1.12 + (since >= 0 && !calm ? 9 * Math.exp(-since * 2.6) : 0) + (t > 0 && t < SIREN && !calm ? Math.max(0, Math.sin(clock * 3.2)) * .16 : 0);
    // The sky never quite gets over it.
    sky.material.color.setRGB(1 + after * 1.5, 1 + after * .1, 1 - after * .5); dusk.set("#101a30").lerp(ink.set("#6b2f14"), after); scene.fog.color.copy(dusk); hemi.color.set("#dbe8ff").lerp(ink.set("#ffb27a"), Math.max(after, t > 0 && t < SIREN ? .35 * (.5 + .5 * Math.sin(clock * 6.4)) : 0));
    const N = small ? 18 : 44, big = since >= 0 && since < 21;
    if (big || puffs.some(p => p.visible)) for (let i = 0; i < N; i += 1) { const p = puffs[i] ||= (() => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, fog: false, transparent: true, depthWrite: false })); scene.add(sprite); return sprite; })(); p.visible = big; if (!big) continue;
      const cap = i > N * .36, q = i * 2.4 + since * .25, rise = 1 - Math.exp(-since * .55), top = 6 + rise * 44, hot = Math.exp(-since * .28), wide = cap ? (4 + rise * 15) * (.35 + some(i) * .75) : 2.6 + some(i) * 2; p.position.set(x + Math.cos(q) * wide, cap ? top + Math.sin(i * 1.7 + since) * 3.6 - wide * .16 : some(i, 3) * top, z + Math.sin(q) * wide); p.scale.setScalar((cap ? 17 : 10) * (.35 + rise) * (.8 + some(i, 4) * .5)); p.material.color.setRGB(.28 + hot * 1.4, .22 + hot * .62 * some(i, 5), .2 + hot * .12); p.material.opacity = Math.min(1, (21 - since) / 5) * .8; }
    if (since >= 0 && since < 2.4) { const ring = once("shock", () => { const mesh = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 60), flat("#fff3d0", { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.rotation.x = -Math.PI / 2; return mesh; }); ring.visible = true; ring.position.set(x, .6, z); ring.scale.setScalar(2 + since * 60); ring.material.opacity = Math.max(0, 1 - since / 2.4) * .8; } else hide("shock");
    if (since > 2 && since < 21 && !calm && Math.random() < seconds * 26) burst((Math.random() - .5) * 90, 14, (Math.random() - .5) * 60, 1, .5, ["#d8d2c8", "#8c857c"], .7, 7, 1.2);
    if (since >= 0 || t < 0) { const mark = once("scorch", () => { const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: glow, color: "#0a0705", transparent: true, opacity: .92, depthWrite: false })); mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(26); return mesh; }); mark.visible = true; mark.position.set(x, .012, z); } else hide("scorch");
  }
  const holeOf = () => { const node = new THREE.Group(), soil = tailor.canvasTexture(256, 256, (c, w) => { c.fillStyle = "#4a3521"; c.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i += 1) { c.fillStyle = `rgba(${some(i) > .5 ? "20,12,6" : "130,96,60"},.35)`; c.fillRect(some(i, 2) * w, some(i, 3) * w, 2 + some(i, 4) * 7, 2 + some(i, 5) * 5); } });
    const rim = new THREE.TorusGeometry(11, 1.9, 8, 60), p = rim.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + (some(Math.round(a * 9)) - .5) * .13; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, Math.max(-.1, p.getZ(i) * (.55 + some(Math.round(a * 14), 2) * .7))); } rim.computeVertexNormals(); const edge = add(rim, matte("#fff", { map: soil }), 0, 0, 0, node); edge.rotation.x = -Math.PI / 2; edge.castShadow = edge.receiveShadow = true;
    const bed = add(new THREE.CircleGeometry(10.6, 48), matte("#fff", { map: soil }), 0, .014, 0, node); bed.rotation.x = -Math.PI / 2; const pool = add(new THREE.CircleGeometry(8.6, 48), new THREE.MeshStandardMaterial({ color: "#5a0508", roughness: .5, metalness: 0, envMap: arsenal.envMap, envMapIntensity: .35 }), 0, .03, 0, node); pool.rotation.x = -Math.PI / 2; node.userData.pool = pool;
    // Sausages, lumps, and things nobody can name any more. All of it still moves.
    const N = small ? 40 : 110, lumps = swarm(new THREE.IcosahedronGeometry(.24, 1), new THREE.MeshStandardMaterial({ color: "#fff", roughness: .15, envMap: arsenal.envMap }), N); for (let i = 0; i < N; i += 1) lumps.setColorAt(i, ink.set(["#8c1620", "#b5404a", "#6b0f1c", "#c9757a", "#4b1a3a"][i % 5])); node.add(lumps); node.userData.lumps = lumps;
    const curve = seed => new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3((i - 4) * .34, .1 + some(i + seed) * .2, Math.sin(i * 1.9 + seed) * .42))); node.userData.guts = Array.from({ length: small ? 6 : 16 }, (_, i) => { const mesh = add(new THREE.TubeGeometry(curve(i), 40, .085, 7), new THREE.MeshStandardMaterial({ color: i % 2 ? "#c8646c" : "#a8404c", roughness: .18, envMap: arsenal.envMap }), 0, 0, 0, node), q = i * 2.4, r = 1 + some(i, 7) * 6.4; mesh.position.set(Math.cos(q) * r, .02, Math.sin(q) * r); mesh.rotation.y = i; return mesh; });
    return node; };
  function holeAt(g, seconds) {
    if (!g.ruin) { hide("hole"); return; }
    const node = once("hole", holeOf), { pool, lumps, guts } = node.userData, x = g.craterX / 10, z = g.craterZ / 10, on = g.crater > 0; node.visible = on; node.position.set(x, 0, z);
    if (!on) return; const grow = Math.min(1, g.crater / 9); node.scale.set(grow, grow, grow); pool.scale.setScalar(.6 + Math.min(1, g.crater / 240) * .4);
    if (lumps.visible = guts[0].visible) { for (let i = 0; i < lumps.count; i += 1) { const q = i * 2.399 + Math.sin(clock * .7 + i) * .05, r = Math.sqrt(some(i, 6)) * 8, s = .5 + some(i, 8) * 1.1 + Math.sin(clock * 5 + i) * .09; put(lumps, i, Math.cos(q) * r, .05, Math.sin(q) * r, i, clock * .3 + i, 0, s, s * .6, s); } lumps.instanceMatrix.needsUpdate = true; }
    guts.forEach((mesh, i) => { mesh.rotation.y = i + Math.sin(clock * 1.3 + i * 2) * .5; mesh.scale.set(1 + Math.sin(clock * 3 + i) * .14, 1, 1 + Math.cos(clock * 3.4 + i) * .2); });
    if (!calm && Math.random() < seconds * 9) flame(x + (Math.random() - .5) * 24, .3, z + (Math.random() - .5) * 24, 1.2, .8);
  }
  // Gone is gone: what was a stadium is a heap.
  function heapAt(g, seconds) {
    const down = !!(g.ruin || g.nuke >= SIREN || g.nuke < 0), inside = g.data >= BUILT; stands.forEach((pivot, i) => { pivot.visible = pivot.userData.shown !== false && !inside; if (down !== wrecked) { pivot.scale.y = down ? .13 + some(i) * .1 : 1; pivot.rotation.z = down ? (some(i, 2) - .5) * .05 : 0; } });
    if (down !== wrecked) { wrecked = down; fans.forEach(crowd => { crowd.visible = !down; }); }
    if (!down || inside) { hide("heap"); return; }
    const heap = once("heap", () => { const N = small ? 90 : 260, mesh = swarm(new THREE.BoxGeometry(1, 1, 1), matte("#fff"), N); for (let i = 0; i < N; i += 1) { const long = i % 5 < 3, s = i % 2 ? 1 : -1, x = long ? (some(i) - .5) * 116 : s * (58 + some(i, 2) * 9), z = long ? s * (39.5 + some(i, 3) * 12) : (some(i, 4) - .5) * 76, size = .7 + some(i, 5) * 2.8; put(mesh, i, x, size * .3, z, some(i, 6) * 6, some(i, 7) * 6, some(i, 8) * 6, size, size * .5, size * .8); mesh.setColorAt(i, ink.set(["#6a6f79", "#4a4e57", "#2c2f36", "#8a2a30"][i % 4])); } return mesh; }); heap.visible = true;
    if (!calm && Math.random() < seconds * 14) { const i = Math.floor(Math.random() * 60); flame((some(i) - .5) * 110, .8, (i % 2 ? 1 : -1) * (40 + some(i, 3) * 8), 2.4, 1); }
  }

  /* What lies on the grass ------------------------------------------------------------------------------ */
  const bottles = [];
  function litterAt(g) {
    const N = 24, stains = g.rockets.filter(item => item[8] === 15), gifts = g.rockets.filter(item => item[8] === 16 || item[8] === 17);
    if (stains.length || made.stains?.visible) { const mesh = once("stains", () => { const blob = new THREE.CircleGeometry(.62, 48), p = blob.attributes.position; for (let i = 1; i < p.count; i += 1) { const q = (i - 1) / 48 * Math.PI * 2, k = 1 + Math.sin(q * 3 + 1) * .13 + Math.sin(q * 5) * .1 + Math.sin(q * 8 + 2) * .06; p.setXY(i, p.getX(i) * k, p.getY(i) * k); } blob.rotateX(-Math.PI / 2); return swarm(blob, new THREE.MeshStandardMaterial({ color: "#fff", roughness: .25, envMap: arsenal.envMap, envMapIntensity: .5 }), N); }); mesh.visible = stains.length > 0;
      for (let i = 0; i < N; i += 1) { const item = stains[i]; if (!item) { put(mesh, i, 0, -9, 0, 0, 0, 0, 0); continue; } const s = Math.min(1, item[7] / 20) * (.75 + some(Math.round(item[0] * 9)) * .4); put(mesh, i, item[0], .022 + i * .0006, item[2], 0, item[0] * 7, 0, s, 1, s * .85); mesh.setColorAt(i, ink.set(item[4] ? "#a9b53a" : "#5b3512")); } mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    for (let i = 0; i < Math.max(gifts.length, bottles.length); i += 1) { const item = gifts[i]; if (!item) { bottles[i].visible = false; continue; }
      const node = bottles[i] ||= (() => { const all = new THREE.Group(), beer = new THREE.Group(), joint = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: "#2f7d3a", roughness: .08, metalness: .1, transparent: true, opacity: .88, envMap: arsenal.envMap }); add(new THREE.CylinderGeometry(.13, .13, .42, 14), glass, 0, .21, 0, beer); add(new THREE.CylinderGeometry(.045, .12, .16, 12), glass, 0, .5, 0, beer); add(new THREE.CylinderGeometry(.045, .045, .14, 10), glass, 0, .64, 0, beer); add(new THREE.CylinderGeometry(.133, .133, .17, 14), flat("#f4f4f1"), 0, .22, 0, beer); add(new THREE.CylinderGeometry(.05, .05, .04, 10), flat("#e5000f"), 0, .72, 0, beer);
        const paper = add(new THREE.CylinderGeometry(.03, .07, .62, 10), matte("#f1ead8"), 0, .32, 0, joint); paper.rotation.z = .3; const tip = add(new THREE.SphereGeometry(.06, 8, 6), flat("#ff6a1a"), -.1, .63, 0, joint); tip.scale.y = .6; const light = halo("#ffe14d", 1.5, .4); light.position.y = .3; all.add(beer, joint, light); all.userData = { beer, joint }; all.scale.setScalar(1.5); scene.add(all); return all; })();
      node.visible = true; node.userData.beer.visible = item[8] === 16; node.userData.joint.visible = item[8] === 17; node.position.set(item[0], item[1] + (item[1] < .2 ? .1 + Math.sin(clock * 3 + i) * .06 : 0), item[2]); node.rotation.set(item[1] > .2 ? clock * 9 : .15, clock * 1.4, 0);
      if (item[8] === 17 && !calm && Math.random() < .1) burst(item[0], item[1] + 1, item[2], 1, .2, ["#e8ebef"], -.4, 1.2); }
    const tied = g.men.map((m, i) => (m.hung ? i : -1)).filter(i => i >= 0); for (let n = 0; n < 3; n += 1) { const name = `rope${n}`; if (tied[n] === undefined) { hide(name); continue; } const rope = once(name, () => { const node = new THREE.Group(), hemp = matte("#b89a66"); add(new THREE.CylinderGeometry(.03, .03, .34, 6), hemp, 0, 2.3, 0, node); add(new THREE.TorusGeometry(.12, .035, 6, 14), hemp, 0, 2.14, 0, node).rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(.09, .035, 6, 14), hemp, 0, 2.45, 0, node); return node; }), at = barAt(g, tied[n]); rope.visible = true; rope.position.set(at.x, 0, at.z); }
  }

  return {
    // Before the bodies are drawn, after they are placed: the robots hide theirs.
    draw(g, men, kits, seconds, { camera, tv }) {
      clock += seconds; south.forEach(item => { if (stands.includes(item)) item.userData.shown = item.visible; });
      truckAt(g, seconds); cranesAt(g, seconds, camera); centreAt(g, seconds, tv); robotsAt(g, men, kits, seconds); dronesAt(g, seconds); beesAt(g); heavenAt(g, men); bombAt(g, seconds); holeAt(g, seconds); heapAt(g, seconds); litterAt(g);
    },
    names: () => Object.keys(made).filter(name => made[name].visible)
  };
}
