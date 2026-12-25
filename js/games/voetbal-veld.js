// Draws the football match in 3D: the stadium, the footballers, the ball and the replay of a
// goal. Knows nothing about rules; it shows what the engine says.
import { PITCH, PHASE, KINDS, MEN, MOB, SORT, REF, thugAt, LAWS, HOLD, ACT, GUNS, BARREL, TALL, shotOf, teamOf, isKeeper, taking, preview, drawn, flicked, heft, lodged, EYE, POCKET, skyAt, blowOf, planeX, CART, cartAt, BUILT, fatOf } from "./voetbal-engine.js?v=editie-28";
import { createTailor } from "./speler.js?v=editie-28";
import { createBodies } from "./lijf.js?v=editie-28";
import { createArsenal } from "./wapens.js?v=editie-28";
import { lookOf } from "./cosmetica.js?v=editie-28";
import { createBlood } from "./voetbal-bloed.js?v=editie-28";
import { createGrass } from "./voetbal-gras.js?v=editie-28";
import { createLens } from "./voetbal-shader.js?v=editie-28";
import { createChaos } from "./voetbal-chaos.js?v=editie-28";
import { createFilth } from "./voetbal-vies.js?v=editie-28";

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

// A shirt of two colours, with whatever goes with it.
export const kitFrom = (pattern, a, b) => { const trim = apart(a, b) < 90 ? (light(a) > 140 ? "#151515" : "#ffffff") : b; return { shirt: { pattern, colors: [a, b] }, shorts: trim, socks: a, ink: light(a) > 140 ? "#151515" : "#ffffff", sleeve: pattern === "sleeves" ? b : a }; };
// The kits of both teams. A club plays in its own. Without one the captain, the first person of a team, brings his.
export function kitsOf(people, clubs = []) {
  const own = team => { const look = lookOf(people.slice(team * 4, team * 4 + 4).find(Boolean)?.outfit, "shirt"); return look ? { ...kitFrom(look.pattern, look.colors[0], look.colors[1] || "#ffffff"), shirt: look } : null; };
  const club = (team, turned) => { const c = clubs[team]; return c ? turned ? kitFrom(c.pattern, c.c2, c.c1) : kitFrom(c.pattern, c.c1, c.c2) : null; };
  // Too much alike: the visitors turn their shirt inside out.
  const home = club(0) || own(0) || KITS[0], away = [club(1), club(1, true), own(1), KITS[1], KITS[2]].find(kit => kit && apart(kit.shirt.colors[0], home.shirt.colors[0]) > 130) || KITS[1];
  return [null, home, away];
}

// How many pixels per point and how sharp the shadows are. fair is what "automatic" picks for an ordinary computer.
const QUALITY = { auto: { ratio: 1.75, shadow: 2048 }, fair: { ratio: 1.25, share: .85, shadow: 1024 }, weak: { ratio: .6, shadow: 512 }, low: { ratio: .8, shadow: 1024 }, mid: { ratio: 1.25, shadow: 2048 }, high: { ratio: 2, shadow: 4096 } };
const CROWD = { full: 1, half: .5, none: 0 }, ZOOM = { far: 1.28, mid: .84, near: .6 }, FLOPPY = { off: 0, on: 1, extra: 2 };

// The model for each number in GUNS, and how much bigger than life a loose grenade is.
const MODELS = [null, "ak", "shotgun", "minigun", "sniper", "deagle", "katana", "grenade", "bazooka", "knife", "bat", "axe", "eye", "zakmes"], BIG = 1.35;
// Where a weapon sits when you look over it yourself: right, down, away, and where the other hand holds it.
const HELD = [null, [.15, -.17, -.34, .27, .0], [.15, -.17, -.34, .33, -.01], [.2, -.3, -.42, .28, .12], [.13, -.165, -.32, .31, -.01], [.1, -.15, -.5, .0, -.03], [.2, -.24, -.44, -.13, -.0], [.22, -.2, -.42], [.17, -.2, -.24, .21, -.01], [.2, -.2, -.42], [.2, -.24, -.44, -.1, 0], [.2, -.24, -.44, -.14, 0], [.2, -.14, -.36], [.2, -.2, -.42]];
// What you swing or throw instead of pointing it, and what takes both hands.
const SWUNG = new Set([6, 7, 9, 10, 11]), TWO = new Set([6, 10, 11]);
// The others on the pitch: men from the van, people from the stands, medics, the referee and, afterwards, the cleaners.
const plainKit = (shirt, shorts, socks, sleeve) => ({ shirt: { pattern: "plain", colors: [shirt, shirt] }, shorts, socks, ink: "#111", trim: sleeve || shirt, sleeve: sleeve || shirt });
const BROOM = 40, CREW = { [SORT.thug]: plainKit("#16171b", "#101114", "#101114"), [SORT.medic]: plainKit("#dbe41c", "#1d2c4d", "#1d2c4d", "#e2571c"), [SORT.ref]: plainKit("#e9df1f", "#131313", "#131313", "#131313"), [SORT.front]: plainKit("#6a35a8", "#2a1740", "#ffd400", "#ffd400"), [SORT.shade]: plainKit("#07080a", "#07080a", "#07080a", "#1c1f26"), [SORT.para]: plainKit("#0d0d10", "#0d0d10", "#d8a512", "#d8a512"), [SORT.streak]: plainKit("#ff5c9a", "#ff5c9a", "#ffffff"), [SORT.police]: plainKit("#12224a", "#0b1430", "#0b1430", "#ffe14d"), [BROOM]: plainKit("#ff6a13", "#2b2f36", "#2b2f36", "#dfe3e8") };

// Down the sights: how high the line of sight runs over the grip, how far away you hold it, and how
// much of the pitch is left in the picture. The sniper has glass.
// The same from over the shoulder: closer behind him, and a bit of zoom.
const NEARER = { 1: 40, 2: 46, 3: 52, 4: 17, 5: 44, 7: 50, 8: 46 };
const SIGHTS = { 1: [.0985, -.2, 40], 2: [.0785, -.17, 48], 3: [.24, -.44, 52], 4: [.108, -.1, 11], 5: [.0815, -.42, 46], 8: [.225, -.34, 46] };

// human: the body from loadBodies in lijf.js.
export function createField(canvas, THREE, human, { calm = false, look = {} } = {}) {
  // weak: a computer that has a hard time. small: that, or a phone; then everything there is a lot of becomes less.
  let weak = look.quality === "weak"; const handheld = window.matchMedia("(pointer: coarse)").matches, small = handheld || weak || look.quality === "low";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !weak, powerPreference: "high-performance" });
  renderer.setClearColor("#0a1020");
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .3, 500), tailor = createTailor(THREE), bodies = createBodies(THREE, human, { fine: small ? .72 : 1 }), arsenal = createArsenal(THREE, renderer);
  scene.fog = new THREE.Fog("#101a30", 130, 330);
  const sun = new THREE.DirectionalLight("#fffaf0", 2.7), aimAt = new THREE.Object3D();
  sun.castShadow = !small; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 10, far: 130 });
  sun.target = aimAt;
  const hemi = new THREE.HemisphereLight("#dbe8ff", "#3f6b3a", 1.75); scene.add(sun, aimAt, hemi);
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
  const COATS = ["#c8102e", "#c8102e", "#a51224", "#f4f4f1", "#20304f", "#33363d", "#5c6470", "#17181c", "#8a8f98", "#1b2a4a"], fans = [], stands = [], tint = new THREE.Color(), place3 = new THREE.Object3D();
  function stand(length, x, z, turn, rows, seed) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0, z); pivot.rotation.y = turn; scene.add(pivot); stands.push(pivot);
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
  stand(108, 0, -41.5, 0, 19, 1); stand(74, -60.5, 0, Math.PI / 2, 19, 5); south.push(stand(108, 0, 41.5, Math.PI, small ? 10 : 19, 13));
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
    const poles = []; for (const s of [-1, 1]) { const up = pole(0, h / 2, s * w, h); up.userData.z = s * w; poles.push(up); const stay = pole(d * .5, h * .5, s * w, Math.hypot(PITCH.depth, h) * .98); stay.scale.set(.5, 1, .5); stay.rotation.z = Math.atan2(PITCH.depth, h) * end; }
    poles.push(pole(0, h, 0, w * 2 + .12, "z"));
    const lines = [], line = (a, b) => { const n = 6; for (let i = 0; i < n; i += 1) for (const q of [i / n, (i + 1) / n]) lines.push(...a.map((v, k) => mix(v, b[k], q))); };
    const top = d * .42;                  // the net hangs back from the bar before it falls
    for (let i = 0; i <= 36; i += 1) { const z = (i / 18 - 1) * w; line([0, h, z], [top, h * .97, z]); line([top, h * .97, z], [d, 0, z]); }
    for (let i = 0; i <= 12; i += 1) { const q = i / 12; line([mix(top, d, q), h * .97 * (1 - q), -w], [mix(top, d, q), h * .97 * (1 - q), w]); }
    for (let i = 1; i <= 4; i += 1) line([top * i / 4, h, -w], [top * i / 4, h, w]);
    for (const s of [-1, 1]) { for (let i = 0; i <= 12; i += 1) { const y = h * .97 * (1 - i / 12); line([0, y, s * w], [mix(top, d, i / 12), y, s * w]); } for (let i = 1; i < 10; i += 1) { const x = d * i / 10; line([x, 0, s * w], [x, x / d < .42 ? h * .97 : h * .97 * (1 - (x - top) / (d - top)), s * w]); } }
    const rest = new Float32Array(lines), at = new THREE.BufferAttribute(new Float32Array(lines), 3), net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", at), new THREE.LineBasicMaterial({ color: "#f6f8fb", transparent: true, opacity: .68 }));
    net.frustumCulled = false; group.add(net);
    return { end, rest, at, poles, ring: 0, struck: 0, loud: 0, bent: false, t: 0, x: 0, y: 0, z: 0, force: 0 };
  });
  // The net hangs around the ball while it is in there, and waves on after a hit.
  function ripple(goal, seconds, ball) {
    if (goal.ring > 0) { goal.ring = Math.max(0, goal.ring - seconds); const k = goal.ring / .9, w = Math.sin((.9 - goal.ring) * 72) * k * k * goal.loud * .035; goal.poles.forEach((mesh, n) => { const own = n === goal.struck ? 1 : .35; mesh.position.x = w * own; if (n < 2) mesh.position.z = mesh.userData.z + w * own * .6; else mesh.position.y = PITCH.bar + w * own * .7; }); }
    const d = ball ? ball.x * goal.end - PITCH.x : -1, inside = ball && d > .2 && d < PITCH.depth + .3 && Math.abs(ball.z) < PITCH.goal + .35 && ball.y < PITCH.bar + .3;
    if (goal.t <= 0 && !inside && !goal.bent) return;
    goal.t = Math.max(0, goal.t - seconds); goal.bent = inside;
    const wave = goal.t > 0 ? Math.exp(-(1.6 - goal.t) * 2.4) * Math.cos((1.6 - goal.t) * 13) * goal.force : 0, { rest, at } = goal, r = inside ? ball.r + .035 : 0;
    for (let i = 0; i < rest.length; i += 3) {
      const near = Math.exp(-((rest[i + 1] - goal.y) ** 2 + (rest[i + 2] - goal.z) ** 2) * .9) * Math.min(1, Math.abs(rest[i]) / .9); let x = rest[i] + goal.end * wave * near, y = rest[i + 1] + wave * near * .16, z = rest[i + 2];
      if (inside && rest[i + 1] > .02) {
        // Threads near the ball go around it, on the side they were already on.
        const px = x * goal.end - d, py = y - ball.y, pz = z - ball.z, far = Math.hypot(px, py, pz) || 1e-3, wide = r * 2.6;
        if (far < wide) { const back = px > -r * .6 || Math.abs(rest[i + 2]) > PITCH.goal - .01, k = r + (far - 0) * (1 - r / wide) - far; if (back) { x += goal.end * px / far * k; y += py / far * k; z += pz / far * k; } }
      }
      at.array[i] = x; at.array[i + 1] = Math.max(0, y); at.array[i + 2] = z;
    }
    at.needsUpdate = true;
  }
  const nets = (seconds, g) => goals.forEach(goal => ripple(goal, seconds, g?.ball && Math.sign(g.ball.x) === goal.end ? g.ball : null));
  function clank(goal, part, loud) { if (calm) return; Object.assign(goal, { ring: .9, struck: part, loud }); }
  // A white ring that opens where the ball hits the net.
  const rings = Array.from({ length: 3 }, () => { const mesh = add(new THREE.RingGeometry(.82, 1, 28), flat("#fff", { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false })); mesh.visible = false; return { mesh, t: 0, size: 1 }; }); let nextRing = 0;
  function ringAt(x, y, z, end, size) { const item = rings[nextRing = (nextRing + 1) % rings.length]; Object.assign(item, { t: .34, size }); item.mesh.position.set(x, y, z); item.mesh.rotation.set(0, end * 1.5708, 0); item.mesh.visible = true; }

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

  let kits = kitsOf([]), kitKey = "", clubs = [];
  const kitOf = i => (isKeeper(i) ? GOALIES[teamOf(i) - 1] : kits[teamOf(i)]);
  const men = Array.from({ length: MEN }, (_, i) => {
    const figure = bodies.figure({ kit: kitOf(i), number: i % 11 + 1, kind: i * 3 + (i > 10 ? 2 : 0), keeper: isKeeper(i) });
    scene.add(figure.root);
    figure.mesh.material.envMap = arsenal.envMap; figure.mesh.material.envMapIntensity = .42;
    return { figure, shadow: shadow(), x: 0, z: 0, kick: 0, soft: false, nod: 0, speed: 0, side: 1, thrown: 0, limp: false, recoil: 0, armed: 0, tag: null, tagKey: "" };
  });
  const crew = Array.from({ length: MOB }, () => null), who = i => (i < 0 ? null : i < MEN ? men[i] : crew[i - MEN]), bodyIn = (g, i) => (i < MEN ? g.men[i] : g.mob?.[i - MEN]), everyone = fn => { men.forEach(fn); crew.forEach((item, j) => { if (item) fn(item, MEN + j); }); };
  const all = () => [...men, ...crew.filter(Boolean)];
  // Made the first time somebody like that shows up.
  function hire(j, kind, team) {
    const old = crew[j], key = `${kind}${kind === SORT.fan ? team : ""}`, colors = kits[team || 1]?.shirt.colors || ["#c8102e", "#fff"], kit = CREW[kind] || { shirt: { pattern: "stripes", colors }, shorts: ["#27374f", "#3a3f47", "#20242b"][j % 3], socks: "#222", ink: "#111", sleeve: colors[1] || colors[0] };
    if (old) { if (old.key !== key) { old.key = key; old.figure.team(kit); old.figure.dress(null); } return old; }
    const figure = bodies.figure({ kit, number: "", kind: j * 5 + 1, keeper: false }); scene.add(figure.root); figure.mesh.material.envMap = arsenal.envMap; figure.mesh.material.envMapIntensity = .42; figure.dress(null);
    return crew[j] = { figure, shadow: shadow(), key, x: 0, z: 0, kick: 0, soft: false, nod: 0, speed: 0, side: 1, thrown: 0, limp: false, recoil: 0, armed: 0, tag: null, tagKey: "", on: 0 };
  }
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
  const bombs = Array.from({ length: 10 }, () => { const mesh = arsenal.weapon("grenade"); mesh.visible = false; mesh.scale.setScalar(BIG); scene.add(mesh); return mesh; }), rockets = Array.from({ length: 10 }, () => { const mesh = tailor.build([["cyl", [.085, .085, .5], "#e8e8e4", [0, 0, 0], [0, 0, 1.5708]], ["cone", [.1, .24, 10], "#e60012", [.36, 0, 0], [0, 0, -1.5708]], ["box", [.14, .02, .34], "#22252b", [-.22, 0, 0]], ["box", [.14, .34, .02], "#22252b", [-.22, 0, 0]]]); mesh.visible = false; mesh.scale.setScalar(1.5); scene.add(mesh); return mesh; });
  const sights = add(new THREE.PlaneGeometry(1, .05), flat("#ff3b30", { transparent: true, opacity: .5, depthWrite: false, fog: false })); sights.visible = false; sights.renderOrder = 3;
  // What comes out of the stands: 2 a firework bomb, 3 a knife, 4 a lighter, 5 a rocket.
  const JUNK = { 2: () => tailor.build([["cyl", [.09, .09, .3], "#c8102e", [0, 0, 0]], ["cyl", [.092, .092, .06], "#f4f4f1", [0, .05, 0]], ["cyl", [.008, .008, .12], "#d8c48a", [0, .2, 0], [.3, 0, 0]]]), 3: () => arsenal.weapon("knife"), 6: () => arsenal.weapon("knife"), 7: () => arsenal.weapon("katana"), 4: () => tailor.build([["box", [.07, .13, .03], "#2a7de1", [0, 0, 0]], ["box", [.07, .04, .032], "#c9ccd2", [0, .08, 0]]]), 5: () => tailor.build([["cyl", [.05, .05, .26], "#1546b8", [0, 0, 0], [0, 0, 1.5708]], ["cone", [.06, .12, 10], "#ffe14d", [.19, 0, 0], [0, 0, -1.5708]], ["cyl", [.008, .008, .7], "#caa76a", [-.3, -.05, 0], [0, 0, 1.5708]]]) };
  const junk = Array.from({ length: 30 }, () => ({}));
  function junkAt(i, item) {
    const own = junk[i], sort = item && item[8] > 1 && item[8] < 10 ? item[8] : 0;
    for (const key in own) own[key].visible = Number(key) === sort;
    if (!sort) return;
    if (!own[sort]) { own[sort] = JUNK[sort](); own[sort].scale.setScalar(sort === 4 ? 2.1 : sort === 7 ? 1.25 : 1.6); scene.add(own[sort]); }
    own[sort].position.set(item[0], item[1], item[2]); own[sort].rotation.set(clock * 9 + i, clock * 4, clock * 12);
    // Thrown on purpose: it turns over and over the way it flies. A sword spins flat, like a saw blade.
    if (sort > 5) { const way = Math.atan2(item[5], item[3]); if (sort === 7) own[sort].rotation.set(1.5708, 0, clock * 26, "YXZ"); else own[sort].rotation.set(0, -way, -item[7] * .42, "YZX"); return; }
    if (sort !== 3) flame(item[0], item[1], item[2], sort === 4 ? .22 : .34, .22);
    if (sort === 5 && !calm) burst(item[0], item[1], item[2], 1, .9, ["#ffe14d", "#ff5a2a", "#7fd4ff"], 1.5, .5);
  }
  /* Fire: soft lights that rise and go out. Flies, over whatever has been lying there for a while. */
  const FIRE = small ? 60 : 150, fireMap = glow, fires = Array.from({ length: FIRE }, () => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireMap, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sprite.visible = false; scene.add(sprite); return { sprite, t: 0, long: 1, size: 1, x: 0, y: 0, z: 0, up: 1 }; });
  let nextFire = 0;
  function flame(x, y, z, size = .5, long = .5) { const item = fires[nextFire = (nextFire + 1) % FIRE]; Object.assign(item, { t: long, long, size, x: x + (Math.random() - .5) * size * .5, y, z: z + (Math.random() - .5) * size * .5, up: .8 + Math.random() * 1.5 }); }
  const HOT = ["#fff3c4", "#ffb52e", "#ff5a14", "#5a0f05"].map(c => new THREE.Color(c));
  function burnOn(seconds) { for (const item of fires) { if (item.t <= 0) continue; item.t -= seconds; const part = clamp(1 - item.t / item.long, 0, .999), k = part * 3, n = Math.floor(k); item.sprite.visible = item.t > 0; item.y += item.up * seconds; item.sprite.position.set(item.x, item.y, item.z); item.sprite.scale.setScalar(item.size * (.7 + part * .9)); item.sprite.material.color.copy(HOT[n]).lerp(HOT[n + 1], k - n); item.sprite.material.opacity = (1 - part) * .85; } }
  const FLIES = calm ? 0 : small ? 40 : 130, flies = new THREE.InstancedMesh(new THREE.PlaneGeometry(.035, .022), flat("#07080a", { side: THREE.DoubleSide }), Math.max(1, FLIES)); flies.frustumCulled = false; scene.add(flies);
  const stink = Array.from({ length: 8 }, () => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#5d7a1e", transparent: true, depthWrite: false, opacity: 0 })); sprite.visible = false; scene.add(sprite); return sprite; });
  function rot(seconds) {
    const old = all().filter(item => item.on && item.dead > 9).slice(-13); flies.visible = old.length > 0;
    for (let i = 0; i < FLIES; i += 1) { const item = old[i % Math.max(1, old.length)]; if (item) { const q = clock * (2.2 + i % 7 * .4) + i * 1.7, wide = .3 + (i % 5) * .11; place3.position.set(item.px + Math.cos(q) * wide, .25 + Math.abs(Math.sin(q * .73 + i)) * .8, item.pz + Math.sin(q * 1.13) * wide); place3.rotation.set(q * 3, q * 2, 0); place3.scale.setScalar(clamp((item.dead - 9) / 6, 0, 1)); } else place3.scale.setScalar(0); place3.updateMatrix(); flies.setMatrixAt(i, place3.matrix); }
    place3.rotation.set(0, 0, 0); if (FLIES) flies.instanceMatrix.needsUpdate = true;
    stink.forEach((sprite, i) => { const item = blood ? old[i] : null; sprite.visible = !!item; if (!item) return; const p = (clock * .22 + i * .37) % 1; sprite.position.set(item.px + Math.sin(clock + i) * .2, .3 + p * 1.7, item.pz); sprite.scale.set(1.1 + p, .8 + p * 1.2, 1); sprite.material.opacity = Math.sin(p * 3.14) * .17; });
  }

  /* The van, and the pole on the centre spot ------------------------------------------------------- */
  let van = null, stake = null, trophy = null;
  // Whoever comes down on a parachute gets a body of his own: the old one stays where it lies.
  const remains = [], domes = [];
  function renew(i) {
    const item = men[i], figure = bodies.figure({ kit: kitOf(i), number: i % 11 + 1, kind: i * 3 + 1 + remains.length, keeper: isKeeper(i) });
    scene.add(figure.root); figure.mesh.material.envMap = arsenal.envMap; figure.mesh.material.envMapIntensity = .42;
    item.figure.hold(0, null); remains.push({ root: item.figure.root, shadow: item.shadow, i }); if (remains.length > (small ? 4 : 14)) { const old = remains.shift(); scene.remove(old.root, old.shadow); }
    Object.assign(item, { figure, shadow: shadow(), dead: 0, burnt: 0, rigid: false, foam: 0, pool: 0, bleed: 0, cutWas: 0, pulp: 0, limp: false, fallen: 0, armed: 0, lies: false, px: undefined, pz: undefined });
  }
  function tidy() { remains.splice(0).forEach(old => scene.remove(old.root, old.shadow)); }
  const drawEye = (c, x, y, r) => { c.save(); c.translate(x, y); c.lineJoin = "round"; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * .98, r * .72); c.lineTo(-r * .98, r * .72); c.closePath(); c.fillStyle = "#f6f3ec"; c.fill(); c.lineWidth = r * .1; c.strokeStyle = "#d8a512"; c.stroke(); c.beginPath(); c.moveTo(-r * .5, r * .2); c.quadraticCurveTo(0, -r * .28, r * .5, r * .2); c.quadraticCurveTo(0, r * .6, -r * .5, r * .2); c.fillStyle = "#050505"; c.fill(); c.beginPath(); c.arc(0, r * .17, r * .19, 0, 7); c.fillStyle = "#e5000f"; c.fill(); c.beginPath(); c.arc(r * .05, r * .11, r * .06, 0, 7); c.fillStyle = "#fff"; c.fill(); c.restore(); };
  function domeAt(i, m, x, y, z) {
    let dome = domes[i]; if (!m.chute || y < .3) { if (dome) dome.visible = false; return; }
    if (!dome) {
      dome = domes[i] = new THREE.Group(); scene.add(dome); const [one, two] = i >= MEN ? ["#0d0d10", "#d8a512"] : teamOf(i) === 1 ? ["#c8102e", "#f4f4f1"] : ["#f4f4f1", "#1b2a4a"];
      for (let n = 0; n < 8; n += 1) { const part = add(new THREE.SphereGeometry(1.75, 4, 6, n / 8 * Math.PI * 2, Math.PI / 4, 0, 1.25), new THREE.MeshStandardMaterial({ color: n % 2 ? one : two, roughness: .8, side: THREE.DoubleSide }), 0, 2.6, 0, dome); part.castShadow = true; }
      const line = []; for (let n = 0; n < 8; n += 1) line.push(0, 1.35, 0, Math.cos(n / 4 * Math.PI) * 1.66, 3.15, Math.sin(n / 4 * Math.PI) * 1.66); const cords = new THREE.BufferGeometry(); cords.setAttribute("position", new THREE.Float32BufferAttribute(line, 3)); dome.add(new THREE.LineSegments(cords, new THREE.LineBasicMaterial({ color: "#d8dbe2" })));
    }
    dome.visible = true; dome.position.set(x, y, z); dome.rotation.set(Math.sin(clock * 1.7 + i) * .1, 0, Math.cos(clock * 1.3 + i) * .1);
  }
  // The substitutes' plane: half a city bus, half an aeroplane, held together with rivets and hope.
  let plane = null;
  function planeAt(t, lane, seconds) {
    if (!(t > 0)) { if (plane) plane.visible = false; return; }
    if (!plane) {
      plane = new THREE.Group(); scene.add(plane); const paint = new THREE.MeshStandardMaterial({ color: "#c8102e", roughness: .45, metalness: .25, envMap: arsenal.envMap, envMapIntensity: .5 }), white = matte("#f4f4f1"), dark = matte("#11151c"), steel = matte("#8a919c");
      const hull = new THREE.CapsuleGeometry(1.7, 9, 6, 20); hull.rotateZ(Math.PI / 2); add(hull, paint, 0, 0, 0, plane); add(new THREE.BoxGeometry(10.4, .5, 3.46), white, -.2, -.35, 0, plane); for (let n = 0; n < 7; n += 1) add(new THREE.BoxGeometry(.95, .85, 3.5), dark, -4 + n * 1.35, .62, 0, plane);
      add(new THREE.BoxGeometry(2.7, .22, 17), white, .6, .95, 0, plane); add(new THREE.BoxGeometry(1.5, .16, 6.2), white, -5.6, .7, 0, plane); const fin = add(new THREE.BoxGeometry(1.7, 2.9, .2), paint, -5.7, 2, 0, plane); fin.rotation.z = .3;
      plane.userData.props = [-5.2, 5.2].map(z => { const pod = add(new THREE.CylinderGeometry(.42, .5, 2.4, 12), steel, 1.7, .7, z, plane); pod.rotation.z = Math.PI / 2; const prop = new THREE.Group(); prop.position.set(3, .7, z); plane.add(prop); for (let n = 0; n < 3; n += 1) { const blade = add(new THREE.BoxGeometry(.08, 2.9, .24), dark, 0, 0, 0, prop); blade.rotation.x = n / 3 * Math.PI; } return prop; });
      const words = tailor.canvasTexture(1024, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = "#c8102e"; c.font = "400 120px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("WISSELSPELERS", w / 2, h * .55, w - 40); });
      for (const z of [-1.76, 1.76]) { const text = add(new THREE.PlaneGeometry(6.4, .95), new THREE.MeshBasicMaterial({ map: words, transparent: true }), -.2, -.35, z, plane); if (z < 0) text.rotation.y = Math.PI; }
      plane.scale.setScalar(1.25);
    }
    plane.visible = true; plane.position.set(planeX(t), 25.5 + Math.sin(clock * 1.4) * .4, lane); plane.rotation.set(Math.sin(clock * .9) * .06, 0, .03); plane.userData.props.forEach(prop => { prop.rotation.x += seconds * 34; });
  }
  function vanAt(bus, seconds) {
    if (!bus?.t) { if (van) van.visible = false; return; }
    // Still on their way: one body a frame, so nobody notices that sixty of them are being made.
    for (let n = 0; n < bus.size; n += 1) if (!crew[thugAt(n)]) { const item = hire(thugAt(n), SORT.thug); item.figure.root.visible = item.shadow.visible = false; break; }
    if (!van) {
      van = new THREE.Group(); scene.add(van);
      const paint = new THREE.MeshStandardMaterial({ color: "#1a1c21", roughness: .42, metalness: .35, envMap: arsenal.envMap, envMapIntensity: .6 }), glassy = new THREE.MeshStandardMaterial({ color: "#0a0e14", roughness: .08, metalness: .6, envMap: arsenal.envMap }), rubber = matte("#0b0b0c"), steel = matte("#9aa0a8");
      const side = new THREE.Shape(); side.moveTo(-3, .45); side.lineTo(2.55, .45); side.quadraticCurveTo(3.05, .5, 3.02, .95); side.lineTo(2.9, 1.32); side.lineTo(1.95, 1.62); side.lineTo(1.35, 2.62); side.quadraticCurveTo(1.25, 2.78, .95, 2.78); side.lineTo(-2.85, 2.78); side.quadraticCurveTo(-3.05, 2.76, -3.05, 2.5);
      const shell = new THREE.ExtrudeGeometry(side, { depth: 2.02, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }); shell.translate(0, 0, -1.01); add(shell, paint, 0, 0, 0, van).castShadow = true;
      const pane = (pts, z) => { const p = new THREE.Shape(); pts.forEach(([x, y], i) => p[i ? "lineTo" : "moveTo"](x, y)); const mesh = add(new THREE.ShapeGeometry(p), new THREE.MeshStandardMaterial({ color: "#0a0e14", roughness: .08, metalness: .6, envMap: arsenal.envMap, side: THREE.DoubleSide }), 0, 0, z, van); return mesh; };
      for (const z of [-1.078, 1.078]) { pane([[.45, 1.62], [1.78, 1.62], [1.24, 2.5], [.45, 2.5]], z); const words = tailor.canvasTexture(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = "#f4f4f1"; c.font = "400 150px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("KNOKPLOEG", w / 2, h * .42, w - 60); c.fillStyle = "#c8102e"; c.font = "400 52px Anton, Impact, sans-serif"; c.fillText("KOMT OOK BIJ U THUIS", w / 2, h * .82, w - 120); }); const text = add(new THREE.PlaneGeometry(2.9, .72), new THREE.MeshBasicMaterial({ map: words, transparent: true }), -1.35, 1.72, z * 1.004, van); if (z < 0) text.rotation.y = Math.PI; }
      const front = add(new THREE.PlaneGeometry(1.78, 1.02), glassy, 1.72, 2.12, 0, van); front.rotation.set(0, Math.PI / 2, 0); front.rotation.order = "YXZ"; front.rotation.set(-.53, Math.PI / 2, 0); front.position.x = 1.73;
      add(new THREE.BoxGeometry(.18, .28, 2.2), steel, 3.08, .6, 0, van); for (const x of [-.8, -.3, .3, .8]) add(new THREE.BoxGeometry(.06, .8, .06), steel, 3.2, .95, x, van); add(new THREE.BoxGeometry(.07, .07, 1.9), steel, 3.2, 1.3, 0, van);
      van.userData.wheels = [[-1.95, -.98], [-1.95, .98], [1.95, -.98], [1.95, .98]].map(([x, z]) => { const wheel = new THREE.Group(); wheel.position.set(x, .42, z); van.add(wheel); const tyre = add(new THREE.CylinderGeometry(.42, .42, .28, 22), rubber, 0, 0, 0, wheel); tyre.rotation.x = Math.PI / 2; for (let i = 0; i < 5; i += 1) { const spoke = add(new THREE.BoxGeometry(.5, .07, .3), steel, 0, 0, 0, wheel); spoke.rotation.z = i / 5 * Math.PI; } return wheel; });
      van.userData.lights = [-.72, .72].map(z => { add(new THREE.CircleGeometry(.15, 16), flat("#fff6d8", { fog: false }), 3.05, 1.02, z, van).rotation.y = Math.PI / 2; const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#ffe9b0", transparent: true, depthWrite: false, opacity: .8, blending: THREE.AdditiveBlending })); halo.scale.set(1.9, 1.9, 1); halo.position.set(3.15, 1.02, z); van.add(halo); return halo; });
      for (const z of [-.8, .8]) add(new THREE.PlaneGeometry(.12, .3), flat("#e01420"), -3.13, 1.2, z, van).rotation.y = -Math.PI / 2;
    }
    van.visible = true; van.position.set(bus.x, Math.abs(Math.sin(clock * 21)) * Math.min(.03, Math.abs(bus.vx) * .002), bus.z); const pace = Math.hypot(bus.vx, bus.vz || 0); { const to = -(bus.a || 0); van.rotation.y += Math.atan2(Math.sin(to - van.rotation.y), Math.cos(to - van.rotation.y)) * Math.min(1, seconds * (Math.abs(bus.x) > 66 ? 60 : 12)); } van.rotation.z = clamp((van.userData.was || 0) - pace, -.5, .5) * -.12; van.userData.was = mix(van.userData.was || 0, pace, Math.min(1, seconds * 5));
    van.userData.wheels.forEach(wheel => { wheel.rotation.z -= pace * seconds / .42; });
    if (!calm && pace > 3 && Math.random() < seconds * 40) { burst(bus.x - Math.cos(bus.a) * 2, .1, bus.z + (Math.random() < .5 ? 1 : -1), 3, 2.6, TURF, 13, .6); }
    if (blood && pace > 2) for (const side of [-1, 1]) { const wx = bus.x - Math.sin(bus.a) * side, wz = bus.z + Math.cos(bus.a) * side; if (fluid.wetAt(wx, wz) > .1) fluid.smear(wx, wz, bus.vx * seconds, bus.vz * seconds, .24); }
  }
  // The keepers get a pole of their own, left and right of the referee's.
  const heads = [null, null], spikes = [null, null]; let spiked = 0;
  function spikesAt(bits, seconds) {
    spiked = bits;
    for (const n of [0, 1]) {
      if (!(bits >> n & 1)) { if (spikes[n]) spikes[n].visible = false; heads[n] = null; continue; }
      const pole = spikes[n] ||= (() => { const node = new THREE.Group(), wood = matte("#5b3a20"); node.position.set(0, 0, n ? 2.4 : -2.4); node.rotation.z = n ? -.06 : .05; add(new THREE.CylinderGeometry(.045, .06, 1.9, 9), wood, 0, .95, 0, node).castShadow = true; add(new THREE.ConeGeometry(.045, .28, 9), wood, 0, 2.03, 0, node); scene.add(node); return node; })();
      pole.visible = true;
      if (!heads[n]) { const spare = bodies.figure({ kit: GOALIES[n], number: 1, kind: n * 33 + 1, keeper: true }); spare.cut(0); heads[n] = spare.cut(16)[0] || null; if (!heads[n]) { heads[n] = new THREE.Group(); } }
      const head = heads[n]; if (head.parent !== pole) { [...pole.children].filter(node => node.userData.limb).forEach(node => node.removeFromParent()); head.userData.limb = 4; pole.add(head); head.position.set(0, 2, 0); head.rotation.set(0, n ? 2.4 : .6, n ? -.14 : .1); head.scale.setScalar(1.15); }
      if (blood && Math.random() < seconds * 4) gush((Math.random() - .5) * .08, 1.86, n ? 2.4 : -2.4, 1, .3);
    }
  }
  // The golf cart: a roof on four sticks, a man in a cap, and new players on the back.
  const carts = [null, null];
  function cartsAt(g, seconds) {
    for (const n of [0, 1]) {
      if (g.film || !(g.cart > 0) || n >= Math.abs(g.side)) { if (carts[n]) carts[n].visible = false; continue; }
      const cart = carts[n] ||= (() => {
        const node = new THREE.Group(), shell = new THREE.MeshStandardMaterial({ color: "#f7f5ee", roughness: .4, metalness: .1, envMap: arsenal.envMap, envMapIntensity: .5 }), red = matte("#c8102e"), dark = matte("#16181d"), steel = matte("#9aa0a8"), skin = matte("#d9a07a");
        add(new THREE.BoxGeometry(2.5, .22, 1.3), shell, 0, .5, 0, node).castShadow = true; const nose = add(new THREE.CylinderGeometry(.42, .5, 1.28, 18, 1, false, 0, Math.PI), shell, .98, .56, 0, node); nose.rotation.set(Math.PI / 2, 0, 0); nose.scale.set(1, 1, 1.1);
        add(new THREE.BoxGeometry(.6, .34, 1.2), red, -.15, .78, 0, node); add(new THREE.BoxGeometry(.14, .6, 1.2), red, -.5, 1.1, 0, node); add(new THREE.BoxGeometry(.6, .1, 1.2), red, -.98, .8, 0, node); add(new THREE.BoxGeometry(2.3, .09, 1.44), shell, -.12, 2.16, 0, node).castShadow = true; add(new THREE.BoxGeometry(2.36, .12, 1.5), red, -.12, 2.08, 0, node);
        for (const x of [.86, -1.12]) for (const z of [-.62, .62]) { const post = add(new THREE.CylinderGeometry(.028, .028, 1.6, 7), steel, x, 1.32, z, node); post.rotation.z = x > 0 ? .13 : 0; }
        // He has done this for thirty years and does not look up any more.
        add(new THREE.CapsuleGeometry(.2, .42, 4, 10), dark, -.18, 1.24, -.3, node); add(new THREE.SphereGeometry(.15, 14, 12), skin, -.14, 1.72, -.3, node); const cap = add(new THREE.SphereGeometry(.165, 14, 8, 0, Math.PI * 2, 0, 1.45), red, -.14, 1.75, -.3, node); cap.rotation.z = -.12; add(new THREE.BoxGeometry(.17, .025, .22), red, .04, 1.77, -.3, node);
        const arm = add(new THREE.CapsuleGeometry(.05, .4, 3, 8), dark, .08, 1.28, -.3, node); arm.rotation.z = 1.2; const wheel = add(new THREE.TorusGeometry(.17, .02, 6, 20), dark, .34, 1.2, -.3, node); wheel.rotation.set(0, Math.PI / 2, 0);
        node.userData.wheels = [[-.8, -.6], [-.8, .6], [.8, -.6], [.8, .6]].map(([x, z]) => { const w = new THREE.Group(); w.position.set(x, .26, z); node.add(w); const tyre = add(new THREE.CylinderGeometry(.26, .26, .2, 18), dark, 0, 0, 0, w); tyre.rotation.x = Math.PI / 2; const hub = add(new THREE.BoxGeometry(.3, .06, .22), steel, 0, 0, 0, w); hub.castShadow = false; return w; });
        const words = tailor.canvasTexture(768, 96, (c, w, h) => { c.fillStyle = "#c8102e"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = "400 74px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("VERSE WISSELS", w / 2, h * .55, w - 40); });
        for (const z of [-.755, .755]) { const text = add(new THREE.PlaneGeometry(1.7, .21), new THREE.MeshBasicMaterial({ map: words }), -.12, 2.1, z, node); if (z < 0) text.rotation.y = Math.PI; }
        const beacon = add(new THREE.SphereGeometry(.09, 10, 8), flat("#ffb000", { fog: false }), -.9, 2.27, 0, node); node.userData.beacon = beacon; node.scale.setScalar(1.15); scene.add(node); return node;
      })();
      const at = cartAt(g.cart, g.dock, g.side, n), was = cartAt(g.cart - 1, g.dock, g.side, n), v = Math.abs(at.z - was.z) * 60;
      cart.visible = true; cart.position.set(at.x, Math.abs(Math.sin(clock * 19)) * Math.min(.02, v * .003), at.z); cart.rotation.y = -at.a; cart.userData.wheels.forEach(w => { w.rotation.z -= v * seconds / .3 * (at.back ? -1 : 1); }); cart.userData.beacon.material.color.set(Math.sin(clock * 9) > 0 ? "#ffb000" : "#5a3a00");
      if (!calm && v > 2 && Math.random() < seconds * 14) burst(at.x, .06, at.z, 2, 1.4, TURF);
    }
  }
  // t: the count of the engine. From 120 the pole stands there, from 260 it burns.
  function poleAt(t, seconds) {
    if (!t || t < 120) { if (stake) stake.visible = false; return; }
    if (!stake) { stake = new THREE.Group(); scene.add(stake); const wood = matte("#5b3a20"); add(new THREE.CylinderGeometry(.045, .06, 2.15, 9), wood, 0, 1.07, 0, stake).castShadow = true; add(new THREE.ConeGeometry(.045, .28, 9), wood, 0, 2.28, 0, stake); for (let i = 0; i < 6; i += 1) { const log = add(new THREE.CylinderGeometry(.06, .07, .9, 7), wood, Math.cos(i) * .2, .16, Math.sin(i) * .2, stake); log.rotation.set(1.1, 0, i * 1.05); } }
    stake.visible = true;
    if (!trophy) { const figure = hire(REF - MEN, SORT.ref).figure; trophy = figure.cut(0) && figure.cut(16)[0]; if (trophy) trophy.userData.limb = 4; }
    if (trophy && trophy.parent !== stake) { stake.add(trophy); trophy.position.set(0, 2.24, 0); trophy.rotation.set(0, 0, .12); trophy.scale.setScalar(1.15); }
    if (blood && Math.random() < seconds * 5) gush((Math.random() - .5) * .08, 2.1, (Math.random() - .5) * .08, 1, .3);
    if (t >= 260) { stakeLight.position.set(0, 2.6, 0); stakeLight.intensity = 26 + Math.sin(clock * 23) * 7 + Math.sin(clock * 37) * 5; if (Math.random() < seconds * 70) flame((Math.random() - .5) * .22, 2.05 + Math.random() * .4, (Math.random() - .5) * .22, .55 + Math.random() * .4, .55); if (Math.random() < seconds * 40) flame((Math.random() - .5) * .5, .2, (Math.random() - .5) * .5, .6, .7); }
  }
  const stakeLight = new THREE.PointLight("#ff8a2a", 0, 16, 1.8); scene.add(stakeLight);
  // The names are drawn in a second round. With other lights in that round, three.js would set up every material again in every frame.
  [sun, hemi, stakeLight].forEach(light => light.layers.enableAll());
  // The way of a blade: a bright slice that fades.
  const slice = new THREE.RingGeometry(1.1, 2.5, 20, 1, -1.1, 2.2), sweeps = Array.from({ length: 4 }, () => { const mesh = add(slice, flat("#ffffff", { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.visible = false; mesh.rotation.x = -Math.PI / 2; return { mesh, t: 0, start(x, z, angle) { this.t = .16; mesh.visible = true; mesh.position.set(x, 1.2, z); mesh.rotation.set(-Math.PI / 2, 0, -angle); } }; });
  let nextLine = 0, nextFlash = 0, nextSweep = 0;

  /* Blood on the grass and limbs that fly ---------------------------------------------------------- */
  const fluid = createBlood(renderer, THREE, scene, { small, calm }), blades = small ? null : createGrass(THREE, scene, { map: grass, wide: WIDE, deep: DEEP, wet: fluid.map, wetWide: fluid.wide, wetDeep: fluid.deep, calm });
  let lush = true;
  let blood = true, mess = 1; const figureOn = [];
  const loose = [], ballSole = { wet: 0, way: 0 };
  // Whoever stands close gets it on his clothes.
  function gush(x, y, z, count, force, dx, dy, dz, wild) {
    if (!blood) return;
    fluid.gush(x, y, z, Math.round(count * mess), force, dx, dy, dz, wild);
    if (count > 8) all().forEach(item => { if (item.on && Math.hypot(item.x - x, item.z - z) < 1.9) item.figure.soak(.34 * mess); });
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
  // A blade that missed, or went right through: it stands in the ground for a while.
  const planted = [];
  function lodge(x, z, angle, long) { const mesh = arsenal.weapon(long ? "katana" : "knife"); mesh.scale.setScalar(long ? 1.25 : 1.6); mesh.position.set(x, long ? .62 : .3, z); mesh.rotation.set(0, -angle, long ? -1.15 : -.95, "YZX"); scene.add(mesh); planted.push({ mesh, t: 25, wag: .22, lean: mesh.rotation.z }); if (planted.length > (small ? 12 : 40)) planted.shift().mesh.removeFromParent(); burst(x, .05, z, 7, 2.2, TURF); }
  function wagging(seconds) { for (const item of planted) { item.t -= seconds; item.wag *= Math.exp(-seconds * 4); if (!calm) item.mesh.rotation.z = item.lean + Math.sin(item.t * 60) * item.wag; } while (planted.length && planted[0].t <= 0) planted.shift().mesh.removeFromParent(); }
  function shine(x, y, z, size, long, color) { const item = flashes[nextFlash = (nextFlash + 1) % flashes.length]; Object.assign(item, { t: long, long, size }); item.sprite.material.color.set(color); item.sprite.position.set(x, y, z); item.sprite.visible = true; }
  // Where his barrel ends: what you see of it yourself, or what he holds.
  const mouth = new THREE.Vector3();
  function muzzleOf(by, long) { if (by === viewer.self && viewer.first) return viewer.muzzle(mouth, long); return who(by).figure.muzzle(mouth, long); }
  function shotLine(by, value) {
    const { gun: number, angle, far, tilt } = shotOf(value), gun = GUNS[number], { kind } = gun, item = who(by), cx = Math.cos(angle), cz = Math.sin(angle), flat = Math.cos(tilt), long = [0, .62, .66, .72, .82, .2, 0, 0, .5, 0][number] || .3; if (!item) return;
    item.recoil = 1; if (by === viewer.self) { viewer.kick = 1; viewer.swing = 0; }
    if (kind === "throw") return;
    if (kind !== "blade") { muzzleOf(by, long); shine(mouth.x, mouth.y, mouth.z, (gun.push > 5 || kind === "rocket" ? 2 : 1.05) * (by === viewer.self && cut === 4 ? .5 : 1), .055, "#ffd08a"); }
    if (gun.stab) {
      if (!far) return;
      const px = item.x + cx * far, pz = item.z + cz * far, other = all().find(o => o !== item && o.on && Math.hypot(o.x - px, o.z - pz) < .7);
      item.under = other?.figure.limp() ? 1 : 0;
      if (!other) return;
      // Into the belly and out again: he folds, and it comes out the way the knife went.
      const low = other.figure.limp(), high = low ? .3 : clamp(BARREL + Math.tan(tilt) * far, .4, 2.1);
      other.figure.hit(cx * 9, 0, cz * 9, .16); if (low) other.figure.shove(cx * 1.5 + (Math.random() - .5) * 3, 2.6, cz * 1.5 + (Math.random() - .5) * 3);
      if (blood) other.figure.wound(cx, cz, high / 1.2 - .965, .07);
      other.stuck = .45; other.bleed = Math.max(other.bleed || 0, 5);
      gush(px - cx * .15, high, pz - cz * .15, 26, 2.6, -cx * .8, .45, -cz * .8, .5); gush(px + cx * .2, high, pz + cz * .2, 10, 3.4, cx, .3, cz, .3); item.figure.soak(.6 * mess);
      return;
    }
    if (gun.blunt) {
      const other = far ? all().find(o => o !== item && o.on && Math.hypot(o.x - item.x - cx * far, o.z - item.z - cz * far) < .8) : null; item.under = other?.figure.limp() ? 1 : 0;
      if (!other) return;
      const low = other.figure.limp(), high = low ? .3 : clamp(BARREL + Math.tan(tilt) * far + (Math.random() - .3) * .5, .5, 2), heavy = item.under ? 5 : 11;
      other.figure.hit(cx * heavy, low ? 3 : 1, cz * heavy, (high / 1.2 - .965) * .8); if (low) other.figure.shove((Math.random() - .5) * 3, 3.4, (Math.random() - .5) * 3);
      if (blood) { other.bleed = Math.max(other.bleed || 0, 4); other.figure.wound(cx, cz, high / 1.2 - .965, .12); other.figure.soak(.5 * mess); item.figure.soak(.35 * mess); gush(item.x + cx * far, high, item.z + cz * far, low ? 30 : 20, low ? 3.4 : 4.2, cx * .7, .7, cz * .7, .7); if (low) { scraps(item.x + cx * far, .3, item.z + cz * far, 4, 3); fluid.splat(item.x + cx * far, item.z + cz * far, .3, .9 * mess, cx, cz, 1.4); } }
      jolt = Math.max(jolt, by === viewer.self ? .08 : 0); return;
    }
    if (kind === "blade") { item.under = far && all().some(o => o !== item && o.on && o.figure.limp() && Math.hypot(o.x - item.x - cx * far, o.z - item.z - cz * far) < .8) ? 1 : 0; sweeps[nextSweep = (nextSweep + 1) % sweeps.length].start(item.x, item.z, angle); if (far) wound(item.x + cx * far, item.z + cz * far, cx, cz, 5, BARREL + Math.tan(tilt) * far); return; }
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
    if (kind === "cone" || gun.through) { everyone((other, k) => { if (!other.on) return; const dx = other.x - item.x, dz = other.z - item.z, along = dx * cx + dz * cz, high = level(along); if (k !== by && along > .3 && along < far && high < TALL + .3 && high > -.2 && Math.abs(dx * cz - dz * cx) < .5 + (kind === "cone" ? along * .17 : 0)) wound(other.x, other.z, cx, cz, 8, high); }); return; }
    if (far * flat < gun.far - 1 && level(far) > .06) wound(item.x + cx * far, item.z + cz * far, cx, cz, gun.push, level(far));
  }
  const AHEAD = new THREE.Vector3(1, 0, 0), toAt = new THREE.Vector3();
  const SHELLS = [["#c9973a", .009, .045], ["#b0202a", .016, .06]].map(([color, thick, long]) => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, long, 8), new THREE.MeshStandardMaterial({ color, metalness: .8, roughness: .3, envMap: arsenal.envMap })); mesh.rotation.z = Math.PI / 2; return mesh; });
  // Something hit somebody there, or else the ball: splinters.
  function wound(x, z, cx, cz, force, at = 1.3) {
    const near = all().find(other => other.on && Math.hypot(other.x - x, other.z - z) < .8), high = near?.figure.limp() ? .3 : clamp(at, .15, 2.1);
    if (near) near.figure.hit(cx * force, 0, cz * force, (high / 1.2 - .965) * .8);
    if (near && blood) { near.bleed = Math.max(near.bleed || 0, 3); near.figure.soak(.35 * mess); near.figure.wound(cx, cz, high / 1.2 - .965, .035 + force * .006); near.figure.wound(-cx, -cz, high / 1.2 - .965, .05 + force * .009); gush(x + cx * .15, high, z + cz * .15, 12 + force * 3, 3.2 + force * .5, cx, .22, cz, .32); gush(x - cx * .1, high, z - cz * .1, 5, 1.8, -cx, .4, -cz, .6); if (force > 7) scraps(x, high, z, 2, 2.5); } else if (!near) burst(x, high, z, 4, 2.6, ["#fff", "#ffe9a8", "#111"], 10, .35);
  }
  function explode(value, little) {
    const x = Math.floor(value / 1e4) / 10 - 60, z = value % 1e4 / 10 - 60;
    if (little) { shine(x, 1, z, 6, .26, "#ffe14d"); burst(x, .5, z, 44, 7, ["#ff3b3b", "#ffe14d", "#7fd4ff", "#fff", "#8dff7a"], 7, 1.1); burst(x, .1, z, 12, 4, TURF, 14, .8); for (let i = 0; i < 6; i += 1) flame(x, .3, z, 1.1, .6); jolt = Math.max(jolt, .16); return; }
    for (let i = 0; i < 18; i += 1) flame(x + (Math.random() - .5) * 2.4, .3 + Math.random(), z + (Math.random() - .5) * 2.4, 1.6 + Math.random(), .7 + Math.random() * .5);
    shine(x, 1.2, z, 13, .32, "#ffb04a"); shine(x, 1.6, z, 8, .5, "#fff2c8");
    burst(x, .4, z, 46, 9, ["#ffb04a", "#ff5a2a", "#fff2c8", "#2a2d33"], 11, .9); burst(x, .1, z, 30, 6, TURF, 14, 1);
    jolt = Math.max(jolt, .5);
  }

  /* Grass that flies up, and paper after a goal --------------------------------------------------------- */
  const BITS = calm ? 30 : 320, bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .09), flat("#fff", { side: THREE.DoubleSide }), BITS), live = Array.from({ length: BITS }, () => ({ t: 0 }));
  bits.frustumCulled = false; for (let i = 0; i < BITS; i += 1) bits.setColorAt(i, tint.set("#fff")); scene.add(bits);
  let nextBit = 0;
  function burst(x, y, z, count, force, colors, fall = 14, life = .6, big = 1) {
    for (let i = 0; i < (calm ? count / 6 : count); i += 1) {
      const q = Math.random() * 6.28, up = Math.random();
      Object.assign(live[nextBit], { x, y, z, vx: Math.cos(q) * force * (1 - up * .6), vy: up * force + 1, vz: Math.sin(q) * force * (1 - up * .6), t: life * (.6 + Math.random() * .8), s: (.6 + Math.random()) * big, r: Math.random() * 9, fall });
      bits.setColorAt(nextBit, tint.set(colors[i % colors.length]));
      nextBit = (nextBit + 1) % BITS;
    }
    bits.instanceColor.needsUpdate = true;
  }
  const TURF = ["#3d8f3f", "#2a6a2e", "#6b5a34"];

  let frost = 0, jolt = 0, cheer = 0, view = { x: 0, y: 20, z: 40, tx: 0, ty: 0, tz: 0, fov: 30 }, cut = -1, clock = 0, ratio = 1, width = 1, height = 1, hero = -1, zoom = 1, floppy = 1, soft = 1, names = "near";
  const lensGlass = createLens(renderer, THREE);
  // The last seconds of play, to show a goal again.
  let tape = [], taped = 0, replay = null;
  function resize() {
    const box = canvas.parentElement.getBoundingClientRect(); boxed = -1e9;
    width = Math.max(1, box.width); height = Math.max(1, box.height);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    lensGlass.resize(Math.round(width * ratio), Math.round(height * ratio));
    camera.aspect = width / height;
  }
  // Quality, crowd, shadows and the shader can change during the match.
  // From the pitch to the screen, in client pixels.
  const flatAt = new THREE.Vector3();
  // Where the canvas is on the page. Asking the browser costs a layout, so once in a while is enough.
  let boxAt = null, boxed = -1e9;
  const boxNow = () => { const now = performance.now(); if (!boxAt || now - boxed > 250) { boxed = now; boxAt = canvas.getBoundingClientRect(); } return boxAt; };
  function project(x, y, z) { flatAt.set(x, y, z).project(camera); const box = boxNow(); return { x: box.left + (flatAt.x + 1) / 2 * box.width, y: box.top + (1 - flatAt.y) / 2 * box.height, seen: flatAt.z < 1 && Math.abs(flatAt.x) < 1 && Math.abs(flatAt.y) < 1 }; }
  function setLook(next = {}) {
    const wish = QUALITY[next.quality] || QUALITY.auto, dim = ["low", "weak"].includes(next.quality), shadows = next.shadow !== "off" && !dim && !(handheld && next.quality !== "high"); weak = next.quality === "weak";
    { const dots = window.devicePixelRatio || 1; ratio = wish.ratio < 1 ? wish.ratio * (handheld ? Math.min(1.5, dots) : 1) : Math.min(handheld ? Math.min(1.5, wish.ratio) : wish.ratio, dots * (wish.share || 1)); }
    if (sun.shadow.mapSize.x !== wish.shadow) { sun.shadow.mapSize.set(wish.shadow, wish.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    sun.castShadow = shadows; shade.opacity = shadows ? .2 : .42;
    fans.forEach(crowd => { crowd.count = Math.round(crowd.userData.all * (CROWD[next.crowd] ?? 1) * (dim ? .5 : 1)); });
    zoom = ZOOM[next.zoom] || 1; floppy = FLOPPY[next.floppy] ?? 1; soft = calm ? 0 : { off: 0, on: 1, extra: 2 }[next.soft] ?? 1;
    mess = [0, .35, .6, .8, 1, 1.4, 1.9, 2.5, 3.2, 4, 5][next.gore ?? 5] ?? 1; blood = mess > 0; if (!blood) fluid.clear(); if (!blood) { loose.splice(0).forEach(gone); men.forEach(item => item.figure.wash()); } names = next.names || "near";
    lensGlass.choose(next.shader || "none", calm); lush = !dim;
    resize();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas.parentElement);
  setLook(look);

  const chaos = createChaos({ THREE, scene, add, flat, matte, tailor, bodies, arsenal, glow, small, calm, stands, fans, south, sky, hemi, renderer, burst, flame, shine, gush: (...a) => { if (blood) gush(...a); }, smear: (x, z, size) => { if (blood) fluid.splat(x, z, size, mess, 1, 0, 1); } }), filth = createFilth({ THREE, scene, add, flat, matte, tailor, arsenal, fluid, small, calm, stands, burst, shine });
  // What just happened, for the eye.
  function react(type, by, value, g) {
    const { x, y, z } = g.ball, m = by >= 0 ? bodyIn(g, by) : null, item = who(by);
    if (["pass", "lob", "cross", "shot", "blast"].includes(type) && m) { item.kick = 1; item.soft = type === "pass"; if (type === "blast" || type === "shot") burst(x, .05, z, 7, 2.6, TURF); }
    else if (type === "swing" && m) { item.kick = 1; item.soft = false; }
    else if (type === "fist" && m) { item.kick = 0; item.punch = 1; item.hand = item.hand ? 0 : 1; if (by === viewer.self) jolt = Math.max(jolt, value / 1400); }
    else if ((type === "boot" || type === "stamp") && item) {
      const { who: whom, power, fist } = blowOf(value), other = who(whom), o = bodyIn(g, whom); if (!other || !o) return;
      const dx = other.x - item.x, dz = other.z - item.z, d = Math.hypot(dx, dz) || 1, cx = dx / d, cz = dz / d;
      if (type === "stamp") { item.kick = 0; item.stomp = 1; other.figure.hit(cx * 2, 4 + power * 3, cz * 2, -.2); other.figure.shove((Math.random() - .5) * 2, 2.2 + power * 3, (Math.random() - .5) * 2); }
      else { if (fist) { item.kick = 0; item.punch = 1; } else if (power < .3) { item.kick = 0; item.punch = 1; item.hand = item.hand ? 0 : 1; } else item.kick = 1; other.figure.hit(cx * (5 + power * 14), 1 + power * 5, cz * (5 + power * 14), power < .3 || fist ? .5 : .1); }
      const low = type === "stamp", high = low ? .22 : power < .3 || fist ? 1.75 : 1.15;
      if (blood) { const px = other.x - cx * .1, pz = other.z - cz * .1; other.figure.wound(cx, cz, high / 1.2 - .965, .07 + power * .1); other.bleed = Math.max(other.bleed || 0, 2 + power * 4); gush(px, high, pz, 8 + power * 40, 2.4 + power * 3.4, cx * .5, .6 + (low ? .5 : 0), cz * .5, .8); if (low) fluid.splat(px, pz, .22 + power * .2, .8 * mess, cx, cz, 1.3); if (power > .5 || o.hp < -60) scraps(px, high, pz, 3 + power * 4, 2.6 + power * 2); item.figure.soak((low ? .5 : .25) * mess); }
      if (by === viewer.self || whom === viewer.self) jolt = Math.max(jolt, .05 + power * .16);
    }
    else if (type === "crack" && item) { item.figure.hit((Math.random() - .5) * 7, 2, (Math.random() - .5) * 7, value > 2 ? -.5 : .2); if (blood) { gush(item.x, value > 2 ? .5 : 1.2, item.z, 12, 2.6, 0, .5, 0, .9); item.bleed = Math.max(item.bleed || 0, 4); } }
    else if (type === "cannon" && item) { burst(item.x, 1.2, item.z, 10, 4, ["#fff", "#e8e8e4"], 8, .4); jolt = Math.max(jolt, .1); }
    else if (type === "jump" && item) burst(item.x, .06, item.z, 6, 2, TURF);
    else if ((type === "stuck" || type === "lit") && item) { item.figure.hit(0, 1, 4, .3); if (type === "stuck" && blood) { item.bleed = 6; item.figure.wound(0, 1, .2, .08); gush(item.x, 1.2, item.z, 20, 3, 0, .6, 0, .8); } else for (let i = 0; i < 5; i += 1) flame(item.x, 1, item.z, .8, .5); }
    else if ((type === "seize" || type === "shake") && item) item.rigid = type === "seize";
    else if (type === "heart" && item) item.figure.hit(0, 1.5, 0, .3);
    else if (type === "toss" && item) { item.recoil = 1; item.toss = 1; item.aimAt = 0; if (by === viewer.self) { viewer.kick = 1; viewer.swing = 0; viewer.threw = 1; } }
    else if (type === "lodge") { const { x: lx, z: lz, angle, long } = lodged(value); lodge(lx, lz, angle, long); }
    else if (type === "smash" && item) { item.recoil = .8; if (by === viewer.self) { viewer.swing = .19; jolt = Math.max(jolt, .04 + value * .0011); } }
    else if (type === "clang" && item) { const s = z => Math.sign(z) || 1, gx = s(item.x) * PITCH.x, gz = s(item.z) * PITCH.goal; item.figure.hit(-s(item.x) * 6, 1, 0, .7); clank(goals[item.x < 0 ? 0 : 1], s(item.z) < 0 ? 0 : 1, 1); burst(gx, 1.7, gz, 14, 4, ["#fff", "#111"], 9, .5); if (by === viewer.self) jolt = Math.max(jolt, .2); }
    else if (type === "steal" && m) { burst(x, .1, z, 18, 4, TURF); shine(x, .4, z, 1.6, .12, "#fff"); }
    else if (type === "header" && m) item.nod = 1;
    else if (type === "grab" && item) { item.punch = .8; item.hand = 1; who(value)?.figure.hit((Math.random() - .5) * 6, 2, (Math.random() - .5) * 6, .1); if (by === viewer.self || value === viewer.self) jolt = Math.max(jolt, .05); }
    else if (type === "hurled" && item) { const other = who(Math.floor(value / 1000)), power = value % 1000 / 100, o = bodyIn(g, Math.floor(value / 1000)); item.thrown = .32; if (other && o) other.figure.twirl(o.vx, o.vz, 5 + power * 9); if (by === viewer.self) jolt = Math.max(jolt, .04 + power * .1); }
    else if (type === "splat" && item) { const b = bodyIn(g, by), fast = value / 10; burst(b.x, .1, b.z, Math.round(8 + fast), 2 + fast * .16, TURF); if (blood && fast > 9) { gush(b.x, .4, b.z, Math.round(fast * 1.6), 2.6 + fast * .08, 0, .6, 0, .9); fluid.splat(b.x, b.z, .2 + fast * .012, .7 * mess, b.vx, b.vz, 1.6); } if (Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < 16) jolt = Math.max(jolt, Math.min(.12, fast * .006)); }
    else if (type === "bowl" && item) { const o = bodyIn(g, value); if (o) item.figure.hit(o.vx * .7, 3, o.vz * .7, .2); burst(item.x, 1, item.z, 9, 3, "#fff"); }
    else if (type === "post") { const fast = Math.min(1, value / 32), goal = goals[x < 0 ? 0 : 1]; jolt = Math.max(jolt, .08 + fast * .2); clank(goal, by, .4 + fast); shine(x, y, z, 1.6 + fast * 2.6, .1, "#fff"); burst(x, y, z, 12 + Math.round(fast * 34), 3 + fast * 7, ["#fff", "#fff", "#0b0b0d"], 11, .7); }
    else if (type === "net") { const out = value >= 1000, fast = value % 1000 / 10, goal = goals[x < 0 ? 0 : 1], part = Math.min(1, fast / 30); Object.assign(goal, { t: 1.6, x: x * goal.end - PITCH.x, y, z, force: clamp(fast * .036, .12, 1.15) * (out ? -.4 : 1) }); if (!out && fast > 6) { shine(x, y, z, 1.5 + part * 3.4, .13, "#fff"); if (!calm) ringAt(x, y, z, goal.end, .7 + part * 1.6); burst(x, y, z, 10 + Math.round(part * 40), 2 + part * 5, ["#fff", "#e9edf4", "#0b0b0d"], 5, .8); jolt = Math.max(jolt, .05 + part * .16); } }
    else if (type === "yeet" && m) { burst(m.x, .1, m.z, 26, 5, TURF); jolt = Math.max(jolt, by === viewer.self || value === viewer.self ? .14 : .05); }
    else if ((type === "slide" || type === "tackle" || type === "knock" || type === "jab") && m) burst(m.x, .08, m.z, 12, 3, TURF);
    else if (type === "gun" && item) { item.aimAt = shotOf(value).tilt; shotLine(by, value); }
    else if (type === "boom" || type === "bang") explode(value, type === "bang");
    else if (type === "pyro") firework(value);
    else if (type === "nuke") { jolt = Math.max(jolt, 1.4); }
    else if (type === "ballbomb") { const bx = Math.floor(value / 1e4) / 10 - 60, bz = value % 1e4 / 10 - 60; for (let i = 0; i < 5; i += 1) explode((Math.round((bx + 60 + Math.cos(i * 1.26) * 6) * 10)) * 1e4 + Math.round((bz + 60 + Math.sin(i * 1.26) * 6) * 10)); shine(bx, 3, bz, 46, .9, "#fff2c8"); burst(bx, .4, bz, 160, 16, ["#6b5a34", "#3a2a18", "#2a6a2e", "#8a2a30"], 12, 2.2, 2.2); jolt = Math.max(jolt, 1.1); if (blood) for (let i = 0; i < 9; i += 1) { gush(bx + Math.cos(i) * 4, 1, bz + Math.sin(i) * 4, 34, 7, 0, 1, 0, 1); scraps(bx + Math.cos(i) * 4, 1, bz + Math.sin(i) * 4, 5, 7); } }
    else if (type === "taken" && item) { burst(item.x, .4, item.z, 26, 5, TURF); jolt = Math.max(jolt, by === viewer.self ? .4 : .06); }
    else if (type === "organ" || type === "feast") { const o = men[type === "feast" ? value : Math.floor(value / 10)]; if (!o) return; o.figure.hit((Math.random() - .5) * 9, 5, (Math.random() - .5) * 9, .2); if (item) { item.stomp = .8; item.figure.soak(.8 * mess); } if (blood) { gush(o.x, .5, o.z, type === "feast" ? 70 : 34, 4.2, 0, 1, 0, .9); scraps(o.x, .5, o.z, type === "feast" ? 12 : 5, 3.6); for (let i = 0; i < (type === "feast" ? 4 : 1); i += 1) fluid.guts(o.x, .6, o.z, (Math.random() - .5) * 4, (Math.random() - .5) * 4, item?.figure.belly || o.figure.belly); fluid.splat(o.x, o.z, .8, .8 * mess, 1, 0, 1); } if (type === "organ" && value % 10 === 5 || type === "feast") jolt = Math.max(jolt, .08); }
    else if (type === "sting" && item) { item.figure.hit((Math.random() - .5) * 8, 4, (Math.random() - .5) * 8, .4); }
    else if (type === "heaven" && item) { shine(item.x, 15, item.z, 16, .7, "#fff2b8"); }
    else if (type === "crane" || type === "spark") { shine(x, y, z, 7, .3, "#ffe14d"); burst(x, y, z, 40, 6, ["#9fd4ff", "#fff", "#f2b705"], 11, 1.2); jolt = Math.max(jolt, .25); }
    else if (type === "server") { shine(0, 9, 0, 60, .9, "#7fd4ff"); jolt = Math.max(jolt, .4); }
    else if ((type === "plop" || type === "splurt") && item) { if (type === "splurt") { item.brown = Math.min(8, (item.brown || 0) + 1.4); filth.pour(item.x - Math.cos(m.a) * .25, .75, item.z - Math.sin(m.a) * .25, m.a + Math.PI, filth.THICK, 2.6, calm ? 6 : 22, .7); } burst(item.x - Math.cos(m.a) * .4, .4, item.z - Math.sin(m.a) * .4, type === "splurt" ? 14 : 5, type === "splurt" ? 3.4 : 1.3, ["#5b3512", "#7a4a1c", "#3f2409"], 12, .7); }
    else if (type === "puke" && item) { item.spew = .7; }
    else if (type === "pump" || type === "offbeat") { const o = men[(m?.cpr || 0) - 1]; if (o) { o.figure.hit(0, type === "pump" ? -3 : -1, 0, 0); o.figure.shove((Math.random() - .5) * .6, type === "pump" ? 1.5 : .5, (Math.random() - .5) * .6); if (type === "pump") shine(o.x, .6, o.z, 2.4, .2, "#fff"); } }
    else if (type === "revived" && item) { shine(item.x, 1, item.z, 9, .5, "#fff"); burst(item.x, .8, item.z, 26, 4, ["#fff", "#37e08a"], 5, .9); }
    else if (type === "baton" && item) { const cop = who(value); if (cop) cop.recoil = 1; item.figure.hit((Math.random() - .5) * 8, 2, (Math.random() - .5) * 8, .3); if (by === viewer.self) jolt = Math.max(jolt, .12); }
    else if (type === "cuffed") { const cop = who(value); if (cop) burst(cop.x, 1, cop.z, 14, 3, ["#fff", "#2a5ad8"], 6, .5); }
    else if (type === "kaboom") { filth.kaboom(Math.floor(value / 1e4) / 10 - 60, value % 1e4 / 10 - 60); if (blood) scraps(Math.floor(value / 1e4) / 10 - 60, 1, value % 1e4 / 10 - 60, 14, 8); all().forEach(o => { o.brown = Math.min(7, (o.brown || 0) + 3); }); jolt = Math.max(jolt, 1.4); }
    else if (type === "taxi" && item) filth.taxi(item.x, item.z);
    else if (type === "strike") { const o = who(value); if (o) burst(o.x, .6, o.z, 12, 3, ["#fff", "#111"], 8, .5); }
    else if ((type === "pill" || type === "powder" || type === "insulin") && item) { item.punch = .8; item.hand = 1; }
    else if (type === "smoke" && item) { item.puffing = 2.2; }
    else if (type === "drink" && item) { item.punch = .9; item.hand = 1; }
    else if (type === "reset" && item) { shine(m.x, 1, m.z, 5, .4, "#fff"); burst(m.x, 1, m.z, 22, 3, ["#fff", "#111"], 4, .7); if (m) { item.figure.cut(0); item.figure.wash(); Object.assign(item, { pool: 0, bleed: 0, burnt: 0, foam: 0, cutWas: 0, rigid: false, fallen: 0, brown: 0, damp: 0 }); } }
    else if (type === "nitrate") nitrate(value);
    else if (type === "dead" && m && blood) { gush(m.x, 1, m.z, 40, 3.6, 0, .8, 0, .8); item.pool = 7; item.bleed = 7; item.figure.soak(1.2 * mess);
      // The heavier the weapon, the more comes out.
      const open = [.35, .3, .9, .45, .4, .35, .85, 1, 1, .8, .5, .95][(value >= 0 && bodyIn(g, value)?.gun) || 0] || .4;
      if (Math.random() < open * Math.min(3, mess)) for (let n = 0; n < Math.min(4, Math.max(1, mess)); n += 1) fluid.guts(m.x, .95, m.z, m.vx * 1.3, m.vz * 1.3, item.figure.belly); }
    if (item && (type === "knock" || type === "bump")) { const o = value >= 0 ? bodyIn(g, value) : null, d = o ? Math.hypot(m.x - o.x, m.z - o.z) || 1 : 1; item.figure.hit(o ? (m.x - o.x) / d * 6 : 0, type === "knock" ? 2 : 0, o ? (m.z - o.z) / d * 6 : 0); }
    if (["shot", "blast", "pass", "lob", "cross", "header"].includes(type)) { const v = Math.hypot(g.ball.vx, g.ball.vz) || 1; Object.assign(dent, { v: dent.v + 2 + v * .16, x: Math.abs(g.ball.vx / v), y: 0, z: Math.abs(g.ball.vz / v) }); } else if (type === "bounce" || type === "post" || type === "save") Object.assign(dent, { v: dent.v + Math.min(6, (type === "bounce" ? value : 9) * .45), x: type === "bounce" ? 0 : 1, y: type === "bounce" ? 1 : 0, z: 0 });
    else if (type === "goal" || type === "scored") {
      const goal = goals[x < 0 ? 0 : 1];
            cheer = 5; hero = by; jolt = .34; struck = type === "goal" ? 1.25 : 0;
      if (type === "goal") {
        const kit = kits[value]?.shirt.colors || ["#fff"];
        for (let i = 0; i < 5; i += 1) burst(goal.end * (PITCH.x - 6), 9 + i, (i - 2) * 9, 34, 6, [...kit, "#fff"], 2.2, 3.4);
        replay = { film: tape.slice(-150), at: 0, end: goal.end };
      }
    }
  }

  /* Your own eyes: over the shoulder, or through them ------------------------------------------------- */
  // yaw: which way over the pitch, pitch: up or down. first: right now really through his eyes.
  const viewer = { view: "tv", first: false, self: -1, yaw: 0, tilt: 0, kick: 0, swing: 1, pull: 4.4, side: .55, high: 2, walk: 0, sway: [0, 0], was: [0, 0], load: 0, drawn: 1, threw: 0, hang: { x: 0, y: 0, vx: 0, vy: 0 }, ads: false, aim: 0, fov: 62,
    muzzle(out, long) { hands.updateWorldMatrix(true, true); return out.set(long, .045, 0).applyMatrix4(carry.matrixWorld); } };
  const hands = new THREE.Group(), carry = new THREE.Group(); hands.visible = false; hands.add(carry); camera.add(hands); scene.add(camera);
  // What you hold yourself, with your own hands around it.
  let handsKey = "";
  function fillHands(gun, skin) {
    const key = gun + skin; if (key === handsKey) return; handsKey = key; carry.clear(); viewer.drawn = 0;
    if (!gun) return;
    const [, , , lx, ly] = HELD[gun], fist = bodies.forearm(false, skin, gun === 7 ? [.8, .6, -.1] : [.82, .5, -.22], [0, .1, -1]); fist.position.set(gun === 7 ? 0 : -.012, SWUNG.has(gun) ? 0 : -.045, 0); carry.add(armOf(gun), fist);
    if (lx !== undefined) { const pistol = gun === 5, blade = TWO.has(gun), top = gun === 3, left = bodies.forearm(true, skin, blade ? [.8, .5, .3] : pistol ? [.8, .42, .42] : top ? [.6, -.2, .7] : [.62, .5, .6], blade || pistol ? [0, .1, 1] : top ? [0, -1, .2] : [0, 1, .25]); left.position.set(pistol ? .012 : lx, pistol ? -.055 : blade ? 0 : top ? ly + .03 : ly - .012, pistol ? -.014 : 0); carry.add(left); }
    carry.traverse(node => { node.castShadow = false; node.receiveShadow = false; node.frustumCulled = false; if (node.isMesh && node.material.envMap === null) { node.material.envMap = arsenal.envMap; node.material.envMapIntensity = .4; } });
  }
  function moveHands(g, m, seconds) {
    const gun = m.gun, [x, y, z] = HELD[gun], blade = SWUNG.has(gun), fast = Math.hypot(m.vx, m.vz), k = Math.min(1, seconds * 10);
    viewer.kick = Math.max(0, viewer.kick - seconds * (gun === 1 || gun === 3 ? 12 : 5)); viewer.swing = Math.min(1, viewer.swing + seconds * 3.4); viewer.drawn = Math.min(1, viewer.drawn + seconds * 4); viewer.load = m.load ? m.load / GUNS[gun].load : 0; viewer.walk += seconds * (2 + fast * 1.35);
    // The gun lags a little behind when you look around.
    let turned = viewer.yaw - viewer.was[0]; turned = Math.atan2(Math.sin(turned), Math.cos(turned)); viewer.sway[0] = mix(viewer.sway[0], clamp(turned * 1.4, -.09, .09), k); viewer.sway[1] = mix(viewer.sway[1], clamp((viewer.tilt - viewer.was[1]) * 1.4, -.07, .07), k); viewer.was = [viewer.yaw, viewer.tilt];
    const on = viewer.aim * viewer.aim * (3 - 2 * viewer.aim), still = 1 - on * .85, move = calm ? 0 : Math.min(1, fast / 7) * still, dip = Math.sin(viewer.load * 3.14), up = 1 - viewer.drawn, kick = viewer.kick, s = blade ? Math.sin(Math.min(1, viewer.swing * 1.25) * 3.14) : 0;
    // It hangs in your hands too, but it gets up when you look down the sights.
    const lag = viewer.hang, wob = calm ? 0 : 1; if (!blade) { lag.vy += ((-.3 * (1 - on * .86) - lag.y) * 70 - lag.vy * 5 + Math.sin(viewer.walk * 2) * move * 6 * wob) * Math.min(.03, seconds); lag.vx += (-lag.x * 60 - lag.vx * 4 + Math.sin(viewer.walk) * move * 5 * wob) * Math.min(.03, seconds); lag.vx += clamp(turned, -.3, .3) * -9 * still; lag.vy += kick > .95 ? (GUNS[gun].push > 5 ? 3.2 : 1.1) * (1 - on * .6) : 0; lag.x = clamp(lag.x + lag.vx * Math.min(.03, seconds), -.6, .6); lag.y = clamp(lag.y + lag.vy * Math.min(.03, seconds), -.7, .5); } else lag.x = lag.y = lag.vx = lag.vy = 0;
    const [high, deep] = SIGHTS[gun] || [0, 0], hx = mix(x, 0, on), hy = mix(y, -high, on), hz = mix(z, deep, on);
    hands.position.set(hx + Math.cos(viewer.walk) * .012 * move + viewer.sway[0] * .5 * still, hy + Math.abs(Math.sin(viewer.walk)) * -.014 * move - dip * .16 - up * .3 - viewer.sway[1] * .4 * still, hz + (blade ? 0 : kick * (GUNS[gun].push > 5 ? .09 : .035)));
    hands.rotation.set((blade ? 0 : kick * (GUNS[gun].push > 5 ? .26 : .05) * (1 - on * .7)) - dip * .7 - up * .8, 1.5708 + viewer.sway[0] * still + lag.x * .5, blade ? 0 : lag.y, "YXZ");
    if (viewer.swing >= 1) viewer.threw = 0; const pulled = GUNS[gun].kind === "blade" && m.wind > 5 ? drawn(m) : -1, shake2 = pulled > .95 && !calm ? Math.sin(clock * 60) * .01 : 0;
    if (m.wind < -4) { const q = flicked(m), shake = q > .97 && !calm ? Math.sin(clock * 60) * .03 : 0; carry.rotation.set(0, .2, .5 + q * .8 + shake); carry.position.set(-q * .16, .06 + q * .12, 0); return; }
    if (viewer.threw) { const q = Math.sin(Math.min(1, viewer.swing * 1.6) * 3.14); carry.rotation.set(0, .2, .5 - q * 1.5); carry.position.set(q * .4, q * .2, 0); hands.visible &&= !(viewer.swing > .22 && viewer.swing < .72); return; }
    if (TWO.has(gun)) {
      // From the right, back from the left, and the third time straight down.
      const combo = men[viewer.self]?.combo || 0, way = combo === 1 ? -1 : 1, t = pulled >= 0 ? .03 + .19 * pulled + shake2 : Math.min(1, viewer.swing * 1.15), wind = t < .22 ? t / .22 : 1, go = clamp((t - .22) / .34, 0, 1), end = clamp((t - .7) / .3, 0, 1), live2 = t < 1 ? 1 - end : 0, e = go * go * (3 - 2 * go);
      if (combo === 2 || men[viewer.self]?.under) { carry.rotation.set(-.35 * (1 - live2), .5 * (1 - live2), 1.05 + live2 * (wind * .95 - e * 2.35)); carry.position.set(live2 * (e * .2 - wind * .1), live2 * (wind * .3 - e * .42), -live2 * .16); }
      else { carry.rotation.set((-.5 + live2 * .5) * (1 - live2 * .5), .5 * (1 - live2) + live2 * way * (-1.25 * wind + e * 2.5), 1.05 - live2 * (.62 + e * .28)); carry.position.set(live2 * e * .16, live2 * .06, live2 * (-.16 + way * (.26 * wind - e * .52))); }
    }
    else if (gun === 9 && pulled >= 0) { carry.rotation.set(0, .25 + pulled * .15, .35 + pulled * .5); carry.position.set(-pulled * .16 + shake2, pulled * .05, pulled * .05); }
    else if (gun === 9) { carry.rotation.set(0, .25 - s * .3, .35 - s * .42); carry.position.set(s * .3, s * .08, -s * .1); }
    else if (gun === 7) { carry.rotation.set(0, 0, .2 - s * 1.1); carry.position.set(s * .34, s * .2, 0); hands.visible &&= !(viewer.swing > .35 && viewer.swing < .8); }
    else { carry.rotation.set(dip * .5, 0, 0); carry.position.set(0, 0, 0); }
  }
  const dirAt = new THREE.Vector3();
  function ownEyes(g, self, seconds) {
    const m = g.men[self], item = men[self], { figure } = item, out = figure.limp() || m.hp <= 0 || m.down > 0 || m.slide > 0, armed = !!m.gun, k = 1 - Math.exp(-seconds * 9), can = viewer.ads && !!(viewer.view === "first" ? SIGHTS : NEARER)[m.gun] && !out && !m.dance && !m.load;
    viewer.aim = clamp(viewer.aim + (can ? seconds : -seconds) * 6.5, 0, 1);
    // Through his eyes you look down the sights; from over the shoulder you stay behind that shoulder.
    const riding = g.bus?.t && g.bus.by === self; if (riding) viewer.aim = 0; viewer.first = !riding && !m.grip && viewer.view === "first" && !out && !m.dance;
    viewer.rush = mix(viewer.rush || 0, m.slap ? 12 : m.slide > 6 ? 10 : (m.run || 0) / 60 * 9, Math.min(1, seconds * 5)); if (!calm && (m.run > 45 || m.slap) && !m.y) jolt = Math.max(jolt, .006 + .004 * Math.abs(Math.sin(clock * 11))); if (item.fell > .5 && !(m.y > .02)) jolt = Math.max(jolt, .07); item.fell = m.y || 0;
    const breath = calm ? 0 : viewer.aim * (m.gun === 4 ? .0022 : .0007), yaw = viewer.yaw + Math.sin(clock * .83) * breath, tilt = viewer.tilt + Math.sin(clock * 1.31) * breath;
    const cp = Math.cos(tilt), dx = Math.cos(yaw) * cp, dy = Math.sin(tilt), dz = Math.sin(yaw) * cp, rx = -Math.sin(yaw), rz = Math.cos(yaw); let base = m.y || 0;
    if (out) { figure.belly(dirAt); base = dirAt.y - 1.35; }
    viewer.high = mix(viewer.high, viewer.first ? 1.98 : riding ? 3.7 : Math.max(.9, base + (armed ? 1.98 : m.grip ? 2.3 : 2.02)), viewer.first ? 1 : k); viewer.pull = mix(viewer.pull, viewer.first ? 0 : riding ? 10.5 : armed && !out ? 2.6 - viewer.aim * 1.25 : m.dance ? 4.6 : m.grip ? m.heave > 4 ? 5 : 6 : 4, viewer.first ? 1 : k); viewer.side = mix(viewer.side, viewer.first ? 0 : riding ? 0 : armed ? .74 - viewer.aim * .1 : m.dance ? 0 : .8, viewer.first ? 1 : k);
    const bob = viewer.first && !calm ? Math.sin(viewer.walk * 2) * .02 * Math.min(1, Math.hypot(m.vx, m.vz) / 7) : 0, near = viewer.first ? .16 : 0; if (viewer.first && !armed) viewer.walk += seconds * (2 + Math.hypot(m.vx, m.vz) * 1.35);
    let x = item.x + rx * viewer.side - dx * viewer.pull + Math.cos(yaw) * near, y = viewer.high + (viewer.first ? base : 0) - dy * viewer.pull + bob, z = item.z + rz * viewer.side - dz * viewer.pull + Math.sin(yaw) * near;
    // Never through the grass, a board or the stand.
    if (y < .3) { const cutOff = clamp((viewer.high - .3) / Math.max(.01, viewer.high - y), 0, 1); x = mix(item.x + rx * viewer.side, x, cutOff); z = mix(item.z + rz * viewer.side, z, cutOff); y = .3; }
    x = clamp(x, .5 - PITCH.edgeX, PITCH.edgeX - .5); z = clamp(z, .5 - PITCH.edgeZ, PITCH.edgeZ - .5);
    figure.veil(viewer.first ? 19 : 0); viewer.scope = viewer.first && m.gun === 4 && viewer.aim > .85; hands.visible = viewer.first && armed && !viewer.scope;
    if (hands.visible) { fillHands(m.gun, "#" + figure.skin); moveHands(g, m, seconds); }
    return { x, y, z, tx: x + dx * 10, ty: y + dy * 10, tz: z + dz * 10, fov: viewer.fov = (calm ? 0 : viewer.rush * (1 - viewer.aim)) + mix(viewer.first ? 72 : armed ? 58 : 62, (viewer.first ? SIGHTS[m.gun]?.[2] : NEARER[m.gun]) || 60, viewer.first && m.gun === 4 ? (viewer.aim > .85 ? 1 : viewer.aim * .5) : viewer.aim) * (camera.aspect < 1 ? 1.25 : 1) };
  }
  // What the middle of the screen points at: a man, the grass or the far distance, seen from his barrel.
  function sight(g, self) {
    const m = g.men[self]; if (cut !== 4 || !m) return null;
    const p = camera.position, d = camera.getWorldDirection(dirAt), start = Math.hypot(men[self].x - p.x, men[self].z - p.z); let far = d.y < -.001 ? Math.min(70, -p.y / d.y) : 70, over = -1;
    everyone((o, k) => {
      if (k === self || !o.on || !bodyIn(g, k)) return;
      const m2 = bodyIn(g, k), low = m2.down || m2.slide || m2.hp <= 0, flat = Math.hypot(d.x, d.z) || 1e-4, ox = o.x - p.x, oz = o.z - p.z, along = (ox * d.x + oz * d.z) / flat, off = Math.abs(ox * d.z - oz * d.x) / flat, t = along / flat, y = p.y + d.y * t, base = m2.y || 0;
      if (along > start + .4 && t < far && off < (low ? .7 : .42) && y > base - .1 && y < base + (low ? .8 : TALL)) { far = t; over = k; }
    });
    const ax = p.x + d.x * far - m.x, ay = p.y + d.y * far - BARREL, az = p.z + d.z * far - m.z, flat = Math.hypot(ax, az);
    return flat < 1.3 ? { angle: viewer.yaw, tilt: viewer.tilt, over } : { angle: Math.atan2(az, ax), tilt: Math.atan2(ay, flat), over };
  }

  // The camera that hangs in the top corner of the net.
  const netEye = (end, ball) => ({ x: end * (PITCH.x + .32), y: 2.2, z: (ball.z > 0 ? -1 : 1) * (PITCH.goal - .35), tx: ball.x, ty: Math.min(2, ball.y * .7 + .35), tz: ball.z, fov: 58 });
  // And what it sees right now, on a small screen: only when there is something to see.
  let struck = 0, monitor = null, screenOf = null, beat = 0, watched = 0; const spy = new THREE.PerspectiveCamera(58, 16 / 9, .08, 260); spy.layers.disable(1);
  function goalcam(g, seconds, off) {
    const end = Math.sign(g.ball.x) || 1, on = !!monitor && !off && !document.hidden && (g.phase === PHASE.play && Math.abs(g.ball.x) > PITCH.x - 21 && Math.abs(g.ball.z) < 24 || g.phase === PHASE.goal && watched > 0);
    watched = on ? Math.max(watched, .1) + seconds : Math.max(0, watched - seconds * 2); monitor?.parentElement?.classList.toggle("is-on", on);
    if (!on || (beat = (beat + 1) % 3)) return;
    const w = 256, h = 144, to = netEye(end, g.ball), k = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2()), { shadowMap } = renderer, shadows = shadowMap.autoUpdate;
    if (size.x < w || size.y < h) return;
    spy.position.set(to.x, to.y, to.z); spy.lookAt(to.tx, to.ty, to.tz);
    shadowMap.autoUpdate = false; renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.render(scene, spy); renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y); shadowMap.autoUpdate = shadows;
    screenOf.drawImage(renderer.domElement, 0, renderer.domElement.height - h * k, w * k, h * k, 0, 0, monitor.width, monitor.height);
  }
  function lens(g, seat, seconds, again) {
    const portrait = camera.aspect < 1, bx = g.ball.x, bz = g.ball.z;
    let shot = 0, to;
    const penalty = KINDS[g.set.kind] === "penalty" && (g.phase === PHASE.set || g.phase === PHASE.shot || (g.phase === PHASE.stop && g.so.on && g.so.n > 0 && g.left < 24));
    if (again) {
      // Behind the goal, low, following the ball.
      if (!again.turn) { shot = 5; to = netEye(again.end, g.ball); } else { shot = 3; to = { x: again.end * (PITCH.x + 9), y: 4.4, z: bz * .35 + 7, tx: bx, ty: 1, tz: bz, fov: portrait ? 50 : 32 }; }
    } else if (g.phase === PHASE.goal && struck > 0 && !calm) {
      // First the ball that flies into the net, from close by; only then the man who did it.
      struck -= seconds; const end = Math.sign(bx) || 1, side = bz > 0 ? -1 : 1; shot = 7; to = { x: end * (PITCH.x - 5.2), y: 1.5, z: bz * .4 + side * 2.6, tx: end * (PITCH.x + 1.2), ty: Math.max(.8, g.ball.y * .7 + .3), tz: bz * .85, fov: portrait ? 62 : 46 };
    } else if (g.phase === PHASE.goal && hero >= 0 && !calm) {
      const m = men[hero]; shot = 2; to = { x: m.x + 2, y: 3.4, z: m.z + 11, tx: m.x, ty: 1.35, tz: m.z, fov: portrait ? 44 : 30 };
    } else if (g.skyT && g.skyBy === g.pick[seat] && g.people[seat]) {
      // Up there, through the floor of the thing.
      const at = skyAt(g.skyT), yaw = viewer.sky?.yaw || 0, tilt = viewer.sky?.tilt ?? -.9, cp = Math.cos(tilt); shot = 6; to = { x: at.x, y: at.y, z: at.z, tx: at.x + Math.cos(yaw) * cp * 10, ty: at.y + Math.sin(tilt) * 10, tz: at.z + Math.sin(yaw) * cp * 10, fov: viewer.fov = portrait ? 66 : 48 };
    } else if (penalty && !(viewer.view !== "tv" && g.people[seat] && g.men[g.pick[seat]]?.gun)) {
      const d = g.set.dir; shot = 1; to = { x: g.set.x - d * (portrait ? 13 : 9), y: portrait ? 4.6 : 2.9, z: 1.5, tx: d * PITCH.x, ty: portrait ? .8 : 1.2, tz: 0, fov: portrait ? 52 : 36 };
    } else if (g.men[g.pick[seat]]?.gone && g.people[seat] && !g.film) {
      // In the back of the truck, with a bag over your head: this is what the others see.
      const m = g.men[g.pick[seat]], drives = g.prize - 1 === g.pick[seat] && g.cartel > 0, a = g.ka / 100, px = drives ? g.kx / 100 : m.x, pz = drives ? clamp(g.kz / 100, -52, 52) : 0; shot = 8; to = { x: px - Math.cos(a) * 9 + 4, y: 4.6, z: clamp(pz - Math.sin(a) * 9, -50, 50), tx: px, ty: 1.2, tz: pz, fov: portrait ? 62 : 44 };
    } else if (viewer.view !== "tv" && g.people[seat] && g.men[g.pick[seat]]?.on) {
      shot = 4; to = ownEyes(g, g.pick[seat], seconds);
    } else {
      // The television camera: your own man and the ball always in the picture.
      const self = g.men[g.pick[seat]], busy = !!(self?.gun || self?.dance), own = men[g.pick[seat]] || { x: bx, z: bz }, lead = clamp(g.ball.vx * .25, -4, 4), apartX = Math.abs(own.x - bx), apartZ = Math.abs(own.z - bz);
      const wide = clamp(Math.max(apartX - 15, (apartZ - 13) * 1.4) / 26, 0, 1), size = (portrait ? 1.3 : 1) * (handheld ? .86 : 1) * (busy ? self.dance ? Math.min(zoom, .62) : zoom : zoom + wide * .62);
      const x = clamp(mix(bx + lead, own.x, busy ? .92 : .46), portrait ? -46 : -38, portrait ? 46 : 38), z = clamp(mix(bz, own.z, busy ? .92 : .42), -24, 25);
      to = { x, y: 15.5 * size, z: z * .8 + 31 * size, tx: x, ty: .3, tz: z * .8 - 1.6, fov: portrait ? 42 : 29 };
    }
    // After a penalty the picture stays until the next one is ready.
    if (cut === 1 && shot !== 4 && g.so.on && g.phase === PHASE.stop && g.left >= 24) { shot = 1; to = { ...view }; }
    if (shot !== 4) { viewer.first = viewer.scope = false; viewer.aim = 0; hands.visible = false; men[viewer.self]?.figure.veil(0); }
    south.forEach(item => { item.visible = shot !== 0; });
    const close = shot === 4 ? viewer.first ? .06 : .12 : .3; if (camera.near !== close) camera.near = close;
    const part = shot !== cut || shot === 4 || shot === 6 ? 1 : 1 - Math.exp(-seconds * (shot === 0 ? 2.8 : 4));
    cut = shot;
    for (const key in to) view[key] = mix(view[key], to[key], part);
    jolt *= Math.exp(-seconds * 6);
    const wild = calm ? 0 : jolt;
    camera.position.set(view.x + Math.sin(clock * 61) * wild, view.y + Math.sin(clock * 73) * wild, view.z);
    nearest.length = 0; everyone((item, i) => { if (item.on) nearest.push([Math.hypot(item.x - view.x, view.y - 1, item.z - view.z), i]); }); nearest.sort((a, b) => a[0] - b[0]);
    // The few closest get the fine body with every finger and lock of hair.
    nearest.forEach(([d, i], n) => who(i).figure.detail(n < (small ? 1 : 5) && d < (small ? 8 : 14) ? 2 : d < (small ? 13 : 34) || camera.fov < 26 ? 1 : 0));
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
  /* Foam: white bubbles that swell out of his mouth, run down and stay on the grass for a while -- */
  const FROTH = small ? 70 : 220, froths = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), matte("#fbfdf7", { emissive: "#565b52", roughness: .25 }), FROTH), bubbles = Array.from({ length: FROTH }, () => ({ t: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: 0 })); froths.frustumCulled = false; scene.add(froths); let nextBubble = 0;
  function froth(item, seconds) {
    item.fizz = (item.fizz || 0) + seconds * (calm ? 9 : small ? 16 : 34); item.figure.face(under);
    // Which way his face looks: from the hips to the mouth is up, so spread it around the lips.
    while (item.fizz > 1) { item.fizz -= 1; const b = bubbles[nextBubble = (nextBubble + 1) % FROTH], spit = !calm && Math.random() < .14 ? 1.5 : .28; Object.assign(b, { t: 5 + Math.random() * 5, x: under.x + (Math.random() - .5) * .07, y: Math.max(.05, under.y - .05 + Math.random() * .05), z: under.z + (Math.random() - .5) * .07, vx: (Math.random() - .5) * spit, vy: .25 + Math.random() * spit, vz: (Math.random() - .5) * spit, r: .011 + Math.random() * .024, age: 0 }); }
  }
  function fizz(seconds) {
    bubbles.forEach((b, i) => {
      if (b.t > 0) { b.t -= seconds; b.age += seconds; if (b.y > b.r * .6) { b.vy -= 3.4 * seconds; b.y += b.vy * seconds; b.x += b.vx * seconds; b.z += b.vz * seconds; } else { b.y = b.r * .5; b.vx = b.vz = 0; } }
      place3.position.set(b.x, b.y, b.z); place3.rotation.set(0, 0, 0); place3.scale.setScalar(b.t > 0 ? b.r * Math.min(1, b.age * 5 + .3) * Math.min(1, b.t * .8) * SIZE_OF : 0); place3.updateMatrix(); froths.setMatrixAt(i, place3.matrix);
    }); froths.instanceMatrix.needsUpdate = true;
  }
  const SIZE_OF = 1.2;
  // Shoes take along whatever they step in, and leave it again a bit further on. What it was, you can see.
  function tread(item, m, x, y, z, seconds) {
    if (seconds <= 0) return; const dx = x - (item.tx ?? x), dz = z - (item.tz ?? z), d = Math.hypot(dx, dz); item.tx = x; item.tz = z; if (d > 2) return;
    if (m.down || m.slide || item.limp) { if (y < .25) { if (!blood) fluid.smear(x, z, dx, dz, .42); const kind = fluid.kindAt(x, z); if (kind && d > .01 && fluid.wetAt(x, z) > .06) { if (kind > 1) item.brown = Math.min(8, (item.brown || 0) + d * 3); else item.damp = Math.min(.9, (item.damp || 0) + d); } } return; }
    if (y >= .1 || m.ride || (item.tread = (item.tread || 0) + d) <= .62) return;
    item.tread = 0; item.foot = -(item.foot || 1); const l = d || 1, fx = x - dz / l * .11 * item.foot, fz = z + dx / l * .11 * item.foot, wet = fluid.wetAt(fx, fz);
    if (wet > .12) { item.sole = 1; item.under2 = fluid.kindAt(fx, fz); fluid.smear(fx, fz, dx * 2, dz * 2, .16, .7); } else if (item.sole > .06) fluid.splat(fx, fz, .055, .34 * item.sole, dx, dz, 2.1, item.under2 || 0);
    item.sole = (item.sole || 0) * (item.under2 > 1 ? .93 : .87);
  }
  function bleed(item, m, i, x, y, z, d, seconds) {
    if (!blood || seconds <= 0) return;
    const { figure } = item, flat = m.down > 0 || m.slide > 0, lies = figure.limp();
    // Somebody lying loose bleeds where his body is.
    if (lies) { figure.belly(under); x = under.x; z = under.z; d = item.lies ? Math.hypot(x - item.px, z - item.pz) : 0; }
    if (!!item.lies !== lies) { item.lies = lies; item.px = x; item.pz = z; }
    const dx = x - (item.px ?? x), dz = z - (item.pz ?? z), beat = Math.max(0, Math.sin(clock * 8 + i * 2)) ** 2;
    item.px = x; item.pz = z; item.bleed = Math.max(0, (item.bleed || 0) - seconds); item.pool = Math.max(0, (item.pool || 0) - seconds);
    if (m.neck && m.hp > 0 && !lies && Math.random() < seconds * (40 + 80 * beat)) { const cx = Math.cos(m.a), cz = Math.sin(m.a); gush(x + cx * .1, y + 1.72, z + cz * .1, 3, 1.1 + beat * 2.6, cx, .5, cz, .3); }
    if (m.cut) {
      if (item.cutWas !== m.cut) { item.cutWas = m.cut; item.bleed = 9; }
      if (item.bleed && Math.random() < seconds * 95 * beat) figure.wounds().forEach(p => { const ox = p.x - x, oz = p.z - z, l = Math.hypot(ox, oz) || 1, force = 1.2 + 2.4 * Math.min(1, item.bleed / 5); gush(p.x, p.y, p.z, 3, force, ox / l, 1.1, oz / l, .22); });
    } else { item.cutWas = 0; if (item.bleed && !m.down && Math.random() < seconds * 11) fluid.drop(x + (Math.random() - .5) * .2, .9, z + (Math.random() - .5) * .2, m.vx * .4, 0, m.vz * .4, .007 + Math.random() * .01); }
    // The dead go on for a long time, slower and slower.
    if (m.hp <= 0) { item.dead = (item.dead || 0) + seconds; if (!item.pool && Math.random() < seconds * .5 / (1 + item.dead * .08)) item.pool = .5; if (item.dead < 5 && m.y < .1 && Math.random() < seconds * 26 * beat) gush(x, .25, z, 2, 1.4, 0, 1, 0, .5); } else item.dead = 0;
    if (item.pool && y < .2 && (item.ooze = (item.ooze || 0) + seconds) > .1) { item.ooze = 0; fluid.splat(x + (Math.random() - .5) * .3, z + (Math.random() - .5) * .3, .22, .2 * mess); }
    if (flat && y < .25) {
      fluid.smear(x, z, dx, dz, .42);
      if ((item.bleed || m.hp <= 0) && (item.way = (item.way || 0) + d) > .12) { item.way = 0; fluid.splat(x, z, .16, .22 * mess, dx, dz, 1.8); }
    }
  }

  // Sent off: he walks to the side of the pitch and watches from there, until it is really over.
  function leaving(item, m, i, seconds) {
    const { figure } = item, side = (m.z || item.z) > 0 ? 1 : -1, tx = clamp(item.x || m.x, -44, 44), tz = side * (PITCH.z + 2.1), dx = tx - item.x, dz = tz - item.z, d = Math.hypot(dx, dz), v = Math.min(2.6 * seconds, d);
    item.on = 0; figure.root.visible = item.shadow.visible = true; item.limp = false; item.armed && (item.armed = 0, figure.hold(0, null));
    if (d > .05) { item.x += dx / d * v; item.z += dz / d * v; }
    figure.root.position.set(item.x, 0, item.z); const want = d > .3 ? -Math.atan2(dz, dx) : side * Math.PI / 2, turn = Math.atan2(Math.sin(want - figure.root.rotation.y), Math.cos(want - figure.root.rotation.y)); figure.root.rotation.y += turn * Math.min(1, seconds * 5); item.shadow.position.set(item.x, .015, item.z); item.shadow.scale.setScalar(.46);
    figure.cut(blood ? m.cut || 0 : 0); figure.pose({ seconds, time: clock + i, floppy: calm ? 0 : floppy, jelly: soft, speed: d > .3 ? 2.6 : 0 });
  }
  // One body: how it stands, falls, crawls, burns and comes apart.
  function show(g, item, m, i, [x, y, z], seconds, people) {
    const { figure } = item, one = i < MEN; item.on = 1; figure.root.visible = item.shadow.visible = true;
    const moved = seconds > 0 ? Math.min(13, Math.hypot(x - item.x, z - item.z) / seconds) : 0;
    item.x = x; item.z = z;
    figure.root.position.set(x, 0, z); item.show = mix(item.show || 0, m.dance && viewer.view === "tv" ? 1 : 0, Math.min(1, seconds * 9)); figure.root.rotation.y = -(m.a + Math.atan2(Math.cos(m.a), Math.sin(m.a)) * item.show);
    item.shadow.position.set(x, .015, z); item.shadow.scale.setScalar(.46);
    item.kick = Math.max(0, item.kick - seconds * 3.4); item.nod = Math.max(0, item.nod - seconds * 3); item.thrown = Math.max(0, item.thrown - seconds);
    const keeper = one && isKeeper(i), waits = g.phase === PHASE.set && g.set.by === i, throwing = item.thrown > 0, scorer = one && m.hp > 0 && g.phase === PHASE.goal && !keeper && teamOf(i) === g.set.team;
    const { dead: gone2 = 0 } = item, dead = m.hp <= 0; item.punch = Math.max(0, (item.punch || 0) - seconds * 3.6); item.stomp = Math.max(0, (item.stomp || 0) - seconds * 2.7); const jump = item.nod ? Math.sin(item.nod * 3.14) * .45 : !m.down && !m.slide && Math.hypot(g.ball.x - x, g.ball.z - z) < 1.1 && g.ball.y > 1.95 && g.ball.y < 2.7 ? .3 : 0;
    const danger = keeper && Math.abs(g.ball.x - x) < 26 && g.hands !== i;
    if (keeper && m.slide) item.side = (Math.sign(m.vz) || 1) * (Math.cos(m.a) >= 0 ? 1 : -1);
    // Held by the ankle, over somebody's head, or on his way through the air.
    const boss = g.men.findIndex(o => o.grip === i + 1), pins = boss >= 0 ? grasp(g, item, boss) : m.hung ? [[14, 0, 1.98, -.1, .9], [15, 0, 1.98, .1, .9]] : m.rise ? [[1, 0, y / 1.2 + 1.1, 0, .5], [8, 0, y / 1.2 + 1.35, -.62, .22], [9, 0, y / 1.2 + 1.35, .62, .22]] : m.flung && y > .05 ? [[0, 0, y / 1.2 + .3, 0, .5]] : m.ride === 2 && !m.down && !dead ? [[0, 0, .5, 0, .6]] : null, lifting = m.grip ? Math.min(1, m.heave / 14) : 0;
    // Knocked over: the body falls by itself until he is about to get up.
    item.fallen = m.down > 0 ? (item.fallen || 0) + seconds : 0;
    // Not dead yet, and nobody helps him: he crawls over the grass on his belly.
    const crawl = !calm && !dead && !pins && !m.fit && m.down > 60 && m.bleed > 0 && m.hp < 45 && item.fallen > 1.5 && !((m.cut & 3) === 3) && i !== viewer.self ? 1 : 0;
    item.limp = !calm && !crawl && (dead || !!pins || m.down > 26 || (item.limp && m.down > 12) || m.ride === 2 && !m.down); item.recoil = Math.max(0, item.recoil - seconds * (item.toss ? 3.4 : TWO.has(m.gun) ? 3 : SWUNG.has(m.gun) ? 4.2 : 9)); if (!item.recoil) item.toss = 0;
    // Drawn back, and shaking when there is nothing more to come.
    const back = GUNS[m.gun]?.kind === "blade" && m.wind > 5 ? drawn(m) : 0, cocked = back || m.wind > 5 && GUNS[m.gun]?.kind === "blade" ? .95 - .14 * back + (back > .95 ? Math.sin(clock * 55) * .012 : 0) : 0, flick = m.wind < -4 ? .01 + flicked(m) : 0;
    const cop = m.kind === SORT.police, gun = cop ? 9 : m.gun || 0; if (gun !== item.armed) { item.armed = gun; figure.hold(gun, gun ? m.tool ? broomOf() : cop ? batonOf() : armOf(gun) : null); }
    figureOn[i] = 1;
    const off = figure.cut(blood ? m.cut || 0 : 0);
    if (off.length) { if (!g.film) off.forEach(piece => { if (i === REF && piece.userData.limb === 4) { trophy = piece; release(piece, m); } else if (one && isKeeper(i) && piece.userData.limb === 4 && spiked >> (i ? 1 : 0) & 1) { heads[i ? 1 : 0] = piece; release(piece, m); } else if (piece.userData.limb === 4 && Math.random() < .65) pop(piece.position.x, piece.position.y, piece.position.z, m); else release(piece, m); }); if (blood && !g.film) { gush(x, 1.1, z, 34, 4.4, 0, .7, 0, .9); scraps(x, 1, z, 3 * off.length, 2.6); } }
    if (!g.film) { bleed(item, m, i, x, y, z, moved * seconds, seconds); tread(item, m, x, y, z, seconds); }
    item.stuck = Math.max(0, (item.stuck || 0) - seconds);
    // Fire, foam, and what is left of him after all that.
    if (m.burn) { item.burnt = Math.min(1, (item.burnt || 0) + seconds * .22); if (Math.random() < seconds * 38) { const p = figure.points[Math.floor(Math.random() * 14)]; flame(x + p.x * 1.2, p.y * 1.2, z + p.z * 1.2, .55 + Math.random() * .3, .5); } }
    const pulp = dead ? clamp(-m.hp / 330, 0, 1) : 0, mad = m.fit > 0 && (m.fit < 500 || m.fit >= 2000); if (mad || (dead && item.rigid)) item.foam = Math.min(2.3, (item.foam || .4) + seconds * .8); else if (!dead) { item.foam = 0; item.rigid = false; }
    if (blood && dead && !g.film && Math.floor(pulp * 5) > (item.pulp || 0)) { item.pulp = Math.floor(pulp * 5); fluid.guts(x, .3, z, (Math.random() - .5) * 3, (Math.random() - .5) * 3, figure.belly); scraps(x, .3, z, 6, 3.4); gush(x, .3, z, 34, 3.6, 0, 1, 0, 1); } if (!dead) item.pulp = 0;
    figure.shape({ body: blood ? pulp * .95 : 0, skull: blood ? clamp((-m.hp - 110) / 190, 0, 1) : 0, foam: item.foam || 0, bare: m.bare || 0, hood: m.kind === SORT.thug || m.kind === SORT.front || m.kind === SORT.shade || m.kind === SORT.para || (m.kind === SORT.fan && i % 3 === 0) ? 1 : 0, long: one || m.kind === SORT.ref ? 0 : 1, burnt: item.burnt || 0, fat: one && m.sugar ? fatOf(g, m) : 0, muck: Math.floor(item.brown || 0) + Math.min(.95, item.damp || 0) });
    if (mad && !g.film) froth(item, seconds);
    // Every now and then all of it jerks: hard at first, and later only a twitch.
    const beat2 = Math.max(0, Math.sin(clock * 1.9 + i * 1.3) * Math.sin(clock * .83 + i)), spasm = calm ? 0 : mad && (m.fit > 60 && m.fit < 500 || m.fit > 2090) ? 1.5 : dead && !item.rigid ? beat2 * 1.5 * Math.max(0, 1 - gone2 / 14) : m.down && m.hp < 40 && m.bleed ? beat2 * .7 : m.burn ? .25 : 0;
    if (g.men && gone2 > 0 && !m.down) item.dead = 0; item.combo = cocked ? 2 : ((m.ammo || 0) + 2) % 3;
    // Up when he uses it, and otherwise it just hangs there.
    item.raise = gun && (m.load || item.recoil > .02 || cocked || flick || m.tool || i === viewer.self && (viewer.ads || viewer.busy)) ? 1.2 : Math.max(0, (item.raise || 0) - seconds);
    // Too round to walk: over and over, the way he is going.
    if (m.ride === 2 && !m.down && !dead && item.speed > .8 && (item.rolled = (item.rolled || 0) - seconds) <= 0) { item.rolled = .16; const v = Math.hypot(m.vx, m.vz) || 1; figure.twirl(m.vx / v, m.vz / v, 3 + v * .7); }
    // A stream, in a nice arc. Or down his own leg.
    if (m.wee && !g.film && !dead) { const cx = Math.cos(m.a), cz = Math.sin(m.a); if (m.wee === 2) { item.damp = Math.min(.9, (item.damp || 0) + seconds * .7); if (Math.random() < seconds * 26) filth.pour(x + cx * .1, .5, z + cz * .1, m.a, filth.THIN, .2, 1); } else if ((item.wee = (item.wee || 0) + seconds) > .016) { item.wee = 0; filth.pour(x + cx * .22, 1.02, z + cz * .22, m.a + Math.sin(clock * 2.3) * .2, filth.THIN, 2.2, calm ? 1 : 3, .03); } }
    // Bees: he rolls over the grass and slaps at everything. Sick: it comes out in an arc.
    if (m.roll > 0 && !dead && (item.rolled = (item.rolled || 0) - seconds) <= 0) { item.rolled = .34; const q = clock * 1.3 + i; figure.twirl(Math.cos(q) * 3, Math.sin(q) * 3, 5); figure.shove(Math.cos(q) * 1.6, 1.4, Math.sin(q) * 1.6); }
    if (item.spew > 0) { item.spew -= seconds; figure.face(under); const cx = Math.cos(m.a), cz = Math.sin(m.a); if (!g.film) filth.pour(under.x + cx * .14, under.y - .06, under.z + cz * .14, m.a, filth.SOUR, 2.1, calm ? 2 : 7, .22); }
    if ((item.puffing > 0 || m.high > 900) && Math.random() < seconds * 16) { item.puffing = Math.max(0, (item.puffing || 0) - seconds); figure.face(under); burst(under.x + Math.cos(m.a) * .2, under.y, under.z + Math.sin(m.a) * .2, 1, .35, ["#e8ebef", "#cfd5dc"], -.5, 1.6, 1.5); }
    if (m.wheeze && !g.film && Math.random() < seconds * 5) { figure.face(under); burst(under.x + Math.cos(m.a) * .3, under.y, under.z + Math.sin(m.a) * .3, 1, .5, ["#dfeefa"], .2, .6); }
    const squat = !dead && !m.down && (m.ride === 1 || m.belly > 0 && m.belly <= 170 || m.mess > 0 && m.mess % 2 === 1) ? 1 : 0, sick = !dead && !m.down && (m.mess < 0 && m.mess > -80 || m.mess > 0 && m.mess % 2 === 0 || m.wheeze > 0) ? 1 : 0;
    figure.gore(blood); figure.pose({ squat,  eye: item.chat && clock < item.chat.until ? item.chat.to : g.ball, tilt: i === viewer.self && gun ? viewer.tilt : item.aimAt || 0, punch: item.punch, hand: item.hand || 0, kneel: (m.kind === SORT.medic || m.cry || m.cpr) && Math.hypot(m.vx, m.vz) < 1 ? 1 : 0, neck: m.neck && !dead ? 1 : 0, rough: item.rough ? .017 : 0, slack: gun && !item.raise ? 1 : 0, guard: m.box > 0 && !m.down && !m.slide && item.speed < 5 ? 1 : 0, sweep: m.tool && !m.down && Math.hypot(m.vx, m.vz) < 2 ? clock + i * .7 : 0, ninja: m.run > 14 && !m.down && !m.slide && !y ? Math.min(1, (m.run - 14) / 16) : 0, stomp: item.stomp, slap: m.slap || 0, air: !m.down && !m.slide && y > .18 ? 1 : 0, spasm, stiff: item.rigid && (dead || m.fit < 90 || m.fit > 1999 && m.fit < 2090) ? 1 : 0, crawl, broke: m.broke || 0, combo: item.combo, low: item.under || 0, tired: sick || (one && m.fuel < 0 && !m.down ? clamp(-m.fuel / 110, 0, 1) : 0), limp: item.limp, floppy: calm ? 0 : floppy, jelly: item.rough ? 0 : soft, dance: m.dance || 0, beat: danceTime(item, m), push: { x: m.vx || 0, y: m.vy || 0, z: m.vz || 0 }, reel: Math.max(m.reel && !(m.neck && !dead) ? Math.min(1, m.reel / 14) : 0, item.stuck * 2.6), phone: gun === EYE && g.skyBy === i ? 1 : 0, weapon: gun === EYE ? 0 : gun === POCKET ? 9 : gun, recoil: flick ? 1 : cocked || item.recoil, toss: flick ? 1 + flick + (flick > .97 ? Math.sin(clock * 55) * .04 : 0) : item.toss || 0, haul: m.grip && lifting < .3 ? 1 : 0, aloft: lifting >= .3 ? .3 + heft(m) : 0, pins, chest: m.fit > 1140 && m.fit <= 1240 ? 1 : 0, reload: m.load && GUNS[gun] ? m.load / GUNS[gun].load : 0, speed: item.speed = m.ride === 1 ? 0 : mix(item.speed, moved, .25), seconds, time: clock + i, hold: throwing ? 0 : m.hold / HOLD, lift: item.limp || m.hung || m.rise ? 0 : y + jump + (m.ride === 1 ? .52 : 0), kick: item.kick, soft: item.soft, head: item.nod, slide: !keeper && m.slide ? 1 : 0, jab: m.jab > 6 ? 1 : 0, down: crawl ? 0 : keeper && m.down && m.down <= 26 && !item.limp && !figure.limp() ? 0 : m.down, dive: keeper && (m.slide || (m.down && m.down <= 26 && !(m.hp <= 0))) ? item.side : 0, joy: scorer ? 1 : 0, throwing: throwing ? 2 : 0, holding: g.hands === i ? 1 : 0, stance: danger && item.speed < 4.5 ? 1 : 0 });
    if (!one) return;
    const s = g.pick.findIndex((own, seat) => own === i && g.people[seat]);
    figure.dress(s >= 0 ? people[s]?.outfit : null);
  }

  // Where somebody who is held is held: [point of the body, where that has to be, how tight].
  function grasp(g, item, boss) {
    const m = g.men[boss], own = men[boss], p = own.figure.points, dx = (own.x - item.x) / 1.2, dz = (own.z - item.z) / 1.2;
    if (m.heave < 5) return [[14, dx + p[9].x, p[9].y, dz + p[9].z, .75]];
    const rx = -Math.sin(m.a) * .27, rz = Math.cos(m.a) * .27, high = (p[8].y + p[9].y) / 2 + .1, mx = dx + (p[8].x + p[9].x) / 2, mz = dz + (p[8].z + p[9].z) / 2, tight = .3 + .4 * Math.min(1, m.heave / 14);
    return [[0, mx - rx, high, mz - rz, tight], [2, mx + rx, high, mz + rz, tight]];
  }
  let beatOf = 0;
  // Whoever is out of the picture, or a dot in the distance on a slow computer, does not have to move in every frame.
  const inView = new THREE.Frustum(), spun = new THREE.Matrix4(), aroundHim = new THREE.Sphere(new THREE.Vector3(), 3.2);
  function spare(g, item, m, i, at, seconds) {
    item.owed = (item.owed || 0) + seconds;
    if (g.film || !item.on || !item.figure.root.visible || i === viewer.self || m.y || m.grip || m.down || m.slide || item.limp || item.punch > 0 || item.kick > 0 || seconds > .045) return false;
    aroundHim.center.set(item.x, 1, item.z); const away = Math.hypot(item.x - camera.position.x, item.z - camera.position.z), seen = inView.intersectsSphere(aroundHim);
    if (!((beatOf + i) % (!seen ? 3 : weak && away > 18 ? 2 : 1))) return false;
    const [x, , z] = at(m, i + 1); item.figure.root.position.set(x, 0, z); item.shadow.position.set(x, .015, z); return true;
  }
  // Everybody and the ball at one moment: now, or a picture from the tape.
  function stage(g, at, seconds, people) {
    // Whoever sits in the van is not seen: that is no mistake this time.
    const driver = g.bus?.t ? g.bus.by ?? -1 : -1;
    g.men.forEach((m, i) => { figureOn[i] = m.on ? 1 : 0; if (m.on && !g.film) { if (men[i].gone && m.hp > 0) { if (m.chute || g.rules?.plain) renew(i); else tidy(); } men[i].gone = m.hp <= 0; } if (m.on) { if (!spare(g, men[i], m, i, at, seconds)) { const time = men[i].owed; men[i].owed = 0; show(g, men[i], m, i, at(m, i + 1), time, people); } (i === driver || m.gone) && (men[i].figure.root.visible = men[i].shadow.visible = false); } else leaving(men[i], m, i, seconds); });
    crew.forEach((item, j) => { if (item && !g.mob?.[j]?.on) { item.on = 0; item.figure.root.visible = item.shadow.visible = false; } });
    // In a big crowd whoever is far away moves a little less often. Nobody sees that from there.
    const many = !g.film && (g.mob?.reduce((n, m) => n + m.on, 0) || 0) > 14; beatOf += 1;
    g.mob?.forEach((m, j) => { if (!m.on) return; const item = hire(j, m.kind, g.riot || 1); const away = many ? Math.hypot(m.x - camera.position.x, m.z - camera.position.z) : 0; item.figure.mesh.castShadow = away < 24;
      item.owed = (item.owed || 0) + seconds; if (item.on && !m.y && away > 11 && (beatOf + j) % (away > 26 ? 4 : 2)) { const [x, , z] = at(m, MEN + j + 1); item.figure.root.position.set(x, 0, z); item.shadow.position.set(x, .015, z); item.figure.root.visible = item.shadow.visible = true; return; } const seconds2 = item.owed; item.owed = 0; item.rough = many && away > 5; if (!item.on) { item.figure.cut(0); item.figure.wash(); Object.assign(item, { on: 1, x: m.x, z: m.z, burnt: 0, dead: 0, rigid: false, pool: 0, bleed: 0, limp: false }); } show(g, item, m, MEN + j, at(m, MEN + j + 1), seconds2, people); if (m.chute || domes[MEN + j]?.visible) domeAt(MEN + j, m, item.x, m.y, item.z); });
    g.men.forEach((m, i) => domeAt(i, m, men[i].x, m.on ? at(m, i + 1)[1] : 0, men[i].z)); planeAt(g.film ? 0 : g.plane, g.lane || 0, seconds); vanAt(g.bus, seconds); shipAt(g, viewer.self >= 0 && g.skyBy === viewer.self); poleAt(g.pole || 0, seconds); if (!g.film) spikesAt(g.spikes || 0, seconds); cartsAt(g, seconds); if (!g.pole) stakeLight.intensity = 0;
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
  const film = g => ({ phase: PHASE.play, hands: g.hands, last: g.last, pick: g.pick, people: g.people, set: { ...g.set, by: -1 }, so: g.so, ball: { ...g.ball }, men: g.men.map(m => ({ on: m.on, x: m.x, y: m.y, z: m.z, vx: m.vx, vy: m.vy, vz: m.vz, a: m.a, hold: m.hold, slide: m.slide, jab: m.jab, down: m.down, reel: m.reel, dance: m.dance, gun: m.gun, load: m.load, hp: m.hp, cut: m.cut, broke: m.broke, bare: m.bare, slap: m.slap, run: m.run, bleed: m.bleed, burn: m.burn, fit: m.fit, ammo: m.ammo, fuel: m.fuel, grip: m.grip, heave: m.heave, flung: m.flung, gone: m.gone, hung: m.hung, rise: m.rise, roll: m.roll, belly: m.belly, mess: m.mess, wheeze: m.wheeze })), mob: g.mob.map(m => (m.on ? { ...m } : OFF)), bus: { ...g.bus }, pole: g.pole, riot: g.riot, film: true }), OFF = { on: 0 };

  // Everything that flies, burns or drips by itself.
  function effects(seconds, g) {
    sweeps.forEach(item => { if (item.t > 0) { item.t -= seconds; item.mesh.material.opacity = Math.max(0, item.t / .16) * .75; item.mesh.visible = item.t > 0; } });
    if (g) {
    // The rule of the moment: ice on the grass, or a ball that is about to go off.
    frost = mix(frost, g.law === 4 ? 1 : 0, Math.min(1, seconds * 2)); ground.material.color.setRGB(1 - frost * .1, 1 + frost * .25, 1 + frost * 1.5);
    if (g.law === 6) { const hot = 1 - g.fuse / 480; if (Math.random() < seconds * (14 + hot * 60)) flame(g.ball.x, g.ball.y, g.ball.z, .35 + hot * .5, .35); ball.material.emissive.setRGB(.17 + hot * .8 * (.6 + .4 * Math.sin(clock * (6 + hot * 30))), .17, .17); } else ball.material.emissive.setRGB(.17, .17, .17);
    }
    tumble(seconds); fizz(seconds); nets(seconds, g); fluid.update(seconds); burnOn(seconds); rot(seconds);
    tracers.forEach(line => { if (line.t > 0) { line.t -= seconds; line.mesh.material.opacity = Math.max(0, line.t / .09); line.mesh.visible = line.t > 0; } });
    wagging(seconds); rings.forEach(item => { if (item.t > 0) { item.t -= seconds; const part = clamp(1 - item.t / .34, 0, 1); item.mesh.visible = item.t > 0; item.mesh.scale.setScalar(item.size * (.25 + part * 1.3)); item.mesh.material.opacity = (1 - part) * .8; } });
    flashes.forEach(item => { if (item.t > 0) { item.t -= seconds; const part = Math.max(0, item.t / item.long); item.sprite.visible = part > 0; item.sprite.material.opacity = part; item.sprite.scale.setScalar(item.size * (1.25 - part * .5)); } });
    if (bits.visible = live.some(bit => bit.t > 0)) {
      live.forEach((bit, i) => {
        if (bit.t > 0) { bit.t -= seconds; bit.vy = Math.max(-bit.fall * .9, bit.vy - bit.fall * seconds); bit.vx *= 1 - seconds; bit.vz *= 1 - seconds; bit.x += bit.vx * seconds; bit.y = Math.max(.03, bit.y + bit.vy * seconds); bit.z += bit.vz * seconds; place3.position.set(bit.x, bit.y, bit.z); place3.rotation.set(bit.r + bit.t * 6, bit.r, bit.t * 5); place3.scale.setScalar(bit.t > 0 ? bit.s * Math.min(1, bit.t * 3) : 0); } else place3.scale.setScalar(0);
        place3.updateMatrix(); bits.setMatrixAt(i, place3.matrix);
      });
      place3.rotation.set(0, 0, 0);
      bits.instanceMatrix.needsUpdate = true;
    }
  }

  /* When it is over: somebody has to clean this up ------------------------------------------------------ */
  // step(seconds) draws the next picture and tells what is heard and said; done when it is dark.
  const pocket = () => { const mesh = arsenal.weapon("knife"); mesh.scale.setScalar(.46); return mesh; };
  // The phone: black, with one eye in a triangle on it.
  let phone = null; const eyeArt = (w = 256, h = 256, back = "#0b0b0d") => tailor.canvasTexture(w, h, c => { c.fillStyle = back; c.fillRect(0, 0, w, h); drawEye(c, w / 2, h * .54, Math.min(w, h) * .42); });
  function phoneOf() { if (!phone) { phone = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(.17, .09, .014), matte("#0b0b0d")), face = new THREE.Mesh(new THREE.PlaneGeometry(.15, .075), new THREE.MeshBasicMaterial({ map: eyeArt(256, 128, "#e5000f") })); face.position.z = .0076; phone.add(body, face); } return phone.clone(); }
  const armOf = gun => (gun === EYE ? phoneOf() : gun === POCKET ? pocket() : arsenal.weapon(MODELS[gun]));
  // What hangs over the pitch when somebody made that call: a black triangle that looks back.
  let ship = null;
  function shipAt(g, inside) {
    if (!g.skyT || g.film) { if (ship) ship.visible = false; return; }
    if (!ship) { ship = new THREE.Group(); scene.add(ship); const side = eyeArt(512, 512), hull = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 1.1, 3), [matte("#17171b"), new THREE.MeshBasicMaterial({ color: "#0b0b0d" }), new THREE.MeshBasicMaterial({ map: side, fog: false })]); const rim = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, .3, 3), new THREE.MeshBasicMaterial({ color: "#d8a512", fog: false })); const belly = new THREE.Mesh(new THREE.CircleGeometry(4.6, 3), new THREE.MeshBasicMaterial({ map: side, fog: false })); belly.rotation.set(Math.PI / 2, 0, Math.PI / 6); belly.position.y = -.62; ship.add(hull, rim, belly); }
    const at = skyAt(g.skyT); ship.visible = !inside; ship.position.set(at.x, at.y + 2 + Math.sin(clock * 1.3) * .5, at.z); ship.rotation.y = clock * .35; ship.rotation.z = Math.sin(clock * .8) * .05;
  }
  // What is on its way down, and the clouds that stay.
  const crates = Array.from({ length: 8 }, () => null), clouds = Array.from({ length: 5 }, () => null);
  function cargoAt(g) {
    let c = 0, s = 0;
    for (const item of g.rockets) {
      const sort = item[8]; if (sort < 10 || sort > 14) continue;
      if (sort === 13) { if (!calm || Math.random() < .3) burst(item[0], item[1], item[2], 2, .8, SPARKS[Math.abs(Math.round(item[3] * 7)) % SPARKS.length], 2, .55); flame(item[0], item[1], item[2], .3, .2); continue; }
      if (sort === 14) { if (s >= clouds.length) continue; const cloud = clouds[s] ||= Array.from({ length: small ? 9 : 16 }, (_, n) => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: n % 3 ? "#d9dce2" : "#aeb3bd", transparent: true, depthWrite: false, opacity: 0 })); scene.add(sprite); return sprite; }); s += 1;
        const age = item[7] / 60, fat = Math.min(1, age / 1.6), thin = clamp((15 - age) / 3, 0, 1); cloud.forEach((sprite, n) => { const q = n * 2.4 + clock * .12 * (n % 2 ? 1 : -1), r = fat * (1 + n % 5 * 1.3); sprite.visible = true; sprite.position.set(item[0] + Math.cos(q) * r, .7 + (n % 4) * .85 * fat + Math.sin(clock * .6 + n) * .15, item[2] + Math.sin(q) * r); sprite.scale.setScalar((3 + n % 3 * 1.4) * (.35 + fat)); sprite.material.opacity = .62 * thin * fat; }); continue; }
      if (c >= crates.length) continue;
      const crate = crates[c] ||= (() => { const box = new THREE.Group(); add(new THREE.CapsuleGeometry(.42, 1.1, 4, 12), matte("#1b1b20"), 0, 0, 0, box); const band = add(new THREE.CylinderGeometry(.45, .45, .3, 12), flat("#e5000f"), 0, .1, 0, box); box.userData.band = band; for (const q of [0, 1.57]) { const fin = add(new THREE.BoxGeometry(1.1, .5, .05), matte("#d8a512"), 0, .95, 0, box); fin.rotation.y = q; } scene.add(box); return box; })(); c += 1;
      crate.visible = true; crate.position.set(item[0], item[1], item[2]); crate.rotation.set(Math.sin(clock * 3) * .15, clock * 2, .1); crate.userData.band.material.color.set(sort === 10 ? "#e5000f" : sort === 11 ? "#ffe14d" : "#f4f4f1"); if (!calm) burst(item[0], item[1] + 1, item[2], 1, .5, ["#fff", "#c9ced8"], .4, .5);
    }
    for (; c < crates.length; c += 1) if (crates[c]) crates[c].visible = false;
    for (; s < clouds.length; s += 1) clouds[s]?.forEach(sprite => { sprite.visible = false; });
  }
  const SPARKS = [["#ff3b3b", "#fff"], ["#ffe14d", "#fff2c8"], ["#19e3ff", "#fff"], ["#ff6ad5", "#fff"], ["#8dff7a", "#fff"]];
  function firework(value) { const x = Math.floor(value / 1e4) / 10 - 60, z = value % 1e4 / 10 - 60, inks = SPARKS[Math.floor(value) % 5]; shine(x, 3, z, 13, .45, inks[0]); shine(x, 3, z, 6, .7, "#fff"); for (let n = 0; n < 3; n += 1) burst(x, 1.5 + n * 1.8, z, 40, 10 + n * 4, inks, 5, 1.5, 2.6); }
  // The big one: a ball of fire that rolls upwards, and a ring of dirt.
  function nitrate(value) { const x = Math.floor(value / 1e4) / 10 - 60, z = value % 1e4 / 10 - 60; explode(value); shine(x, 2, z, 30, .5, "#ffb04a"); shine(x, 3, z, 17, .8, "#fff2c8"); for (let i = 0; i < 46; i += 1) { const q = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 5.5; flame(x + Math.cos(q) * r, .4 + Math.random() * 4.5, z + Math.sin(q) * r, 3 + Math.random() * 3.4, .9 + Math.random() * .9); } burst(x, .6, z, 70, 19, ["#ffb04a", "#ff5a2a", "#fff2c8", "#2a2d33"], 13, 1.3, 2.8); burst(x, .1, z, 50, 15, TURF, 16, 1.3, 2.6); jolt = Math.max(jolt, .9); }

  /* Health over their heads -------------------------------------------------------------------- */
  // A slanted strip with a white edge: cyan is healthy, red is nearly gone.
  const slab = (w, h, lean) => { const s = new THREE.Shape(); s.moveTo(-w / 2 - lean, -h / 2); s.lineTo(w / 2 - lean, -h / 2); s.lineTo(w / 2 + lean, h / 2); s.lineTo(-w / 2 + lean, h / 2); return new THREE.ShapeGeometry(s); };
  const edgeShape = slab(1.16, .2, .045), backShape = slab(1.08, .13, .03), fillShape = slab(1, .09, .022); fillShape.translate(.5, 0, 0);
  const lives = Array.from({ length: small ? 8 : 18 }, () => { const node = new THREE.Group(), plate = (shape, ink, order) => { const mesh = new THREE.Mesh(shape, flat(ink, { depthTest: false, transparent: true, fog: false })); mesh.renderOrder = order; mesh.layers.set(1); node.add(mesh); return mesh; }; plate(edgeShape, "#fff", 6); plate(backShape, "#050505", 7); node.userData.lost = plate(fillShape, "#fff", 8); node.userData.fill = plate(fillShape, "#00a8e0", 9); node.userData.lost.position.x = node.userData.fill.position.x = -.5; node.visible = false; scene.add(node); return node; });
  function livesAt(g, plain, self) {
    let n = 0; const from = cut === 6 ? view : men[self] || camera.position, reach = cut === 6 ? 70 : 15;
    if (plain && names !== "off") for (const [, i] of nearest) {
      if (n >= lives.length) break; const m = bodyIn(g, i), item = who(i); if (i === self && cut === 4 || !m?.on || m.hp <= 0 || !item.on && i >= MEN) continue;
      const d = cut === 6 ? 0 : Math.hypot(item.x - from.x, item.z - from.z); if (d > reach) continue;
      const node = lives[n++], part = clamp(m.hp / 100, 0, 1), far = Math.hypot(item.x - camera.position.x, item.z - camera.position.z), k = cut === 4 ? clamp(far / 10, .16, 1.4) : cut === 6 ? 2.3 : 1.35;
      item.seen = item.seen === undefined || m.hp > item.seen ? m.hp : mix(item.seen, m.hp, .06);
      node.visible = true; node.scale.setScalar(k); node.position.set(item.x, (m.down ? 1.1 : 2.34) + (m.y || 0) + (cut === 4 ? 0 : .1), item.z); node.quaternion.copy(camera.quaternion);
      node.userData.fill.scale.x = Math.max(.001, part); node.userData.lost.scale.x = clamp(item.seen / 100, .001, 1); node.userData.fill.material.color.set(part > .5 ? "#00a8e0" : part > .25 ? "#ffc400" : "#e5000f");
    }
    for (; n < lives.length; n += 1) lives[n].visible = false;
  }
  let broom = null;
  const broomOf = () => { broom ||= tailor.build([["cyl", [.016, .016, 1.35], "#caa76a", [.22, 0, 0], [0, 0, 1.5708]], ["box", [.09, .07, .42], "#7a4a24", [.9, 0, 0]], ["box", [.12, .05, .4], "#e2c15a", [.99, 0, 0]]]); return broom.clone(); };
  let stick = null; const batonOf = () => { stick ||= tailor.build([["cyl", [.02, .024, .78], "#0b0b0d", [.3, 0, 0], [0, 0, 1.5708]], ["cyl", [.026, .026, .16], "#3a3f4a", [-.02, 0, 0], [0, 0, 1.5708]]]); return stick.clone(); };
  const eyeCard = () => { const canvas = Object.assign(document.createElement("canvas"), { width: 250, height: 130 }); drawEye(canvas.getContext("2d"), 125, 74, 58); return canvas; };
  function epilogue(g) {
    // Where most of them lie together. That is where the brooms go.
    const e = film(g), dead = e.men.filter(m => m.on && m.hp <= 0 && Math.abs(m.x) < 40 && Math.abs(m.z) < 24), close = m => dead.filter(o => Math.hypot(o.x - m.x, o.z - m.z) < 6).length, first = dead.slice().sort((a, b) => close(b) - close(a))[0], x0 = first?.x || 0, z0 = first?.z || 0;
    const start = () => ({ on: 1, y: 0, vx: 0, vy: 0, vz: 0, a: 0, hold: 0, slide: 0, jab: 0, down: 0, reel: 0, dance: 0, gun: 10, load: 0, hp: 100, cut: 0, broke: 0, bare: 0, slap: 0, bleed: 0, burn: 0, fit: 0, ammo: 0, fuel: 1, kind: BROOM, tool: 1 });
    // The living go home. The dead do not.
    e.men.forEach(m => { if (m.hp > 0) m.away = 1; m.gun = 0; }); e.men = e.men.map(m => (m.away ? { ...m, on: 0 } : m)); e.phase = PHASE.over; e.bus = { t: 0 }; e.hands = -1; e.set = { by: -1, kind: 0, team: 1, dir: 1, x: 0, z: 0 }; e.ball = { ...g.ball, vx: 0, vy: 0, vz: 0 }; e.pick = []; e.people = [];
    const spots = [[-1.1, -.2], [1.2, -.5], [-.5, -1.7], [.7, 1.3]].map(([x, z]) => [x0 + x, z0 + z]), crewNow = spots.map(([x, z], i) => Object.assign(start(), { x: x - 5.5 - i * .9, z: z - 1.5 + i * .3 })), killer = Object.assign(start(), { on: 0, kind: SORT.thug, tool: 0, gun: 1, ammo: 30, x: x0 + 9, z: z0 + 2.4 });
    e.mob = Array.from({ length: MOB }, (_, j) => (j < 4 ? crewNow[j] : j === 4 ? killer : OFF)); if (e.pole) e.mob[REF - MEN] = { ...g.mob[REF - MEN] };
    let t = 0, shots = 0, swept = 0; const SHOTS = [8.4, 9.5, 10.5, 11.6], END = 14.4, told = new Set();
    south.forEach(item => { item.visible = true; }); hands.visible = false; men.forEach(item => { item.figure.veil(0); if (item.tag) item.tag.visible = false; }); [arrow, bar, aim, guide, landing, arrowhead, target, pointer, sights].forEach(node => { node.visible = false; }); seats.forEach(item => { item.ring.visible = false; }); rockets.concat(bombs).forEach(mesh => { mesh.visible = false; }); for (let i = 0; i < 10; i += 1) junkAt(i, null); replay = null; tape = [];
    // The living are not walked to the side here: they are simply gone.
    const hidden = e.men.map((m, i) => (m.on ? -1 : i)).filter(i => i >= 0);
    return { end: END, step(real) {
      t += real; const slow = t > 8.1 ? .2 : 1, seconds = real * slow, heard = [], say = []; clock += seconds;
      const once = (key, at, fn) => { if (t >= at && !told.has(key)) { told.add(key); fn(); } };
      once("in", .3, () => say.push("in")); once("sweep", 3.4, () => say.push("sweep")); once("odd", 6.4, () => say.push("odd")); once("end", 12.6, () => say.push("end"));
      crewNow.forEach((m, i) => {
        if (m.hp <= 0) { m.vy -= 12 * seconds; m.y = Math.max(0, m.y + m.vy * seconds); m.x += m.vx * seconds; m.z += m.vz * seconds; if (!m.y) { m.vx *= Math.exp(-seconds * 5); m.vz *= Math.exp(-seconds * 5); } return; }
        const dx = spots[i][0] - m.x, dz = spots[i][1] - m.z, d = Math.hypot(dx, dz), v = d > .12 ? Math.min(2.1, d * 3) : 0; m.vx = v ? dx / d * v : 0; m.vz = v ? dz / d * v : 0; m.x += m.vx * seconds; m.z += m.vz * seconds;
        const want = v > .4 ? Math.atan2(dz, dx) : Math.atan2(z0 - m.z, x0 - m.x) + (i === 2 ? .3 : -.2), item = crew[i]; m.a += Math.atan2(Math.sin(want - m.a), Math.cos(want - m.a)) * Math.min(1, seconds * 6);
        if (item && v < .4 && t < 8.1) { if (blood) fluid.smear(m.x + Math.cos(m.a) * .75, m.z + Math.sin(m.a) * .75, -Math.sin(m.a) * Math.cos((clock + i * .7) * 4.2) * 1.6 * seconds, Math.cos(m.a) * Math.cos((clock + i * .7) * 4.2) * 1.6 * seconds, .24); if (i === 0 && Math.floor(t * 1.34) !== swept) { swept = Math.floor(t * 1.34); heard.push(["studs"]); } }
        if (t > 8.1) m.a += Math.atan2(Math.sin(Math.atan2(killer.z - m.z, killer.x - m.x) - m.a), Math.cos(Math.atan2(killer.z - m.z, killer.x - m.x) - m.a)) * Math.min(1, real * 2);
      });
      if (t > 7.4) { killer.on = 1; killer.a = Math.atan2(z0 - killer.z, x0 - killer.x); }
      while (shots < 4 && t >= SHOTS[shots]) {
        const m = crewNow[shots], item = crew[shots], from = crew[4], dx = m.x - killer.x, dz = m.z - killer.z, d = Math.hypot(dx, dz) || 1, cx = dx / d, cz = dz / d; killer.a = Math.atan2(dz, dx);
        m.hp = shots === 3 ? -260 : -20; m.down = 900; m.gun = 0; m.vx = cx * 5; m.vz = cz * 5; m.vy = 3.4; m.y = .05; if (shots === 1) m.cut = 1; if (shots === 3) m.cut = 16;
        if (item) { item.figure.hit(cx * 13, 3, cz * 13, .35); for (let k = 0; k < 3; k += 1) if (blood) item.figure.wound(cx, cz, .1 + k * .2, .11); gush(m.x, 1.4, m.z, 90, 5.2, cx, .5, cz, .5); gush(m.x, 1.3, m.z, 40, 3, -cx, .6, -cz, .6); scraps(m.x, 1.3, m.z, 9, 3.6); if (blood) for (let k = 0; k < 2; k += 1) fluid.guts(m.x, 1, m.z, cx * 3, cz * 3, item.figure.belly); }
        if (from) { from.recoil = 1; from.figure.muzzle(mouth, .62); shine(mouth.x, mouth.y, mouth.z, 2.2, .05, "#ffd08a"); const line = tracers[nextLine = (nextLine + 1) % LINES]; line.t = .05; line.mesh.visible = true; toAt.set(m.x, 1.4, m.z); line.mesh.position.copy(mouth).lerp(toAt, .5); line.mesh.scale.set(Math.max(.5, mouth.distanceTo(toAt)), .6, .6); line.mesh.quaternion.setFromUnitVectors(AHEAD, toAt.sub(mouth).normalize()); }
        jolt = .12; heard.push(["sniper"], ["splat"], ["crack"]); shots += 1;
      }
      stage(e, straight, seconds, []); hidden.forEach(i => { men[i].figure.root.visible = men[i].shadow.visible = false; }); effects(seconds, null);
      // Three pictures: they come in, one of them from close by, and then slowly round it.
      const q = t < 8.1 ? 0 : (t - 8.1) * .16, shot = t < 4.2 ? [x0 - 1 + t * .35, 1.25, z0 + 6.4, x0 - 1.6 + t * .3, .95, z0, 40] : t < 7.4 ? [x0 - 3.1 + (t - 4.2) * .18, 1.3, z0 + 3.7, x0 - .5, .86, z0 - .3, 44] : t < 8.4 ? [killer.x + 1.9, 1.95, killer.z + .9, x0 + 2, 1.15, z0, 40] : [x0 + Math.cos(2.2 + q) * 6.6, 1.15 + q * .9, z0 + Math.sin(2.2 + q) * 6.6, x0, .95, z0, 42];
      const wild = calm ? 0 : jolt; jolt *= Math.exp(-real * 5); camera.near = .12; camera.position.set(clamp(shot[0], -52, 52) + Math.sin(t * 61) * wild, shot[1], clamp(shot[2], -33, 33)); camera.fov = shot[6] * (camera.aspect < 1 ? 1.4 : 1); camera.lookAt(shot[3], shot[4], shot[5]); camera.updateProjectionMatrix(); cut = -1;
      crew.forEach((item, i) => { if (item?.on) item.figure.detail(i < 5 ? 2 : 1); }); aimAt.position.set(x0, 0, z0); sun.position.set(x0 - 26, 52, z0 + 30);
      blades?.draw(lush && ratio > .8 && !(e.data >= BUILT), camera.position.x * .4 + x0 * .6, camera.position.z * .4 + z0 * .6, clock); lensGlass.render(scene, camera, clock);
      return { done: t > END, heard, say, slow: slow < 1, dark: clamp((t - END + 1.1) / 1.1, 0, 1) };
    } };
  }

  // people: per seat { name, face, outfit } or null.
  // tags: for each of the 22 { name, tag }.
  let tintNow = "";
  function draw({ game: g, drift, seat }, seconds, people, tags = [], point = null, look = null) {
    clock += seconds;
    const mineNow = g.people[seat] ? g.pick[seat] : -1; if (viewer.self !== mineNow) { men[viewer.self]?.figure.veil(0); viewer.self = mineNow; }
    Object.assign(viewer, look || { view: "tv" });
    const key = JSON.stringify([clubs.map(c => c && [c.pattern, c.c1, c.c2]), people.map(p => p?.outfit?.shirt || null)]);
    if (key !== kitKey) { kitKey = key; kits = kitsOf(people, clubs); men.forEach((item, i) => item.figure.team(kitOf(i))); crew.forEach(item => { if (item) item.key = ""; }); }
    if (g.phase === PHASE.play && (taped += seconds) >= 1 / 40) { taped = 0; tape.push(film(g)); if (tape.length > 170) tape.shift(); }
    if (g.phase === PHASE.set || g.so.on) { tape = []; replay = null; }
    // Four seconds after the goal it is shown once more, a little slower.
    let again = null;
    if (replay && g.phase === PHASE.goal && g.left < 5.2 * 60 && replay.film.length > 30 && !calm) {
      // Twice: first through the camera in the net, and then from behind the goal.
      const from = Math.max(0, replay.film.length - 58);
      replay.at += seconds * 25;
      const n = from + Math.floor(replay.at);
      if (n < replay.film.length) again = { g: replay.film[n], end: replay.end };
      else if (replay.at < replay.film.length - from + (replay.turn ? 20 : 8)) { again = { g: replay.film.at(-1), end: replay.end }; if (!replay.hit) { replay.hit = true; goals[replay.end < 0 ? 0 : 1].t = 1.6; } } else if (!replay.turn) { replay.turn = 1; replay.at = 0; replay.hit = false; } else replay = null;
      if (again && replay) again.turn = replay.turn;
    }
    const at = (from, i) => { const d = drift[i]; return d ? [from.x + d[0], Math.max(0, from.y + d[1]), from.z + d[2]] : [from.x, from.y, from.z]; };
    if (again) stage(again.g, straight, seconds, people); else stage(g, at, seconds, people);

    const plain = !again && cut !== 2 && !(g.bus.t && g.bus.by >= 0 && g.bus.by === g.pick[seat]);
    seats.forEach((item, s) => {
      const i = g.people[s] ? g.pick[s] : -1, m = plain && i >= 0 && g.men[i].on ? men[i] : null;
      item.ring.visible = !!m;
      if (!m) return;
      item.ring.position.set(m.x, .04, m.z); item.ring.material.color.set(s === seat ? "#ffe14d" : kits[s < 4 ? 1 : 2].shirt.colors[0]);
    });
    // Who is that? Names of whoever is close to your own man, the closest six.
    const self = g.people[seat] ? g.pick[seat] : -1, middle = men[self] || { x: g.ball.x, z: g.ball.z };
    const near = cut === 4, close = !plain || (cut && !near) || names === "off" ? [] : men.map((item, i) => [Math.hypot(item.x - middle.x, item.z - middle.z), i]).filter(([d, i]) => i !== self && g.men[i].on && !g.men[i].gone && !(g.men[i].hp <= 0) && tags[i] && (names === "all" || d < 13 || (tags[i].tag === "PLAYER" && d < 30))).sort((a, b) => a[0] - b[0]).slice(0, names === "all" ? 22 : 6);
    const shown = new Map(close.map(([d, i]) => [i, d]));
    men.forEach((item, i) => {
      const d = shown.get(i);
      if (d === undefined) { if (item.tag) item.tag.visible = false; return; }
      const { name, tag } = tags[i], key = name + tag;
      if (item.tagKey !== key) { item.tag?.removeFromParent(); item.tag?.material.map.dispose(); item.tag?.material.dispose(); item.tagKey = key; item.tag = label(name.slice(0, 18), tag); }
      item.tag.visible = true; { const k = near ? clamp(Math.hypot(item.x - camera.position.x, item.z - camera.position.z) / 26, .13, 1) : 1; item.tag.scale.set(5.2 * k, .78 * k, 1); }
      item.tag.position.set(item.x, (near ? 2.38 + Math.min(20, Math.hypot(item.x - camera.position.x, item.z - camera.position.z)) * .027 : 2.98) + (g.men[i].down ? -.9 : 0), item.z);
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
    if (!again) for (let i = 0; i < junk.length; i += 1) junkAt(i, g.rockets[i]);
    if (!again) cargoAt(g); livesAt(g, plain, g.people[seat] ? g.pick[seat] : -1);
    bombs.forEach((mesh, i) => { const bomb = !again && g.rockets[i]?.[8] === 1 ? g.rockets[i] : null; mesh.visible = !!bomb; if (bomb) { mesh.position.set(bomb[0], bomb[1], bomb[2]); mesh.rotation.set(clock * 7, 0, clock * 9); } });
    rockets.forEach((mesh, i) => { const rocket = again || g.rockets[i]?.[8] ? null : g.rockets[i]; mesh.visible = !!rocket; if (rocket) { mesh.position.set(rocket[0], rocket[1], rocket[2]); mesh.rotation.set(clock * 9, -Math.atan2(rocket[5], rocket[3]), Math.atan2(rocket[4], Math.hypot(rocket[3], rocket[5])), "YZX"); if (!calm) burst(rocket[0], rocket[1], rocket[2], 1, .8, ["#fff", "#c9ced8", "#ffb04a"], .5, .5); } });

    effects(seconds, again ? null : g);
    cheer = Math.max(0, cheer - seconds);
    fans.forEach((crowd, i) => { crowd.position.y = calm ? 0 : Math.max(0, Math.sin(clock * (cheer ? 8 + i % 3 : 1.6) + i * 1.9)) * (cheer ? .42 : .05); });

    lens(again?.g || g, seat, seconds, again);
    if (!again) { chaos.draw(g, men, kits, seconds, { camera, tv: cut === 0 }); filth.draw(g, men, crew, seconds); }
    // Too much to drink: the horizon will not lie still. Something else to smoke: nor will the colours.
    { const own2 = g.people[seat] ? g.men[g.pick[seat]] : null, drunk = own2 && !calm ? Math.min(1, own2.drunk / 1300) * (1 + own2.drunk / 2600) : 0, high = own2 && !calm ? Math.min(1, own2.high / 500) : 0; if (drunk) camera.rotateZ(Math.sin(clock * 1.25) * .075 * drunk); if (high) { camera.fov *= 1 + Math.sin(clock * .8) * .07 * high; camera.updateProjectionMatrix(); } const paint = high && ratio > .7 ? `hue-rotate(${Math.round(Math.sin(clock * .7) * 7) * 10 * high}deg) saturate(1.5)` : ""; if (paint !== tintNow) canvas.style.filter = tintNow = paint; }
    blades?.draw(lush && cut === 4 && ratio > .8 && !(g.data >= BUILT), camera.position.x + Math.cos(viewer.yaw) * 7, camera.position.z + Math.sin(viewer.yaw) * 7, clock);
    goalcam(g, seconds, !!again || cut === 1);
    lensGlass.render(scene, camera, clock); inView.setFromProjectionMatrix(spun.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return { again: !!again };
  }

  // The spot on the grass (or a bit above it) under the mouse, and on the goal line.
  const ray = new THREE.Raycaster(), spotAt = new THREE.Vector2(), floor = new THREE.Plane(), hitAt = new THREE.Vector3();
  function pick(clientX, clientY, high = .2, goalAt = 0) {
    const box = boxNow();
    camera.updateMatrixWorld();
    ray.setFromCamera(spotAt.set((clientX - box.left) / box.width * 2 - 1, 1 - (clientY - box.top) / box.height * 2), camera);
    if (goalAt) floor.set(axis.set(1, 0, 0), -goalAt); else floor.set(axis.set(0, 1, 0), -high);
    return ray.ray.intersectPlane(floor, hitAt) ? { x: hitAt.x, y: hitAt.y, z: hitAt.z } : null;
  }
  return {
    draw, react, resize, sight, chaos: () => chaos.names(), setClubs(list) { clubs = list || []; }, epilogue, van: () => van, monitor(node) { monitor = node; screenOf = node?.getContext("2d") || null; }, skip() { if (replay && replay.at) replay = null; },
    // Two people talk: they look at each other instead of at the ball.
    talk(i, j, ms) { const a = who(i), b = who(j); if (!a || !b) return; const until = clock + ms / 1000; a.chat = { to: b.figure.root.position, until }; b.chat = { to: a.figure.root.position, until }; }, pictures: kinds => ({ ...arsenal.portraits(kinds || MODELS.slice(1, EYE), 250, 130), ...(kinds ? {} : { eye: eyeCard() }) }), first: () => viewer.first, scope: () => !!viewer.scope, aiming: () => viewer.aim, lens: () => viewer.fov, setLook, pick, figuresExtra: () => crew, limp: () => men.filter(item => item.figure.limp()).length, shot: () => cut, project, figures: () => men, mended: () => men.reduce((all, item) => all + item.figure.mended(), 0), blood: () => ({ ...fluid.state(), loose: loose.length }), kits: () => kits, info: () => renderer.info.render,
    free() { watcher.disconnect(); lensGlass.free(); fluid.free(); bodies.free(); arsenal.free(); tailor.free(); scene.traverse(node => { node.geometry?.dispose?.(); const list = node.material ? [node.material].flat() : []; list.forEach(item => { item.map?.dispose?.(); item.dispose(); }); }); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
}
