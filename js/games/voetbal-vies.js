// What a body leaves on the grass that is not blood, and what comes along with it: heaps and puddles,
// the scooter, the taxi that is wide enough, the officers' helmets and shields, a stone for whoever stays
// dead, and the bang at the end of a sweet tooth. Only draws; what happens is decided in the engine.
import { MEN, SORT } from "./voetbal-engine.js?v=editie-31";
import { GONE } from "./voetbal-leven.js?v=editie-31";

const some = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, clamp = (value, low, high) => Math.max(low, Math.min(high, value));
// The kinds of the fluid on the grass: thin and yellow, thick and brown, and both at once.
const THIN = 1, THICK = 2, SOUR = 3, HEAPS = 26, FLIES = 3;

export function createFilth({ THREE, scene, add, flat, matte, tailor, arsenal, fluid, small, calm, stands, burst, shine }) {
  const made = {}, once = (name, make) => made[name] ||= (() => { const node = make(); scene.add(node); return node; })(), place = new THREE.Object3D(), ink = new THREE.Color();
  const swarm = (geometry, material, count) => { const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.frustumCulled = false; mesh.castShadow = !small; mesh.count = 0; return mesh; };
  const put = (mesh, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => { place.position.set(x, y, z); place.rotation.set(rx, ry, rz); place.scale.set(sx, sy, sz); place.updateMatrix(); mesh.setMatrixAt(i, place.matrix); };
  const words = (w, h, back, front, text, size) => tailor.canvasTexture(w, h, c => { c.fillStyle = back; c.fillRect(0, 0, w, h); c.fillStyle = front; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `400 ${size}px Anton, Impact, sans-serif`; c.fillText(text, w / 2, h * .54, w - 30); });
  let clock = 0;

  /* Heaps ------------------------------------------------------------------------------------------------- */
  // A rope along a line: thick in the middle, a point at the end, and lumpy all over.
  function sausage(points, thick, seed) {
    const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), long = small ? 40 : 84, round = small ? 8 : 12, shape = new THREE.TubeGeometry(line, long, 1, round), at = shape.attributes.position, mid = new THREE.Vector3(), v = new THREE.Vector3(), tone = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i += 1) {
      const t = Math.floor(i / (round + 1)) / long, q = i % (round + 1) % round; line.getPointAt(t, mid); v.fromBufferAttribute(at, i).sub(mid);
      const lump = 1 + Math.sin(t * 47 + seed) * .07 + Math.sin(q * 2.1 + t * 31 + seed) * .09 + (some(Math.round(t * long) * 13 + q, seed) - .5) * .12, k = thick * lump * Math.min(1, t * 9 + .25) * Math.min(1, (1 - t) * 3.4 + .06);
      v.multiplyScalar(k).add(mid); at.setXYZ(i, v.x, Math.max(0, v.y), v.z); const c = .72 + some(q + Math.round(t * 30) * 7, seed + 3) * .5; tone[i * 3] = c; tone[i * 3 + 1] = c * .96; tone[i * 3 + 2] = c * .86;
    }
    shape.setAttribute("color", new THREE.BufferAttribute(tone, 3)); shape.computeVertexNormals(); return shape;
  }
  // The classic one, one that has been lying there a while, and a handful of loose ones.
  const coil = Array.from({ length: 30 }, (_, i) => { const t = i / 29, q = t * Math.PI * 6.6, r = .19 * (1 - t) ** .75; return [Math.cos(q) * r, .055 + t * .25, Math.sin(q) * r]; }), KINDS = [[coil, .072], [[[-.26, .05, .02], [-.1, .055, -.07], [.06, .055, .05], [.24, .05, -.01], [.3, .05, .05]], .066], [[[-.17, .05, -.1], [-.02, .05, -.04], [.12, .05, .06], [.02, .1, .11], [-.1, .12, .03], [.05, .15, -.03]], .062]];
  const seen = new Map(), growing = [];
  function heaps(g, seconds) {
    const now = g.rockets.filter(item => item[8] === 15);
    if (!now.length && !seen.size) return;
    const swarms = KINDS.map(([points, thick], n) => once(`heap${n}`, () => swarm(sausage(points, thick, n * 5 + 1), new THREE.MeshStandardMaterial({ color: "#6b3f17", vertexColors: true, roughness: .42, envMap: arsenal.envMap, envMapIntensity: .55 }), HEAPS))), flies = calm ? null : once("flies", () => swarm(new THREE.SphereGeometry(.013, 5, 4), flat("#0b0b0d"), HEAPS * FLIES)), used = [0, 0, 0]; let buzz = 0;
    seen.forEach(item => { item.here = false; });
    for (const item of now) {
      const key = `${item[0].toFixed(1)}|${item[2].toFixed(1)}`; let own = seen.get(key);
      if (!own) { own = { flat: 0, luck: some(item[0] * 9.1 + item[2] * 3.7), age: 0 }; seen.set(key, own); pool(item[0], item[2], item[4], item[5] || 1); }
      own.here = true; own.age += seconds; if (item[4] || used[0] + used[1] + used[2] >= HEAPS) continue;
      if (!own.flat && own.age > 1 && g.men.some(m => m.on && !m.gone && !(m.y > .2) && Math.hypot(m.x - item[0], m.z - item[2]) < .42 && Math.hypot(m.vx, m.vz) > 1)) { own.flat = 1; fluid.splat(item[0], item[2], .34, .8, 0, 0, 1, THICK); burst(item[0], .1, item[2], 8, 1.8, ["#5b3512", "#7a4a1c"], 12, .5); }
      const n = Math.floor(own.luck * 3), size = Math.min(1, own.age * 2.4 + .1) * (.85 + own.luck * .5) * (item[5] || 1), mesh = swarms[n], s = own.flat ? size * 1.45 : size;
      put(mesh, used[n], item[0], .012, item[2], 0, own.luck * 40, 0, s, own.flat ? size * .28 : size, s); mesh.setColorAt(used[n], ink.setHSL(.075, .62, .19 + own.luck * .1)); used[n] += 1;
      for (let f = 0; flies && f < FLIES; f += 1) { const q = clock * (3 + f * 1.7) + own.luck * 50 + f * 2; put(flies, buzz, item[0] + Math.cos(q) * (.2 + f * .06), .32 + f * .08 + Math.sin(q * 2.3) * .09, item[2] + Math.sin(q * 1.3) * (.24 + f * .05), 0, 0, 0, own.age > 3 ? 1 : 0); buzz += 1; }
    }
    seen.forEach((item, key) => { if (!item.here) seen.delete(key); });
    swarms.forEach((mesh, n) => { mesh.count = used[n]; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }); if (flies) { flies.count = buzz; flies.instanceMatrix.needsUpdate = true; }
  }
  // It does not lie there at once: it runs out.
  function pool(x, z, kind, size) { growing.push({ x, z, kind, size, left: kind === 0 ? 2 : kind === 2 ? 9 : 14, wait: 0 }); }
  function grow(seconds) {
    for (let i = growing.length - 1; i >= 0; i -= 1) {
      const item = growing[i]; if ((item.wait -= seconds) > 0) continue; item.wait = .045; if ((item.left -= 1) < 0) { growing.splice(i, 1); continue; }
      const q = Math.random() * 6.28, far = Math.sqrt(Math.random()) * item.size, { x, z } = item;
      if (item.kind === 0) fluid.splat(x, z, .24 * item.size, .3, 0, 0, 1, THICK);
      else if (item.kind === 2) fluid.splat(x + Math.cos(q) * far * .3, z + Math.sin(q) * far * .3, .2 + Math.random() * .16, .34, 0, 0, 1, THIN);
      else { const thick = item.kind === 1 ? SOUR : THICK; fluid.splat(x + Math.cos(q) * far * .6, z + Math.sin(q) * far * .6, .1 + Math.random() * .26, .55, Math.cos(q), Math.sin(q), 1.2 + Math.random(), thick); if (item.left % 4 === 0) fluid.splat(x + Math.cos(q) * far * .9, z + Math.sin(q) * far * .9, .05 + Math.random() * .06, .8, Math.cos(q), Math.sin(q), 2, thick); }
    }
  }
  // Out of a mouth, or out of somewhere else: drops that fly, land and stay.
  function pour(x, y, z, a, kind, force, count, wide = .25) { for (let n = 0; n < count; n += 1) { const q = a + (Math.random() - .5) * wide * 2, v = force * (.75 + Math.random() * .5); fluid.drop(x, y, z, Math.cos(q) * v, (kind === THIN ? 1.1 : .5) + Math.random() * .5, Math.sin(q) * v, kind === THIN ? .016 + Math.random() * .01 : .012 + Math.random() * .022, kind); } }

  /* What they ride, wear and leave behind ---------------------------------------------------------------- */
  const scooterOf = () => {
    const car = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: "#d3121f", roughness: .25, metalness: .2, envMap: arsenal.envMap, envMapIntensity: .8 }), dark = matte("#15171c"), steel = matte("#9aa1ab");
    add(new THREE.BoxGeometry(1.35, .12, .66), red, 0, .3, 0, car).castShadow = true; add(new THREE.BoxGeometry(.5, .42, .62), red, -.42, .5, 0, car); add(new THREE.BoxGeometry(.56, .16, .78), dark, -.36, .8, 0, car); add(new THREE.BoxGeometry(.14, .74, .72), dark, -.68, 1.14, 0, car).rotation.z = .14;
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(.42, .07, .1), dark, -.34, 1.08, s * .43, car); const pole = add(new THREE.CylinderGeometry(.05, .06, 1, 10), steel, .5, .78, 0, car); pole.rotation.z = .3; add(new THREE.BoxGeometry(.12, .34, .5), red, .62, .62, 0, car); const bar = add(new THREE.CylinderGeometry(.03, .03, .72, 8), dark, .34, 1.26, 0, car); bar.rotation.x = Math.PI / 2;
    const basket = new THREE.Group(); basket.position.set(.8, .92, 0); car.add(basket); for (const [x, y, z, w, h, d] of [[0, -.13, 0, .3, .02, .4], [.15, 0, 0, .02, .26, .4], [-.15, 0, 0, .02, .26, .4], [0, 0, .2, .3, .26, .02], [0, 0, -.2, .3, .26, .02]]) add(new THREE.BoxGeometry(w, h, d), steel, x, y, z, basket); add(new THREE.SphereGeometry(.1, 12, 10), matte("#f2a23c"), 0, .08, .05, basket); add(new THREE.CylinderGeometry(.05, .05, .26, 10), flat("#2f7d3a"), .03, .08, -.1, basket);
    const lamp = add(new THREE.SphereGeometry(.07, 12, 8), flat("#fff2c4"), .7, .74, 0, car); lamp.scale.x = .6; const stick = add(new THREE.CylinderGeometry(.012, .012, 1.5, 5), steel, -.74, 1.5, .3, car); stick.rotation.z = .1; const flag = add(new THREE.PlaneGeometry(.42, .26), flat("#ff7a1a", { side: THREE.DoubleSide }), -1.03, 2.12, .3, car); car.userData.flag = flag;
    car.userData.wheels = [[-.48, -.32], [-.48, .32], [.5, -.26], [.5, .26]].map(([x, z]) => { const wheel = new THREE.Group(); wheel.position.set(x, .17, z); car.add(wheel); add(new THREE.CylinderGeometry(.17, .17, .1, 16), dark, 0, 0, 0, wheel).rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(.2, .04, .11), steel, 0, 0, 0, wheel); return wheel; }); return car;
  };
  const scooters = [];
  function rides(g, men, seconds) {
    let n = 0; g.men.forEach((m, i) => { const item = men[i]; if (m.ride !== 1 || !item.on || !item.figure.root.visible || m.hp <= 0) return; const car = scooters[n] ||= (() => { const node = scooterOf(); node.scale.setScalar(1.2); scene.add(node); return node; })(); n += 1; car.visible = true; const v = Math.hypot(m.vx, m.vz); car.position.set(item.x, Math.abs(Math.sin(clock * 19)) * Math.min(.02, v * .003), item.z); car.rotation.y = item.figure.root.rotation.y; car.userData.wheels.forEach(wheel => { wheel.rotation.z -= v * seconds / .2; }); car.userData.flag.rotation.y = Math.sin(clock * 9) * .3; });
    for (; n < scooters.length; n += 1) scooters[n].visible = false;
  }
  function force(g, crew) {
    const on = []; crew.forEach((item, j) => { if (item?.on && g.mob?.[j]?.kind === SORT.police && item.figure.root.visible) on.push([item, g.mob[j]]); });
    if (!on.length && !made.caps) return; const caps = once("caps", () => swarm(new THREE.SphereGeometry(.2, 18, 12, 0, 7, 0, 1.9), new THREE.MeshStandardMaterial({ color: "#0d1a3c", roughness: .2, metalness: .3, envMap: arsenal.envMap }), 20)), glass = once("glass", () => swarm(new THREE.SphereGeometry(.205, 16, 10, -1, 2, 1.1, .9), new THREE.MeshStandardMaterial({ color: "#9fd4ff", roughness: .05, transparent: true, opacity: .45, envMap: arsenal.envMap }), 20));
    const shields = once("shields", () => { const shape = new THREE.CylinderGeometry(.62, .62, 1.15, 12, 1, true, -.46, .92); shape.translate(0, 0, -.62); return swarm(shape, new THREE.MeshStandardMaterial({ map: tailor.canvasTexture(256, 384, c => { c.fillStyle = "rgba(170,215,255,.34)"; c.fillRect(0, 0, 256, 384); c.strokeStyle = "#0d1a3c"; c.lineWidth = 16; c.strokeRect(8, 8, 240, 368); c.fillStyle = "#0d1a3c"; c.fillRect(8, 128, 240, 74); c.fillStyle = "#fff"; c.font = "400 60px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("POLITIE", 128, 168); }), transparent: true, side: THREE.DoubleSide, roughness: .1, envMap: arsenal.envMap }), 20); });
    const head = new THREE.Vector3(); let n = 0;
    for (const [item, m] of on.slice(0, 20)) { const { rotation } = item.figure.root, a = -rotation.y, c = Math.cos(a), s = Math.sin(a), low = item.figure.limp(); item.figure.face(head); put(caps, n, head.x - c * .045, head.y + .06, head.z - s * .045, 0, rotation.y, 0, 1.08); put(glass, n, head.x - c * .03, head.y + .05, head.z - s * .03, 0, rotation.y + Math.PI / 2, 0, 1.1); if (low) put(shields, n, item.x + .7, .06, item.z, Math.PI / 2, m.a, 0, 1); else put(shields, n, item.x + c * .5 + s * .3, 1.12, item.z + s * .5 - c * .3, 0, rotation.y + Math.PI / 2, 0, 1); n += 1; }
    for (const mesh of [caps, glass, shields]) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; }
  }
  // Whoever is never coming back gets a stone, next to him.
  function stones(g) {
    const dead = g.men.filter(m => m.grave && m.on && m.hp <= 0); if (!dead.length && !made.stones) return;
    const mesh = once("stones", () => { const side = new THREE.Shape(); side.moveTo(-.34, 0); side.lineTo(.34, 0); side.lineTo(.34, .62); side.absarc(0, .62, .34, 0, Math.PI, false); side.lineTo(-.34, 0); const shape = new THREE.ExtrudeGeometry(side, { depth: .16, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }), at = shape.attributes.position, uv = shape.attributes.uv; for (let i = 0; i < at.count; i += 1) uv.setXY(i, at.getX(i) / .76 + .5, at.getY(i) / 1); const face = tailor.canvasTexture(256, 320, c => { c.fillStyle = "#8d929b"; c.fillRect(0, 0, 256, 320); for (let i = 0; i < 700; i += 1) { c.fillStyle = `rgba(${i % 2 ? "30,34,40" : "220,224,230"},.12)`; c.fillRect(some(i) * 256, some(i, 2) * 320, 3, 3); } c.fillStyle = "#1c1f26"; c.textAlign = "center"; c.font = "400 92px Anton, Impact, sans-serif"; c.fillText("RIP", 128, 170); c.fillRect(64, 196, 128, 8); }); return swarm(shape, new THREE.MeshStandardMaterial({ map: face, roughness: .9 }), MEN); });
    dead.forEach((m, n) => { const side = m.x > 0 ? -1 : 1; put(mesh, n, m.x + side * 1, 0, m.z - .5, -.05, some(n) * .4 - .2, (some(n, 2) - .5) * .12, 1); }); mesh.count = dead.length; mesh.instanceMatrix.needsUpdate = true;
  }

  /* The taxi that is wide enough --------------------------------------------------------------------------- */
  const taxiOf = () => {
    const car = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: "#f5b301", roughness: .25, metalness: .25, envMap: arsenal.envMap, envMapIntensity: .8 }), dark = matte("#101216"), glass = new THREE.MeshStandardMaterial({ color: "#0a1016", roughness: .05, metalness: .6, envMap: arsenal.envMap });
    const side = new THREE.Shape(); [[-3.4, .5], [3.3, .5], [3.42, 1.2], [2.3, 1.45], [1.7, 2.75], [-3.3, 2.85], [-3.45, 1.3]].forEach(([x, y], i) => side[i ? "lineTo" : "moveTo"](x, y)); const shell = new THREE.ExtrudeGeometry(side, { depth: 2.8, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }); shell.translate(0, 0, -1.4); add(shell, paint, 0, 0, 0, car).castShadow = true;
    for (const z of [-1.47, 1.47]) { add(new THREE.BoxGeometry(4.2, .8, .02), glass, -.8, 2.15, z, car); for (let i = 0; i < 14; i += 1) add(new THREE.BoxGeometry(.22, .11, .02), flat(i % 2 ? "#0b0b0d" : "#fff"), -2.9 + i * .44, 1.42, z * 1.003, car); const plate = add(new THREE.PlaneGeometry(2.6, .62), flat("#fff", { map: words(512, 122, "#f5b301", "#0b0b0d", "XXL TAXI", 100) }), -.6, .96, z * 1.012, car); if (z < 0) plate.rotation.y = Math.PI; }
    const pane = add(new THREE.BoxGeometry(.04, 1.3, 2.5), glass, 2.05, 2.1, 0, car); pane.rotation.z = .43; add(new THREE.BoxGeometry(.5, .34, 1.1), flat("#fff", { map: words(256, 80, "#fff", "#0b0b0d", "TAXI", 64) }), .2, 3.05, 0, car); for (const z of [-1, 1]) add(new THREE.SphereGeometry(.17, 12, 8), flat("#fff2c4"), 3.42, .95, z, car);
    car.userData.wheels = [[-2.3, -1.4], [-2.3, 1.4], [2.2, -1.4], [2.2, 1.4]].map(([x, z]) => { const wheel = new THREE.Group(); wheel.position.set(x, .5, z); car.add(wheel); add(new THREE.CylinderGeometry(.5, .5, .34, 18), dark, 0, 0, 0, wheel).rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(.6, .1, .36), matte("#b9bec7"), 0, 0, 0, wheel); return wheel; }); return car;
  };
  let trip = null;
  function taxi(seconds) {
    if (!trip) return; const car = once("taxi", taxiOf); trip.t += seconds; const { t, x, z, side } = trip; if (t > 6.4) { trip = null; car.visible = false; return; }
    // It stands where he stood, and then it goes over the grass and out of the ground. Heavy at the back.
    const go = Math.max(0, t - 1.5), far = go * go * 4.6; car.visible = true; car.position.set(x + far * side, t < 1.5 ? Math.abs(Math.sin(t * 9)) * .05 : 0, z); car.rotation.set(0, side > 0 ? 0 : Math.PI, t < 1.5 ? 0 : .045 * side ** 2); car.userData.wheels.forEach(wheel => { wheel.rotation.z -= go * 9.2 * seconds / .5; });
    if (go && !calm && Math.random() < seconds * 50) burst(car.position.x - side * 3.4, .1, z, 3, 2.4, ["#3d8f3f", "#2a6a2e", "#6b5a34"], 13, .6); if (car.position.x * side > 66) { trip = null; car.visible = false; }
  }

  /* The bang ------------------------------------------------------------------------------------------------ */
  let bang = null;
  function kaboom(x, z) {
    bang = { x, z, t: 0 }; shine(x, 2.4, z, 30, .7, "#fff2c8"); burst(x, 1, z, 150, 15, ["#5b3512", "#7a4a1c", "#a9b53a", "#e0c62a", "#8d1a24"], 11, 2.4, 2.4); if (!calm) burst(x, 2, z, 110, 24, ["#5b3512", "#c8404c", "#a9b53a"], 9, 3, 1.8);
    for (let n = 0; n < 240; n += 1) { const q = Math.random() * 6.28, v = 3 + Math.random() * 13; fluid.drop(x, 1.2, z, Math.cos(q) * v, 4 + Math.random() * 11, Math.sin(q) * v, .02 + Math.random() * .035, n % 4); }
    // The stands get their share, and keep it.
    stands.forEach((pivot, s) => { const step = pivot.children.find(node => node.geometry?.parameters?.width > 20), wide = step?.geometry.parameters.width || 60, mesh = swarm(new THREE.SphereGeometry(.5, 10, 6), new THREE.MeshStandardMaterial({ color: "#fff", roughness: .25, envMap: arsenal.envMap }), small ? 40 : 110); for (let i = 0; i < mesh.instanceMatrix.count; i += 1) { const r = some(i, s + 2) * 13, k = .6 + some(i, s + 4) ** 2 * 2.6; put(mesh, i, (some(i, s + 1) - .5) * wide * .92, 1.75 + r * .52 + (r > 9.4 ? 1.7 : 0), -r * .92 + .6, .9, some(i, 7) * 6, 0, k, k * .16, k * .8); mesh.setColorAt(i, ink.set(["#5b3512", "#a9b53a", "#8d1a24", "#d8b92a"][i % 4])); } mesh.castShadow = false; pivot.add(mesh); splats.push(mesh); });
  }
  const splats = [];
  function blast(seconds) {
    if (!bang) return; bang.t += seconds; const { t, x, z } = bang, ring = once("ring", () => { const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 8, 72), flat("#fff6dc", { transparent: true, depthWrite: false })); mesh.rotation.x = Math.PI / 2; return mesh; }), dome = once("dome", () => new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, 7, 0, 1.571), flat("#d8c66a", { transparent: true, depthWrite: false, side: THREE.DoubleSide }))), part = Math.min(1, t / 1.5), r = 1 + part * 74;
    ring.visible = dome.visible = part < 1; ring.position.set(x, .6, z); ring.scale.set(r, r, 6 + r * .25); ring.material.opacity = 1 - part; dome.position.set(x, 0, z); dome.scale.set(r * .92, r * .4, r * .92); dome.material.opacity = .34 * (1 - part);
    // It keeps coming down for a while, over the whole pitch.
    if (t < 2.6) for (let n = 0; n < (small ? 6 : 19); n += 1) { const q = Math.random() * 6.28, far = Math.sqrt(Math.random()) * Math.min(46, 6 + t * 24); fluid.splat(x + Math.cos(q) * far, z + Math.sin(q) * far, .12 + Math.random() ** 2 * .9, .7, Math.cos(q), Math.sin(q), 1 + Math.random() * 1.6, n % 4); }
    if (t > 3) { bang = null; ring.visible = dome.visible = false; }
  }

  return {
    draw(g, men, crew, seconds) { clock += seconds; grow(seconds); heaps(g, seconds); rides(g, men, seconds); force(g, crew); stones(g); taxi(seconds); blast(seconds); },
    pour, kaboom, THIN, THICK, SOUR,
    taxi(x, z) { trip = { t: 0, x: clamp(x, -44, 44), z: clamp(z, -29, 29), side: x > 0 ? 1 : -1 }; },
    away: m => m.gone === GONE.shop,
    clear() { seen.clear(); growing.length = 0; bang = trip = null; splats.splice(0).forEach(mesh => { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }); ["ring", "dome", "taxi"].forEach(name => { if (made[name]) made[name].visible = false; }); }
  };
}
