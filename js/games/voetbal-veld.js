// Draws the football match in 3D: the stadium, the footballers, the ball and the replay of a
// goal. Knows nothing about rules; it shows what the engine says.
import { PITCH, PHASE, KINDS, MEN, HOLD, ACT, teamOf, isKeeper, dirOf, taking } from "./voetbal-engine.js?v=editie-9";
import { createTailor } from "./speler.js?v=editie-9";
import { lookOf } from "./cosmetica.js?v=editie-9";

const WHITE = "#f7f5ee";
// Home, away, and what the away team wears when the two look too much alike.
const KITS = [
  { shirt: { pattern: "stripes", colors: ["#c8102e", "#a80c25"] }, shorts: "#ffffff", socks: "#c8102e", ink: "#ffffff" },
  { shirt: { pattern: "panel", colors: ["#f4f4f1", "#1b2a4a"] }, shorts: "#1b2a4a", socks: "#f4f4f1", ink: "#1b2a4a" },
  { shirt: { pattern: "plain", colors: ["#1546b8", "#ffffff"] }, shorts: "#0e2f80", socks: "#1546b8", ink: "#ffffff" }];
const GOALIES = [{ shirt: { pattern: "plain", colors: ["#e8d11a", "#111"] }, shorts: "#151515", socks: "#e8d11a", ink: "#111111" }, { shirt: { pattern: "plain", colors: ["#17a06a", "#fff"] }, shorts: "#0c3b2a", socks: "#17a06a", ink: "#ffffff" }];
const BOARDS = ["HET ARCHIEF", "GEZAMENLIJKE RADIO", "TEGENSLAG", "WATCHROOM", "HET ARCHIEF", "COMMUNITY MUSIC", "REWARDS", "PLAYLISTS"];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const mix = (a, b, part) => a + (b - a) * part;
const rgb = color => { const n = parseInt(color.slice(1).length === 3 ? [...color.slice(1)].map(c => c + c).join("") : color.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const light = color => { const [r, g, b] = rgb(color); return r * .3 + g * .59 + b * .11; };
const apart = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

// The kits of both teams. The captain, the first person of a team, brings his own.
export function kitsOf(people) {
  const own = team => { const look = lookOf(people.slice(team * 4, team * 4 + 4).find(Boolean)?.outfit, "shirt"); if (!look) return null; const [a, b = "#ffffff"] = look.colors, trim = apart(a, b) < 90 ? (light(a) > 140 ? "#151515" : "#ffffff") : b; return { shirt: look, shorts: trim, socks: a, ink: light(a) > 140 ? "#151515" : "#ffffff", sleeve: look.pattern === "sleeves" ? b : a }; };
  const home = own(0) || KITS[0], away = [own(1), KITS[1], KITS[2]].find(kit => kit && apart(kit.shirt.colors[0], home.shirt.colors[0]) > 130) || KITS[1];
  return [null, home, away];
}

export function createField(canvas, THREE, { calm = false } = {}) {
  const small = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor("#0a1020");
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !small; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .3, 500), tailor = createTailor(THREE);
  scene.fog = new THREE.Fog("#101a30", 130, 330);
  const sun = new THREE.DirectionalLight("#fffaf0", 2.7), aimAt = new THREE.Object3D();
  sun.castShadow = !small; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 10, far: 130 });
  sun.target = aimAt;
  scene.add(sun, aimAt, new THREE.HemisphereLight("#dbe8ff", "#3f6b3a", 1.75));
  const flat = (color, more) => new THREE.MeshBasicMaterial({ color, ...more }), matte = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

  /* The pitch ---------------------------------------------------------------------------- */
  const M = small ? 14 : 24, WIDE = 124, DEEP = 86;       // pixels per metre, and metres of grass
  const grass = tailor.canvasTexture(WIDE * M, DEEP * M, (c, w, h) => {
    const x = v => w / 2 + v * M, z = v => h / 2 + v * M;
    c.fillStyle = "#2f7a35"; c.fillRect(0, 0, w, h);
    const strip = PITCH.x / 9;
    for (let i = -11; i < 11; i += 1) { c.fillStyle = i % 2 ? "#37883c" : "#2f7a35"; c.fillRect(x(i * strip), 0, strip * M + 1, h); }
    // Blades and worn spots, so it does not look like paper.
    for (let i = 0; i < (small ? 14000 : 60000); i += 1) { c.fillStyle = i % 2 ? "rgba(16, 60, 20, .16)" : "rgba(150, 200, 90, .13)"; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 2 + Math.random() * 4); }
    for (const s of [-1, 1]) for (let i = 0; i < 200; i += 1) { c.fillStyle = "rgba(120, 105, 55, .07)"; c.beginPath(); c.arc(x(s * (PITCH.x - 1 - Math.random() * 3)), z((Math.random() - .5) * 8), 4 + Math.random() * 9, 0, 7); c.fill(); }
    c.strokeStyle = c.fillStyle = "rgba(255, 255, 255, .93)"; c.lineWidth = .12 * M;
    const box = (a, b, wide, high) => c.strokeRect(x(a), z(b), wide * M, high * M), ring = (a, b, r, from = 0, to = 7) => { c.beginPath(); c.arc(x(a), z(b), r * M, from, to); c.stroke(); }, dot = (a, b) => { c.beginPath(); c.arc(x(a), z(b), .16 * M, 0, 7); c.fill(); };
    box(-PITCH.x, -PITCH.z, PITCH.x * 2, PITCH.z * 2);
    c.beginPath(); c.moveTo(x(0), z(-PITCH.z)); c.lineTo(x(0), z(PITCH.z)); c.stroke();
    ring(0, 0, PITCH.ring); dot(0, 0);
    for (const s of [-1, 1]) {
      const spot = s * (PITCH.x - PITCH.spot), q = Math.acos((PITCH.box - PITCH.spot) / PITCH.ring);
      box(s < 0 ? -PITCH.x : PITCH.x - PITCH.box, -PITCH.boxZ, PITCH.box, PITCH.boxZ * 2); box(s < 0 ? -PITCH.x : PITCH.x - PITCH.small, -PITCH.smallZ, PITCH.small, PITCH.smallZ * 2);
      dot(spot, 0);
      ring(spot, 0, PITCH.ring, s < 0 ? -q : Math.PI - q, s < 0 ? q : Math.PI + q);
      for (const t of [-1, 1]) { const from = s < 0 ? (t < 0 ? 0 : -Math.PI / 2) : t < 0 ? Math.PI / 2 : Math.PI; ring(s * PITCH.x, t * PITCH.z, 1, from, from + Math.PI / 2); }
    }
  });
  const ground = add(new THREE.PlaneGeometry(WIDE, DEEP), matte("#fff", { map: grass })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const outer = add(new THREE.PlaneGeometry(700, 700), matte("#1b2230"), 0, -.08, 0); outer.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    add(new THREE.CylinderGeometry(.025, .025, 1.5, 6), matte(WHITE), s * PITCH.x, .75, t * PITCH.z);
    const cloth = add(new THREE.PlaneGeometry(.42, .3), matte("#e8d11a", { side: THREE.DoubleSide }), s * PITCH.x + .21, 1.34, t * PITCH.z); cloth.castShadow = true;
  }

  /* The stadium ---------------------------------------------------------------------------- */
  const boards = tailor.canvasTexture(2048, 128, (c, w, h) => {
    const wide = w / 4;
    for (let i = 0; i < 8; i += 1) {
      const y = i < 4 ? 0 : h / 2;
      c.fillStyle = i % 2 ? "#f4f4f1" : i % 4 ? "#111318" : "#c8102e"; c.fillRect(i % 4 * wide, y, wide, h / 2);
      c.fillStyle = i % 2 ? "#111318" : "#fff"; c.font = "400 42px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(BOARDS[i], (i % 4 + .5) * wide, y + h / 4 + 3, wide - 40);
    }
  });
  function board(length, x, z, turn, row) {
    const map = boards.clone(); map.needsUpdate = true; map.wrapS = THREE.RepeatWrapping; map.repeat.set(length / 46, .5); map.offset.set(row * .25, row % 2 ? 0 : .5);
    const mesh = add(new THREE.BoxGeometry(length, .95, .12), [0, 1, 2, 3, 4, 5].map(i => (i === 4 ? flat("#fff", { map }) : matte("#22262e"))), x, .48, z); mesh.rotation.y = turn; mesh.castShadow = true;
  }
  board(106, 0, -PITCH.edgeZ - .2, 0, 0); board(68, -PITCH.edgeX - .2, 0, Math.PI / 2, 1); board(68, PITCH.edgeX + .2, 0, -Math.PI / 2, 2);

  // Stands: concrete steps, seats full of people, a roof and lights on it.
  const head = new THREE.BoxGeometry(.3, .32, .3), body = new THREE.BoxGeometry(.52, .62, .34);
  head.translate(0, .52, 0);
  const person = new THREE.BufferGeometry(), parts = [body, head].map(g => g.toNonIndexed());
  for (const name of ["position", "normal"]) { const list = parts.flatMap(g => [...g.attributes[name].array]); person.setAttribute(name, new THREE.Float32BufferAttribute(list, 3)); }
  // The heads get the colour of skin, the bodies that of their clothes.
  person.setAttribute("color", new THREE.Float32BufferAttribute(parts.flatMap((g, i) => Array.from({ length: g.attributes.position.count }, () => (i ? [.95, .74, .6] : [1, 1, 1])).flat()), 3));
  const COATS = ["#c8102e", "#c8102e", "#a51224", "#f4f4f1", "#20304f", "#33363d", "#5c6470", "#17181c", "#8a8f98", "#1b2a4a"], fans = [], tint = new THREE.Color(), place3 = new THREE.Object3D();
  function stand(length, x, z, turn, rows, seed) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0, z); pivot.rotation.y = turn; scene.add(pivot);
    const step = matte("#596070"), dark = matte("#2b303a");
    for (let r = 0; r < rows; r += 1) { const high = 1.2 + r * .52 + (r > 9 ? 1.7 : 0); add(new THREE.BoxGeometry(length, .52, .95), r % 2 ? step : dark, 0, high - .3, -r * .92, pivot); }
    add(new THREE.BoxGeometry(length, 1.6, .3), matte("#c8102e"), 0, 1.2 + 10 * .52 + .55, -9.3, pivot);
    add(new THREE.BoxGeometry(length + 1, 1.3, .4), matte("#c8ccd4"), 0, .65, .62, pivot);
    add(new THREE.BoxGeometry(length + 2, 14, .5), matte("#1c212c"), 0, 7, -rows * .92 - .6, pivot);
    const roof = add(new THREE.BoxGeometry(length + 3, .35, 17), matte("#d8dde6"), 0, 15.6, -rows * .92 + 6.4, pivot); roof.rotation.x = -.07;
    add(new THREE.BoxGeometry(length + 3, .28, .3), flat("#fff"), 0, 15.0, -rows * .92 + 14.7, pivot);
    const per = Math.floor(length / (small ? 1.25 : .72));
    for (let part = 0; part < 3; part += 1) {
      const list = [];
      for (let r = 0; r < rows; r += 1) for (let i = 0; i < per; i += 1) { const luck = Math.sin((i + 1) * 12.9898 + (r + seed) * 78.233) * 43758.5453 % 1; if ((i * 7 + r * 5) % 3 === part && Math.abs(luck) > .12 && Math.abs((i % 24) - 12) > .5) list.push([i, r, Math.abs(luck)]); }
      const crowd = new THREE.InstancedMesh(person, matte("#fff", { vertexColors: true }), list.length);
      list.forEach(([i, r, luck], n) => { place3.position.set((i + .5) * length / per - length / 2 + (luck - .5) * .2, 1.6 + r * .52 + (r > 9 ? 1.7 : 0), -r * .92); place3.scale.setScalar(.9 + luck * .22); place3.updateMatrix(); crowd.setMatrixAt(n, place3.matrix); crowd.setColorAt(n, tint.set(COATS[Math.floor(luck * 977) % COATS.length])); });
      pivot.add(crowd); fans.push(crowd);
    }
  }
  stand(108, 0, -41.5, 0, 19, 1); stand(74, -60.5, 0, Math.PI / 2, 19, 5); stand(74, 60.5, 0, -Math.PI / 2, 19, 9);
  const glow = tailor.canvasTexture(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.25, "rgba(225,236,255,.55)"); g.addColorStop(1, "rgba(200,220,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  for (const [x, z] of [[-66, -52], [66, -52]]) {
    add(new THREE.CylinderGeometry(.5, .8, 34, 8), matte("#7b8494"), x, 17, z);
    const panel = add(new THREE.BoxGeometry(9, 5, .6), matte("#363c48"), x, 35, z); panel.lookAt(0, 0, 0);
    for (let i = 0; i < 12; i += 1) add(new THREE.CircleGeometry(.68, 12), flat("#fff", { fog: false }), (i % 4 - 1.5) * 2.1, (Math.floor(i / 4) - 1) * 1.55, .33, panel);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, fog: false, transparent: true, depthWrite: false, opacity: .8 })); halo.position.set(x * .985, 34.6, z * .97); halo.scale.set(30, 24, 1); scene.add(halo);
  }
  const sky = add(new THREE.SphereGeometry(380, 24, 12), flat("#fff", { side: THREE.BackSide, fog: false, map: tailor.canvasTexture(16, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#050a18"); g.addColorStop(.36, "#0e1b3a"); g.addColorStop(.5, "#36507f"); g.addColorStop(1, "#1a2338"); c.fillStyle = g; c.fillRect(0, 0, w, h); }) }));
  sky.position.y = -10;

  /* Goals: the net gives way where the ball hits it -------------------------------------------- */
  const goals = [-1, 1].map(end => {
    const group = new THREE.Group(); group.position.x = end * PITCH.x; scene.add(group);
    const white = matte("#fff", { emissive: "#5a5a5a" }), h = PITCH.bar, w = PITCH.goal, d = PITCH.depth * end, pole = (x, y, z, length, axis) => { const mesh = add(new THREE.CylinderGeometry(.06, .06, length, 10), white, x, y, z, group); if (axis === "z") mesh.rotation.x = Math.PI / 2; if (axis === "x") mesh.rotation.z = Math.PI / 2; mesh.castShadow = true; return mesh; };
    for (const s of [-1, 1]) { pole(0, h / 2, s * w, h); const stay = pole(d * .5, h * .5, s * w, Math.hypot(PITCH.depth, h) * .98); stay.scale.set(.5, 1, .5); stay.rotation.z = Math.atan2(PITCH.depth, h) * end; }
    pole(0, h, 0, w * 2 + .12, "z");
    const lines = [], line = (a, b) => { const n = 6; for (let i = 0; i < n; i += 1) for (const q of [i / n, (i + 1) / n]) lines.push(...a.map((v, k) => mix(v, b[k], q))); };
    const top = d * .42;                  // the net hangs back from the bar before it falls
    for (let i = 0; i <= 36; i += 1) { const z = (i / 18 - 1) * w; line([0, h, z], [top, h * .97, z]); line([top, h * .97, z], [d, 0, z]); }
    for (let i = 0; i <= 12; i += 1) { const q = i / 12; line([mix(top, d, q), h * .97 * (1 - q), -w], [mix(top, d, q), h * .97 * (1 - q), w]); }
    for (let i = 1; i <= 4; i += 1) line([top * i / 4, h, -w], [top * i / 4, h, w]);
    for (const s of [-1, 1]) { for (let i = 0; i <= 12; i += 1) { const y = h * .97 * (1 - i / 12); line([0, y, s * w], [mix(top, d, i / 12), y, s * w]); } for (let i = 1; i < 10; i += 1) { const x = d * i / 10; line([x, 0, s * w], [x, x / d < .42 ? h * .97 : h * .97 * (1 - (x - top) / (d - top)), s * w]); } }
    const rest = new Float32Array(lines), at = new THREE.BufferAttribute(new Float32Array(lines), 3), net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", at), new THREE.LineBasicMaterial({ color: "#eef1f5", transparent: true, opacity: .5 }));
    net.frustumCulled = false; group.add(net);
    return { end, rest, at, t: 0, x: 0, y: 0, z: 0, force: 0 };
  });
  function ripple(goal, seconds) {
    if (goal.t <= 0) return;
    goal.t = Math.max(0, goal.t - seconds);
    const wave = goal.t > 0 ? Math.exp(-(1.6 - goal.t) * 2.4) * Math.cos((1.6 - goal.t) * 13) * goal.force : 0, { rest, at } = goal;
    for (let i = 0; i < rest.length; i += 3) { const near = Math.exp(-((rest[i + 1] - goal.y) ** 2 + (rest[i + 2] - goal.z) ** 2) * .9) * Math.min(1, Math.abs(rest[i]) / .9); at.array[i] = rest[i] + goal.end * wave * near; at.array[i + 1] = rest[i + 1] + wave * near * .16; }
    at.needsUpdate = true;
  }

  /* Ball, shadows, markers ----------------------------------------------------------------------- */
  const gold = (1 + Math.sqrt(5)) / 2, corners = [-1, 1].flatMap(a => [-gold, gold].flatMap(b => [[0, a, b], [a, b, 0], [b, 0, a]])).map(v => v.map(n => n / Math.hypot(1, gold)));
  const leather = tailor.canvasTexture(512, 256, (c, w, h) => {
    const data = c.createImageData(w, h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const p = x / w * Math.PI * 2, q = y / h * Math.PI, v = [-Math.cos(p) * Math.sin(q), Math.cos(q), Math.sin(p) * Math.sin(q)];
      let one = -1, two = -1;
      for (const e of corners) { const dot = e[0] * v[0] + e[1] * v[1] + e[2] * v[2]; if (dot > one) { two = one; one = dot; } else if (dot > two) two = dot; }
      const tone = one > .935 ? 26 : one > .925 || one - two < .012 ? 165 : 248, i = (y * w + x) * 4;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = tone; data.data[i + 3] = 255;
    }
    c.putImageData(data, 0, 0);
  });
  const ball = add(new THREE.SphereGeometry(1, 24, 16), matte("#fff", { map: leather, emissive: "#2c2c2c" })); ball.castShadow = true;
  const blob = new THREE.CircleGeometry(1, 20), shade = flat("#04140a", { transparent: true, opacity: small ? .42 : .2, depthWrite: false });
  const shadow = () => { const mesh = add(blob, shade); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 1; return mesh; };
  const ballShadow = shadow();
  const TRAIL = 18, trailGeometry = new THREE.BufferGeometry(), trailAt = new Float32Array(TRAIL * 6), past = [];
  trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailAt, 3));
  trailGeometry.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const trail = new THREE.Mesh(trailGeometry, flat("#fff", { side: THREE.DoubleSide, transparent: true, opacity: .32, depthWrite: false }));
  trail.frustumCulled = false; scene.add(trail);

  let kits = kitsOf([]), kitKey = "";
  const kitOf = i => (isKeeper(i) ? GOALIES[teamOf(i) - 1] : kits[teamOf(i)]);
  const men = Array.from({ length: MEN }, (_, i) => {
    const figure = tailor.figure({ kit: kitOf(i), number: i % 11 + 1, kind: i * 3 + (i > 10 ? 2 : 0), keeper: isKeeper(i) });
    figure.root.scale.setScalar(1.06);
    scene.add(figure.root);
    return { figure, shadow: shadow(), x: 0, z: 0, kick: 0, soft: false, nod: 0, speed: 0, side: 1, thrown: 0 };
  });
  function label(text, color, back) {
    const texture = tailor.canvasTexture(512, 96, (c, w) => {
      c.font = "700 50px 'Alegreya Sans', Arial, sans-serif"; const wide = Math.min(w - 20, c.measureText(text).width) + 40, x = (w - wide) / 2;
      c.fillStyle = back; c.fillRect(x, 12, wide, 68); c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, 47, w - 60);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true, fog: false })); sprite.scale.set(4.6, .86, 1); sprite.renderOrder = 6;
    return sprite;
  }
  const ringShape = new THREE.RingGeometry(.6, .76, 36), spotRing = (color, opacity = .95) => { const mesh = add(ringShape, flat(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 2; return mesh; };
  const seats = Array.from({ length: 8 }, () => ({ ring: spotRing("#fff"), sprite: null, name: "" })), target = spotRing("#ffe14d", .9);
  const arrow = add(new THREE.ConeGeometry(.2, .36, 3), flat("#ffe14d", { depthTest: false, fog: false })); arrow.rotation.x = Math.PI; arrow.renderOrder = 7;
  const bar = new THREE.Group(); scene.add(bar);
  add(new THREE.PlaneGeometry(1.7, .24), flat("#0c0f14", { depthTest: false, transparent: true, opacity: .85, fog: false }), 0, 0, 0, bar).renderOrder = 8;
  const barFill = add(new THREE.PlaneGeometry(1.6, .14), flat("#fff", { depthTest: false, transparent: true, fog: false }), 0, 0, 0, bar); barFill.renderOrder = 9;
  // Penalty: where the ball goes if you let go now. Red means over the bar.
  const aim = add(new THREE.RingGeometry(.17, .25, 28), flat("#ffe14d", { depthTest: false, transparent: true, side: THREE.DoubleSide, fog: false })); aim.rotation.y = Math.PI / 2; aim.renderOrder = 7; aim.visible = false;
  const pointer = new THREE.Group(); scene.add(pointer);
  { const wedge = new THREE.Shape(); wedge.moveTo(1.1, -.09); wedge.lineTo(2.5, -.09); wedge.lineTo(2.5, -.3); wedge.lineTo(3.3, 0); wedge.lineTo(2.5, .3); wedge.lineTo(2.5, .09); wedge.lineTo(1.1, .09); const mesh = add(new THREE.ShapeGeometry(wedge), flat("#ffe14d", { transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, fog: false }), 0, .05, 0, pointer); mesh.rotation.x = -Math.PI / 2; }

  /* Grass that flies up, and paper after a goal --------------------------------------------------------- */
  const BITS = calm ? 30 : 240, bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .09), flat("#fff", { side: THREE.DoubleSide }), BITS), live = Array.from({ length: BITS }, () => ({ t: 0 }));
  bits.frustumCulled = false; for (let i = 0; i < BITS; i += 1) bits.setColorAt(i, tint.set("#fff")); scene.add(bits);
  let nextBit = 0;
  function burst(x, y, z, count, force, colors, fall = 14, life = .6) {
    for (let i = 0; i < (calm ? count / 6 : count); i += 1) {
      const q = Math.random() * 6.28, up = Math.random();
      Object.assign(live[nextBit], { x, y, z, vx: Math.cos(q) * force * (1 - up * .6), vy: up * force + 1, vz: Math.sin(q) * force * (1 - up * .6), t: life * (.6 + Math.random() * .8), s: .6 + Math.random(), r: Math.random() * 9, fall });
      bits.setColorAt(nextBit, tint.set(colors[i % colors.length]));
      nextBit = (nextBit + 1) % BITS;
    }
    bits.instanceColor.needsUpdate = true;
  }
  const TURF = ["#3d8f3f", "#2a6a2e", "#6b5a34"];

  let jolt = 0, cheer = 0, view = { x: 0, y: 20, z: 40, tx: 0, ty: 0, tz: 0, fov: 30 }, cut = -1, clock = 0, slowFrames = 0, ratio = Math.min(small ? 1.5 : 1.75, window.devicePixelRatio || 1), width = 1, height = 1, hero = -1;
  // The last seconds of play, to show a goal again.
  let tape = [], taped = 0, replay = null;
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
    const { x, y, z } = g.ball, m = g.men[by], item = men[by];
    if (["pass", "lob", "cross", "shot", "blast"].includes(type) && m) { item.kick = 1; item.soft = type === "pass"; if (type === "blast" || type === "shot") burst(x, .05, z, 7, 2.6, TURF); }
    else if (type === "header" && m) item.nod = 1;
    else if (type === "thrown" && m) { item.kick = 1; item.thrown = .5; }
    else if (type === "post") jolt = Math.max(jolt, .18);
    else if ((type === "slide" || type === "tackle" || type === "knock") && m) burst(m.x, .08, m.z, 12, 3, TURF);
    else if (type === "goal" || type === "scored") {
      const goal = goals[x < 0 ? 0 : 1];
      Object.assign(goal, { t: 1.6, y: Math.max(.3, y), z, force: clamp(Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz) * .035, .35, 1.1) });
      cheer = 5; hero = by; jolt = .22;
      if (type === "goal") {
        const kit = kits[value]?.shirt.colors || ["#fff"];
        for (let i = 0; i < 5; i += 1) burst(goal.end * (PITCH.x - 6), 9 + i, (i - 2) * 9, 34, 6, [...kit, "#fff"], 2.2, 3.4);
        replay = { film: tape.slice(-150), at: 0, end: goal.end };
      }
    }
  }

  function lens(g, seat, seconds, again) {
    const portrait = camera.aspect < 1, bx = g.ball.x, bz = g.ball.z;
    let shot = 0, to;
    const penalty = KINDS[g.set.kind] === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot || (g.phase === PHASE.stop && g.so.on && g.so.n > 0 && g.left < 24));
    if (again) {
      // Behind the goal, low, following the ball.
      shot = 3; to = { x: again.end * (PITCH.x + 9), y: 4.4, z: bz * .35 + 7, tx: bx, ty: 1, tz: bz, fov: portrait ? 50 : 32 };
    } else if (g.phase === PHASE.goal && hero >= 0 && !calm) {
      const m = men[hero]; shot = 2; to = { x: m.x + 2, y: 3.4, z: m.z + 11, tx: m.x, ty: 1.35, tz: m.z, fov: portrait ? 44 : 30 };
    } else if (penalty) {
      const d = g.set.dir; shot = 1; to = { x: g.set.x - d * (portrait ? 13 : 9), y: portrait ? 4.6 : 2.9, z: 1.5, tx: d * PITCH.x, ty: portrait ? .8 : 1.2, tz: 0, fov: portrait ? 52 : 36 };
    } else {
      // The television camera: your own man and the ball always in the picture.
      const own = men[g.pick[seat]] || { x: bx, z: bz }, lead = clamp(g.ball.vx * .25, -4, 4), apartX = Math.abs(own.x - bx), apartZ = Math.abs(own.z - bz);
      const wide = clamp(Math.max(apartX - 15, (apartZ - 13) * 1.4) / 26, 0, 1), size = (portrait ? 1.3 : 1) * (small ? .86 : 1) * (1 + wide * .62);
      const x = clamp(mix(bx + lead, own.x, .46), portrait ? -46 : -38, portrait ? 46 : 38), z = clamp(mix(bz, own.z, .42), -24, 25);
      to = { x, y: 15.5 * size, z: z * .8 + 31 * size, tx: x, ty: .3, tz: z * .8 - 1.6, fov: portrait ? 42 : 29 };
    }
    // After a penalty the picture stays until the next one is ready.
    if (cut === 1 && g.so.on && g.phase === PHASE.stop && g.left >= 24) { shot = 1; to = { ...view }; }
    const part = shot !== cut ? 1 : 1 - Math.exp(-seconds * (shot === 0 ? 2.8 : 4));
    cut = shot;
    for (const key in to) view[key] = mix(view[key], to[key], part);
    jolt *= Math.exp(-seconds * 6);
    const wild = calm ? 0 : jolt;
    camera.position.set(view.x + Math.sin(clock * 61) * wild, view.y + Math.sin(clock * 73) * wild, view.z);
    camera.fov = view.fov;
    camera.lookAt(view.tx, view.ty, view.tz);
    camera.updateProjectionMatrix();
    aimAt.position.set(clamp(view.tx, -40, 40), 0, clamp(view.tz, -24, 24)); sun.position.set(aimAt.position.x - 26, 52, aimAt.position.z + 30);
  }

  // Everybody and the ball at one moment: now, or a picture from the tape.
  function stage(g, at, seconds, people) {
    g.men.forEach((m, i) => {
      const item = men[i], { figure } = item, [x, y, z] = at(m, i + 1);
      figure.root.visible = item.shadow.visible = !!m.on;
      if (!m.on) return;
      const moved = seconds > 0 ? Math.min(9.5, Math.hypot(x - item.x, z - item.z) / seconds) : 0;
      item.x = x; item.z = z;
      figure.root.position.set(x, 0, z); figure.root.rotation.y = -m.a;
      item.shadow.position.set(x, .015, z); item.shadow.scale.setScalar(.46);
      item.kick = Math.max(0, item.kick - seconds * 3.4); item.nod = Math.max(0, item.nod - seconds * 3); item.thrown = Math.max(0, item.thrown - seconds);
      const keeper = isKeeper(i), waits = g.phase === PHASE.set && g.set.by === i, throwing = item.thrown > 0 || (waits && KINDS[g.set.kind] === "throw"), scorer = g.phase === PHASE.goal && !keeper && teamOf(i) === g.set.team;
      const jump = item.nod ? Math.sin(item.nod * 3.14) * .45 : !m.down && !m.slide && Math.hypot(g.ball.x - x, g.ball.z - z) < 1.1 && g.ball.y > 1.95 && g.ball.y < 2.7 ? .3 : 0;
      const danger = keeper && Math.abs(g.ball.x - x) < 26 && g.hands !== i;
      if (keeper && m.slide) item.side = (Math.sign(m.vz) || 1) * (Math.cos(m.a) >= 0 ? 1 : -1);
      figure.pose({ speed: item.speed = mix(item.speed, moved, .25), seconds, time: clock + i, hold: throwing ? 0 : m.hold / HOLD, lift: y + jump, kick: item.kick, soft: item.soft, head: item.nod, slide: !keeper && m.slide ? 1 : 0, jab: m.jab > 6 ? 1 : 0, down: keeper && m.down ? 0 : m.down, dive: keeper && (m.slide || m.down) ? item.side : 0, joy: scorer ? 1 : 0, throwing: throwing ? 1 : 0, holding: g.hands === i ? 1 : 0, stance: danger && item.speed < 4.5 ? 1 : 0 });
      const s = g.pick.findIndex((who, seat) => who === i && g.people[seat]);
      figure.dress(s >= 0 ? people[s]?.outfit : null);
    });
    const [bx, by, bz] = at(g.ball, 0), r = g.ball.r * 1.12;
    ball.position.set(bx, Math.max(r, by), bz); ball.scale.setScalar(r);
    if (seconds) { const spin = Math.hypot(g.ball.vx, g.ball.vz) / g.ball.r * seconds; if (spin > .001) ball.rotateOnWorldAxis(axis.set(g.ball.vz, 0, -g.ball.vx).normalize(), Math.min(1.2, spin)); }
    ballShadow.position.set(bx, .02, bz); ballShadow.scale.setScalar(r * 1.15 / (1 + by * .1));
    const speed = Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz);
    past.unshift([bx, Math.max(r, by), bz, speed > 17 ? Math.min(1, (speed - 17) / 9) : 0]); past.length = Math.min(past.length, TRAIL);
    for (let i = 0; i < TRAIL; i += 1) { const spot = past[Math.min(i, past.length - 1)], wide = r * .7 * spot[3] * (1 - i / TRAIL); trailAt.set([spot[0], spot[1] + wide, spot[2], spot[0], spot[1] - wide, spot[2]], i * 6); }
    trailGeometry.attributes.position.needsUpdate = true;
  }
  const axis = new THREE.Vector3(), straight = from => [from.x, from.y, from.z];
  const film = g => ({ phase: PHASE.play, hands: g.hands, last: g.last, pick: g.pick, people: g.people, set: { ...g.set, by: -1 }, so: g.so, ball: { ...g.ball }, men: g.men.map(m => ({ on: m.on, x: m.x, y: m.y, z: m.z, vz: m.vz, a: m.a, hold: m.hold, slide: m.slide, jab: m.jab, down: m.down })) });

  // people: per seat { name, face, outfit } or null.
  function draw({ game: g, drift, seat }, seconds, people) {
    clock += seconds;
    const key = JSON.stringify(people.map(p => p?.outfit?.shirt || null));
    if (key !== kitKey) { kitKey = key; kits = kitsOf(people); men.forEach((item, i) => item.figure.team(kitOf(i))); }
    if (g.phase === PHASE.play && (taped += seconds) >= 1 / 40) { taped = 0; tape.push(film(g)); if (tape.length > 170) tape.shift(); }
    if (g.phase === PHASE.set || g.so.on) { tape = []; replay = null; }
    // Four seconds after the goal it is shown once more, a little slower.
    let again = null;
    if (replay && g.phase === PHASE.goal && g.left < 5.2 * 60 && replay.film.length > 30 && !calm) {
      const from = Math.max(0, replay.film.length - 105);
      replay.at += seconds * 25;
      const n = from + Math.floor(replay.at);
      if (n < replay.film.length) again = { g: replay.film[n], end: replay.end };
      else if (replay.at < replay.film.length - from + 22) { again = { g: replay.film.at(-1), end: replay.end }; if (!replay.hit) { replay.hit = true; goals[replay.end < 0 ? 0 : 1].t = 1.6; } } else replay = null;
    }
    const at = (from, i) => { const d = drift[i]; return d ? [from.x + d[0], Math.max(0, from.y + d[1]), from.z + d[2]] : [from.x, from.y, from.z]; };
    if (again) stage(again.g, straight, seconds, people); else stage(g, at, seconds, people);

    const plain = !again && cut !== 2;
    seats.forEach((item, s) => {
      const i = g.people[s] ? g.pick[s] : -1, m = plain && i >= 0 && g.men[i].on ? men[i] : null, who = people[s];
      item.ring.visible = !!m;
      if (who && item.name !== who.name) { item.sprite?.removeFromParent(); item.sprite?.material.map.dispose(); item.name = who.name; item.sprite = label(who.name.slice(0, 18), "#fff", "rgba(10, 14, 22, .78)"); scene.add(item.sprite); }
      if (item.sprite) item.sprite.visible = !!m && s !== seat;
      if (!m) return;
      item.ring.position.set(m.x, .04, m.z); item.ring.material.color.set(s === seat ? "#ffe14d" : kits[s < 4 ? 1 : 2].shirt.colors[0]);
      item.sprite?.position.set(m.x, 2.7, m.z);
    });
    // Whoever your pass is meant for, or who is asking you for it.
    const mine = g.people[seat] ? men[g.pick[seat]] : null, own = g.men[g.pick[seat]], to = g.to >= 0 && g.last === g.pick[seat] ? men[g.to] : null;
    target.visible = plain && !!to; if (to) { target.position.set(to.x, .04, to.z); target.scale.setScalar(1.15 + Math.sin(clock * 9) * .1); }
    arrow.visible = plain && !!mine && !!own?.on && !cut;
    if (mine) { arrow.position.set(mine.x, 2.5 + Math.sin(clock * 5) * .05, mine.z); arrow.rotation.y = clock * 1.6; }
    aim.visible = plain && !!mine && KINDS[g.set.kind] === "penalty" && g.phase === PHASE.set && g.set.by === g.pick[seat];
    if (aim.visible) { const part = own.hold / HOLD, side = ((g.held[seat] >> 5 & 31) - 15) / 15, high = .2 + part * part * 2.25; aim.position.set(g.set.dir * PITCH.x, high, side * (PITCH.goal - .42)); aim.material.color.set(high > PITCH.bar - .2 ? "#ff3b3b" : "#ffe14d"); }
    bar.visible = plain && !!own?.hold && !!mine;
    if (bar.visible) { const part = own.hold / HOLD; bar.position.set(mine.x, cut === 1 ? 2.35 : 2.95, mine.z); bar.quaternion.copy(camera.quaternion); barFill.scale.x = Math.max(.02, part); barFill.position.x = -.8 * (1 - part); barFill.material.color.set(own.act === ACT.shoot && part > .82 ? "#ff3b3b" : own.act === ACT.shoot ? "#ffe14d" : "#fff"); }
    pointer.visible = plain && !!own && taking(g, g.pick[seat]) && KINDS[g.set.kind] !== "penalty";
    if (pointer.visible) { pointer.position.set(mine.x, 0, mine.z); pointer.rotation.y = -own.a; }

    for (const goal of goals) ripple(goal, seconds);
    if (bits.visible = live.some(bit => bit.t > 0)) {
      live.forEach((bit, i) => {
        if (bit.t > 0) { bit.t -= seconds; bit.vy = Math.max(-bit.fall * .9, bit.vy - bit.fall * seconds); bit.vx *= 1 - seconds; bit.vz *= 1 - seconds; bit.x += bit.vx * seconds; bit.y = Math.max(.03, bit.y + bit.vy * seconds); bit.z += bit.vz * seconds; place3.position.set(bit.x, bit.y, bit.z); place3.rotation.set(bit.r + bit.t * 6, bit.r, bit.t * 5); place3.scale.setScalar(bit.t > 0 ? bit.s * Math.min(1, bit.t * 3) : 0); } else place3.scale.setScalar(0);
        place3.updateMatrix(); bits.setMatrixAt(i, place3.matrix);
      });
      place3.rotation.set(0, 0, 0);
      bits.instanceMatrix.needsUpdate = true;
    }
    cheer = Math.max(0, cheer - seconds);
    fans.forEach((crowd, i) => { crowd.position.y = calm ? 0 : Math.max(0, Math.sin(clock * (cheer ? 8 + i % 3 : 1.6) + i * 1.9)) * (cheer ? .42 : .05); });

    lens(again?.g || g, seat, seconds, again);
    renderer.render(scene, camera);
    // A slow computer gets fewer pixels instead of fewer frames, and then no shadows.
    if (!document.hidden && seconds > .028) slowFrames += 1; else slowFrames = Math.max(0, slowFrames - .5);
    if (slowFrames > 45) { slowFrames = 0; if (ratio > .75) { ratio = Math.max(.75, ratio * .8); resize(); } else if (sun.castShadow) { sun.castShadow = false; shade.opacity = .42; } }
    return { again: !!again };
  }

  return {
    draw, react, resize, shot: () => cut, kits: () => kits, info: () => renderer.info.render,
    free() { watcher.disconnect(); tailor.free(); scene.traverse(node => { node.geometry?.dispose?.(); const list = node.material ? [node.material].flat() : []; list.forEach(item => { item.map?.dispose?.(); item.dispose(); }); }); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
}
