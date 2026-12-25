// Weapons and tools as real models: outlines cut from plate, turned barrels, blades with a bevel.
// Used by football (666) and by SNIJZAAL. Metres; the barrel or blade points along x, y is up and
// 0 is where the hand holds it. No files: everything is made here.
export function createArsenal(THREE, renderer) {
  const kept = [], keep = thing => { kept.push(thing); return thing; };

  /* What metal sees: a dark room with a few lamps ------------------------------------------------ */
  function surroundings() {
    const room = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1), lamp = (x, y, z, w, h, d, light, color = "#ffffff") => { const mesh = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color })); mesh.material.color.multiplyScalar(light); mesh.position.set(x, y, z); mesh.scale.set(w, h, d); room.add(mesh); };
    const walls = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: "#3a4048", side: THREE.BackSide })); walls.scale.set(12, 7, 12); room.add(walls);
    lamp(0, 3.4, 0, 5, .1, 1.2, 14); lamp(-4, 3.3, 3, 1, .1, 5, 7, "#dfeaff"); lamp(5.9, 1, 0, .1, 3, 5, 3.4, "#fff1dc"); lamp(-5.9, .5, -2, .1, 2.4, 2, 2.4, "#cfe0ff"); lamp(0, -3.4, 0, 12, .1, 12, .16); lamp(0, .4, 5.9, 6, .5, .1, 2);
    const maker = new THREE.PMREMGenerator(renderer), target = maker.fromScene(room, .035); maker.dispose(); box.dispose(); room.traverse(item => item.material?.dispose());
    return keep(target).texture;
  }
  const envMap = surroundings();

  /* Materials --------------------------------------------------------------------------------------- */
  function picture(w, h, draw, repeat) {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); draw(canvas.getContext("2d"), w, h);
    const map = keep(new THREE.CanvasTexture(canvas)); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; if (repeat) map.repeat.set(...repeat);
    return map;
  }
  const grain = (dark, light) => { const map = picture(256, 128, (c, w, h) => { c.fillStyle = dark; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i += 1) { c.strokeStyle = i % 3 ? light : "rgba(20, 8, 2, .55)"; c.globalAlpha = .05 + Math.random() * .22; c.lineWidth = .5 + Math.random() * 2.2; const y = Math.random() * h, s = Math.random() * 9; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + s, w * .6, y - s, w, y + s * .4); c.stroke(); } }, [4, 4]); map.colorSpace = THREE.SRGBColorSpace; return map; };
  // Fine scratches: they decide how rough the metal is from spot to spot.
  const worn = picture(256, 256, (c, w, h) => { c.fillStyle = "#8f8f8f"; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i += 1) { c.strokeStyle = Math.random() < .5 ? "#c8c8c8" : "#5d5d5d"; c.globalAlpha = Math.random() * .35; c.lineWidth = Math.random() * 1.3; const x = Math.random() * w, y = Math.random() * h, q = (Math.random() - .5) * .7, l = 6 + Math.random() * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); c.stroke(); } }, [5, 5]);
  const checks = picture(64, 64, (c, w, h) => { c.fillStyle = "#777"; c.fillRect(0, 0, w, h); c.strokeStyle = "#111"; c.lineWidth = 5; for (let i = -64; i < 128; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); } }, [34, 34]);
  const make = (color, metalness, roughness, more = {}) => keep(new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap, envMapIntensity: 1, ...more }));
  const M = {
    gun: make("#4a505a", .82, .5, { roughnessMap: worn, emissive: "#0b0d10" }), steel: make("#949ba6", .88, .42, { roughnessMap: worn, emissive: "#0d0f12" }), bright: make("#d9dde2", 1, .3, { roughnessMap: worn }), blade: make("#dfe5ea", .72, .34, { roughnessMap: worn, emissive: "#23282e" }), edge: make("#ffffff", .45, .3, { emissive: "#5a6066" }), ray: make("#e9e2cf", 0, .8, { bumpMap: checks, bumpScale: .5 }),
    black: make("#1a1c20", .15, .7), rubber: make("#22242a", 0, .9, { bumpMap: checks, bumpScale: .6 }), wood: make("#ffffff", 0, .62, { map: grain("#7a3f1c", "#b06a33") }), dark: make("#ffffff", 0, .55, { map: grain("#3a2114", "#5b3823") }), green: make("#4a5538", .1, .8), brass: make("#c79a45", 1, .34),
    red: make("#b20512", .15, .45), orange: make("#e2571c", .1, .5), glass: make("#e8f4ff", 0, .06, { transparent: true, opacity: .26, depthWrite: false }), wrap: make("#17191f", 0, .9, { bumpMap: checks, bumpScale: .5 }), lens: make("#101a33", .4, .05), hole: make("#020202", 0, 1)
  };

  /* Shapes ------------------------------------------------------------------------------------------ */
  // Everything of one material becomes one mesh, so a weapon is only a handful of things to draw.
  function kit() {
    const heaps = new Map(), spot = new THREE.Matrix4(), angle = new THREE.Euler(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
    const put = (geometry, material, [x = 0, y = 0, z = 0] = [], [a = 0, b = 0, c = 0] = [], size = one) => {
      const loose = geometry.index ? geometry.toNonIndexed() : geometry; if (loose !== geometry) geometry.dispose();
      loose.applyMatrix4(spot.compose(at.set(x, y, z), turn.setFromEuler(angle.set(a, b, c)), size)); if (!heaps.has(material)) heaps.set(material, []); heaps.get(material).push(loose);
    };
    const outline = points => { const shape = new THREE.Shape(); points.forEach(([x, y, cx, cy], i) => { if (!i) shape.moveTo(x, y); else if (cx === undefined) shape.lineTo(x, y); else shape.quadraticCurveTo(cx, cy, x, y); }); shape.closePath(); return shape; };
    return {
      put,
      // Cut from plate, thick in z, with rounded edges. A point [x, y, cx, cy] bends towards cx, cy.
      plate(points, thick, material, { at: place, turn: way, bevel = Math.min(.004, thick * .22), holes = [] } = {}) {
        const shape = outline(points); holes.forEach(hole => shape.holes.push(outline(hole)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 9 }); g.translate(0, 0, -thick / 2 + bevel); put(g, material, place, way);
      },
      // A bar or tube along x.
      rod(r, from, to, y, material, z = 0, r2 = r, sides = 18) { const g = new THREE.CylinderGeometry(r2, r, to - from, sides); put(g, material, [(from + to) / 2, y, z], [0, 0, -Math.PI / 2]); },
      // Turned on a lathe around x: points [x, radius].
      turned(points, y, material, z = 0, sides = 22) { put(new THREE.LatheGeometry(points.map(([x, r]) => new THREE.Vector2(r, x)), sides), material, [0, y, z], [0, 0, -Math.PI / 2]); },
      box(w, h, d, place, material, way) { put(new THREE.BoxGeometry(w, h, d), material, place, way); },
      ball(r, place, material, size) { put(new THREE.SphereGeometry(r, 18, 12), material, place, [], size ? new THREE.Vector3(...size) : one); },
      ring(r, thick, place, material, way) { put(new THREE.TorusGeometry(r, thick, 8, 26), material, place, way); },
      // A blade: flat in the middle, ground down to nothing at the edge. spine and edge: heights along x.
      blade(length, spine, edge, thick, material = M.blade, { from = 0, steps = 34, grind = .45, teeth = 0 } = {}) {
        const all = [], tri = (...p) => p.forEach(v => all.push(...v)), row = k => { const p = k / steps, x = from + length * p, top = spine(p), low = Math.min(top, edge(p)), saw = teeth && k % 2 ? teeth : 0, t = thick / 2 * Math.min(1, (1 - p) * 9), mid = low + (top - low) * grind; return [[x, top, t * .8], [x, mid, t], [x, low + saw, 0], [x, mid, -t], [x, top, -t * .8]]; };
        for (let k = 0; k < steps; k += 1) { const a = row(k), b = row(k + 1); for (let i = 0; i < 5; i += 1) { const n = (i + 1) % 5; tri(a[i], a[n], b[n]); tri(a[i], b[n], b[i]); } }
        const first = row(0); tri(first[0], first[4], first[1]); tri(first[1], first[4], first[3]); tri(first[1], first[3], first[2]);
        const g = new THREE.BufferGeometry(), flat = new Float32Array(all); g.setAttribute("position", new THREE.BufferAttribute(flat, 3)); g.setAttribute("uv", new THREE.BufferAttribute(Float32Array.from({ length: flat.length / 3 * 2 }, (_, i) => flat[Math.floor(i / 2) * 3 + i % 2] * 5), 2)); g.computeVertexNormals(); put(g, material);
      },
      done() {
        const group = new THREE.Group();
        for (const [material, list] of heaps) {
          const total = list.reduce((sum, g) => sum + g.attributes.position.count, 0), merged = keep(new THREE.BufferGeometry());
          for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) { const data = new Float32Array(total * size); let n = 0; list.forEach(g => { data.set(g.attributes[name].array, n); n += g.attributes[name].array.length; }); merged.setAttribute(name, new THREE.BufferAttribute(data, size)); }
          // Plates carry their size in metres as picture coordinates; the grain should be as big everywhere.
          list.forEach(g => g.dispose()); const mesh = new THREE.Mesh(merged, material); mesh.castShadow = material !== M.glass; mesh.receiveShadow = true; group.add(mesh);
        }
        return group;
      }
    };
  }
  const grip = (k, x, y, lean, tall, material = M.rubber, wide = .05, thick = .03) => k.plate([[x - .002, y], [x + wide, y], [x + wide - lean * .8, y - tall * .5, x + wide - lean * .2, y - tall * .3], [x + wide - lean, y - tall], [x - lean - .004, y - tall - .006], [x - lean * .55, y - tall * .5, x - lean * .9, y - tall * .8], [x - .012, y - .02]], thick, material, { bevel: .007 });
  const guard = (k, x, y, w = .07, h = .036) => k.plate([[x, y], [x + w, y], [x + w, y - h * .6, x + w + .004, y - h * .2], [x + w * .6, y - h, x + w, y - h], [x + .004, y - h * .9]], .009, M.gun, { bevel: .002, holes: [[[x + .006, y - .004], [x + w - .006, y - .004], [x + w - .007, y - h * .55], [x + w * .58, y - h + .006], [x + .01, y - h + .009]]] });
  const trigger = (k, x, y) => k.plate([[x, y], [x + .007, y], [x + .011, y - .025, x + .001, y - .014], [x + .006, y - .026], [x, y - .013, x - .002, y - .02]], .007, M.steel, { bevel: .001 });
  function slide(k, from, to, y, high, thick, material, port = true) {
    k.plate([[from, y], [to - .004, y], [to, y + .006], [to, y + high - .006], [to - .008, y + high], [from + .004, y + high], [from, y + high - .004]], thick, material, { bevel: .003 });
    for (let i = 0; i < 7; i += 1) k.box(.0022, high * .74, thick + .0016, [from + .012 + i * .0052, y + high * .52, 0], M.black);
    if (port) { k.box((to - from) * .2, high * .34, .003, [from + (to - from) * .5, y + high * .74, thick / 2], M.hole); k.box((to - from) * .19, .003, thick * .5, [from + (to - from) * .5, y + high, thick * .2], M.steel); }
    k.box(.005, .007, .003, [to - .012, y + high + .003, 0], M.black); for (const s of [-1, 1]) k.box(.007, .007, .006, [from + .01, y + high + .003, s * .0065], M.black);
  }

  /* The weapons --------------------------------------------------------------------------------------- */
  const PLANS = {
    pistol(k) { slide(k, -.03, .158, .03, .031, .027, M.gun); k.rod(.0068, .15, .166, .045, M.steel); k.rod(.0045, .1655, .1668, .045, M.hole); k.plate([[-.026, .031], [.15, .031], [.15, .016], [.075, .014], [.01, .008], [-.02, .014]], .024, M.black); guard(k, .012, .014, .062); trigger(k, .036, .012); grip(k, -.018, .014, .03, .098, M.rubber, .05, .03); k.box(.047, .008, .026, [-.024, -.09, 0], M.black, [0, 0, .1]); k.box(.014, .006, .004, [.0, .024, .0135], M.steel); },
    deagle(k) { slide(k, -.036, .1, .035, .036, .033, M.bright, true); k.plate([[.1, .035], [.21, .035], [.214, .046], [.214, .06], [.2, .071], [.1, .071]], .029, M.bright, { bevel: .005 }); for (let i = 0; i < 6; i += 1) k.box(.008, .004, .016, [.118 + i * .014, .0716, 0], M.black); k.rod(.0085, .2, .2155, .054, M.steel); k.rod(.0062, .2155, .216, .054, M.hole); k.box(.004, .009, .003, [.2, .076, 0], M.black); k.plate([[-.032, .036], [.2, .036], [.2, .022], [.09, .016], [.012, .008], [-.024, .016]], .03, M.bright); guard(k, .014, .016, .07, .04); trigger(k, .042, .014); grip(k, -.02, .016, .03, .112, M.rubber, .056, .034); k.plate([[-.04, .05], [-.03, .064], [-.026, .05], [-.03, .036]], .009, M.steel); },
    revolver(k) { k.plate([[-.03, .012], [-.034, .046], [-.01, .064], [.092, .064], [.096, .05], [.096, .014], [.07, .004], [.0, .0]], .022, M.steel, { holes: [[[.03, .018], [.086, .018], [.086, .056], [.03, .056]]] }); k.turned([[.032, .004], [.034, .0195], [.082, .0205], [.084, .004]], .037, M.steel); for (let i = 0; i < 6; i += 1) { const q = i * Math.PI / 3 + .5; k.rod(.0062, .083, .0846, .037 + Math.sin(q) * .0125, M.hole, Math.cos(q) * .0125, .0062, 10); k.box(.026, .0045, .0045, [.07, .037 + Math.sin(q + .52) * .0205, Math.cos(q + .52) * .0205], M.gun, [q, 0, 0]); } k.rod(.0088, .092, .25, .05, M.steel); k.rod(.0056, .25, .2503, .05, M.hole); k.plate([[.092, .04], [.236, .04], [.244, .046], [.236, .032], [.1, .028]], .013, M.steel); k.box(.158, .006, .008, [.17, .061, 0], M.steel); k.plate([[.226, .063], [.246, .063], [.242, .075]], .003, M.steel, { bevel: .0006 }); k.plate([[-.036, .046], [-.056, .066], [-.044, .072], [-.024, .054]], .009, M.steel); guard(k, .008, .004, .056, .038); trigger(k, .032, .004); grip(k, -.026, .012, .044, .104, M.dark, .05, .031); },
    uzi(k) { k.plate([[-.1, .02], [.19, .02], [.19, .066], [.18, .078], [-.094, .078], [-.1, .07]], .046, M.gun, { bevel: .005 }); for (let i = 0; i < 5; i += 1) k.box(.03, .004, .048, [-.05 + i * .042, .05, 0], M.black); k.rod(.0095, .19, .262, .05, M.gun); k.rod(.014, .19, .208, .05, M.steel); k.rod(.006, .262, .2625, .05, M.hole); k.box(.032, .013, .012, [.03, .084, 0], M.steel); k.plate([[-.02, .022], [.034, .022], [.031, -.105], [-.021, -.105]], .04, M.rubber); k.box(.03, .16, .025, [.006, -.17, 0], M.gun); guard(k, .036, .02, .064); trigger(k, .054, .02); k.box(.008, .02, .004, [.17, .088, 0], M.gun); for (const z of [-.019, .019]) k.rod(.0045, -.27, -.1, .058, M.gun, z, .0045, 8); k.box(.008, .1, .046, [-.27, .025, 0], M.gun); },
    ak(k) {
      k.plate([[-.055, .008], [-.06, .05], [-.05, .06], [.2, .06], [.21, .052], [.21, .012], [.17, .0]], .034, M.gun, { bevel: .003 }); k.plate([[-.05, .058], [-.045, .076, -.052, .072], [.12, .08], [.19, .066, .18, .078], [.19, .058]], .031, M.steel, { bevel: .006 }); for (let i = 0; i < 7; i += 1) k.box(.004, .003, .026, [-.02 + i * .019, .079, 0], M.gun);
      k.plate([[.2, .012], [.215, .004], [.36, .008], [.372, .018], [.372, .05], [.2, .05]], .046, M.wood, { bevel: .009 }); k.plate([[.215, .056], [.36, .056], [.355, .084], [.225, .084]], .034, M.wood, { bevel: .008 }); for (let i = 0; i < 3; i += 1) k.box(.028, .006, .048, [.25 + i * .04, .043, 0], M.hole);
      k.rod(.0085, .36, .62, .042, M.gun); k.rod(.0078, .36, .47, .07, M.gun); k.plate([[.45, .034], [.485, .034], [.475, .078], [.452, .078]], .018, M.gun); k.plate([[.56, .034], [.585, .034], [.581, .098], [.565, .098]], .014, M.gun); k.rod(.0025, .572, .574, .1, M.steel); k.box(.09, .012, .02, [.41, .056, 0], M.gun); k.ring(.011, .002, [.573, .1, 0], M.gun, [0, Math.PI / 2, 0]); k.turned([[.62, .0085], [.622, .012], [.655, .012], [.67, .0095]], .042, M.gun); k.rod(.0055, .669, .6705, .042, M.hole); k.plate([[.195, .06], [.225, .06], [.222, .09], [.2, .086]], .024, M.gun); k.rod(.002, .36, .6, .022, M.steel, 0, .002, 8);
      k.plate([[-.055, .012], [-.05, .05], [-.12, .044], [-.285, .03], [-.29, -.075], [-.27, -.082], [-.13, -.002, -.2, -.045]], .036, M.wood, { bevel: .009 }); k.box(.007, .108, .034, [-.291, -.023, 0], M.steel, [0, 0, .03]);
      grip(k, -.03, .006, .036, .095, M.dark, .043, .03); guard(k, .02, .002, .07, .038); trigger(k, .044, .0);
      const curve = [[.098, .004], [.152, .004], [.172, -.085, .158, -.045], [.206, -.17, .186, -.13], [.158, -.192], [.118, -.095, .132, -.146]]; k.plate(curve, .025, M.steel, { bevel: .004 }); for (let i = 0; i < 4; i += 1) k.box(.004, .11, .027, [.124 + i * .011, -.052, 0], M.gun, [0, 0, .16]);
      k.box(.05, .006, .004, [.05, .034, .0185], M.steel, [0, 0, -.12]); k.box(.07, .018, .002, [.11, .046, .0172], M.hole); k.rod(.0045, .14, .146, .048, M.steel, .026); k.box(.006, .006, .02, [.143, .048, .027], M.steel);
    },
    shotgun(k) {
      k.plate([[-.06, .006], [-.064, .052], [-.03, .066], [.15, .066], [.16, .056], [.16, .012], [.13, .0]], .038, M.gun, { bevel: .006 }); k.rod(.0118, .155, .6, .05, M.gun); k.rod(.009, .6, .6006, .05, M.hole); k.rod(.0128, .155, .53, .02, M.gun); k.turned([[.53, .0128], [.538, .0135], [.548, .008]], .02, M.gun); k.plate([[.505, .014], [.52, .014], [.52, .062], [.505, .062]], .026, M.gun); k.ball(.0035, [.592, .0645, 0], M.brass);
      k.turned([[.27, .012], [.272, .022], [.3, .0245], [.42, .0245], [.448, .022], [.45, .012]], .02, M.wood); for (let i = 0; i < 9; i += 1) k.ring(.0245, .0012, [.29 + i * .017, .02, 0], M.dark, [0, Math.PI / 2, 0]); k.box(.07, .02, .003, [.05, .046, .019], M.hole);
      k.plate([[-.06, .01], [-.06, .05], [-.11, .03, -.085, .044], [-.34, .012], [-.348, -.09], [-.33, -.098], [-.16, -.03], [-.105, -.028]], .038, M.wood, { bevel: .01 }); k.box(.012, .11, .036, [-.35, -.04, 0], M.rubber, [0, 0, .07]); guard(k, .0, .004, .076, .036); trigger(k, .03, .002);
    },
    sniper(k) {
      k.plate([[-.36, .03], [-.362, -.07], [-.345, -.076], [-.2, -.04], [-.13, -.052, -.17, -.04], [-.085, -.03], [-.03, -.008], [.1, -.016], [.38, .008], [.4, .02], [.4, .036], [-.05, .04], [-.12, .03]], .046, M.green, { bevel: .01, holes: [[[-.1, .008], [-.14, .008], [-.15, -.02, -.156, .0], [-.105, -.012]]] });
      k.box(.012, .104, .042, [-.365, -.022, 0], M.rubber); k.rod(.0145, -.06, .18, .05, M.gun); k.rod(.0138, .18, .92, .05, M.gun, 0, .011); k.turned([[.92, .0095], [.922, .0165], [.99, .0165], [.992, .009]], .05, M.gun); for (let i = 0; i < 3; i += 1) k.box(.008, .026, .036, [.94 + i * .018, .05, 0], M.hole); k.rod(.0062, .992, .9925, .05, M.hole);
      k.turned([[-.02, .019], [.0, .021], [.05, .021], [.07, .0145], [.19, .0145], [.225, .027], [.3, .028], [.302, .024]], .108, M.gun); k.rod(.0225, .3, .3024, .108, M.lens); k.rod(.0165, -.0215, -.019, .108, M.lens); k.turned([[0, .0125], [.02, .0135], [.022, .004]], 0, M.gun); k.put(new THREE.CylinderGeometry(.0125, .0135, .024, 16), M.gun, [.13, .132, 0]); for (const x of [.09, .17]) { k.box(.016, .05, .02, [x, .08, 0], M.steel); k.ring(.0165, .003, [x, .108, 0], M.steel, [0, Math.PI / 2, 0]); }
      k.rod(.0048, -.02, .02, .058, M.steel, .032, .0048, 10); k.box(.008, .008, .034, [.0, .055, .022], M.steel); k.ball(.0095, [.0, .046, .045], M.black); k.box(.06, .05, .03, [.05, -.026, 0], M.gun); guard(k, -.045, -.004, .066); trigger(k, -.02, -.006); for (const s of [-1, 1]) { k.put(new THREE.CylinderGeometry(.0052, .0052, .24, 8), M.gun, [.375, -.075, s * .046], [s * -.36, 0, .12]); k.ball(.0095, [.389, -.189, s * .088], M.rubber); } k.box(.034, .026, .034, [.362, .02, 0], M.gun);
    },
    minigun(k) {
      for (let i = 0; i < 6; i += 1) { const q = i * Math.PI / 3; k.rod(.0105, .16, .76, .05 + Math.sin(q) * .034, M.gun, Math.cos(q) * .034, .0105, 12); k.rod(.0068, .76, .7606, .05 + Math.sin(q) * .034, M.hole, Math.cos(q) * .034, .0068, 10); }
      for (const [x, w] of [[.2, .02], [.44, .014], [.7, .022]]) k.turned([[x, .02], [x + .001, .05], [x + w, .05], [x + w + .001, .02]], .05, M.steel); k.turned([[-.16, .03], [-.15, .054], [.02, .058], [.04, .068], [.15, .068], [.17, .04]], .05, M.gun); k.turned([[-.24, .02], [-.235, .036], [-.16, .036]], .05, M.steel); k.plate([[-.094, .004], [.036, .004], [.036, -.108], [.022, -.122], [-.08, -.122], [-.094, -.108]], .1, M.green, { bevel: .008 }); k.box(.135, .008, .104, [-.03, .004, 0], M.steel); for (const y of [-.035, -.08]) k.box(.124, .007, .106, [-.03, y, 0], M.gun); for (let i = 0; i < 9; i += 1) k.rod(.0055, .03, .07, -.03 + i * .009, M.brass, .058 - Math.abs(i - 4) * .004, .0035, 8);
      k.plate([[-.02, .11], [.0, .15], [.12, .15], [.14, .11], [.12, .11], [.108, .134], [.012, .134], [.0, .11]], .026, M.black); grip(k, -.13, .0, .03, .11, M.rubber, .046, .032);
    },
    bazooka(k) { k.turned([[-.52, .046], [-.518, .058], [-.46, .046], [.5, .046], [.52, .05], [.54, .05], [.541, .04]], .11, M.green, 0, 30); k.rod(.0395, .5405, .5415, .11, M.hole); k.rod(.0395, -.5215, -.5205, .11, M.hole); for (const x of [-.28, .06, .34]) k.turned([[x, .046], [x + .001, .049], [x + .02, .049], [x + .021, .046]], .11, M.gun, 0, 30); grip(k, -.016, .066, .03, .115, M.rubber, .046, .032); grip(k, .2, .066, .02, .105, M.rubber, .042, .032); trigger(k, .042, .062); guard(k, .024, .066, .062); k.box(.08, .05, .03, [.08, .175, .038], M.gun); k.rod(.012, .118, .124, .178, M.lens, .038); k.box(.14, .03, .07, [-.18, .06, 0], M.rubber); k.turned([[.54, .036], [.6, .046], [.66, .042], [.75, .004]], .11, M.red); },
    grenade(k) { k.put(new THREE.SphereGeometry(.034, 24, 16), M.green, [.0, .0, 0], [], new THREE.Vector3(1, 1.24, 1)); for (let i = 0; i < 8; i += 1) k.ring(.0336, .0016, [0, 0, 0], M.black, [0, i * Math.PI / 8, 0]); for (const y of [-.022, -.008, .008, .022]) k.ring(Math.sqrt(1 - (y / .042) ** 2) * .034, .0016, [0, y, 0], M.black, [Math.PI / 2, 0, 0]); k.put(new THREE.CylinderGeometry(.011, .014, .022, 14), M.steel, [0, .05, 0]); k.plate([[-.008, .058], [.012, .062], [.042, .046, .036, .062], [.046, -.012], [.04, -.012], [.034, .04], [.01, .052]], .013, M.steel, { bevel: .001 }); k.ring(.012, .0014, [-.02, .055, 0], M.brass, [0, .5, 0]); k.put(new THREE.CylinderGeometry(.0355, .0355, .0065, 26, 1, true), M.orange, [0, .0, 0]); },
    knife(k) { k.blade(.225, p => .019 - Math.max(0, p - .58) ** 1.5 * .05, p => -.019 + Math.max(0, p - .5) ** 2 * .105, .0072, M.blade, { from: .058, steps: 40, grind: .55 }); k.blade(.222, p => -.0125 + Math.max(0, p - .5) ** 2 * .098, p => -.0192 + Math.max(0, p - .5) ** 2 * .105, .0058, M.edge, { from: .06, steps: 40, grind: .9 }); for (let i = 0; i < 7; i += 1) k.box(.0045, .006, .0074, [.075 + i * .009, .0185, 0], M.gun, [0, 0, .5]); k.plate([[.046, .036], [.06, .036], [.064, .03], [.062, -.036], [.052, -.042], [.046, -.034]], .024, M.steel, { bevel: .005 }); k.plate([[-.068, .015], [.05, .017], [.05, -.017], [.02, -.014, .034, -.023], [-.02, -.015, .0, -.023], [-.05, -.015, -.036, -.023], [-.072, -.02]], .028, M.rubber, { bevel: .008 }); k.turned([[-.088, .006], [-.086, .016], [-.068, .016]], -.001, M.steel); for (const z of [-1, 1]) k.plate([[.075, .002], [.18, .006], [.18, .0095], [.078, .0095]], .0016, M.gun, { bevel: .0004, at: [0, 0, z * .0034] }); },
    chef(k) { k.blade(.24, p => .014 - p * .006 - p ** 7 * .012, p => -.034 + p ** 2.6 * .034, .0034, M.blade, { from: .062, grind: .8 }); k.box(.018, .046, .0085, [.06, -.009, 0], M.steel); k.plate([[-.07, .008], [.052, .012], [.052, -.014], [.0, -.011, .03, -.013], [-.05, -.02, -.03, -.011], [-.074, -.012]], .019, M.dark, { bevel: .005 }); for (const x of [-.045, -.005, .034]) k.put(new THREE.CylinderGeometry(.0036, .0036, .0198, 10), M.brass, [x, -.001, 0], [Math.PI / 2, 0, 0]); },
    scalpel(k) { k.blade(.036, p => .0042 - p ** 2 * .004, p => -.0042 + p ** 3 * .0036, .0011, M.blade, { from: .062, steps: 16, grind: .5 }); k.plate([[-.085, .0042], [.03, .0036], [.066, .0024], [.066, -.0024], [.03, -.0036], [-.085, -.0042]], .0032, M.bright, { bevel: .0008 }); for (let i = 0; i < 9; i += 1) k.box(.0014, .0066, .0036, [.012 + i * .003, 0, 0], M.steel); },
    cleaver(k) { k.blade(.2, p => .036 - p * .002, p => -.052 + p * .004 + p ** 9 * .008, .0052, M.blade, { from: .05, steps: 20, grind: .28 }); k.box(.004, .084, .0044, [.249, -.008, 0], M.blade); k.put(new THREE.CylinderGeometry(.007, .007, .0062, 16), M.hole, [.225, .02, 0], [Math.PI / 2, 0, 0]); k.plate([[-.08, .012], [.052, .015], [.052, -.013], [-.02, -.011], [-.084, -.017]], .024, M.wood, { bevel: .007 }); for (const x of [-.05, .0, .038]) k.put(new THREE.CylinderGeometry(.004, .004, .0248, 10), M.brass, [x, .0, 0], [Math.PI / 2, 0, 0]); },
    machete(k) { k.blade(.46, p => .018 + p * .006 - p ** 8 * .03, p => -.016 - Math.sin(p * 2.4) * .022 + p ** 9 * .03, .0036, M.blade, { from: .06, grind: .3 }); k.plate([[-.075, .014], [.062, .015], [.062, -.013], [.02, -.011], [-.05, -.013], [-.085, -.03], [-.09, .002]], .025, M.rubber, { bevel: .007 }); for (const x of [-.045, .025]) k.put(new THREE.CylinderGeometry(.0045, .0045, .0256, 10), M.steel, [x, .001, 0], [Math.PI / 2, 0, 0]); },
    katana(k) {
      // One long bow, a ridge along it, and a point that rises to the back. The pale wave is where it was hardened.
      const from = .118, long = .82, bow = p => p * p * .062, tip = p => Math.max(0, (p - .935) / .065), back = p => .0165 - p * .0025 + bow(p), low = p => -.0165 + p * .003 + bow(p) + tip(p) ** 1.7 * .03;
      k.blade(long, back, low, .012, M.blade, { from, steps: 60, grind: .62 }); k.blade(long, p => Math.min(back(p) - .002, low(p) + .0085 + Math.sin(p * 74) * .0014 + Math.sin(p * 31) * .001), p => low(p) - .0002, .0094, M.edge, { from: from + .012, steps: 90, grind: .92 });
      k.box(.03, .037, .0155, [.13, 0, 0], M.brass); for (const x of [.1075, .1165]) k.put(new THREE.CylinderGeometry(.0235, .0235, .0024, 24), M.brass, [x, 0, 0], [0, 0, Math.PI / 2], new THREE.Vector3(1, 1, .72));
      k.put(new THREE.CylinderGeometry(.047, .047, .0068, 32), M.gun, [.112, 0, 0], [0, 0, Math.PI / 2], new THREE.Vector3(1, 1, .88)); k.ring(.0455, .0042, [.112, 0, 0], M.brass, [0, Math.PI / 2, 0]);
      // Ray skin with a dark band crossed over it, so that a row of pale diamonds is left.
      k.put(new THREE.CylinderGeometry(.0165, .0165, .27, 18), M.ray, [-.03, 0, 0], [0, 0, Math.PI / 2], new THREE.Vector3(1.12, 1, .84));
      for (let i = 0; i < 12; i += 1) for (const s of [-1, 1]) for (const z of [-1, 1]) k.box(.0085, .043, .003, [-.152 + i * .0222, 0, z * .0138], M.wrap, [0, 0, s * .52]); for (let i = 0; i < 12; i += 1) for (const y of [-1, 1]) k.box(.0165, .004, .022, [-.152 + i * .0222, y * .0178, 0], M.wrap);
      k.turned([[-.176, .002], [-.175, .017], [-.168, .0198], [-.156, .0192], [-.155, .012]], 0, M.brass); k.turned([[.095, .013], [.096, .0196], [.106, .0196], [.107, .013]], 0, M.brass); for (const z of [-1, 1]) k.box(.034, .008, .004, [-.03, .001, z * .0156], M.brass, [0, 0, .12]);
    },
    saw(k) { k.blade(.42, p => .03 - p * .012, p => -.042 + p * .02, .0024, M.bright, { from: .08, steps: 120, grind: .16, teeth: .0062 }); k.plate([[-.06, .05], [.04, .056], [.1, .03], [.1, -.03], [.05, -.045, .08, -.03], [-.02, -.075, .02, -.07], [-.062, -.07, -.05, -.078], [-.05, .0, -.03, -.02]], .024, M.wood, { bevel: .007, holes: [[[-.026, .028], [.028, .03], [.036, -.02, .04, .008], [-.018, -.044, .004, -.044], [-.018, -.01, -.006, -.02]]] }); for (const [x, y] of [[.082, .015], [.082, -.018], [.055, .034]]) k.put(new THREE.CylinderGeometry(.005, .005, .0252, 12), M.brass, [x, y, 0], [Math.PI / 2, 0, 0]); },
    axe(k) { k.plate([[-.22, .016], [.38, .013], [.42, .016], [.42, -.012], [.38, -.013], [.0, -.012, .2, -.022], [-.2, -.018], [-.24, -.036], [-.25, .0]], .026, M.wood, { bevel: .009 }); k.plate([[.355, .03], [.425, .03], [.43, -.02], [.44, -.06, .432, -.045], [.342, -.06], [.352, -.02, .35, -.045]], .036, M.red, { bevel: .01 }); const g = new THREE.CylinderGeometry(.5, .5, .1, 2); g.dispose(); k.plate([[.342, -.054], [.44, -.054], [.462, -.1, .447, -.082], [.39, -.108, .43, -.107], [.318, -.1, .35, -.107]], .02, M.steel, { bevel: .007 }); k.plate([[.321, -.09], [.459, -.09], [.478, -.122, .466, -.106], [.39, -.137, .44, -.136], [.302, -.122, .342, -.136]], .009, M.edge, { bevel: .0042 }); k.plate([[.36, .03], [.42, .03], [.418, .062], [.362, .062]], .03, M.steel, { bevel: .006 }); },
    chainsaw(k) {
      k.plate([[-.19, -.05], [-.2, .045], [-.15, .075], [.06, .08], [.09, .05], [.09, -.05], [.06, -.066], [-.17, -.066]], .12, M.orange, { bevel: .016 }); k.box(.17, .02, .126, [-.05, -.03, 0], M.black); for (let i = 0; i < 6; i += 1) k.box(.006, .05, .006, [-.12 + i * .013, .025, .061], M.black); k.put(new THREE.CylinderGeometry(.032, .032, .012, 22), M.black, [.0, .02, .06], [Math.PI / 2, 0, 0]);
      k.plate([[.08, .03], [.49, .022], [.52, .0, .52, .02], [.49, -.022, .52, -.02], [.08, -.03]], .006, M.bright, { bevel: .001 }); const n = 64; for (let i = 0; i < n; i += 1) { const p = i / n * 2, up = p < 1, q = up ? p : p - 1, x = up ? .08 + q * .42 : .5 - q * .42, y = (up ? 1 : -1) * (.032 - (x - .08) * .02); k.box(.0085, .009, .0085, [x, y, 0], i % 2 ? M.steel : M.gun, [0, 0, (up ? 1 : -1) * (i % 2 ? .35 : 0)]); } for (let i = 0; i < 7; i += 1) { const q = -1.3 + i * .43; k.box(.0085, .009, .0085, [.5 + Math.cos(q) * .024, Math.sin(q) * .024, 0], i % 2 ? M.steel : M.gun, [0, 0, q]); }
      k.plate([[-.16, .07], [-.15, .125], [-.02, .14], [.04, .12], [.05, .075], [.03, .075], [.022, .106], [-.024, .12], [-.132, .108], [-.14, .07]], .026, M.rubber, { bevel: .007 }); k.plate([[-.19, .03], [-.27, .04], [-.31, .01, -.31, .04], [-.29, -.055, -.31, -.05], [-.19, -.055], [-.19, -.035], [-.27, -.034], [-.284, .0, -.284, -.03], [-.262, .018, -.282, .018], [-.19, .01]], .03, M.black, { bevel: .007 }); k.plate([[.09, .06], [.1, .06], [.125, .14], [.115, .142]], .1, M.black);
    },
    hammer(k) { k.plate([[-.2, .014], [.12, .011], [.2, .01], [.2, -.01], [.12, -.011], [-.2, -.016]], .024, M.wood, { bevel: .009 }); k.plate([[.182, .035], [.23, .035], [.226, -.03], [.186, -.03]], .03, M.steel, { bevel: .006 }); k.put(new THREE.CylinderGeometry(.019, .021, .045, 20), M.bright, [.206, -.05, 0]); k.plate([[.19, .03], [.224, .03], [.222, .07, .23, .055], [.17, .115, .21, .1], [.196, .06, .19, .09]], .026, M.steel, { bevel: .005 }); },
    bat(k) { k.turned([[-.3, .001], [-.298, .024], [-.285, .024], [-.275, .0145], [-.05, .015], [.2, .026], [.4, .034], [.45, .033], [.472, .027], [.484, .015], [.487, .001]], 0, M.wood, 0, 26); k.turned([[-.27, .0152], [-.08, .0158]], 0, M.wrap); for (let i = 0; i < 20; i += 1) { const q = i * 2.4, x = .235 + i % 10 * .0225, out = .044 + (i % 3) * .004; k.put(new THREE.CylinderGeometry(.0008, .0036, .042, 7), M.bright, [x, Math.cos(q) * out, Math.sin(q) * out], [q, 0, (i % 5 - 2) * .1]); } for (const x of [.215, .45]) k.turned([[x, .02], [x + .001, x < .3 ? .029 : .0355], [x + .012, x < .3 ? .0297 : .0352], [x + .013, .02]], 0, M.steel, 0, 26); },
    syringe(k) { k.rod(.0125, -.055, .05, 0, M.glass, 0, .0125, 22); k.rod(.0105, -.02, .046, 0, M.red, 0, .0105, 20); k.turned([[.05, .0125], [.054, .006], [.064, .0045], [.068, .002]], 0, M.bright); k.rod(.0011, .066, .135, 0, M.bright, 0, .0007, 8); k.rod(.0035, -.105, -.022, 0, M.bright, 0, .0035, 10); k.turned([[-.028, .003], [-.027, .0115], [-.019, .0115], [-.018, .003]], 0, M.black); k.turned([[-.11, .002], [-.109, .0135], [-.104, .0135], [-.103, .003]], 0, M.bright); k.plate([[-.0555, .03], [-.05, .032], [-.05, -.032], [-.0555, -.03]], .012, M.bright); for (let i = 0; i < 8; i += 1) k.box(.0008, .004, .012, [-.044 + i * .011, .0115, 0], M.black); },
  };
  const models = new Map();
  // One model of each kind; ask for copies, they share their shapes.
  // These lie against a shoulder, and the shoulder is where the body begins: a shorter stock, not one through the back.
  const SHORT = new Set(["ak", "shotgun", "sniper"]), shorten = model => model.traverse(node => { const at = node.geometry?.attributes.position; if (!at) return; for (let i = 0; i < at.count; i += 1) if (at.getX(i) < -.07) at.setX(i, -.07 + (at.getX(i) + .07) * .58); });
  function weapon(kind) { if (!models.has(kind)) { const k = kit(); PLANS[kind](k); const model = k.done(); if (SHORT.has(kind)) shorten(model); models.set(kind, model); } return models.get(kind).clone(); }

  // A hand that holds something, seen from close by: palm, four curled fingers, thumb and a sleeve.
  function hand(skin = "#d9a27c", sleeve = "#c8102e", left = false) {
    const flesh = keep(new THREE.MeshStandardMaterial({ color: skin, roughness: .62 })), cloth = keep(new THREE.MeshStandardMaterial({ color: sleeve, roughness: .92 })), group = new THREE.Group(), s = left ? -1 : 1;
    const put = (r, l, x, y, z, a, b, c, material = flesh) => { const mesh = new THREE.Mesh(keep(new THREE.CapsuleGeometry(r, l, 5, 12)), material); mesh.position.set(x, y, z); mesh.rotation.set(a, b, c); group.add(mesh); return mesh; };
    put(.026, .045, -.022, -.035, s * .022, 0, 0, .3).scale.set(1, 1, .72);
    for (let i = 0; i < 4; i += 1) { const y = -.012 - i * .021, r = .0092 - i * .0006; put(r, .03, .012, y, s * .024, Math.PI / 2 - s * .2, 0, -1.25); put(r, .026, .034, y - .001, s * .004, Math.PI / 2, 0, 0); put(r * .95, .018, .018, y - .001, -s * .02, Math.PI / 2 + s * .3, 0, 1.2); }
    put(.0108, .034, -.004, .012, -s * .017, 0, 0, -1.15);
    put(.03, .2, -.1, -.13, s * .035, 0, 0, -.72).scale.set(1, 1, .85); put(.046, .24, -.21, -.235, s * .04, 0, 0, -.76, cloth);
    return group;
  }
  // Pictures of the models, for menus.
  function portraits(kinds, wide = 256, high = 128) {
    const small = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, .5, -.5, -5, 5), box = new THREE.Box3(), mid = new THREE.Vector3(), size = new THREE.Vector3(), target = new THREE.WebGLRenderTarget(wide, high, { samples: 4, colorSpace: THREE.SRGBColorSpace }), data = new Uint8Array(wide * high * 4), out = {};
    const lamp = new THREE.DirectionalLight("#fff", 2.4); lamp.position.set(1, 3, 4); small.add(lamp, new THREE.AmbientLight("#fff", 1.4)); camera.position.set(0, .25, 1); camera.lookAt(0, 0, 0);
    const color = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), tone = renderer.toneMapping, before = renderer.getRenderTarget(); renderer.setClearColor("#000", 0); renderer.toneMapping = THREE.NoToneMapping;
    for (const kind of kinds) {
      const model = weapon(kind); box.setFromObject(model).getCenter(mid); box.getSize(size); const s = Math.min(1.84 / size.x, .84 / (size.y || .1)); model.scale.setScalar(s); model.position.copy(mid).multiplyScalar(-s); small.add(model);
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(small, camera); renderer.readRenderTargetPixels(target, 0, 0, wide, high, data); small.remove(model);
      const canvas = Object.assign(document.createElement("canvas"), { width: wide, height: high }), c = canvas.getContext("2d"), image = c.createImageData(wide, high);
      for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) { const a = (y * wide + x) * 4, b = ((high - 1 - y) * wide + x) * 4; for (let n = 0; n < 3; n += 1) image.data[b + n] = 255 * Math.pow(data[a + n] / 255, 1 / 2.2); image.data[b + 3] = data[a + 3]; }
      c.putImageData(image, 0, 0); out[kind] = canvas;
    }
    renderer.setRenderTarget(before); renderer.setClearColor(color, alpha); renderer.toneMapping = tone; target.dispose();
    return out;
  }
  return { weapon, hand, portraits, envMap, materials: M, kinds: Object.keys(PLANS), free() { kept.splice(0).forEach(item => item.dispose()); models.clear(); } };
}
