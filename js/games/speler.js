// Three.js, and the small 3D models for the pictures of what you can win. The people themselves
// are in lijf.js, what they hold is in wapens.js.

// Three.js is only fetched when something in 3D is about to be shown.
const SOURCE = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
let library = null;
export const loadThree = () => (library ||= import(SOURCE).catch(error => { library = null; throw error; }));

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
  return {
    build, canvasTexture,
    free() { [shapes, paints, prints].forEach(map => { for (const item of map.values()) { item.map?.dispose(); item.dispose(); } map.clear(); }); }
  };
}
