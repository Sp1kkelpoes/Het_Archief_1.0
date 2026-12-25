// Draws the football match in 3D: the stadium, the footballers, the ball and the replay of a
// goal. Knows nothing about rules; it shows what the engine says.
import { PITCH, PHASE, KINDS, MEN, HOLD, ACT, GUNS, BARREL, TALL, shotOf, teamOf, isKeeper, taking, preview } from "./voetbal-engine.js?v=editie-13";
import { createTailor } from "./speler.js?v=editie-13";
import { createBodies } from "./lijf.js?v=editie-13";
import { createArsenal } from "./wapens.js?v=editie-13";
import { lookOf } from "./cosmetica.js?v=editie-13";
import { createBlood } from "./voetbal-bloed.js?v=editie-13";
import { createGrass } from "./voetbal-gras.js?v=editie-13";
import { createLens } from "./voetbal-shader.js?v=editie-13";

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

// How many pixels per point, how sharp the shadows are, and whether it may lower that itself.
const QUALITY = { auto: { ratio: 1.75, shadow: 2048, adapt: true }, low: { ratio: .8, shadow: 1024 }, mid: { ratio: 1.25, shadow: 2048 }, high: { ratio: 2, shadow: 4096 } };
const CROWD = { full: 1, half: .5, none: 0 }, ZOOM = { far: 1.28, mid: .84, near: .6 }, FLOPPY = { off: 0, on: 1, extra: 2 };

// The model for each number in GUNS, and how much bigger than life a loose grenade is.
const MODELS = [null, "ak", "shotgun", "minigun", "sniper", "deagle", "katana", "grenade", "bazooka", "knife"], BIG = 1.35;
// Where a weapon sits when you look over it yourself: right, down, away, and where the other hand holds it.
const HELD = [null, [.15, -.17, -.34, .27, .0], [.15, -.17, -.34, .33, -.01], [.2, -.3, -.42, .28, .12], [.13, -.165, -.32, .31, -.01], [.1, -.15, -.5, .0, -.03], [.2, -.24, -.44, -.13, -.0], [.22, -.2, -.42], [.17, -.2, -.24, .21, -.01], [.2, -.2, -.42]];

// Down the sights: how high the line of sight runs over the grip, how far away you hold it, and how
// much of the pitch is left in the picture. The sniper has glass.
const SIGHTS = { 1: [.0985, -.2, 40], 2: [.0785, -.17, 48], 3: [.24, -.44, 52], 4: [.108, -.1, 11], 5: [.0815, -.42, 46], 8: [.225, -.34, 46] };

// human: the body from loadBodies in lijf.js.
export function createField(canvas, THREE, human, { calm = false, look = {} } = {}) {
  const small = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor("#0a1020");
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .3, 500), tailor = createTailor(THREE), bodies = createBodies(THREE, human, { fine: small ? .72 : 1 }), arsenal = createArsenal(THREE, renderer);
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
    const mesh = add(new THREE.BoxGeometry(length, .95, .12), [0, 1, 2, 3, 4, 5].map(i => (i === 4 ? flat("#fff", { map }) : matte("#22262e"))), x, .48, z); mesh.rotation.y = turn; mesh.castShadow = true; return mesh;
  }
  board(106, 0, -PITCH.edgeZ - .2, 0, 0); board(68, -PITCH.edgeX - .2, 0, Math.PI / 2, 1); board(68, PITCH.edgeX + .2, 0, -Math.PI / 2, 2);
  // The television camera stands on this side. You only see it when you are on the pitch yourself.
  const south = [board(106, 0, PITCH.edgeZ + .2, Math.PI, 3)];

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
    const roof = add(new THREE.BoxGeometry(length + 3, .35, 17), matte("#5d6470"), 0, 15.6, -rows * .92 + 6.4, pivot); roof.rotation.x = -.07;
    add(new THREE.BoxGeometry(length + 3, .28, .3), flat("#fff"), 0, 15.0, -rows * .92 + 14.7, pivot);
    const per = Math.floor(length / (small ? 1.25 : .72));
    for (let part = 0; part < 3; part += 1) {
      const list = [];
      for (let r = 0; r < rows; r += 1) for (let i = 0; i < per; i += 1) { const luck = Math.sin((i + 1) * 12.9898 + (r + seed) * 78.233) * 43758.5453 % 1; if ((i * 7 + r * 5) % 3 === part && Math.abs(luck) > .12 && Math.abs((i % 24) - 12) > .5) list.push([i, r, Math.abs(luck)]); }
      // In no order, so half a crowd is spread over the whole stand.
      list.sort((a, b) => a[2] * 7919 % 1 - b[2] * 7919 % 1);
      const crowd = new THREE.InstancedMesh(person, matte("#fff", { vertexColors: true }), list.length);
      list.forEach(([i, r, luck], n) => { place3.position.set((i + .5) * length / per - length / 2 + (luck - .5) * .2, 1.6 + r * .52 + (r > 9 ? 1.7 : 0), -r * .92); place3.scale.setScalar(.9 + luck * .22); place3.updateMatrix(); crowd.setMatrixAt(n, place3.matrix); crowd.setColorAt(n, tint.set(COATS[Math.floor(luck * 977) % COATS.length])); });
      crowd.userData.all = list.length; pivot.add(crowd); fans.push(crowd);
    }
    return pivot;
  }
  stand(108, 0, -41.5, 0, 19, 1); stand(74, -60.5, 0, Math.PI / 2, 19, 5); stand(74, 60.5, 0, -Math.PI / 2, 19, 9); south.push(stand(108, 0, 41.5, Math.PI, small ? 10 : 19, 13));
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
  // The ball is soft too: it goes flat for a moment where it is hit.
  const ballBody = new THREE.Group(), dent = { at: 0, v: 0, x: 0, y: 1, z: 0 }; scene.add(ballBody);
  const ball = add(new THREE.SphereGeometry(1, 24, 16), matte("#fff", { map: leather, emissive: "#2c2c2c" }), 0, 0, 0, ballBody); ball.castShadow = true;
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
    const figure = bodies.figure({ kit: kitOf(i), number: i % 11 + 1, kind: i * 3 + (i > 10 ? 2 : 0), keeper: isKeeper(i) });
    scene.add(figure.root);
    figure.mesh.material.envMap = arsenal.envMap; figure.mesh.material.envMapIntensity = .42;
    return { figure, shadow: shadow(), x: 0, z: 0, kick: 0, soft: false, nod: 0, speed: 0, side: 1, thrown: 0, limp: false, recoil: 0, armed: 0, tag: null, tagKey: "" };
  });
  // "Kees (BOT)": the name in white, what he is in a colour.
  const TAGS = { BOT: "#b9c0cc", PLAYER: "#ffe14d", GEM: "#7fd4ff" };
  function label(name, tag) {
    const texture = tailor.canvasTexture(640, 96, (c, w) => {
      c.font = "800 50px 'Alegreya Sans', Arial, sans-serif"; c.textBaseline = "middle"; c.textAlign = "left";
      const end = ` (${tag})`, tail = c.measureText(end).width, body = Math.min(w - 60 - tail, c.measureText(name).width), wide = body + tail + 36, x = (w - wide) / 2;
      c.fillStyle = "rgba(10, 14, 22, .8)"; c.fillRect(x, 12, wide, 68); c.fillStyle = TAGS[tag] || "#fff"; c.fillRect(x, 74, wide, 6);
      c.fillText(end, x + 18 + body, 45); c.fillStyle = "#fff"; c.fillText(name, x + 18, 45, body);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true, fog: false })); sprite.scale.set(5.2, .78, 1); sprite.renderOrder = 6; sprite.layers.set(1);
    scene.add(sprite);
    return sprite;
  }
  const ringShape = new THREE.RingGeometry(.6, .76, 36), spotRing = (color, opacity = .95) => { const mesh = add(ringShape, flat(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 2; return mesh; };
  const seats = Array.from({ length: 8 }, () => ({ ring: spotRing("#fff") })), target = spotRing("#ffe14d", .9);
  const arrow = add(new THREE.ConeGeometry(.2, .36, 3), flat("#ffe14d", { depthTest: false, fog: false })); arrow.rotation.x = Math.PI; arrow.renderOrder = 7;
  const bar = new THREE.Group(); scene.add(bar);
  add(new THREE.PlaneGeometry(1.7, .24), flat("#0c0f14", { depthTest: false, transparent: true, opacity: .85, fog: false }), 0, 0, 0, bar).renderOrder = 8;
  const barFill = add(new THREE.PlaneGeometry(1.6, .14), flat("#fff", { depthTest: false, transparent: true, fog: false }), 0, 0, 0, bar); barFill.renderOrder = 9;
  // Penalty: where the ball goes if you let go now. Red means over the bar.
  const aim = add(new THREE.RingGeometry(.17, .25, 28), flat("#ffe14d", { depthTest: false, transparent: true, side: THREE.DoubleSide, fog: false })); aim.rotation.y = Math.PI / 2; aim.renderOrder = 7; aim.visible = false;
  // While you charge a kick: the way the ball will go, and where it comes down.
  // A broad band with arrows that run along it, and a big one at the end.
  const band = tailor.canvasTexture(128, 64, (c, w, h) => { c.fillStyle = "#0b0e14"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.fillRect(0, 7, w, h - 14); c.fillStyle = "#0b0e14"; c.beginPath(); c.moveTo(34, 11); c.lineTo(62, 11); c.lineTo(94, h / 2); c.lineTo(62, h - 11); c.lineTo(34, h - 11); c.lineTo(66, h / 2); c.fill(); });
  band.wrapS = THREE.RepeatWrapping; band.anisotropy = 8;
  const tip = new THREE.Shape(); tip.moveTo(0, -.72); tip.lineTo(1.25, 0); tip.lineTo(0, .72); tip.lineTo(.22, 0);
  const tipMesh = scale => { const node = new THREE.Mesh(new THREE.ShapeGeometry(tip), flat(scale > 1 ? "#0b0e14" : "#fff", { depthTest: false, side: THREE.DoubleSide, transparent: true, fog: false })); node.scale.setScalar(scale); node.position.x = scale > 1 ? -.14 : 0; node.renderOrder = scale > 1 ? 5 : 6; return node; }, tipFront = tipMesh(1), arrowhead = new THREE.Group(); arrowhead.add(tipMesh(1.24), tipFront); arrowhead.visible = false; scene.add(arrowhead);
  const REACH = 44, routeMap = new Float32Array(REACH * 4), route = new THREE.BufferGeometry(), routeAt = new Float32Array(REACH * 6), routeInk = new Float32Array(REACH * 8);
  route.setAttribute("position", new THREE.BufferAttribute(routeAt, 3)); route.setAttribute("color", new THREE.BufferAttribute(routeInk, 4)); route.setAttribute("uv", new THREE.BufferAttribute(routeMap, 2)); route.setIndex(Array.from({ length: REACH - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const guide = new THREE.Mesh(route, new THREE.MeshBasicMaterial({ map: band, vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false })); guide.frustumCulled = false; guide.renderOrder = 5; guide.visible = false; scene.add(guide);
  const landing = spotRing("#fff", .95);
  function drawGuide(path, part, shot, half = .3) {
    const count = Math.min(REACH, path.length); tint.set(shot ? part > .82 ? "#ff3b3b" : "#ffe14d" : "#ffffff");
    let far = 0, was = null;
    band.offset.x = calm ? 0 : -clock * 1.6 % 1;
    for (let i = 0; i < REACH; i += 1) {
      const n = Math.min(i, count - 1), p = path[n], next = path[Math.min(count - 1, n + 1)], before = path[Math.max(0, n - 1)], dx = next[0] - before[0], dz = next[2] - before[2], d = Math.hypot(dx, dz) || 1, y = p[1] + .03;
      if (was) far += Math.hypot(p[0] - was[0], p[2] - was[2]); was = p; routeMap.set([far / 1.35, 0, far / 1.35, 1], i * 4);
      routeAt.set([p[0] - dz / d * half, y, p[2] + dx / d * half, p[0] + dz / d * half, y, p[2] - dx / d * half], i * 6);
      const ink = n < 1 ? .2 : .92;
      routeInk.set([tint.r, tint.g, tint.b, ink, tint.r, tint.g, tint.b, ink], i * 8);
    }
    route.attributes.position.needsUpdate = route.attributes.color.needsUpdate = route.attributes.uv.needsUpdate = true;
    const end = path[count - 1], from = path[Math.max(0, count - 3)];
    arrowhead.position.set(end[0], end[1] + .04, end[2]); arrowhead.rotation.set(-Math.PI / 2, 0, -Math.atan2(end[2] - from[2], end[0] - from[0])); tipFront.material.color.copy(tint);
    landing.position.set(end[0], .05, end[2]); landing.scale.setScalar(.6); landing.material.color.copy(tint);
  }
  const pointer = new THREE.Group(); scene.add(pointer);
  { const wedge = new THREE.Shape(); wedge.moveTo(1.1, -.09); wedge.lineTo(2.5, -.09); wedge.lineTo(2.5, -.3); wedge.lineTo(3.3, 0); wedge.lineTo(2.5, .3); wedge.lineTo(2.5, .09); wedge.lineTo(1.1, .09); const mesh = add(new THREE.ShapeGeometry(wedge), flat("#ffe14d", { transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, fog: false }), 0, .05, 0, pointer); mesh.rotation.x = -Math.PI / 2; }

  /* Shooting: a flash, a line of light, rockets and a ball of fire -------------------------------- */
  const LINES = 24, beam = new THREE.BoxGeometry(1, .035, .035), tracers = Array.from({ length: LINES }, () => { const mesh = add(beam, flat("#fff3b0", { transparent: true, depthWrite: false, fog: false })); mesh.visible = false; return { mesh, t: 0 }; });
  const flash = new THREE.SpriteMaterial({ map: glow, fog: false, transparent: true, depthWrite: false, color: "#ffd873", blending: THREE.AdditiveBlending }), flashes = Array.from({ length: 10 }, () => { const sprite = new THREE.Sprite(flash.clone()); sprite.visible = false; scene.add(sprite); return { sprite, t: 0, long: 1, size: 1 }; });
  const bombs = Array.from({ length: 8 }, () => { const mesh = arsenal.weapon("grenade"); mesh.visible = false; mesh.scale.setScalar(BIG); scene.add(mesh); return mesh; }), rockets = Array.from({ length: 8 }, () => { const mesh = tailor.build([["cyl", [.085, .085, .5], "#e8e8e4", [0, 0, 0], [0, 0, 1.5708]], ["cone", [.1, .24, 10], "#e60012", [.36, 0, 0], [0, 0, -1.5708]], ["box", [.14, .02, .34], "#22252b", [-.22, 0, 0]], ["box", [.14, .34, .02], "#22252b", [-.22, 0, 0]]]); mesh.visible = false; mesh.scale.setScalar(1.5); scene.add(mesh); return mesh; });
  const sights = add(new THREE.PlaneGeometry(1, .05), flat("#ff3b30", { transparent: true, opacity: .5, depthWrite: false, fog: false })); sights.visible = false; sights.renderOrder = 3;
  // The way of a blade: a bright slice that fades.
  const slice = new THREE.RingGeometry(1.1, 2.5, 20, 1, -1.1, 2.2), sweeps = Array.from({ length: 4 }, () => { const mesh = add(slice, flat("#ffffff", { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.visible = false; mesh.rotation.x = -Math.PI / 2; return { mesh, t: 0, start(x, z, angle) { this.t = .16; mesh.visible = true; mesh.position.set(x, 1.2, z); mesh.rotation.set(-Math.PI / 2, 0, -angle); } }; });
  let nextLine = 0, nextFlash = 0, nextSweep = 0;

  /* Blood on the grass and limbs that fly ---------------------------------------------------------- */
  const fluid = createBlood(renderer, THREE, scene, { small, calm }), blades = small ? null : createGrass(THREE, scene, { map: grass, wide: WIDE, deep: DEEP, wet: fluid.map, wetWide: fluid.wide, wetDeep: fluid.deep, calm });
  let lush = true;
  let blood = true, mess = 1, figureOn = [];
  const loose = [], ballSole = { wet: 0, way: 0 };
  // Whoever stands close gets it on his clothes.
  function gush(x, y, z, count, force, dx, dy, dz, wild) {
    if (!blood) return;
    fluid.gush(x, y, z, Math.round(count * mess), force, dx, dy, dz, wild);
    if (count > 8) men.forEach((item, i) => { if (figureOn[i] && Math.hypot(item.x - x, item.z - z) < 1.7) item.figure.soak(.28 * mess); });
  }
  // A head that bursts: nothing whole is left of it but the eyes.
  function pop(x, y, z, m) {
    gush(x, y, z, 60, 5, 0, .8, 0, 1); scraps(x, y, z, 9, 3.4);
    for (const s of [-1, 1]) { const eye = tailor.build([["ball", [.03], "#f7f3ea", [0, 0, 0]], ["ball", [.015], "#2a5a8a", [.021, 0, 0]], ["ball", [.008], "#050505", [.031, 0, 0]]]); eye.position.set(x, y, z + s * .05); release(eye, { vx: m.vx, vz: m.vz }); }
  }
  // Scraps of meat, with a bit of bone here and there.
  function scraps(x, y, z, count, force) {
    if (!blood || calm) return;
    for (let i = 0; i < count * mess; i += 1) {
      const piece = tailor.build([["ball", [.035 + Math.random() * .03, 1, .7, .6], i % 2 ? "#7d0a10" : "#a3121a", [0, 0, 0]], ...(i % 3 ? [] : [["cyl", [.012, .012, .13], "#efe6d2", [.02, .02, 0], [.4, 0, 1]]])]);
      piece.position.set(x, y, z); release(piece, { vx: (Math.random() - .5) * force * 2, vz: (Math.random() - .5) * force * 2 });
    }
  }
  const gone = ({ piece }) => { piece.removeFromParent(); piece.userData.free?.(); };
  // fly: exactly how it leaves; without it that is a matter of luck.
  function release(piece, m, fly = null) {
    scene.add(piece); loose.push({ piece, dry: !!fly, vx: fly ? fly[0] : (m.vx || 0) * .8 + (Math.random() - .5) * 5, vy: fly ? fly[1] : 3 + Math.random() * 3.5, vz: fly ? fly[2] : (m.vz || 0) * .8 + (Math.random() - .5) * 5, sx: (Math.random() - .5) * 16, sz: (Math.random() - .5) * 16, t: 0, drip: 0 });
    if (loose.length > (small ? 24 : 130)) gone(loose.shift());
  }
  function tumble(seconds) {
    for (const item of loose) {
      const { piece } = item, p = piece.position;
      item.t += seconds;
      if (item.t > 26) continue;
      const flat = item.dry ? .015 : .07, lies = p.y <= flat && Math.abs(item.vy) < .8;
      if (!lies) { item.vy -= 13 * seconds; p.y += item.vy * seconds; piece.rotation.x += item.sx * seconds; piece.rotation.z += item.sz * seconds; if (!item.dry && (item.drip += seconds) > .03) { item.drip = 0; if (item.t < 3) gush(p.x, p.y, p.z, 1, .7); } }
      p.x += item.vx * seconds; p.z += item.vz * seconds;
      if (p.y < .12 && blood && !item.dry) { const d = Math.hypot(item.vx, item.vz) * seconds; fluid.smear(p.x, p.z, item.vx * seconds, item.vz * seconds, .13); if ((item.way = (item.way || 0) + d) > .09) { item.way = 0; if (item.t < 5) fluid.splat(p.x, p.z, .07, .3, item.vx, item.vz, 1.5); } }
      if (p.y < flat) { p.y = flat; if (item.vy < -1 && blood && !item.dry) fluid.splat(p.x, p.z, .1 + Math.random() * .08, .7, item.vx, item.vz, 1.6); item.vy *= -.38; item.vx *= .55; item.vz *= .55; item.sx *= .5; item.sz *= .5; }
      if (lies) { const slow = Math.exp(-seconds * 5); item.vx *= slow; item.vz *= slow; }
    }
    while (loose.length && loose[0].t > 26) gone(loose.shift());
  }
  function shine(x, y, z, size, long, color) { const item = flashes[nextFlash = (nextFlash + 1) % flashes.length]; Object.assign(item, { t: long, long, size }); item.sprite.material.color.set(color); item.sprite.position.set(x, y, z); item.sprite.visible = true; }
  // Where his barrel ends: what you see of it yourself, or what he holds.
  const mouth = new THREE.Vector3();
  function muzzleOf(by, long) { if (by === viewer.self && viewer.first) return viewer.muzzle(mouth, long); return men[by].figure.muzzle(mouth, long); }
  function shotLine(by, value) {
    const { gun: number, angle, far, tilt } = shotOf(value), gun = GUNS[number], { kind } = gun, item = men[by], cx = Math.cos(angle), cz = Math.sin(angle), flat = Math.cos(tilt), long = [0, .62, .66, .72, .82, .2, 0, 0, .5, 0][number] || .3;
    item.recoil = 1; if (by === viewer.self) { viewer.kick = 1; viewer.swing = 0; }
    if (kind === "throw") return;
    if (kind !== "blade") { muzzleOf(by, long); shine(mouth.x, mouth.y, mouth.z, (gun.push > 5 || kind === "rocket" ? 2 : 1.05) * (by === viewer.self && cut === 4 ? .5 : 1), .055, "#ffd08a"); }
    if (gun.stab) {
      if (!far) return;
      const px = item.x + cx * far, pz = item.z + cz * far, other = men.find((o, k) => k !== by && figureOn[k] && Math.hypot(o.x - px, o.z - pz) < .7);
      if (!other) return;
      // Into the belly and out again: he folds, and it comes out the way the knife went.
      const low = other.figure.limp(), high = low ? .3 : clamp(BARREL + Math.tan(tilt) * far, .4, 2.1);
      other.figure.hit(cx * 9, 0, cz * 9, .16); if (low) other.figure.shove(cx * 1.5 + (Math.random() - .5) * 3, 2.6, cz * 1.5 + (Math.random() - .5) * 3);
      if (blood) other.figure.wound(cx, cz, high / 1.2 - .965, .07);
      other.stuck = .45; other.bleed = Math.max(other.bleed || 0, 5);
      gush(px - cx * .15, high, pz - cz * .15, 26, 2.6, -cx * .8, .45, -cz * .8, .5); gush(px + cx * .2, high, pz + cz * .2, 10, 3.4, cx, .3, cz, .3); men[by].figure.soak(.6 * mess);
      return;
    }
    if (kind === "blade") { sweeps[nextSweep = (nextSweep + 1) % sweeps.length].start(item.x, item.z, angle); if (far) wound(item.x + cx * far, item.z + cz * far, cx, cz, 5, BARREL + Math.tan(tilt) * far); return; }
    if (kind === "rocket") { burst(item.x - cx, 1.5, item.z - cz, 10, 3, ["#fff", "#c9ced8"], 3, .7); jolt = Math.max(jolt, .1); return; }
    // The empty case jumps out to the right.
    if (!calm) { const shell = number === 2 ? SHELLS[1] : SHELLS[0], piece = shell.clone(); piece.position.set(mouth.x - cx * long * .9, mouth.y + .03, mouth.z - cz * long * .9); release(piece, null, [-cz * (2 + Math.random()), 2 + Math.random() * 1.4, cx * (2 + Math.random())]); }
    for (const off of kind === "cone" ? [-.14, -.07, 0, .07, .14] : [0]) {
      const line = tracers[nextLine = (nextLine + 1) % LINES], q = angle + off, ex = item.x + Math.cos(q) * far, ey = Math.max(.02, BARREL + Math.tan(tilt + off * .4) * far), ez = item.z + Math.sin(q) * far;
      line.t = .07; line.mesh.visible = true; toAt.set(ex, ey, ez); line.mesh.position.copy(mouth).lerp(toAt, .5); line.mesh.scale.set(Math.max(.5, mouth.distanceTo(toAt)), .5, .5); line.mesh.quaternion.setFromUnitVectors(AHEAD, toAt.sub(mouth).normalize());
      if (ey < .06) { burst(ex, .05, ez, kind === "cone" ? 4 : 8, 2.4, TURF, 13, .5); }
    }
    jolt = Math.max(jolt, by === viewer.self || cut !== 4 ? (gun.push > 5 ? .09 : .025) * (cut === 4 ? .35 : 1) : 0);
    const level = away => BARREL + Math.tan(tilt) * away;
    if (kind === "cone" || gun.through) { men.forEach((other, k) => { const dx = other.x - item.x, dz = other.z - item.z, along = dx * cx + dz * cz, high = level(along); if (k !== by && along > .3 && along < far && high < TALL + .3 && high > -.2 && Math.abs(dx * cz - dz * cx) < .5 + (kind === "cone" ? along * .17 : 0)) wound(other.x, other.z, cx, cz, 8, high); }); return; }
    if (far * flat < gun.far - 1 && level(far) > .06) wound(item.x + cx * far, item.z + cz * far, cx, cz, gun.push, level(far));
  }
  const AHEAD = new THREE.Vector3(1, 0, 0), toAt = new THREE.Vector3();
  const SHELLS = [["#c9973a", .009, .045], ["#b0202a", .016, .06]].map(([color, thick, long]) => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, long, 8), new THREE.MeshStandardMaterial({ color, metalness: .8, roughness: .3, envMap: arsenal.envMap })); mesh.rotation.z = Math.PI / 2; return mesh; });
  // Something hit somebody there, or else the ball: splinters.
  function wound(x, z, cx, cz, force, at = 1.3) {
    const near = men.find((other, k) => figureOn[k] && Math.hypot(other.x - x, other.z - z) < .8), high = near?.figure.limp() ? .3 : clamp(at, .15, 2.1);
    if (near) near.figure.hit(cx * force, 0, cz * force, (high / 1.2 - .965) * .8);
    if (near && blood) { near.bleed = Math.max(near.bleed || 0, 3); near.figure.soak(.35 * mess); near.figure.wound(cx, cz, high / 1.2 - .965, .035 + force * .006); near.figure.wound(-cx, -cz, high / 1.2 - .965, .05 + force * .009); gush(x + cx * .15, high, z + cz * .15, 12 + force * 3, 3.2 + force * .5, cx, .22, cz, .32); gush(x - cx * .1, high, z - cz * .1, 5, 1.8, -cx, .4, -cz, .6); if (force > 7) scraps(x, high, z, 2, 2.5); } else if (!near) burst(x, high, z, 4, 2.6, ["#fff", "#ffe9a8", "#111"], 10, .35);
  }
  function explode(value) {
    const x = Math.floor(value / 1e4) / 10 - 60, z = value % 1e4 / 10 - 60;
    shine(x, 1.2, z, 13, .32, "#ffb04a"); shine(x, 1.6, z, 8, .5, "#fff2c8");
    burst(x, .4, z, 46, 9, ["#ffb04a", "#ff5a2a", "#fff2c8", "#2a2d33"], 11, .9); burst(x, .1, z, 30, 6, TURF, 14, 1);
    jolt = Math.max(jolt, .5);
  }

  /* Grass that flies up, and paper after a goal --------------------------------------------------------- */
  const BITS = calm ? 30 : 320, bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .09), flat("#fff", { side: THREE.DoubleSide }), BITS), live = Array.from({ length: BITS }, () => ({ t: 0 }));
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

  let jolt = 0, cheer = 0, view = { x: 0, y: 20, z: 40, tx: 0, ty: 0, tz: 0, fov: 30 }, cut = -1, clock = 0, slowFrames = 0, ratio = 1, width = 1, height = 1, hero = -1, zoom = 1, floppy = 1, soft = 1, names = "near", adapt = true;
  const lensGlass = createLens(renderer, THREE);
  // The last seconds of play, to show a goal again.
  let tape = [], taped = 0, replay = null;
  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    width = Math.max(1, box.width); height = Math.max(1, box.height);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    lensGlass.resize(Math.round(width * ratio), Math.round(height * ratio));
    camera.aspect = width / height;
  }
  // Quality, crowd, shadows and the shader can change during the match.
  // From the pitch to the screen, in client pixels.
  const flatAt = new THREE.Vector3();
  function project(x, y, z) { flatAt.set(x, y, z).project(camera); const box = canvas.getBoundingClientRect(); return { x: box.left + (flatAt.x + 1) / 2 * box.width, y: box.top + (1 - flatAt.y) / 2 * box.height, seen: flatAt.z < 1 && Math.abs(flatAt.x) < 1 && Math.abs(flatAt.y) < 1 }; }
  function setLook(next = {}) {
    const wish = QUALITY[next.quality] || QUALITY.auto, shadows = next.shadow !== "off" && next.quality !== "low" && !(small && next.quality !== "high");
    ratio = Math.min(small ? Math.min(1.5, wish.ratio) : wish.ratio, wish.ratio < 1 ? wish.ratio : window.devicePixelRatio || 1); adapt = !!wish.adapt; slowFrames = 0;
    if (sun.shadow.mapSize.x !== wish.shadow) { sun.shadow.mapSize.set(wish.shadow, wish.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    sun.castShadow = shadows; shade.opacity = shadows ? .2 : .42;
    fans.forEach(crowd => { crowd.count = Math.round(crowd.userData.all * (CROWD[next.crowd] ?? 1) * (next.quality === "low" ? .5 : 1)); });
    zoom = ZOOM[next.zoom] || 1; floppy = FLOPPY[next.floppy] ?? 1; soft = calm ? 0 : { off: 0, on: 1, extra: 2 }[next.soft] ?? 1;
    mess = [0, .35, .6, .8, 1, 1.4, 1.9, 2.5, 3.2, 4, 5][next.gore ?? 5] ?? 1; blood = mess > 0; fluid.show(blood); if (!blood) { loose.splice(0).forEach(gone); men.forEach(item => item.figure.wash()); } names = next.names || "near";
    lensGlass.choose(next.shader || "none", calm); lush = next.quality !== "low";
    resize();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas.parentElement);
  setLook(look);

  // What just happened, for the eye.
  function react(type, by, value, g) {
    const { x, y, z } = g.ball, m = g.men[by], item = men[by];
    if (["pass", "lob", "cross", "shot", "blast"].includes(type) && m) { item.kick = 1; item.soft = type === "pass"; if (type === "blast" || type === "shot") burst(x, .05, z, 7, 2.6, TURF); }
    else if (type === "swing" && m) { item.kick = 1; item.soft = false; }
    else if (type === "header" && m) item.nod = 1;
    else if (type === "thrown" && m) { item.kick = 1; item.thrown = .5; }
    else if (type === "post") jolt = Math.max(jolt, .18);
    else if ((type === "slide" || type === "tackle" || type === "knock" || type === "jab") && m) burst(m.x, .08, m.z, 12, 3, TURF);
    else if (type === "gun" && item) { item.aimAt = shotOf(value).tilt; shotLine(by, value); }
    else if (type === "boom") explode(value);
    else if (type === "dead" && m && blood) { gush(m.x, 1, m.z, 40, 3.6, 0, .8, 0, .8); item.pool = 7; item.bleed = 7; item.figure.soak(1.2 * mess);
      // The heavier the weapon, the more comes out.
      const open = [0, .2, .8, .35, .3, .25, .75, .9, .9, .7][g.men[value]?.gun || 0] || 0;
      if (Math.random() < open * Math.min(3, mess)) for (let n = 0; n < Math.min(4, Math.max(1, mess)); n += 1) fluid.guts(m.x, .95, m.z, m.vx * 1.3, m.vz * 1.3, item.figure.belly); }
    if (item && (type === "knock" || type === "bump")) { const o = g.men[value], d = o ? Math.hypot(m.x - o.x, m.z - o.z) || 1 : 1; item.figure.hit(o ? (m.x - o.x) / d * 6 : 0, type === "knock" ? 2 : 0, o ? (m.z - o.z) / d * 6 : 0); }
    if (["shot", "blast", "pass", "lob", "cross", "header"].includes(type)) { const v = Math.hypot(g.ball.vx, g.ball.vz) || 1; Object.assign(dent, { v: dent.v + 2 + v * .16, x: Math.abs(g.ball.vx / v), y: 0, z: Math.abs(g.ball.vz / v) }); } else if (type === "bounce" || type === "post" || type === "save") Object.assign(dent, { v: dent.v + Math.min(6, (type === "bounce" ? value : 9) * .45), x: type === "bounce" ? 0 : 1, y: type === "bounce" ? 1 : 0, z: 0 });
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

  /* Your own eyes: over the shoulder, or through them ------------------------------------------------- */
  // yaw: which way over the pitch, pitch: up or down. first: right now really through his eyes.
  const viewer = { view: "tv", first: false, self: -1, yaw: 0, tilt: 0, kick: 0, swing: 1, pull: 4.4, side: .55, high: 2, walk: 0, sway: [0, 0], was: [0, 0], load: 0, drawn: 1, ads: false, aim: 0, fov: 62,
    muzzle(out, long) { hands.updateWorldMatrix(true, true); return out.set(long, .045, 0).applyMatrix4(carry.matrixWorld); } };
  const hands = new THREE.Group(), carry = new THREE.Group(); hands.visible = false; hands.add(carry); camera.add(hands); scene.add(camera);
  // What you hold yourself, with your own hands around it.
  let handsKey = "";
  function fillHands(gun, skin) {
    const key = gun + skin; if (key === handsKey) return; handsKey = key; carry.clear(); viewer.drawn = 0;
    if (!gun) return;
    const [, , , lx, ly] = HELD[gun], fist = bodies.forearm(false, skin, gun === 7 ? [.8, .6, -.1] : [.82, .5, -.22], [0, .1, -1]); fist.position.set(gun === 7 ? 0 : -.012, gun > 5 && gun !== 8 ? 0 : -.045, 0); carry.add(arsenal.weapon(MODELS[gun]), fist);
    if (lx !== undefined) { const pistol = gun === 5, blade = gun === 6, top = gun === 3, left = bodies.forearm(true, skin, blade ? [.8, .5, .3] : pistol ? [.8, .42, .42] : top ? [.6, -.2, .7] : [.62, .5, .6], blade || pistol ? [0, .1, 1] : top ? [0, -1, .2] : [0, 1, .25]); left.position.set(pistol ? .012 : lx, pistol ? -.055 : blade ? 0 : top ? ly + .03 : ly - .012, pistol ? -.014 : 0); carry.add(left); }
    carry.traverse(node => { node.castShadow = false; node.receiveShadow = false; node.frustumCulled = false; if (node.isMesh && node.material.envMap === null) { node.material.envMap = arsenal.envMap; node.material.envMapIntensity = .4; } });
  }
  function moveHands(g, m, seconds) {
    const gun = m.gun, [x, y, z] = HELD[gun], blade = gun === 6 || gun === 9 || gun === 7, fast = Math.hypot(m.vx, m.vz), k = Math.min(1, seconds * 10);
    viewer.kick = Math.max(0, viewer.kick - seconds * (gun === 1 || gun === 3 ? 12 : 5)); viewer.swing = Math.min(1, viewer.swing + seconds * 3.4); viewer.drawn = Math.min(1, viewer.drawn + seconds * 4); viewer.load = m.load ? m.load / GUNS[gun].load : 0; viewer.walk += seconds * (2 + fast * 1.35);
    // The gun lags a little behind when you look around.
    let turned = viewer.yaw - viewer.was[0]; turned = Math.atan2(Math.sin(turned), Math.cos(turned)); viewer.sway[0] = mix(viewer.sway[0], clamp(turned * 1.4, -.09, .09), k); viewer.sway[1] = mix(viewer.sway[1], clamp((viewer.tilt - viewer.was[1]) * 1.4, -.07, .07), k); viewer.was = [viewer.yaw, viewer.tilt];
    const on = viewer.aim * viewer.aim * (3 - 2 * viewer.aim), still = 1 - on * .85, move = calm ? 0 : Math.min(1, fast / 7) * still, dip = Math.sin(viewer.load * 3.14), up = 1 - viewer.drawn, kick = viewer.kick, s = blade ? Math.sin(Math.min(1, viewer.swing * 1.25) * 3.14) : 0;
    const [high, deep] = SIGHTS[gun] || [0, 0], hx = mix(x, 0, on), hy = mix(y, -high, on), hz = mix(z, deep, on);
    hands.position.set(hx + Math.cos(viewer.walk) * .012 * move + viewer.sway[0] * .5 * still, hy + Math.abs(Math.sin(viewer.walk)) * -.014 * move - dip * .16 - up * .3 - viewer.sway[1] * .4 * still, hz + (blade ? 0 : kick * (GUNS[gun].push > 5 ? .09 : .035)));
    hands.rotation.set((blade ? 0 : kick * (GUNS[gun].push > 5 ? .26 : .05) * (1 - on * .7)) - dip * .7 - up * .8, 1.5708 + viewer.sway[0] * still, 0, "YXZ");
    if (gun === 6) { carry.rotation.set(-.5 + s * 1.2, .5 - s * 1.5, 1.05 - s * 1.25); carry.position.set(s * .12, s * .1, -s * .16); }
    else if (gun === 9) { carry.rotation.set(0, .25 - s * .3, .35 - s * .42); carry.position.set(s * .3, s * .08, -s * .1); }
    else if (gun === 7) { carry.rotation.set(0, 0, .2 - s * 1.1); carry.position.set(s * .34, s * .2, 0); hands.visible &&= !(viewer.swing > .35 && viewer.swing < .8); }
    else { carry.rotation.set(dip * .5, 0, 0); carry.position.set(0, 0, 0); }
  }
  const dirAt = new THREE.Vector3();
  function ownEyes(g, self, seconds) {
    const m = g.men[self], item = men[self], { figure } = item, out = figure.limp() || m.hp <= 0 || m.down > 0 || m.slide > 0, armed = !!m.gun, k = 1 - Math.exp(-seconds * 9), can = viewer.ads && !!SIGHTS[m.gun] && !out && !m.dance && !m.load;
    viewer.aim = clamp(viewer.aim + (can ? seconds : -seconds) * 6.5, 0, 1);
    // Whoever looks down his sights does that through his own eyes, also from over the shoulder.
    viewer.first = (viewer.view === "first" || viewer.aim > .35) && !out && !m.dance;
    const breath = calm ? 0 : viewer.aim * (m.gun === 4 ? .0022 : .0007), yaw = viewer.yaw + Math.sin(clock * .83) * breath, tilt = viewer.tilt + Math.sin(clock * 1.31) * breath;
    const cp = Math.cos(tilt), dx = Math.cos(yaw) * cp, dy = Math.sin(tilt), dz = Math.sin(yaw) * cp, rx = -Math.sin(yaw), rz = Math.cos(yaw); let base = m.y || 0;
    if (out) { figure.belly(dirAt); base = dirAt.y - 1.35; }
    viewer.high = mix(viewer.high, viewer.first ? 1.98 : Math.max(.9, base + (armed ? 1.98 : 2.02)), viewer.first ? 1 : k); viewer.pull = mix(viewer.pull, viewer.first ? 0 : armed && !out ? 2.5 - viewer.aim * 1.6 : m.dance ? 4.6 : 4, viewer.first ? 1 : k); viewer.side = mix(viewer.side, viewer.first ? 0 : armed ? .72 : m.dance ? 0 : .8, viewer.first ? 1 : k);
    const bob = viewer.first && !calm ? Math.sin(viewer.walk * 2) * .02 * Math.min(1, Math.hypot(m.vx, m.vz) / 7) : 0, near = viewer.first ? .16 : 0; if (viewer.first && !armed) viewer.walk += seconds * (2 + Math.hypot(m.vx, m.vz) * 1.35);
    let x = item.x + rx * viewer.side - dx * viewer.pull + Math.cos(yaw) * near, y = viewer.high + (viewer.first ? base : 0) - dy * viewer.pull + bob, z = item.z + rz * viewer.side - dz * viewer.pull + Math.sin(yaw) * near;
    // Never through the grass, a board or the stand.
    if (y < .3) { const cutOff = clamp((viewer.high - .3) / Math.max(.01, viewer.high - y), 0, 1); x = mix(item.x + rx * viewer.side, x, cutOff); z = mix(item.z + rz * viewer.side, z, cutOff); y = .3; }
    x = clamp(x, .5 - PITCH.edgeX, PITCH.edgeX - .5); z = clamp(z, .5 - PITCH.edgeZ, PITCH.edgeZ - .5);
    figure.veil(viewer.first ? 19 : 0); viewer.scope = viewer.first && m.gun === 4 && viewer.aim > .85; hands.visible = viewer.first && armed && !viewer.scope;
    if (hands.visible) { fillHands(m.gun, "#" + figure.skin); moveHands(g, m, seconds); }
    return { x, y, z, tx: x + dx * 10, ty: y + dy * 10, tz: z + dz * 10, fov: viewer.fov = mix(viewer.first ? 72 : armed ? 58 : 62, SIGHTS[m.gun]?.[2] || 60, m.gun === 4 ? (viewer.aim > .85 ? 1 : viewer.aim * .5) : viewer.aim) * (camera.aspect < 1 ? 1.25 : 1) };
  }
  // What the middle of the screen points at: a man, the grass or the far distance, seen from his barrel.
  function sight(g, self) {
    const m = g.men[self]; if (cut !== 4 || !m) return null;
    const p = camera.position, d = camera.getWorldDirection(dirAt), start = Math.hypot(men[self].x - p.x, men[self].z - p.z); let far = d.y < -.001 ? Math.min(70, -p.y / d.y) : 70, over = -1;
    men.forEach((o, k) => {
      if (k === self || !figureOn[k] || g.men[k].hp <= 0) return;
      const low = g.men[k].down || g.men[k].slide, flat = Math.hypot(d.x, d.z) || 1e-4, ox = o.x - p.x, oz = o.z - p.z, along = (ox * d.x + oz * d.z) / flat, off = Math.abs(ox * d.z - oz * d.x) / flat, t = along / flat, y = p.y + d.y * t, base = g.men[k].y || 0;
      if (along > start + .4 && t < far && off < (low ? .7 : .42) && y > base - .1 && y < base + (low ? .8 : TALL)) { far = t; over = k; }
    });
    const ax = p.x + d.x * far - m.x, ay = p.y + d.y * far - BARREL, az = p.z + d.z * far - m.z, flat = Math.hypot(ax, az);
    return flat < 1.3 ? { angle: viewer.yaw, tilt: viewer.tilt, over } : { angle: Math.atan2(az, ax), tilt: Math.atan2(ay, flat), over };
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
    } else if (viewer.view !== "tv" && g.people[seat] && g.men[g.pick[seat]]?.on) {
      shot = 4; to = ownEyes(g, g.pick[seat], seconds);
    } else {
      // The television camera: your own man and the ball always in the picture.
      const self = g.men[g.pick[seat]], busy = !!(self?.gun || self?.dance), own = men[g.pick[seat]] || { x: bx, z: bz }, lead = clamp(g.ball.vx * .25, -4, 4), apartX = Math.abs(own.x - bx), apartZ = Math.abs(own.z - bz);
      const wide = clamp(Math.max(apartX - 15, (apartZ - 13) * 1.4) / 26, 0, 1), size = (portrait ? 1.3 : 1) * (small ? .86 : 1) * (busy ? self.dance ? Math.min(zoom, .62) : zoom : zoom + wide * .62);
      const x = clamp(mix(bx + lead, own.x, busy ? .92 : .46), portrait ? -46 : -38, portrait ? 46 : 38), z = clamp(mix(bz, own.z, busy ? .92 : .42), -24, 25);
      to = { x, y: 15.5 * size, z: z * .8 + 31 * size, tx: x, ty: .3, tz: z * .8 - 1.6, fov: portrait ? 42 : 29 };
    }
    // After a penalty the picture stays until the next one is ready.
    if (cut === 1 && g.so.on && g.phase === PHASE.stop && g.left >= 24) { shot = 1; to = { ...view }; }
    if (shot !== 4) { viewer.first = viewer.scope = false; viewer.aim = 0; hands.visible = false; men[viewer.self]?.figure.veil(0); }
    south.forEach(item => { item.visible = shot !== 0; });
    const close = shot === 4 ? viewer.first ? .06 : .12 : .3; if (camera.near !== close) camera.near = close;
    const part = shot !== cut || shot === 4 ? 1 : 1 - Math.exp(-seconds * (shot === 0 ? 2.8 : 4));
    cut = shot;
    for (const key in to) view[key] = mix(view[key], to[key], part);
    jolt *= Math.exp(-seconds * 6);
    const wild = calm ? 0 : jolt;
    camera.position.set(view.x + Math.sin(clock * 61) * wild, view.y + Math.sin(clock * 73) * wild, view.z);
    nearest.length = 0; men.forEach((item, i) => { if (figureOn[i]) nearest.push([Math.hypot(item.x - view.x, view.y - 1, item.z - view.z), i]); }); nearest.sort((a, b) => a[0] - b[0]);
    // The few closest get the fine body with every finger and lock of hair.
    nearest.forEach(([d, i], n) => men[i].figure.detail(n < (small ? 1 : 5) && d < (small ? 8 : 14)));
    camera.fov = view.fov;
    camera.lookAt(view.tx, view.ty, view.tz);
    camera.updateProjectionMatrix();
    { const own = shot === 4 ? men[viewer.self] : null; aimAt.position.set(clamp(own ? own.x + Math.cos(viewer.yaw) * 9 : view.tx, -40, 40), 0, clamp(own ? own.z + Math.sin(viewer.yaw) * 9 : view.tz, -24, 24)); } sun.position.set(aimAt.position.x - 26, 52, aimAt.position.z + 30);
  }

  const nearest = [];
  const danceTime = (item, m) => { if (item.dance !== (m.dance || 0)) { item.dance = m.dance || 0; item.danceAt = clock; } return clock - (item.danceAt || 0); };
  // What somebody leaves behind: spurts in time with his heart, a trail, a pool that grows where he
  // lies, a smear where he slides, and prints of whoever walked through it.
  const under = new THREE.Vector3();
  function bleed(item, m, i, x, y, z, d, seconds) {
    if (!blood || seconds <= 0) return;
    const { figure } = item, flat = m.down > 0 || m.slide > 0, lies = figure.limp();
    // Somebody lying loose bleeds where his body is.
    if (lies) { figure.belly(under); x = under.x; z = under.z; d = item.lies ? Math.hypot(x - item.px, z - item.pz) : 0; }
    if (!!item.lies !== lies) { item.lies = lies; item.px = x; item.pz = z; }
    const dx = x - (item.px ?? x), dz = z - (item.pz ?? z), beat = Math.max(0, Math.sin(clock * 8 + i * 2)) ** 2;
    item.px = x; item.pz = z; item.bleed = Math.max(0, (item.bleed || 0) - seconds); item.pool = Math.max(0, (item.pool || 0) - seconds);
    if (m.cut) {
      if (item.cutWas !== m.cut) { item.cutWas = m.cut; item.bleed = 9; }
      if (item.bleed && Math.random() < seconds * 95 * beat) figure.wounds().forEach(p => { const ox = p.x - x, oz = p.z - z, l = Math.hypot(ox, oz) || 1, force = 1.2 + 2.4 * Math.min(1, item.bleed / 5); gush(p.x, p.y, p.z, 3, force, ox / l, 1.1, oz / l, .22); });
    } else { item.cutWas = 0; if (item.bleed && !m.down && Math.random() < seconds * 11) fluid.drop(x + (Math.random() - .5) * .2, .9, z + (Math.random() - .5) * .2, m.vx * .4, 0, m.vz * .4, .007 + Math.random() * .01); }
    if (item.pool && y < .2 && (item.ooze = (item.ooze || 0) + seconds) > .1) { item.ooze = 0; fluid.splat(x + (Math.random() - .5) * .3, z + (Math.random() - .5) * .3, .22, .2 * mess); }
    if (flat && y < .25) {
      fluid.smear(x, z, dx, dz, .42);
      if ((item.bleed || m.hp <= 0) && (item.way = (item.way || 0) + d) > .12) { item.way = 0; fluid.splat(x, z, .16, .22 * mess, dx, dz, 1.8); }
    } else if (!m.down && y < .1) {
      if ((item.way = (item.way || 0) + d) > .62) {
        item.way = 0; item.foot = -(item.foot || 1);
        const l = Math.hypot(dx, dz) || 1, fx = x - dz / l * .11 * item.foot, fz = z + dx / l * .11 * item.foot, wet = fluid.wetAt(fx, fz);
        if (wet > .12) { item.sole = 1; fluid.smear(fx, fz, dx * 2, dz * 2, .16, .7); } else if (item.sole > .06) fluid.splat(fx, fz, .055, .34 * item.sole, dx, dz, 2.1);
        item.sole = (item.sole || 0) * .87;
      }
    }
  }

  // Everybody and the ball at one moment: now, or a picture from the tape.
  function stage(g, at, seconds, people) {
    g.men.forEach((m, i) => {
      const item = men[i], { figure } = item, [x, y, z] = at(m, i + 1);
      figure.root.visible = item.shadow.visible = !!m.on; figureOn[i] = 0;
      if (!m.on) return;
      const moved = seconds > 0 ? Math.min(9.5, Math.hypot(x - item.x, z - item.z) / seconds) : 0;
      item.x = x; item.z = z;
      figure.root.position.set(x, 0, z); item.show = mix(item.show || 0, m.dance && viewer.view === "tv" ? 1 : 0, Math.min(1, seconds * 9)); figure.root.rotation.y = -(m.a + Math.atan2(Math.cos(m.a), Math.sin(m.a)) * item.show);
      item.shadow.position.set(x, .015, z); item.shadow.scale.setScalar(.46);
      item.kick = Math.max(0, item.kick - seconds * 3.4); item.nod = Math.max(0, item.nod - seconds * 3); item.thrown = Math.max(0, item.thrown - seconds);
      const keeper = isKeeper(i), waits = g.phase === PHASE.set && g.set.by === i, throwing = item.thrown > 0 || (waits && KINDS[g.set.kind] === "throw"), scorer = g.phase === PHASE.goal && !keeper && teamOf(i) === g.set.team;
      const jump = item.nod ? Math.sin(item.nod * 3.14) * .45 : !m.down && !m.slide && Math.hypot(g.ball.x - x, g.ball.z - z) < 1.1 && g.ball.y > 1.95 && g.ball.y < 2.7 ? .3 : 0;
      const danger = keeper && Math.abs(g.ball.x - x) < 26 && g.hands !== i;
      if (keeper && m.slide) item.side = (Math.sign(m.vz) || 1) * (Math.cos(m.a) >= 0 ? 1 : -1);
      // Knocked over: the body falls by itself until he is about to get up.
      item.limp = !calm && (m.down > 26 || (item.limp && m.down > 12)); item.recoil = Math.max(0, item.recoil - seconds * (m.gun === 6 || m.gun === 7 || m.gun === 9 ? 4.2 : 9));
      const gun = m.gun || 0; if (gun !== item.armed) { item.armed = gun; figure.hold(gun, gun ? arsenal.weapon(MODELS[gun]) : null); }
      figureOn[i] = 1;
      const off = figure.cut(blood ? m.cut || 0 : 0);
      if (off.length) { if (!g.film) off.forEach(piece => { if (piece.userData.limb === 4 && Math.random() < .65) pop(piece.position.x, piece.position.y, piece.position.z, m); else release(piece, m); }); if (blood && !g.film) { gush(x, 1.1, z, 34, 4.4, 0, .7, 0, .9); scraps(x, 1, z, 3 * off.length, 2.6); } }
      if (!g.film) bleed(item, m, i, x, y, z, moved * seconds, seconds);
      item.stuck = Math.max(0, (item.stuck || 0) - seconds);
      figure.gore(blood); figure.pose({ eye: g.ball, tilt: i === viewer.self && gun ? viewer.tilt : item.aimAt || 0, limp: item.limp, floppy: calm ? 0 : floppy, jelly: soft, dance: m.dance || 0, beat: danceTime(item, m), push: { x: m.vx || 0, y: m.vy || 0, z: m.vz || 0 }, reel: Math.max(m.reel ? Math.min(1, m.reel / 14) : 0, item.stuck * 2.6), weapon: gun, recoil: item.recoil, reload: m.load && GUNS[gun] ? m.load / GUNS[gun].load : 0, speed: item.speed = mix(item.speed, moved, .25), seconds, time: clock + i, hold: throwing ? 0 : m.hold / HOLD, lift: item.limp ? 0 : y + jump, kick: item.kick, soft: item.soft, head: item.nod, slide: !keeper && m.slide ? 1 : 0, jab: m.jab > 6 ? 1 : 0, down: keeper && m.down && m.down <= 26 && !item.limp && !figure.limp() ? 0 : m.down, dive: keeper && (m.slide || (m.down && m.down <= 26 && !(m.hp <= 0))) ? item.side : 0, joy: scorer ? 1 : 0, throwing: throwing ? 1 : 0, holding: g.hands === i ? 1 : 0, stance: danger && item.speed < 4.5 ? 1 : 0 });
      const s = g.pick.findIndex((who, seat) => who === i && g.people[seat]);
      figure.dress(s >= 0 ? people[s]?.outfit : null);
    });
    const [bx, by, bz] = at(g.ball, 0), r = g.ball.r * 1.25;
    ballBody.position.set(bx, Math.max(r, by), bz);
    dent.v += (-dent.at * 520 - dent.v * 11) * Math.min(.03, seconds); dent.at += dent.v * Math.min(.03, seconds);
    const flatter = soft ? clamp(dent.at * 1.5, -.3, .42) : 0; ballBody.scale.set(r * (1 - flatter * dent.x + flatter * .4 * (1 - dent.x)), r * (1 - flatter * dent.y + flatter * .4 * (1 - dent.y)), r * (1 - flatter * dent.z + flatter * .4 * (1 - dent.z)));
    if (seconds) { const spin = Math.hypot(g.ball.vx, g.ball.vz) / g.ball.r * seconds; if (spin > .001) ball.rotateOnWorldAxis(axis.set(g.ball.vz, 0, -g.ball.vx).normalize(), Math.min(1.2, spin)); }
    ballShadow.position.set(bx, .02, bz); ballShadow.scale.setScalar(r * 1.15 / (1 + by * .1));
    const speed = Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz);
    // The ball rolls through it and takes some along.
    if (blood && !g.film && by < r + .06 && seconds > 0) {
      const dx = g.ball.vx * seconds, dz = g.ball.vz * seconds;
      if (fluid.wetAt(bx, bz) > .12) ballSole.wet = 1;
      if (ballSole.wet > .05) { fluid.smear(bx, bz, dx, dz, .14); if ((ballSole.way += Math.hypot(dx, dz)) > .16) { ballSole.way = 0; fluid.splat(bx, bz, .05, .3 * ballSole.wet, dx, dz, 2.4); ballSole.wet *= .955; } }
    }
    past.unshift([bx, Math.max(r, by), bz, speed > 17 ? Math.min(1, (speed - 17) / 9) : 0]); past.length = Math.min(past.length, TRAIL);
    for (let i = 0; i < TRAIL; i += 1) { const spot = past[Math.min(i, past.length - 1)], wide = r * .7 * spot[3] * (1 - i / TRAIL); trailAt.set([spot[0], spot[1] + wide, spot[2], spot[0], spot[1] - wide, spot[2]], i * 6); }
    trailGeometry.attributes.position.needsUpdate = true;
  }
  const axis = new THREE.Vector3(), straight = from => [from.x, from.y, from.z];
  const film = g => ({ phase: PHASE.play, hands: g.hands, last: g.last, pick: g.pick, people: g.people, set: { ...g.set, by: -1 }, so: g.so, ball: { ...g.ball }, men: g.men.map(m => ({ on: m.on, x: m.x, y: m.y, z: m.z, vx: m.vx, vy: m.vy, vz: m.vz, a: m.a, hold: m.hold, slide: m.slide, jab: m.jab, down: m.down, reel: m.reel, dance: m.dance, gun: m.gun, load: m.load, hp: m.hp, cut: m.cut })), film: true });

  // people: per seat { name, face, outfit } or null.
  // tags: for each of the 22 { name, tag }.
  function draw({ game: g, drift, seat }, seconds, people, tags = [], point = null, look = null) {
    clock += seconds;
    const mineNow = g.people[seat] ? g.pick[seat] : -1; if (viewer.self !== mineNow) { men[viewer.self]?.figure.veil(0); viewer.self = mineNow; }
    Object.assign(viewer, look || { view: "tv" });
    const key = JSON.stringify(people.map(p => p?.outfit?.shirt || null));
    if (key !== kitKey) { kitKey = key; kits = kitsOf(people); men.forEach((item, i) => item.figure.team(kitOf(i))); }
    if (g.phase === PHASE.play && (taped += seconds) >= 1 / 40) { taped = 0; tape.push(film(g)); if (tape.length > 170) tape.shift(); }
    if (g.phase === PHASE.set || g.so.on) { tape = []; replay = null; }
    // Four seconds after the goal it is shown once more, a little slower.
    let again = null;
    if (replay && g.phase === PHASE.goal && g.left < 5.2 * 60 && replay.film.length > 30 && !calm && !g.men[g.pick[seat]]?.gun) {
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
      const i = g.people[s] ? g.pick[s] : -1, m = plain && i >= 0 && g.men[i].on ? men[i] : null;
      item.ring.visible = !!m;
      if (!m) return;
      item.ring.position.set(m.x, .04, m.z); item.ring.material.color.set(s === seat ? "#ffe14d" : kits[s < 4 ? 1 : 2].shirt.colors[0]);
    });
    // Who is that? Names of whoever is close to your own man, the closest six.
    const self = g.people[seat] ? g.pick[seat] : -1, middle = men[self] || { x: g.ball.x, z: g.ball.z };
    const near = cut === 4, close = !plain || (cut && !near) || names === "off" ? [] : men.map((item, i) => [Math.hypot(item.x - middle.x, item.z - middle.z), i]).filter(([d, i]) => i !== self && g.men[i].on && !(g.men[i].hp <= 0) && tags[i] && (names === "all" || d < 13 || (tags[i].tag === "PLAYER" && d < 30))).sort((a, b) => a[0] - b[0]).slice(0, names === "all" ? 22 : 6);
    const shown = new Map(close.map(([d, i]) => [i, d]));
    men.forEach((item, i) => {
      const d = shown.get(i);
      if (d === undefined) { if (item.tag) item.tag.visible = false; return; }
      const { name, tag } = tags[i], key = name + tag;
      if (item.tagKey !== key) { item.tag?.removeFromParent(); item.tag?.material.map.dispose(); item.tag?.material.dispose(); item.tagKey = key; item.tag = label(name.slice(0, 18), tag); }
      item.tag.visible = true; { const k = near ? clamp(Math.hypot(item.x - camera.position.x, item.z - camera.position.z) / 26, .13, 1) : 1; item.tag.scale.set(5.2 * k, .78 * k, 1); }
      item.tag.position.set(item.x, (near ? 2.5 : 2.78) + (g.men[i].down ? -.9 : 0), item.z);
      item.tag.material.opacity = names === "all" || tag === "PLAYER" ? 1 : clamp((13 - d) / 2.5, 0, 1);
    });
    // Whoever your pass is meant for, or who is asking you for it.
    const mine = g.people[seat] ? men[g.pick[seat]] : null, own = g.men[g.pick[seat]], to = g.to >= 0 && g.last === g.pick[seat] ? men[g.to] : null;
    target.visible = plain && !!to; if (to) { target.position.set(to.x, .04, to.z); target.scale.setScalar(1.15 + Math.sin(clock * 9) * .1); }
    arrow.visible = plain && !!mine && !!own?.on && !cut; if (near) seats[seat].ring.visible = false;
    if (mine) { arrow.position.set(mine.x, 2.72 + Math.sin(clock * 5) * .05, mine.z); arrow.rotation.y = clock * 1.6; }
    aim.visible = plain && !!mine && KINDS[g.set.kind] === "penalty" && g.phase === PHASE.set && g.set.by === g.pick[seat];
    if (aim.visible) { const part = own.hold / HOLD, side = ((g.held[seat] >> 5 & 31) - 15) / 15, high = .2 + part * part * 2.25; aim.position.set(g.set.dir * PITCH.x, high, side * (PITCH.goal - .42)); aim.material.color.set(high > PITCH.bar - .2 ? "#ff3b3b" : "#ffe14d"); }
    bar.visible = plain && !!own?.hold && !!mine;
    if (bar.visible) { const part = own.hold / HOLD; if (near) bar.position.set(0, -.62, -3).applyQuaternion(camera.quaternion).add(camera.position); else bar.position.set(mine.x, cut === 1 ? 2.5 : 3.1, mine.z); bar.scale.setScalar(near ? .5 : 1); bar.quaternion.copy(camera.quaternion); barFill.scale.x = Math.max(.02, part); barFill.position.x = -.8 * (1 - part); barFill.material.color.set(own.act === ACT.shoot && part > .82 ? "#ff3b3b" : own.act === ACT.shoot ? "#ffe14d" : "#fff"); }
    pointer.visible = plain && !!own && taking(g, g.pick[seat]) && KINDS[g.set.kind] !== "penalty";
    const way = plain && own?.hold && mine ? preview(g, g.pick[seat], g.held[seat]) : null;
    guide.visible = !!way && way.path.length > 2; landing.visible = guide.visible && (!cut || near); arrowhead.scale.setScalar(near ? .5 : 1); arrowhead.visible = guide.visible;
    if (guide.visible) { drawGuide(way.path, own.hold / HOLD, own.act === ACT.shoot, near ? .11 : .3); pointer.visible = false; if (way.to >= 0 && men[way.to]) { target.visible = true; target.position.set(men[way.to].x, .04, men[way.to].z); target.scale.setScalar(1.2); } }
    if (pointer.visible) { pointer.position.set(mine.x, 0, mine.z); pointer.rotation.y = -(own.hold && point !== null ? point : own.a); }
    sights.visible = plain && !cut && !!own?.gun && !own.down && point !== null;
    if (sights.visible) { const far = Math.min(26, GUNS[own.gun].far); sights.scale.set(far, 1, 1); sights.position.set(mine.x + Math.cos(point) * (far / 2 + 1.4), .06, mine.z + Math.sin(point) * (far / 2 + 1.4)); sights.rotation.set(-Math.PI / 2, 0, -point); }
    bombs.forEach((mesh, i) => { const bomb = !again && g.rockets[i]?.[8] ? g.rockets[i] : null; mesh.visible = !!bomb; if (bomb) { mesh.position.set(bomb[0], bomb[1], bomb[2]); mesh.rotation.set(clock * 7, 0, clock * 9); } });
    sweeps.forEach(item => { if (item.t > 0) { item.t -= seconds; item.mesh.material.opacity = Math.max(0, item.t / .16) * .75; item.mesh.visible = item.t > 0; } });
    tumble(seconds); fluid.update(seconds);
    tracers.forEach(line => { if (line.t > 0) { line.t -= seconds; line.mesh.material.opacity = Math.max(0, line.t / .09); line.mesh.visible = line.t > 0; } });
    flashes.forEach(item => { if (item.t > 0) { item.t -= seconds; const part = Math.max(0, item.t / item.long); item.sprite.visible = part > 0; item.sprite.material.opacity = part; item.sprite.scale.setScalar(item.size * (1.25 - part * .5)); } });
    rockets.forEach((mesh, i) => { const rocket = again || g.rockets[i]?.[8] ? null : g.rockets[i]; mesh.visible = !!rocket; if (rocket) { mesh.position.set(rocket[0], rocket[1], rocket[2]); mesh.rotation.set(clock * 9, -Math.atan2(rocket[5], rocket[3]), Math.atan2(rocket[4], Math.hypot(rocket[3], rocket[5])), "YZX"); if (!calm) burst(rocket[0], rocket[1], rocket[2], 1, .8, ["#fff", "#c9ced8", "#ffb04a"], .5, .5); } });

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
    blades?.draw(lush && cut === 4 && ratio > .8, camera.position.x + Math.cos(viewer.yaw) * 7, camera.position.z + Math.sin(viewer.yaw) * 7, clock);
    lensGlass.render(scene, camera, clock);
    // A slow computer gets fewer pixels instead of fewer frames, and then no shadows.
    if (!document.hidden && seconds > .028) slowFrames += 1; else slowFrames = Math.max(0, slowFrames - .5);
    if (adapt && slowFrames > 45) { slowFrames = 0; if (ratio > .75) { ratio = Math.max(.75, ratio * .8); resize(); } else if (sun.castShadow) { sun.castShadow = false; shade.opacity = .42; } }
    return { again: !!again };
  }

  // The spot on the grass (or a bit above it) under the mouse, and on the goal line.
  const ray = new THREE.Raycaster(), spotAt = new THREE.Vector2(), floor = new THREE.Plane(), hitAt = new THREE.Vector3();
  function pick(clientX, clientY, high = .2, goalAt = 0) {
    const box = canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.setFromCamera(spotAt.set((clientX - box.left) / box.width * 2 - 1, 1 - (clientY - box.top) / box.height * 2), camera);
    if (goalAt) floor.set(axis.set(1, 0, 0), -goalAt); else floor.set(axis.set(0, 1, 0), -high);
    return ray.ray.intersectPlane(floor, hitAt) ? { x: hitAt.x, z: hitAt.z } : null;
  }
  return {
    draw, react, resize, sight, pictures: kinds => arsenal.portraits(kinds || MODELS.slice(1), 250, 130), first: () => viewer.first, scope: () => !!viewer.scope, aiming: () => viewer.aim, lens: () => viewer.fov, setLook, pick, limp: () => men.filter(item => item.figure.limp()).length, shot: () => cut, project, blood: () => ({ ...fluid.state(), loose: loose.length }), kits: () => kits, info: () => renderer.info.render,
    free() { watcher.disconnect(); lensGlass.free(); fluid.free(); bodies.free(); arsenal.free(); tailor.free(); scene.traverse(node => { node.geometry?.dispose?.(); const list = node.material ? [node.material].flat() : []; list.forEach(item => { item.map?.dispose?.(); item.dispose(); }); }); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
}
