// Pictures of everything you can win, and the doll in the wardrobe. One hidden 3D studio
// makes them all; every picture is made once.
import { ITEM, MASCOTS, lookOf, paintPattern, paintBall } from "../games/cosmetica.js?v=editie-23";
import { kitsOf } from "../games/voetbal-veld.js?v=editie-23";
import { loadThree, createTailor } from "../games/speler.js?v=editie-23";
import { loadBodies, createBodies } from "../games/lijf.js?v=editie-23";

const SIZE = 192;
let studio = null;
const open = () => (studio ||= Promise.all([loadThree(), loadBodies()]).then(([THREE, data]) => {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40), sun = new THREE.DirectionalLight("#fff", 2.6);
  sun.position.set(4, 6, 3);
  scene.add(sun, new THREE.AmbientLight("#fff", 1.5));
  return { THREE, renderer, scene, camera, tailor: createTailor(THREE), bodies: createBodies(THREE, data, { fine: true }) };
}).catch(error => { studio = null; throw error; }));

// Shows one thing from the front, a little from above, as large as it fits.
function shoot({ THREE, renderer, scene, camera }, node, w, h, box, from = [6, 2.6, 3.6]) {
  renderer.setSize(w, h, false);
  scene.add(node);
  const middle = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const tall = Math.max(size.y * 1.12 + size.x * .3, (size.z + size.x * .6) * h / w) * .56;
  camera.top = tall; camera.bottom = -tall; camera.right = tall * w / h; camera.left = -camera.right;
  camera.position.copy(middle).add(new THREE.Vector3(...from));
  camera.lookAt(middle);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  scene.remove(node);
}

const sheet = () => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = SIZE; return [canvas, canvas.getContext("2d")]; };
const shape = (c, points) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
// A cut-out: black edge, white edge, then the thing itself.
function cutout(c, points, fill) {
  c.lineJoin = "round";
  shape(c, points); c.lineWidth = 20; c.strokeStyle = "#050505"; c.stroke(); c.lineWidth = 10; c.strokeStyle = "#f6f3ec"; c.stroke();
  c.save(); c.clip(); fill(); c.restore();
}
const FLAT = {
  shirt(c, look) {
    cutout(c, [[62, 30], [82, 24], [96, 36], [112, 24], [130, 30], [172, 62], [152, 94], [134, 82], [136, 168], [56, 170], [58, 82], [40, 94], [20, 62]], () => { c.translate(20, 22); paintPattern(c, look, 154, 150); });
  },
  plaat(c, look) { cutout(c, [[70, 20], [120, 12], [126, 174], [76, 180]], () => { c.translate(68, 12); paintPattern(c, look, 60, 170); }); },
  prop(c, look) { c.save(); paintBall(c, look, 96, 96, 58, -.3, "#f6f3ec"); c.restore(); paintBall(c, look, 96, 96, 58, -.3, "rgba(0,0,0,0)"); },
  // A sleeve, an arm and a hand, with the band, glove or undershirt on it.
  armen(c, { kind, colors: [a, b = "#fff"] }) {
    const skin = "#d7a27a", arm = kind === "ondershirt" ? a : skin, hand = kind === "handschoenen" ? a : skin;
    cutout(c, [[24, 34], [78, 14], [104, 62], [140, 112], [172, 134], [168, 160], [146, 172], [122, 156], [84, 126], [56, 88], [36, 78]], () => {
      c.fillStyle = arm; c.fillRect(0, 0, SIZE, SIZE);
      c.fillStyle = "#c8102e"; shape(c, [[0, 0], [100, 0], [108, 54], [44, 96], [0, 90]]); c.fill();
      c.fillStyle = hand; shape(c, [[118, 170], [142, 104], [192, 116], [192, 192], [110, 192]]); c.fill();
      if (kind === "polsband") { c.fillStyle = a; shape(c, [[104, 142], [126, 98], [144, 114], [122, 160]]); c.fill(); }
      if (kind === "aanvoerder") { c.fillStyle = a; shape(c, [[32, 62], [88, 30], [102, 58], [44, 92]]); c.fill(); c.fillStyle = b; shape(c, [[60, 46], [72, 39], [84, 67], [72, 75]]); c.fill(); }
    });
  },
  spoor(c, { colors }) {
    const n = colors.length;
    cutout(c, [[14, 150], [90, 70], [150, 32], [178, 60], [150, 92], [80, 116]], () => colors.forEach((color, i) => { c.fillStyle = color; c.beginPath(); c.moveTo(14, 152); c.lineTo(150 + 40 * i / n, 20 + 80 * i / n); c.lineTo(190, 110); c.closePath(); c.fill(); }));
    c.beginPath(); c.arc(156, 56, 20, 0, 7); c.fillStyle = "#fff"; c.fill(); c.lineWidth = 6; c.strokeStyle = "#050505"; c.stroke();
  }
};
const BEHIND = new Set(["cape", "vleugels", "rugzak", "jetpack", "klok", "ballon", "nietmachine", "frikandel", "armen", "zwaarden", "drakenvleugels", "zon", "molen", "tentakels", "orgel", "raket"]);
const PLAIN = { shirt: { pattern: "plain", colors: ["#c8102e", "#fff"] }, shorts: "#fff", socks: "#c8102e", ink: "#fff" };
// Hair is shown on a head cut off at the neck, boots on two feet cut off at the ankle.
function shootWorn(set, slot, id) {
  const { THREE, renderer, bodies } = set, model = set.model ||= bodies.figure({ number: 10, kit: PLAIN, kind: 0 }), feet = slot === "schoenen";
  model.dress({ [slot]: id }); model.detail(true); model.root.rotation.y = feet ? -1.05 : -.35;
  // The first time he still has to come to rest.
  for (let i = 0; i < (set.stood ? 3 : 40); i += 1) model.pose({ time: 0, seconds: .02, still: true });
  set.stood = true;
  renderer.clippingPlanes = [feet ? new THREE.Plane(new THREE.Vector3(0, -1, 0), .2) : new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.66)];
  shoot(set, model.root, SIZE, SIZE, feet ? new THREE.Box3(new THREE.Vector3(-.16, -.03, -.3), new THREE.Vector3(.2, .23, .3)) : new THREE.Box3(new THREE.Vector3(-.13, 1.66, -.15), new THREE.Vector3(.13, 2.16, .15)), feet ? [6, 3.4, 1.2] : undefined);
  renderer.clippingPlanes = [];
}
async function make({ id, slot, look }) {
  const [canvas, c] = sheet();
  if (FLAT[slot]) FLAT[slot](c, look);
  else {
    const set = await open(), { THREE, renderer, tailor } = set, node = slot === "mascotte" ? tailor.build(MASCOTS[look.kind](...look.colors)) : null;
    // What was made for somebody's back is shown from behind.
    if (node) {
      if (BEHIND.has(look.kind)) node.rotation.y = 2.5;
      node.updateMatrixWorld(true);
      shoot(set, node, SIZE, SIZE, new THREE.Box3().setFromObject(node, true));
    } else shootWorn(set, slot, id);
    // The white and black edge, by printing the silhouette around itself.
    const [mask, m] = sheet();
    const stamp = (color, width) => {
      m.globalCompositeOperation = "source-over"; m.clearRect(0, 0, SIZE, SIZE); m.drawImage(renderer.domElement, 0, 0);
      m.globalCompositeOperation = "source-in"; m.fillStyle = color; m.fillRect(0, 0, SIZE, SIZE);
      for (let i = 0; i < 16; i += 1) c.drawImage(mask, Math.cos(i * .3927) * width, Math.sin(i * .3927) * width);
    };
    stamp("#050505", 9); stamp("#f6f3ec", 5);
    c.drawImage(renderer.domElement, 0, 0);
  }
  return new Promise(done => canvas.toBlob(blob => done(URL.createObjectURL(blob))));
}
const made = new Map();
const queue = [];
let working = false;
async function work() {
  if (working) return;
  working = true;
  // One after another: they share the studio.
  for (let job = queue.shift(); job; job = queue.shift()) {
    try { job.done(await make({ ...ITEM[job.id], id: job.id })); } catch (error) { made.delete(job.id); console.warn("Plaatje:", job.id, error); job.done(""); }
  }
  working = false;
}
// urgent: before everything else that is still waiting, for something that was just won.
export function picture(id, urgent = false) {
  if (!made.has(id)) {
    // What is flat needs no studio, and whatever was asked for last is what you are looking at.
    if (FLAT[ITEM[id].slot]) made.set(id, make({ ...ITEM[id], id }).catch(() => { made.delete(id); return ""; }));
    else { made.set(id, new Promise(done => queue.unshift({ id, done }))); queueMicrotask(work); }
  }
  if (urgent) { const at = queue.findIndex(job => job.id === id); if (at > 0) queue.unshift(...queue.splice(at, 1)); }
  return made.get(id);
}
// lazy: a long shelf only draws what comes into view.
const eye = new IntersectionObserver(list => list.forEach(({ target, isIntersecting }) => { if (isIntersecting) { eye.unobserve(target); target.ask(); } }));
export function image(id, className = "", lazy = false) {
  const node = Object.assign(document.createElement("img"), { className, alt: "" });
  node.ask = () => picture(id).then(url => { if (url) node.src = url; });
  if (lazy && !made.has(id)) eye.observe(node); else node.ask();
  return node;
}

/* The doll ------------------------------------------------------------------------------------ */
export async function createDoll(canvas) {
  const set = await open(), { THREE, bodies, renderer } = set, c = canvas.getContext("2d"), calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const doll = bodies.figure({ number: 10, kit: PLAIN, kind: 0 }); doll.detail(true);
  let kit = "";
  const box = new THREE.Box3(new THREE.Vector3(-.4, -.05, -.62), new THREE.Vector3(.4, 1.98, .62));
  let angle = -.35, drag = null, loop = 0, joy = 0, last = 0;
  function frame(time) {
    loop = requestAnimationFrame(frame);
    if (document.hidden || !canvas.isConnected || canvas.offsetParent === null) return;
    const seconds = Math.min(.1, (time - last) / 1000), ratio = Math.min(2, window.devicePixelRatio || 1), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    last = time;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!drag && !calm.matches) angle += seconds * .45;
    joy = Math.max(0, joy - seconds);
    doll.root.rotation.y = angle;
    doll.pose({ time: time / 1000, seconds, joy: joy && !calm.matches ? 1 : 0 });
    shoot(set, doll.root, w, h, box, [8, 1.6, 0]);
    c.clearRect(0, 0, w, h);
    c.drawImage(renderer.domElement, 0, 0);
  }
  canvas.addEventListener("pointerdown", event => { drag = event.clientX; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener("pointermove", event => { if (drag !== null) { angle += (event.clientX - drag) * .012; drag = event.clientX; } });
  ["pointerup", "pointercancel"].forEach(type => canvas.addEventListener(type, () => { drag = null; }));
  return {
    dress(outfit, cheer) {
      if (kit !== (outfit?.shirt || "")) { kit = outfit?.shirt || ""; doll.team(kitsOf([{ outfit }])[1]); }
      doll.dress(outfit);
      if (cheer) joy = 1.1;
    },
    turn: way => { angle += way * .6; },
    run(on) { cancelAnimationFrame(loop); if (on) { last = performance.now(); loop = requestAnimationFrame(frame); } }
  };
}
// The plate and the ball, on a piece of the TEGENSLAG field.
export function paintPong(canvas, outfit) {
  const c = canvas.getContext("2d"), w = canvas.width = 420, h = canvas.height = 200, plate = lookOf(outfit, "plaat"), ball = lookOf(outfit, "prop");
  c.fillStyle = "#121212"; c.fillRect(0, 0, w, h);
  c.fillStyle = "#5c5a55"; for (let y = 8; y < h; y += 46) c.fillRect(300, y, 8, 26);
  shape(c, [[40, 26], [74, 20], [70, 178], [42, 172]]); c.fillStyle = "#8d8980"; c.fill();
  shape(c, [[46, 30], [72, 28], [69, 172], [48, 166]]); c.fillStyle = "#f6f3ec"; c.fill();
  if (plate) { c.save(); c.clip(); c.translate(44, 26); paintPattern(c, plate, 30, 150); c.restore(); }
  c.fillStyle = "#55524c"; shape(c, [[100, 150], [214, 74], [226, 96]]); c.fill();
  const trail = lookOf(outfit, "spoor")?.colors;
  if (trail) trail.forEach((color, i) => { c.fillStyle = color; shape(c, [[100, 150], [214 + 12 * i / trail.length, 74 + 22 * i / trail.length], [226, 96]]); c.fill(); });
  paintBall(c, ball || { kind: "wad", colors: ["#f6f3ec", "#c9c6be"] }, 222, 82, 24, -.4);
  if (outfit?.mascotte) picture(outfit.mascotte).then(url => { if (!url) return; const image = new Image(); image.onload = () => { if (canvas.dataset.mascot === outfit.mascotte) c.drawImage(image, 18, 0, 84, 84); }; image.src = url; });
  canvas.dataset.mascot = outfit?.mascotte || "";
}
