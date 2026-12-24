// The little paper footballer: built from simple shapes, moves by itself, and can wear
// everything from cosmetica.js. Used on the field and in the wardrobe.
import { MODELS, lookOf, paintPattern } from "./cosmetica.js?v=editie-8";

// Three.js is only fetched when something in 3D is about to be shown.
const SOURCE = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
let library = null;
export const loadThree = () => (library ||= import(SOURCE).catch(error => { library = null; throw error; }));

export function createTailor(THREE) {
  const shapes = new Map(), paints = new Map(), prints = new Map(), faces = new Map();
  const steps = new THREE.DataTexture(new Uint8Array([95, 170, 255]), 3, 1, THREE.RedFormat);
  steps.minFilter = steps.magFilter = THREE.NearestFilter;
  steps.needsUpdate = true;
  const keep = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
  const shape = (form, sizes) => keep(shapes, form + sizes, () => {
    const [a, b, c] = sizes;
    if (form === "box" || form === "spin") return new THREE.BoxGeometry(a, b, c);
    if (form === "cyl") return new THREE.CylinderGeometry(a, b, c, 14);
    if (form === "cone") return new THREE.ConeGeometry(a, b, c || 12);
    if (form === "ring") return new THREE.TorusGeometry(a, b, 7, 24);
    if (form === "dome") return new THREE.SphereGeometry(a, 16, 9, 0, 6.2832, 0, 1.62);
    return new THREE.SphereGeometry(a, 14, 10);
  });
  const paint = color => keep(paints, color, () => new THREE.MeshToonMaterial({ color, gradientMap: steps }));
  function canvasTexture(w, h, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext("2d"), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  const cloth = look => keep(prints, JSON.stringify(look), () => new THREE.MeshToonMaterial({ map: canvasTexture(192, 128, (c, w, h) => paintPattern(c, look, w, h)), gradientMap: steps }));
  const digits = (number, color) => keep(prints, `#${number}${color}`, () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTexture(128, 128, c => {
    c.font = "400 104px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 12; c.strokeStyle = color === "#fff" ? "#0b0b0c" : "#fff"; c.strokeText(number, 64, 70); c.fillStyle = color; c.fillText(number, 64, 70);
  }) }));
  const plainFace = new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(128, 128, c => {
    c.fillStyle = "#0b0b0c"; [[40, 58], [88, 58]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 8, 12, 0, 0, 7); c.fill(); }); c.lineWidth = 6; c.beginPath(); c.arc(64, 78, 17, .3, 2.8); c.stroke();
  }) });
  const botFace = new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(128, 128, c => {
    c.fillStyle = "#0b0b0c"; c.fillRect(22, 44, 84, 26); c.fillStyle = "#e60012"; c.fillRect(32, 51, 20, 12); c.fillRect(76, 51, 20, 12); c.fillStyle = "#0b0b0c"; for (let i = 0; i < 5; i += 1) c.fillRect(38 + i * 11, 84, 6, 14);
  }) });
  // A profile picture as a face. The sides of the picture are cut off, never squeezed.
  function photo(url) {
    return keep(faces, url, () => {
      const material = plainFace.clone();
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        try {
          material.map = canvasTexture(128, 128, c => { const s = Math.min(image.width, image.height); c.beginPath(); c.arc(64, 64, 62, 0, 7); c.clip(); c.drawImage(image, (image.width - s) / 2, (image.height - s) / 2, s, s, 0, 0, 128, 128); c.lineWidth = 7; c.strokeStyle = "#fff"; c.stroke(); });
          material.needsUpdate = true;
        } catch { /* a picture that may not be used stays a drawn face */ }
      };
      image.src = url;
      return material;
    });
  }
  const outline = new THREE.MeshBasicMaterial({ color: "#050505", side: THREE.BackSide });
  const skin = ["#f1c9a5", "#c98f63", "#8a5a3c", "#e9b48a", "#5c3b28"];

  function build(parts) {
    const group = new THREE.Group();
    for (const [form, sizes, color, at = [0, 0, 0], turn = []] of parts) {
      const mesh = new THREE.Mesh(shape(form, form === "ball" ? sizes.slice(0, 1) : sizes), paint(color));
      mesh.position.set(...at);
      mesh.rotation.set(turn[0] || 0, turn[1] || 0, turn[2] || 0);
      if (form === "ball" && sizes.length > 1) mesh.scale.set(sizes[1], sizes[2], sizes[3]);
      if (form === "spin") mesh.name = "spin";
      group.add(mesh);
    }
    return group;
  }
  const model = (outfit, slot) => { const look = lookOf(outfit, slot), make = look && MODELS[slot]?.[look.kind]; return make ? build(make(...look.colors)) : null; };

  // shirt: the colours of the team, { pattern, colors }.
  function figure({ shirt, shorts = "#0b0b0c", number = 0, ink = "#fff", kind = 0, bot = true }) {
    const root = new THREE.Group(), body = new THREE.Group();
    root.add(body);
    const mesh = (geometry, material, x, y, z, parent = body) => { const node = new THREE.Mesh(geometry, material); node.position.set(x, y, z); parent.add(node); return node; };
    const flesh = paint(bot ? "#e9e4d8" : skin[kind % skin.length]), torsoShape = keep(shapes, "torso", () => { const g = new THREE.CylinderGeometry(.27, .2, .62, 12); g.scale(.72, 1, 1); g.rotateY(Math.PI / 2); return g; });
    const torso = mesh(torsoShape, cloth(shirt), 0, 1.08, 0), edge = mesh(torsoShape, outline, 0, 1.08, 0);
    edge.scale.setScalar(1.13);
    const pants = mesh(keep(shapes, "pants", () => { const g = new THREE.CylinderGeometry(.205, .22, .2, 12); g.scale(.75, 1, 1); return g; }), paint(shorts), 0, .74, 0);
    const back = mesh(keep(shapes, "number", () => new THREE.PlaneGeometry(.36, .36)), digits(number, ink), -.2, 1.12, 0);
    back.rotation.y = -Math.PI / 2;
    const head = new THREE.Group();
    head.position.set(0, 1.66, 0);
    body.add(head);
    mesh(shape("ball", [.27]), flesh, 0, 0, 0, head);
    mesh(shape("ball", [.27]), outline, 0, 0, 0, head).scale.setScalar(1.11);
    const face = mesh(keep(shapes, "face", () => new THREE.CircleGeometry(.235, 20)), bot ? botFace : plainFace, .235, 0, 0, head);
    face.rotation.y = Math.PI / 2;
    // Hair, so you see from far away which way somebody looks. A hat goes over it.
    const hair = build([["dome", [.292], ["#0b0b0c", "#6b4226", "#8d8980", "#b5541c", "#0b0b0c", "#d9a441"][kind % 6], [-.035, .02, 0], [0, 0, .42]], ...(kind % 3 === 1 ? [["ball", [.1], ["#0b0b0c", "#6b4226"][kind % 2], [-.2, .24, 0]]] : [])]);
    head.add(hair);
    const limb = (radius, length, material, x, y, z) => { const pivot = new THREE.Group(); pivot.position.set(x, y, z); body.add(pivot); const m = mesh(keep(shapes, `limb${radius}${length}`, () => new THREE.CapsuleGeometry(radius, length, 3, 8)), material, 0, -length / 2 - radius * .4, 0, pivot); return { pivot, m }; };
    const arms = [limb(.065, .4, flesh, 0, 1.33, .3), limb(.065, .4, flesh, 0, 1.33, -.3)];
    const legs = [limb(.08, .5, flesh, 0, .7, .12), limb(.08, .5, flesh, 0, .7, -.12)];
    const feet = legs.map(({ pivot }) => { const foot = new THREE.Group(); foot.position.y = -.7; pivot.add(foot); return foot; });
    let worn = "", extras = [], spinners = [], basic = shirt, stride = 0;

    function dress(outfit) {
      const key = JSON.stringify(outfit || {});
      if (key === worn) return;
      worn = key;
      extras.forEach(node => node.removeFromParent());
      extras = []; spinners = [];
      const put = (node, parent, y = 0) => { if (!node) return; node.position.y += y; parent.add(node); extras.push(node); node.traverse(item => { if (item.name === "spin") spinners.push(item); }); };
      const hat = model(outfit, "hoofd");
      hair.visible = !hat;
      put(hat, head, .25);
      put(model(outfit, "rug"), body, 1.12);
      feet.forEach(foot => put(model(outfit, "schoenen") || build(MODELS.schoenen.kicks("#0b0b0c", "#f6f3ec")), foot));
      const look = lookOf(outfit, "shirt");
      torso.material = cloth(look || basic);
      back.visible = !look || !["news", "eyes", "demiurge"].includes(look.pattern);
    }
    dress(null);
    return {
      root, head,
      team(next, short, color) { basic = next; pants.material = paint(short); back.material = digits(number, color); worn = ""; },
      dress,
      face(url) { face.material = url ? photo(url) : bot ? botFace : plainFace; },
      // speed in metres a second, seconds since the last frame.
      pose({ speed = 0, seconds = 0, time = 0, slide = 0, down = 0, air = 0, hold = 0, dive = 0, kick = 0, joy = 0 }) {
        stride += speed * seconds * 2.5;
        const swing = Math.sin(stride) * Math.min(1, speed / 5) * .95;
        legs[0].pivot.rotation.set(0, 0, swing); legs[1].pivot.rotation.set(0, 0, -swing);
        arms[0].pivot.rotation.set(-.18, 0, -swing * .9); arms[1].pivot.rotation.set(.18, 0, swing * .9);
        body.rotation.set(0, 0, -Math.min(.24, speed * .032));
        body.position.set(0, Math.abs(Math.cos(stride)) * Math.min(.07, speed * .01), 0);
        if (hold) { legs[1].pivot.rotation.z = -1.1 * hold; arms[0].pivot.rotation.x = -.9 * hold; arms[1].pivot.rotation.x = .9 * hold; }
        if (kick) { legs[1].pivot.rotation.z = 1.5 * kick; body.rotation.z = .2 * kick; }
        if (joy) { arms[0].pivot.rotation.set(-2.6 + Math.sin(time * 14) * .3, 0, 0); arms[1].pivot.rotation.set(2.6 - Math.sin(time * 14) * .3, 0, 0); body.position.y = Math.abs(Math.sin(time * 9)) * .45; }
        if (slide) { body.rotation.z = 1.25; body.position.set(-.5, -.42, 0); legs[0].pivot.rotation.z = .35; legs[1].pivot.rotation.z = -.5; }
        if (dive) { body.rotation.set(dive * 1.35, 0, 0); body.position.y = -.2; arms.forEach(({ pivot }) => pivot.rotation.set(dive * -2.9, 0, 0)); }
        if (down) { body.rotation.set(air > .05 ? time * 9 : 0, 0, air > .05 ? time * 7 : -1.5); body.position.set(0, air > .05 ? 0 : -.72, 0); arms[0].pivot.rotation.x = -1.6; arms[1].pivot.rotation.x = 1.6; }
        for (const node of spinners) node.rotation.y = time * (8 + speed * 4);
      }
    };
  }
  return {
    figure, build, canvasTexture, steps,
    free() { [shapes, paints, prints, faces].forEach(map => { for (const item of map.values()) { item.map?.dispose(); item.dispose(); } map.clear(); }); [steps, outline, plainFace, botFace].forEach(item => { item.map?.dispose(); item.dispose(); }); }
  };
}
