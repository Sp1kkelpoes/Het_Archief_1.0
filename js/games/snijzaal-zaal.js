// The room: tiles, steel, one big lamp, and everything that flies through the air in it.
// Who lies there and what happens to them is up to snijzaal.js.
import { createArsenal } from "./wapens.js?v=editie-28";
import { createBlood } from "./voetbal-bloed.js?v=editie-28";
import { createFlesh } from "./snijzaal-vlees.js?v=editie-28";

export const HALF = 3.6, HIGH = 3.3, TABLE = { x: 0, z: -1.15, wide: 1.12, deep: .46, y: .88 };
export const BOXES = [[-TABLE.wide, TABLE.y - .07, TABLE.z - TABLE.deep, TABLE.wide, TABLE.y, TABLE.z + TABLE.deep], [-.16, 0, TABLE.z - .16, .16, TABLE.y - .07, TABLE.z + .16]];
export const AIR = { flame: 0, smoke: 1, water: 2, spark: 3, mist: 4, frost: 5, acid: 6 };

export function createRoom(THREE, canvas, source, { small = false, calm = false } = {}) {
  const kept = [], keep = item => { kept.push(item); return item; };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor("#050506");
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .03, 40), arsenal = createArsenal(THREE, renderer); scene.fog = new THREE.Fog("#0b0b0d", 7, 17); scene.add(camera);
  const flesh = createFlesh(THREE, source, { envMap: arsenal.envMap });

  /* Tiles ------------------------------------------------------------------------------------------ */
  const paper = (wide, high, draw) => { const c = Object.assign(document.createElement("canvas"), { width: wide, height: high }); draw(c.getContext("2d"), wide, high); const map = keep(new THREE.CanvasTexture(c)); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; return map; };
  let seed = 7; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // A square with n by n tiles: colour, height and shine from the same drawing.
  function tiles(n, tone, dirt) {
    const size = 1024, cell = size / n, look = Array.from({ length: n * n }, () => [chance(), chance(), chance()]);
    const draw = fill => (g => { fill(g); });
    const color = paper(size, size, draw(g => {
      g.fillStyle = dirt; g.fillRect(0, 0, size, size);
      look.forEach(([a, b], i) => { const x = (i % n) * cell, y = Math.floor(i / n) * cell, l = tone[2] + (a - .5) * 6; g.fillStyle = `hsl(${tone[0]} ${tone[1]}% ${b > .965 ? l - 9 : l}%)`; g.beginPath(); g.roundRect(x + 2.5, y + 2.5, cell - 5, cell - 5, 5); g.fill(); });
      for (let i = 0; i < 260; i += 1) { const x = chance() * size, y = chance() * size, r = 12 + chance() * 90, m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, `rgba(58,48,34,${.03 + chance() * .06})`); m.addColorStop(1, "rgba(58,48,34,0)"); g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.strokeStyle = "rgba(40,36,30,.35)"; for (let i = 0; i < 9; i += 1) { let x = chance() * size, y = chance() * size; g.lineWidth = .8 + chance(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k += 1) { x += (chance() - .5) * 60; y += (chance() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
    }));
    color.colorSpace = THREE.SRGBColorSpace;
    const bump = paper(size, size, draw(g => { g.fillStyle = "#1a1a1a"; g.fillRect(0, 0, size, size); look.forEach(([, , c], i) => { const x = (i % n) * cell, y = Math.floor(i / n) * cell, m = g.createLinearGradient(x, y, x + cell * (c - .5), y + cell); m.addColorStop(0, "#d8d8d8"); m.addColorStop(1, "#f4f4f4"); g.fillStyle = m; g.beginPath(); g.roundRect(x + 2, y + 2, cell - 4, cell - 4, 7); g.fill(); }); }));
    const shine = paper(size, size, draw(g => { g.fillStyle = "#e8e8e8"; g.fillRect(0, 0, size, size); look.forEach(([a], i) => { const v = 42 + a * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect((i % n) * cell + 3, Math.floor(i / n) * cell + 3, cell - 6, cell - 6); }); for (let i = 0; i < 500; i += 1) { g.fillStyle = `rgba(255,255,255,${chance() * .16})`; const r = chance() * 60; g.beginPath(); g.arc(chance() * size, chance() * size, r, 0, 7); g.fill(); } }));
    return { color, bump, shine };
  }
  const metal = more => keep(new THREE.MeshStandardMaterial({ metalness: 1, roughness: .32, color: "#aab0b6", envMap: arsenal.envMap, envMapIntensity: .9, ...more })), box = keep(new THREE.BoxGeometry(1, 1, 1));
  const place = (geometry, material, x, y, z, more = {}) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); if (more.size) mesh.scale.set(...more.size); if (more.turn) mesh.rotation.set(...more.turn); mesh.castShadow = more.cast ?? true; mesh.receiveShadow = true; (more.into || scene).add(mesh); return mesh; };
  const repeat = (map, x, y) => { const copy = keep(map.clone()); copy.repeat.set(x, y); copy.needsUpdate = true; return copy; };
  {
    const low = tiles(8, [185, 7, 70], "#4c4a45"), wall = tiles(8, [175, 6, 80], "#5a5852"), side = HALF * 2, by = side / 1.6;
    const ground = keep(new THREE.MeshStandardMaterial({ map: repeat(low.color, by, by), bumpMap: repeat(low.bump, by, by), bumpScale: 1.4, roughnessMap: repeat(low.shine, by, by), roughness: 1, envMap: arsenal.envMap, envMapIntensity: .34 }));
    place(keep(new THREE.PlaneGeometry(side, side)), ground, 0, 0, 0, { turn: [-Math.PI / 2, 0, 0], cast: false });
    const up = 2.1, tiled = keep(new THREE.MeshStandardMaterial({ map: repeat(wall.color, side / 1.2, up / 1.2), bumpMap: repeat(wall.bump, side / 1.2, up / 1.2), bumpScale: 1.2, roughnessMap: repeat(wall.shine, side / 1.2, up / 1.2), roughness: 1, envMap: arsenal.envMap, envMapIntensity: .3 })), black = keep(new THREE.MeshStandardMaterial({ color: "#16161a", roughness: .8 })), red = keep(new THREE.MeshStandardMaterial({ color: "#b3081c", roughness: .55 }));
    const lowWall = keep(new THREE.PlaneGeometry(side, up)), highWall = keep(new THREE.PlaneGeometry(side, HIGH - up)), line = keep(new THREE.PlaneGeometry(side, .07));
    for (let i = 0; i < 4; i += 1) { const g = new THREE.Group(); g.rotation.y = i * Math.PI / 2; place(lowWall, tiled, 0, up / 2, -HALF, { into: g, cast: false }); place(highWall, black, 0, (up + HIGH) / 2, -HALF, { into: g, cast: false }); place(line, red, 0, up, -HALF + .004, { into: g, cast: false }); scene.add(g); }
    place(keep(new THREE.PlaneGeometry(side, side)), black, 0, HIGH, 0, { turn: [Math.PI / 2, 0, 0], cast: false });
    // The name on the wall, cut at an angle.
    const sign = paper(2048, 512, g => { g.clearRect(0, 0, 2048, 512); g.save(); g.transform(1, -.05, -.16, 1, 90, 60); g.fillStyle = "#b3081c"; g.beginPath(); g.moveTo(0, 60); g.lineTo(1880, 0); g.lineTo(1840, 390); g.lineTo(40, 420); g.fill(); g.fillStyle = "#0b0b0d"; g.beginPath(); g.moveTo(40, 92); g.lineTo(1830, 40); g.lineTo(1800, 350); g.lineTo(80, 380); g.fill(); g.fillStyle = "#f4f1ea"; g.font = "900 330px Anton, 'Arial Narrow', Impact, sans-serif"; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText("SNIJZAAL", 935, 232, 1640); g.restore(); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 700; i += 1) { g.globalAlpha = chance() * .5; g.beginPath(); g.arc(chance() * 2048, chance() * 512, chance() * 5, 0, 7); g.fill(); } });
    sign.colorSpace = THREE.SRGBColorSpace; place(keep(new THREE.PlaneGeometry(4.1, 1.025)), keep(new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })), 0, 2.68, -HALF + .01, { cast: false });
    // Drain in the floor.
    place(keep(new THREE.CylinderGeometry(.13, .13, .012, 32)), metal({ roughness: .5, color: "#777c80" }), 0, .004, .5, { cast: false }); const slot = keep(new THREE.MeshBasicMaterial({ color: "#060606" })); for (let i = -3; i < 4; i += 1) place(box, slot, i * .032, .0105, .5, { size: [.012, .002, .2 * Math.sqrt(1 - (i / 4.2) ** 2)], cast: false });
    // Gutter, sink and shelves against the walls: shapes for the light to fall on.
    const steel = metal(), dull = metal({ roughness: .5, color: "#80868c" });
    place(box, steel, -HALF + .32, .86, -.9, { size: [.6, .04, 1.5] }); place(box, dull, -HALF + .32, .42, -.9, { size: [.56, .82, 1.44] }); place(keep(new THREE.TorusGeometry(.12, .014, 8, 20, Math.PI)), steel, -HALF + .26, 1.14, -.9); place(box, steel, HALF - .2, 1.35, -1, { size: [.36, .03, 1.7] }); place(box, steel, HALF - .2, 1.75, -1, { size: [.36, .03, 1.7] });
    const glass = keep(new THREE.MeshPhysicalMaterial({ color: "#7d1a10", roughness: .08, transmission: 0, transparent: true, opacity: .62, envMap: arsenal.envMap })), green = keep(new THREE.MeshPhysicalMaterial({ color: "#4c6b3a", roughness: .08, transparent: true, opacity: .6, envMap: arsenal.envMap })), jar = keep(new THREE.CylinderGeometry(.06, .06, .2, 20));
    for (let i = 0; i < 9; i += 1) { const h = .7 + chance() * .6; place(jar, i % 3 ? glass : green, HALF - .2, (i < 5 ? 1.365 : 1.765) + .1 * h, -1.7 + (i % 5) * .33 + chance() * .06, { size: [1, h, 1] }); }
    // Rails with hooks along the ceiling.
    place(box, dull, 0, HIGH - .12, .9, { size: [side, .05, .05] }); for (let i = -2; i < 3; i += 1) { if (!i) continue; place(keep(new THREE.CylinderGeometry(.006, .006, .5, 6)), dull, i * 1.1, HIGH - .38, .9); place(keep(new THREE.TorusGeometry(.055, .009, 8, 18, 4.2)), steel, i * 1.1, HIGH - .68, .9, { turn: [0, i, 1] }); }
  }
  /* The table ---------------------------------------------------------------------------------------- */
  const steel = metal({ roughness: .27, color: "#b9bfc4" });
  {
    const { x, y, z, wide, deep } = TABLE; place(box, steel, x, y - .035, z, { size: [wide * 2, .07, deep * 2] });
    for (const s of [-1, 1]) { place(box, steel, x, y + .012, z + s * (deep - .012), { size: [wide * 2, .03, .024] }); place(box, steel, x + s * (wide - .012), y + .012, z, { size: [.024, .03, deep * 2] }); }
    place(keep(new THREE.CylinderGeometry(.09, .13, y - .07, 24)), steel, x, (y - .07) / 2, z); place(keep(new THREE.CylinderGeometry(.42, .46, .05, 32)), steel, x, .025, z);
  }
  /* Light ------------------------------------------------------------------------------------------------ */
  const lamp = new THREE.SpotLight("#fff3df", 9.5, 9, .74, .55, .5); lamp.position.set(.25, 3.05, .35); lamp.target.position.set(0, .4, -.25); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(small ? 1024 : 2048); lamp.shadow.camera.near = .4; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .012; lamp.shadow.radius = 3; scene.add(lamp, lamp.target);
  const fillLight = new THREE.HemisphereLight("#d8e4ff", "#5a4640", .95), cold = new THREE.PointLight("#8fb7ff", 7, 9, 1.8), warm = new THREE.PointLight("#ff2438", 6, 7, 1.8); cold.position.set(-3, 2.3, 2.6); warm.position.set(3.1, 2.5, -2.6); scene.add(fillLight, cold, warm);
  {
    const head = new THREE.Group(); head.position.copy(lamp.position); head.lookAt(lamp.target.position); scene.add(head); const glow = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff4dc").multiplyScalar(5) }));
    place(keep(new THREE.CylinderGeometry(.34, .3, .07, 36)), metal({ color: "#d5d8db", roughness: .4, metalness: .6 }), 0, 0, -.07, { into: head, turn: [Math.PI / 2, 0, 0], cast: false }); for (let i = 0; i < 7; i += 1) { const a = i * Math.PI / 3, r = i === 6 ? 0 : .2; place(keep(new THREE.CircleGeometry(.075, 24)), glow, Math.cos(a) * r, Math.sin(a) * r, -.028, { into: head, cast: false }); }
    place(keep(new THREE.CylinderGeometry(.018, .018, .3, 10)), metal(), .25, 3.2, .35, { cast: false });
    // Dust in the beam.
    const long = 3.2, cone = new THREE.Mesh(keep(new THREE.ConeGeometry(long * .62, long, 40, 1, true).translate(0, -long / 2, 0)), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: "varying vec3 n; varying vec3 v; varying float h; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; h=-position.y/3.2; gl_Position=projectionMatrix*p; }", fragmentShader: "varying vec3 n; varying vec3 v; varying float h; void main(){ float f=pow(abs(dot(normalize(n),normalize(v))),2.2); gl_FragColor=vec4(vec3(1.,.93,.82)*f*.055*(1.-h)*smoothstep(.0,.12,h),1.); }" })));
    cone.position.copy(lamp.position); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), lamp.target.position.clone().sub(lamp.position).normalize()); scene.add(cone);
  }
  const flash = new THREE.PointLight("#ffb259", 0, 7, 1.6); scene.add(flash); const glowLight = new THREE.PointLight("#ff7a22", 0, 6, 1.7); scene.add(glowLight);

  /* Blood on the floor and on the table -------------------------------------------------------------------- */
  const tableBlood = createBlood(renderer, THREE, scene, { small, calm: true, wide: TABLE.wide * 2 - .06, deep: TABLE.deep * 2 - .06, fine: 110, level: TABLE.y + .0015, middle: [TABLE.x, TABLE.z] });
  const onTable = (x, z) => Math.abs(x - TABLE.x) < TABLE.wide - .03 && Math.abs(z - TABLE.z) < TABLE.deep - .03;
  const blood = createBlood(renderer, THREE, scene, { small, calm, wide: HALF * 2, deep: HALF * 2, fine: small ? 64 : 104, level: .0025, links: small ? 24 : 46, link: .036, thick: .0135, bead: .5, tone: "#64040a", glow: "#160002", ledges: [{ x0: -TABLE.wide + .03, x1: TABLE.wide - .03, z0: TABLE.z - TABLE.deep + .03, z1: TABLE.z + TABLE.deep - .03, y: TABLE.y, splat: (x, z, ...rest) => tableBlood.splat(x - TABLE.x, z - TABLE.z, ...rest) }] });

  /* Fire, smoke, water, sparks --------------------------------------------------------------------------------- */
  const MANY = small ? 420 : 1100, air = [], one = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4), two = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4), three = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4), shape = keep(new THREE.InstancedBufferGeometry()), quad = keep(new THREE.PlaneGeometry(2, 2));
  shape.index = quad.index; shape.setAttribute("position", quad.attributes.position); shape.setAttribute("one", one); shape.setAttribute("two", two); shape.setAttribute("three", three); shape.instanceCount = 0;
  const cloud = new THREE.Mesh(shape, keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: {}, vertexShader: `attribute vec4 one,two,three; varying vec2 q; varying vec4 t; void main(){ q=position.xy; t=vec4(two.xyz,three.w); vec4 c=viewMatrix*vec4(one.xyz,1.); vec3 way=(viewMatrix*vec4(three.xyz,0.)).xyz; float fast=length(way.xy); vec2 d=fast>.001?way.xy/fast:vec2(0.,1.); c.xy+=d*position.y*one.w*(1.+two.w*fast)+vec2(d.y,-d.x)*position.x*one.w; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `varying vec2 q; varying vec4 t; float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); } float g(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ int kind=int(t.x+.5); float age=t.y,s=t.z*31.,r=length(q),n=g(q*2.4+vec2(s,s-age*5.))*.6+g(q*5.+vec2(-s,s-age*8.))*.4; vec3 c=vec3(0.); float a=0.;
        if(kind==0){ float body=smoothstep(1.,.12,length(vec2(q.x*(1.25+.5*q.y),q.y))+(n-.5)*1.1); float heat=body*(1.-age); c=mix(vec3(.9,.11,.01),vec3(1.,.62,.16),smoothstep(.25,.75,heat))*heat*1.25+vec3(1.,.8,.4)*pow(heat,5.)*.7; a=heat*.5; }
        else if(kind==1){ a=smoothstep(1.,.1,r+(n-.5)*.9)*(1.-age)*smoothstep(0.,.12,age)*.3; c=vec3(.2,.19,.18)*a; }
        else if(kind==2){ a=smoothstep(1.,.55,r)*.5; float e=smoothstep(.9,.3,length(q-vec2(-.25,.3))); c=vec3(.6,.73,.8)*a*.7+vec3(1.)*pow(e,8.)*.6; }
        else if(kind==3){ a=0.; c=vec3(1.,.75,.35)*pow(max(0.,1.-r),2.)*(1.-age)*2.4; }
        else if(kind==4){ a=smoothstep(1.,.0,r+(n-.5)*.8)*(1.-age)*.5; c=vec3(.44,.02,.03)*a; }
        else if(kind==5){ a=smoothstep(1.,.0,r+(n-.5)*.7)*(1.-age)*.13; c=vec3(.86,.93,.98)*a; }
        else { a=smoothstep(1.,.5,r)*.75; c=vec3(.6,.82,.12)*a+vec3(.9,1.,.6)*pow(max(0.,1.-length(q-vec2(-.25,.3))*1.6),6.); }
        if(a+c.r+c.g<.004) discard; gl_FragColor=vec4(c,a);
      }` })));
  cloud.frustumCulled = false; cloud.renderOrder = 5; scene.add(cloud);
  // kind, place, speed, size, seconds it lasts, more: weight, swell, land(x, y, z).
  const breathe = (kind, x, y, z, vx, vy, vz, size, life, more = {}) => { if (air.length >= MANY) { if (kind === AIR.smoke) return; air.shift(); } air.push({ kind, x, y, z, vx, vy, vz, size, life, t: 0, seed: Math.random(), weight: 0, swell: 0, drag: 1, long: 0, ...more }); };
  function blow(dt) {
    let used = 0;
    for (let i = air.length - 1; i >= 0; i -= 1) {
      const a = air[i]; a.t += dt; const slow = Math.exp(-a.drag * dt); a.vx *= slow; a.vy = a.vy * slow - a.weight * dt; a.vz *= slow; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; a.size += a.swell * dt;
      const table = a.weight > 0 && onTable(a.x, a.z) && a.y < TABLE.y && a.y - a.vy * dt >= TABLE.y - .02;
      if (a.t > a.life || (a.weight > 0 && (a.y < .01 || table)) || a.stop?.(a)) { if (a.t <= a.life && a.land) a.land(a.x, table ? TABLE.y : 0, a.z); air.splice(i, 1); }
    }
    for (const a of air) { one.array.set([a.x, a.y, a.z, a.size], used * 4); two.array.set([a.kind, a.t / a.life, a.seed, a.long], used * 4); three.array.set([a.vx, a.vy, a.vz, 0], used * 4); used += 1; }
    shape.instanceCount = used; for (const list of [one, two, three]) { list.clearUpdateRanges(); list.addUpdateRange(0, used * 4); list.needsUpdate = true; }
  }
  const gush = {
    flame: (x, y, z, size = .08) => breathe(AIR.flame, x + (Math.random() - .5) * .04, y, z + (Math.random() - .5) * .04, (Math.random() - .5) * .25, .5 + Math.random() * .7, (Math.random() - .5) * .25, size * (.7 + Math.random() * .6), .35 + Math.random() * .35, { drag: .6, swell: -size * .6 }),
    smoke: (x, y, z, size = .1) => breathe(AIR.smoke, x, y, z, (Math.random() - .5) * .2, .35 + Math.random() * .4, (Math.random() - .5) * .2, size, 1.6 + Math.random() * 1.4, { drag: .5, swell: .16 }),
    sparks(x, y, z, dx, dy, dz, count = 12, force = 3) { for (let i = 0; i < count; i += 1) { const r = () => (Math.random() - .5) * 1.6, f = force * (.3 + Math.random()); breathe(AIR.spark, x, y, z, (dx + r()) * f, (dy + r()) * f, (dz + r()) * f, .004 + Math.random() * .005, .15 + Math.random() * .4, { weight: 9.8, drag: 1.4, long: 1.6 }); } }
  };
  // Lightning: a line that keeps choosing another way.
  const bolts = [], boltLook = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#b9d8ff").multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  function bolt(from, to, life = .1) { const points = Array.from({ length: 12 }, (_, i) => { const f = i / 11, r = Math.sin(f * Math.PI) * .09 * from.distanceTo(to); return new THREE.Vector3().lerpVectors(from, to, f).add(new THREE.Vector3((Math.random() - .5) * r, (Math.random() - .5) * r, (Math.random() - .5) * r)); }), mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, "catmullrom", 0), 22, .0032, 4), boltLook); mesh.renderOrder = 6; scene.add(mesh); bolts.push({ mesh, life }); }
  // Cases and splinters that bounce over the floor.
  const chips = [], chipShape = keep(new THREE.CylinderGeometry(.0055, .0055, .024, 10)), brass = keep(new THREE.MeshStandardMaterial({ color: "#d9a441", metalness: 1, roughness: .28, envMap: arsenal.envMap }));
  function shell(x, y, z, vx, vy, vz) { const mesh = new THREE.Mesh(chipShape, brass); mesh.castShadow = true; mesh.position.set(x, y, z); scene.add(mesh); chips.push({ mesh, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(Math.random() * 20, Math.random() * 20, 0), t: 0 }); if (chips.length > 60) scene.remove(chips.shift().mesh); }
  // Holes in the wall, the floor and the steel.
  const marks = new THREE.InstancedMesh(keep(new THREE.CircleGeometry(.016, 12)), keep(new THREE.MeshStandardMaterial({ color: "#0b0a0a", roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })), 90), helper = new THREE.Object3D(); let markAt = 0; marks.count = 0; marks.frustumCulled = false; scene.add(marks);
  // A ray against the room itself.
  function against(o, d) {
    let best = { far: Infinity };
    const plane = (axis, value, sign) => { if (d[axis] * sign >= 0) return; const far = (value - o[axis]) / d[axis]; if (far > 0 && far < best.far) { const spot = o.map((v, k) => v + d[k] * far); if (Math.abs(spot[0]) <= HALF + .01 && Math.abs(spot[2]) <= HALF + .01 && spot[1] >= -.01 && spot[1] <= HIGH + .01) best = { far, spot, way: [0, 1, 2].map(k => (k === axis ? sign : 0)), steel: false }; } };
    plane(1, 0, 1); plane(0, -HALF, 1); plane(0, HALF, -1); plane(2, -HALF, 1); plane(2, HALF, -1);
    for (const b of BOXES) { let t0 = 0, t1 = Infinity, way = null; for (let k = 0; k < 3; k += 1) { const i = 1 / (d[k] || 1e-9), a = (b[k] - o[k]) * i, c = (b[k + 3] - o[k]) * i, lo = Math.min(a, c); if (lo > t0) { t0 = lo; way = [0, 1, 2].map(m => (m === k ? -Math.sign(d[k]) : 0)); } t1 = Math.min(t1, Math.max(a, c)); } if (t0 < t1 && way && t0 < best.far) best = { far: t0, spot: o.map((v, k) => v + d[k] * t0), way, steel: true }; }
    return best.spot ? best : null;
  }
  function dent({ spot, way }, size = 1) { helper.position.set(...spot); helper.lookAt(spot[0] + way[0], spot[1] + way[1], spot[2] + way[2]); helper.scale.setScalar(size * (.8 + Math.random() * .5)); helper.updateMatrix(); marks.setMatrixAt(markAt % 90, helper.matrix); markAt += 1; marks.count = Math.min(90, markAt); marks.instanceMatrix.needsUpdate = true; }

  // Blood on the walls, with runs that grow longer.
  const STAINS = small ? 120 : 320, stainLook = new THREE.InstancedBufferAttribute(new Float32Array(STAINS * 3), 3), clock = { value: 0 }, stains = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { clock }, vertexShader: "attribute vec3 look; varying vec2 q; varying vec3 k; void main(){ q=position.xy; k=look; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }",
    fragmentShader: `uniform float clock; varying vec2 q; varying vec3 k; float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); } float g(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ vec2 p=vec2(q.x,q.y-.55)*2.4; float a=atan(p.y,p.x),r=length(p),edge=.55+.45*g(vec2(a*2.2+k.x*9.,k.x*31.)); float blob=smoothstep(edge,edge-.12,r); float col=floor((q.x+1.)*7.),lane=h(vec2(col,k.x*17.)),x=fract((q.x+1.)*7.)-.5; float down=.55-(clock-k.y)*.05*lane; float run=k.z*step(.62,lane)*step(abs(q.x),.3)*smoothstep(.2,.12,abs(x))*step(q.y,.55)*smoothstep(max(-.95,down)-.02,max(-.95,down)+.02,q.y); float f=max(blob,run); if(f<.02) discard; float light=.35+.65*smoothstep(-4.,1.,-abs(q.x)); vec3 c=mix(vec3(.17,.004,.007),vec3(.07,.0,.003),blob*.6)*light; gl_FragColor=vec4(c,f*.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })), STAINS); stains.geometry.setAttribute("look", stainLook); stains.count = 0; stains.frustumCulled = false; scene.add(stains); let stainAt = 0;
  function stain({ spot, way }, size) { if (Math.abs(way[1]) > .5) { blood.splat(spot[0], spot[2], size, .5); return; } const i = stainAt % STAINS; helper.position.set(spot[0] + way[0] * .003, spot[1] - size * .55, spot[2] + way[2] * .003); helper.lookAt(helper.position.x + way[0], helper.position.y, helper.position.z + way[2]); helper.scale.setScalar(size); helper.updateMatrix(); stains.setMatrixAt(i, helper.matrix); stainLook.setXYZ(i, Math.random(), clock.value, size > .05 ? 1 : 0); stainAt += 1; stains.count = Math.min(STAINS, stainAt); stains.instanceMatrix.needsUpdate = stainLook.needsUpdate = true; }

  /* Bodies ---------------------------------------------------------------------------------------------------------- */
  function dress(body, looks) {
    const skin = flesh.material(looks), geometry = new THREE.BufferGeometry(), put = (name, array, size, normal = false) => { const a = new THREE.BufferAttribute(array, size, normal); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
    const lists = { position: put("position", body.at, 3), normal: put("normal", body.out, 3), rest: put("rest", body.rest, 3), was: put("was", body.way, 3), paint: put("paint", body.paint, 4, true), mark: put("mark", body.mark, 4, true), part: put("part", body.part, 1), dark: put("dark", body.dark, 1, true) };
    geometry.setIndex(new THREE.BufferAttribute(body.index, 1)); geometry.index.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.Mesh(geometry, skin.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); let seen = -1;
    const send = (item, from, to) => { item.clearUpdateRanges(); item.addUpdateRange(from * item.itemSize, (to - from) * item.itemSize); item.needsUpdate = true; };
    return {
      mesh, skin,
      sync(painted) {
        send(lists.position, 0, body.corners); send(lists.normal, 0, body.corners); if (painted) { send(lists.paint, 0, body.corners); send(lists.mark, 0, body.corners); }
        if (seen !== body.changed) { seen = body.changed; for (const name of ["rest", "was", "part", "dark", "paint", "mark"]) send(lists[name], 0, body.corners); send(geometry.index, 0, body.sides * 3); geometry.setDrawRange(0, body.sides * 3); }
      },
      free() { scene.remove(mesh); geometry.dispose(); skin.free(); }
    };
  }

  /* Looking -------------------------------------------------------------------------------------------------------------- */
  const look = { x: 0, y: .95, z: 0, yaw: .32, pitch: .16, far: 3.5 }, eased = { ...look }, shake = { much: 0 }, ray = new THREE.Raycaster(), spot2 = new THREE.Vector2();
  function gaze(dt) {
    const f = 1 - Math.exp(-dt * 14); for (const k of Object.keys(look)) eased[k] += (look[k] - eased[k]) * f;
    const c = Math.cos(eased.pitch) * eased.far; camera.position.set(eased.x + Math.sin(eased.yaw) * c, Math.max(.12, Math.min(HIGH - .15, eased.y + Math.sin(eased.pitch) * eased.far)), eased.z + Math.cos(eased.yaw) * c); camera.lookAt(eased.x, eased.y, eased.z);
    shake.much *= Math.exp(-dt * 7); if (shake.much > .001 && !calm) { camera.rotation.z += (Math.random() - .5) * shake.much * .05; camera.rotation.x += (Math.random() - .5) * shake.much * .04; } camera.updateMatrixWorld();
  }
  let wide = 1, high = 1;
  function resize(sharp = 1.6) { const r = canvas.parentElement.getBoundingClientRect(); wide = Math.max(1, r.width); high = Math.max(1, r.height); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1 : sharp)); renderer.setSize(wide, high, false); camera.aspect = wide / high; camera.fov = wide < high ? 58 : 42; camera.updateProjectionMatrix(); }
  return {
    THREE, scene, camera, renderer, arsenal, blood, tableBlood, look, eased, lamp, flash, glowLight, breathe, gush, bolt, shell, dent, stain, against, dress, resize, onTable, air,
    shake(much) { shake.much = Math.min(2, shake.much + much); },
    beam(x, y) { ray.setFromCamera(spot2.set(x / wide * 2 - 1, 1 - y / high * 2), camera); return { o: ray.ray.origin.toArray(), d: ray.ray.direction.toArray() }; },
    screen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2 * wide, (1 - v.y) / 2 * high, v.z]; },
    drip(x, y, z, vx, vy, vz, r) { blood.drop(x, y, z, vx, vy, vz, r); },
    update(dt, still) {
      gaze(dt); if (!still) {
        clock.value += dt; blow(dt); blood.update(dt); tableBlood.update(dt);
        for (let i = bolts.length - 1; i >= 0; i -= 1) if ((bolts[i].life -= dt) < 0) { scene.remove(bolts[i].mesh); bolts[i].mesh.geometry.dispose(); bolts.splice(i, 1); }
        for (const c of chips) { if (c.t > 4) continue; c.t += dt; c.v.y -= 9.8 * dt; c.mesh.position.addScaledVector(c.v, dt); c.mesh.rotation.x += c.w.x * dt; c.mesh.rotation.z += c.w.y * dt; const p = c.mesh.position, low = onTable(p.x, p.z) && p.y > TABLE.y - .06 ? TABLE.y : 0; if (p.y < low + .006) { p.y = low + .006; c.v.y *= -.4; c.v.x *= .6; c.v.z *= .6; c.w.multiplyScalar(.5); if (Math.abs(c.v.y) < .25) { c.t = 9; c.mesh.rotation.z = Math.PI / 2; } } }
      }
      flash.intensity *= Math.exp(-dt * 26);
    },
    render() { renderer.render(scene, camera); },
    clean() { blood.clear(); tableBlood.clear(); air.length = 0; marks.count = markAt = stains.count = stainAt = 0; chips.splice(0).forEach(c => scene.remove(c.mesh)); },
    free() { blood.free(); tableBlood.free(); bolts.forEach(b => b.mesh.geometry.dispose()); arsenal.free(); flesh.free(); kept.forEach(item => item.dispose()); renderer.dispose(); }
  };
}
