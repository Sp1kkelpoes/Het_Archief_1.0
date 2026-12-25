// Blood that behaves like a liquid. In the air it is drops with weight; on the grass it is a thin
// layer on a grid over the whole pitch, worked out on the graphics card thirty times a second:
// it runs from thick to thin, the grass holds some of it back, it dries, and whatever slides
// through it drags it along. The same layer carries two other things that do not belong on grass:
// a thin yellow one, and a thick brown one that hardly runs. Costs nothing until the first drop falls.
const STEP = 1 / 30, SPLATS = 260, STROKES = 48;
const NOISE = `float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float grit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dice(i), dice(i + vec2(1., 0.)), f.x), mix(dice(i + vec2(0., 1.)), dice(i + 1.), f.x), f.y); }`;

// wide and deep: metres it covers. fine: squares a metre. level: how high the layer lies. ledges:
// other layers drops can land on first, each { x0, z0, x1, z1, y, splat }.
export function createBlood(renderer, THREE, scene, { small = false, calm = false, wide: WIDE = 114, deep: DEEP = 76, fine = small ? 8 : 16, level = .012, ledges = [], middle = [0, 0], links: LINKS = 15, link = .095, thick: fat2 = .021, tone = "#4d0206", bead = 1, glow = "#0d0001" } = {}) {
  const wide = WIDE * fine, high = DEEP * fine, texel = new THREE.Vector2(1 / wide, 1 / high), DROPS = calm ? 60 : small ? 240 : 2200;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), map = { value: null }, keep = { value: 1 };
  let now = null, next = null, awake = 0, rest = 0, shown = true;

  /* The layer on the grass: red is what is still wet, green what has soaked in, blue is thin, alpha thick ------------------------ */
  const pass = (fragment, more) => new THREE.ShaderMaterial({ uniforms: { map, keep, texel: { value: texel } }, depthTest: false, depthWrite: false, ...more, fragmentShader: `uniform sampler2D map; uniform float keep; uniform vec2 texel; varying vec2 at; varying vec2 q; varying vec4 a; varying vec4 b; ${NOISE} ${fragment}` });
  const runs = new THREE.Scene(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass(`
    float held(vec2 p) { return .035 + .2 * grit(p * .42) * grit(p * .11 + 7.); }
    void main() {
      vec2 p = at / texel; vec4 c = texture2D(map, at); float spare = max(c.r - held(p), 0.), run = 0.;
      for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.); run += max(texture2D(map, at + o * texel).r - held(p + o), 0.) - spare; }
      float wet = max(c.r + run * .17 - .0004, 0.);
      float thin = 0.; for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.); thin += max(texture2D(map, at + o * texel).b - held(p + o) * .6, 0.) - max(c.b - held(p) * .6, 0.); }
      gl_FragColor = vec4(wet, max(c.g * .99985, min(1., wet * 1.7)), max(c.b + thin * .2 - .00012, 0.), c.a * .99995) * keep;
    }`, { blending: THREE.NoBlending, vertexShader: "varying vec2 at; varying vec2 q; varying vec4 a; varying vec4 b; void main() { at = position.xy * .5 + .5; q = position.xy; a = b = vec4(0.); gl_Position = vec4(position.xy, 0., 1.); }" }));
  sheet.frustumCulled = false; runs.add(sheet);
  // Many small squares in one go. a: where and how big, b: direction and how much.
  function swarm(count, fragment, more) {
    const shape = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2), a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    shape.index = plane.index; shape.setAttribute("position", plane.attributes.position); shape.setAttribute("one", a); shape.setAttribute("two", b); shape.instanceCount = 0;
    const mesh = new THREE.Mesh(shape, pass(fragment, { ...more, vertexShader: `attribute vec4 one; attribute vec4 two; varying vec2 at; varying vec2 q; varying vec4 a; varying vec4 b;
      void main() { q = position.xy; a = one; b = two; vec2 d = length(two.xy) > .0001 ? normalize(two.xy) : vec2(1., 0.); vec2 p = one.xy + d * q.x * one.z + vec2(-d.y, d.x) * q.y * one.w; at = p / vec2(${WIDE.toFixed(3)}, ${DEEP.toFixed(3)}) + .5; gl_Position = vec4(at * 2. - 1., 0., 1.); }` }));
    mesh.frustumCulled = false; const world = new THREE.Scene(); world.add(mesh);
    let used = 0;
    return {
      put(...n) { if (used >= count) return; a.array.set(n.slice(0, 4), used * 4); b.array.set(n.slice(4), used * 4); used += 1; },
      flush() { if (!used) return; shape.instanceCount = used; a.needsUpdate = b.needsUpdate = true; renderer.render(world, camera); used = 0; },
      drop() { used = 0; }, free() { shape.dispose(); plane.dispose(); mesh.material.dispose(); }
    };
  }
  const splats = swarm(SPLATS, `void main() { float turn = atan(q.y, q.x), edge = .72 + .28 * grit(vec2(turn * 1.9 + b.w * 9., b.w * 31.)); float much = b.z * smoothstep(edge, edge * .25, length(q)); gl_FragColor = b.w < 1. ? vec4(much, 0., 0., 0.) : b.w < 2. ? vec4(0., 0., much, 0.) : b.w < 3. ? vec4(0., 0., 0., much) : vec4(0., 0., much * .5, much * .6); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  // A stroke takes what lies behind it along, in streaks, and leaves a film.
  const strokes = swarm(STROKES, `void main() {
      float hair = .3 + .7 * grit(vec2(q.y * 6. + b.w * 3., b.w)), f = smoothstep(1., .3, length(q)) * hair; vec4 here = texture2D(map, at), from = texture2D(map, at - b.xy * f / vec2(${WIDE.toFixed(3)}, ${DEEP.toFixed(3)}));
      gl_FragColor = vec4(mix(from.r, here.r, .22), max(from.g, here.g), mix(from.b, here.b, .3), min(1., f * b.z));
    }`, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, DEEP).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { map, texel: { value: texel } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    vertexShader: `varying vec2 at; varying vec3 spot; void main() { spot = (modelMatrix * vec4(position, 1.)).xyz; at = position.xz / vec2(${WIDE.toFixed(3)}, ${DEEP.toFixed(3)}) + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 texel; varying vec2 at; varying vec3 spot; ${NOISE}
      float thick(vec2 p) { vec4 c = texture2D(map, p); return min(c.r + c.b * .5 + c.a * 1.5, 1.8); }
      void main() {
        float near = 1. - smoothstep(4., 16., length(cameraPosition - spot)); vec2 edge = (vec2(grit(spot.xz * 19.), grit(spot.zx * 23. + 5.)) - .5) * .11 + (vec2(grit(spot.xz * 71.), grit(spot.zx * 83.)) - .5) * .03; vec4 c = texture2D(map, at + edge * near / vec2(${WIDE.toFixed(3)}, ${DEEP.toFixed(3)})); float blade = grit(spot.xz * vec2(46., 17.)), wet = smoothstep(.03, .15, c.r), old = smoothstep(.05, .6, c.g + (blade - .5) * .3), alpha = max(old * .74, wet * .97), pee = smoothstep(.04, .3, c.b), muck = smoothstep(.06, .3, c.a + (blade - .5) * .08); alpha = max(alpha, max(pee * .5, muck * .98));
        if (alpha < .01) discard;
        float x = thick(at + vec2(texel.x, 0.)) - thick(at - vec2(texel.x, 0.)), y = thick(at + vec2(0., texel.y)) - thick(at - vec2(0., texel.y));
        vec3 n = normalize(vec3(-x * 2.6 + (blade - .5) * .22, 1., -y * 2.6 + (grit(spot.zx * 31.) - .5) * .22)), v = normalize(cameraPosition - spot), l = normalize(vec3(-.4, .8, .46)), m = normalize(v + l);
        vec3 fresh = mix(vec3(.15, .002, .004), vec3(.045, .0, .001), smoothstep(.12, 1.1, c.r)), ink = mix(vec3(.085, .008, .005), fresh, wet) * (.55 + .6 * max(dot(n, l), 0.));
        float shine = pow(max(dot(n, m), 0.), 90.) * .8 + pow(max(dot(n, m), 0.), 9.) * .035;
        // Vomit is both at once: brown bits in something greenish.
        float bits = smoothstep(.5, .72, grit(spot.xz * 27.)); vec3 brown = mix(vec3(.052, .021, .006), vec3(.11, .052, .016), grit(spot.zx * 14.)), sour = mix(vec3(.21, .2, .04), vec3(.3, .13, .03), bits), dirt = mix(brown, sour, smoothstep(.12, .5, c.b / max(c.a, .02)) * step(.03, c.a)) * (.5 + .7 * max(dot(n, l), 0.));
        ink = mix(ink, vec3(.3, .24, .02) * (.6 + .5 * max(dot(n, l), 0.)), pee * (1. - wet) * (1. - old * .6)); ink = mix(ink, dirt, muck);
        gl_FragColor = vec4(ink + vec3(1., .88, .84) * shine * max(wet, max(pee * .8, muck * .5)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  ground.position.set(middle[0], level, middle[1]); ground.renderOrder = 1; ground.visible = false; ground.frustumCulled = false; scene.add(ground);

  function pour(from, to) { map.value = from.texture; renderer.setRenderTarget(to); renderer.render(runs, camera); }
  function wake() {
    awake = 50;
    if (now) return;
    [now, next] = [0, 1].map(() => new THREE.WebGLRenderTarget(wide, high, { type: THREE.HalfFloatType, depthBuffer: false }));
    keep.value = 0; pour(now, next); pour(next, now); keep.value = 1; renderer.setRenderTarget(null); ground.visible = shown;
  }
  function flow() {
    const auto = renderer.autoClear; renderer.autoClear = false;
    pour(now, next); strokes.flush(); splats.flush();
    renderer.setRenderTarget(null); renderer.autoClear = auto;
    [now, next] = [next, now]; map.value = now.texture;
  }

  /* Roughly where it is wet, for shoes and the ball: half a metre a square ------------------------------ */
  const dirty = new Uint8Array(Math.ceil(DEEP * 2) * Math.ceil(WIDE * 2)), rows = Math.ceil(DEEP * 2), cols = Math.ceil(WIDE * 2), rough = new Float32Array(rows * cols), cell = (x, z) => { const c = Math.floor((x + WIDE / 2) * 2), r = Math.floor((z + DEEP / 2) * 2); return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c; };
  const wetAt = (x, z) => rough[cell(x, z)] || 0;
  // What it is that lies there: 0 blood, 1 thin, 2 thick, 3 both.
  const kindAt = (x, z) => dirty[cell(x, z)] || 0;
  // size in metres; dx, dz and long: the way it was flying.
  function splat(x, z, size, much = .5, dx = 0, dz = 0, long = 1, kind = 0) {
    if (!shown || cell(x, z) < 0) return;
    wake(); splats.put(x, z, size * long, size, dx, dz, much, Math.random() * .999 + kind); const c = cell(x, z); if (rough[c] < much * size * size * long * 9 || kind) dirty[c] = kind; rough[c] += much * size * size * long * 9;
  }
  function smear(x, z, dx, dz, size, force = .9) {
    const d = Math.hypot(dx, dz);
    if (!shown || !now || d < .004 || d > 1.5) return;
    const from = wetAt(x - dx, z - dz) + wetAt(x, z);
    if (from < .02) return;
    awake = Math.max(awake, 12); strokes.put(x, z, size * 1.25, size, dx, dz, force, x * .7 + z);
    const to = cell(x + dx / d * size, z + dz / d * size); if (to >= 0) rough[to] = Math.max(rough[to], from * .32);
  }

  /* Drops ------------------------------------------------------------------------------------------- */
  const round = new THREE.IcosahedronGeometry(1, 1), gloss = new THREE.MeshPhongMaterial({ color: "#fff", specular: "#8a5a55", shininess: 60, emissive: glow });
  const mesh = new THREE.InstancedMesh(round, gloss, DROPS); mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh); const inks = [tone, "#e0c62a", "#4a2a0d", "#a9a83a"].map(value => new THREE.Color(value)); mesh.setColorAt(0, inks[0]);
  let drops = [];
  const up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), spot = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  function drop(x, y, z, vx, vy, vz, r = .03, kind = 0) { if (shown && drops.length < DROPS) drops.push([x, y, z, vx, vy, vz, r, kind]); }
  // A gush: along a direction, with threads and fine spray.
  function gush(x, y, z, count, force, dx = 0, dy = .5, dz = 0, loose = .7) {
    // More of them and finer than you would think: a few threads, and mostly mist.
    for (let i = 0; i < count * 1.5; i += 1) {
      const v = force * (.35 + Math.random() * .8), r = () => (Math.random() + Math.random() - 1) * loose * force;
      drop(x + r() * .02, y + r() * .02, z + r() * .02, dx * v + r(), dy * v + Math.abs(r()) * .7, dz * v + r(), Math.random() < .1 ? .018 + Math.random() * .014 : .004 + Math.random() ** 2 * .013);
    }
  }
  function update(seconds) {
    swing(seconds);
    if (drops.length) {
      const dt = Math.min(.05, seconds);
      drops = drops.filter(d => {
        d[4] -= 12.5 * dt; const slow = 1 - .5 * dt; d[3] *= slow; d[5] *= slow;
        d[0] += d[3] * dt; d[1] += d[4] * dt; d[2] += d[5] * dt;
        const ledge = ledges.find(l => d[1] <= l.y + .01 && d[1] - d[4] * dt >= l.y - .01 && d[0] > l.x0 && d[0] < l.x1 && d[2] > l.z0 && d[2] < l.z1);
        if (ledge) { const r = d[6], flat = Math.hypot(d[3], d[5]); ledge.splat(d[0], d[2], Math.max(1.1 / fine, r * (3 - d[4] * .4)), .14 + r * 8, d[3], d[5], 1 + Math.min(2.6, flat * .34)); return false; }
        if (d[1] > .02) return true;
        const flat = Math.hypot(d[3], d[5]), fall = -d[4], r = d[6];
        splat(d[0], d[2], Math.max(1.1 / fine, r * (3 + fall * .4)), .14 + r * 8, d[3], d[5], 1 + Math.min(2.6, flat * .34), d[7]);
        // A fat drop splashes up once more.
        if (r > .02 && fall > 3) for (let i = 0; i < 4; i += 1) { const q = Math.random() * 6.28; drops.length < DROPS && late.push([d[0], .04, d[2], d[3] * .3 + Math.cos(q) * 1.3, 1 + Math.random() * 1.6, d[5] * .3 + Math.sin(q) * 1.3, .005 + Math.random() * .005, d[7]]); }
        return false;
      });
      if (late.length) drops.push(...late.splice(0));
      drops.length = Math.min(drops.length, DROPS);
      drops.forEach((d, i) => { const v = Math.hypot(d[3], d[4], d[5]), long = 1 + Math.min(5, v * .42); way.set(d[3], d[4], d[5]).divideScalar(v || 1); turn.setFromUnitVectors(up, way); spot.set(d[0], d[1], d[2]); { const r = d[6] * bead; size.set(r / Math.sqrt(long), r * long, r / Math.sqrt(long)); } mesh.setMatrixAt(i, matrix.compose(spot, turn, size)); mesh.setColorAt(i, inks[d[7] || 0]); });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    mesh.count = drops.length;
    if (!now || awake <= 0) return;
    awake -= seconds; rest = Math.min(STEP * 2, rest + seconds);
    while (rest >= STEP) { rest -= STEP; flow(); }
    if ((fade += seconds) > 1) { fade = 0; for (let i = 0; i < rough.length; i += 1) if (rough[i]) rough[i] = rough[i] < .01 ? 0 : Math.min(3, rough[i]) * .955; }
  }
  const late = [];
  let fade = 0;

  /* Guts: ropes of points that hang together, drag over the grass and paint it ----------------------- */
  const ROPES = calm ? 0 : small ? 4 : 12, tube = new THREE.CapsuleGeometry(fat2, link * .9, 4, 9), slime = new THREE.MeshPhongMaterial({ color: "#8d3a3c", specular: LINKS > 15 ? "#5c4642" : "#c9a39a", shininess: 70, emissive: "#1a0304" });
  const rope = new THREE.InstancedMesh(tube, slime, Math.max(1, ROPES * LINKS)); rope.frustumCulled = false; rope.count = 0; scene.add(rope);
  let ropes = [];
  const hook = new THREE.Vector3();
  // hold(vector) gives the place in the body it hangs on to.
  function guts(x, y, z, vx, vz, hold = null) {
    if (!shown || !ROPES) return;
    if (ropes.length >= ROPES) ropes.shift();
    const points = Array.from({ length: LINKS }, (_, i) => { const q = i * (LINKS > 15 ? 1.1 : 1.9), px = x + Math.cos(q) * .07, pz = z + Math.sin(q) * .07, py = y + (i % 3) * .03, fast = i / LINKS; return [px, py, pz, px - (vx * fast + Math.sin(i * 9.1) * .9) / 60, py - (1.4 + fast * 2.2) / 60, pz - (vz * fast + Math.cos(i * 7.3) * .9) / 60]; });
    ropes.push({ points, hold, t: 0, mark: 0 });
  }
  function swing(seconds) {
    if (!ropes.length) { rope.count = 0; return; }
    let used = 0;
    ropes = ropes.filter(item => item.t < 24);
    for (const item of ropes) {
      const { points } = item, turns = Math.min(3, Math.max(1, Math.round(seconds * 60)));
      item.t += seconds;
      for (let k = 0; k < turns; k += 1) {
        for (const p of points) { const low = p[1] < fat2 * 2.1 || ledges.some(l => p[0] > l.x0 && p[0] < l.x1 && p[2] > l.z0 && p[2] < l.z1 && Math.abs(p[1] - l.y) < fat2 * 2.1), slow = low ? .8 : .992, vx = (p[0] - p[3]) * slow, vy = (p[1] - p[4]) * .992, vz = (p[2] - p[5]) * slow; p[3] = p[0]; p[4] = p[1]; p[5] = p[2]; p[0] += vx; p[1] += vy - 12 / 3600; p[2] += vz; }
        for (let n = 0; n < 6; n += 1) {
          if (item.hold) { item.hold(hook); if (Math.hypot(hook.x - points[0][0], hook.z - points[0][2]) > 4 || (LINKS > 15 && Math.hypot(hook.x - points[20][0], hook.y - points[20][1], hook.z - points[20][2]) > link * 17)) item.hold = null; else [points[0][0], points[0][1], points[0][2]] = [hook.x, hook.y, hook.z]; }
          for (let i = 1; i < LINKS; i += 1) { const a = points[i - 1], b = points[i], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz) || 1e-4, part = (d - link) / d * .5; a[0] += dx * part; a[1] += dy * part; a[2] += dz * part; b[0] -= dx * part; b[1] -= dy * part; b[2] -= dz * part; }
          for (const p of points) { const low = Math.max(fat2, ...ledges.map(l => (p[0] > l.x0 && p[0] < l.x1 && p[2] > l.z0 && p[2] < l.z1 && p[1] > l.y - .08 ? l.y + fat2 : 0))); if (p[1] < low) p[1] = low; }
        }
      }
      item.mark += seconds;
      if (item.mark > .1) { item.mark = 0; for (let i = 2; i < LINKS; i += 3) { const p = points[i], dx = (p[0] - p[3]) * 6, dz = (p[2] - p[5]) * 6; if (p[1] < .05 && (item.t < 6 || Math.hypot(dx, dz) > .02)) { splat(p[0], p[2], .07, item.t < 6 ? .16 : .05, dx, dz, 1.3); smear(p[0], p[2], dx, dz, .1); } } }
      for (let i = 0; i < LINKS - 1; i += 1) { const a = points[i], b = points[i + 1]; way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const d = way.length() || 1; turn.setFromUnitVectors(up, way.divideScalar(d)); spot.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); const fat = 1 + Math.sin(i * 2.3 * link / .095) * .2; size.set(fat, 1, fat); rope.setMatrixAt(used, matrix.compose(spot, turn, size)); used += 1; }
    }
    rope.count = used; rope.instanceMatrix.needsUpdate = true;
  }
  function clear() { drops = []; ropes = []; rope.count = 0; mesh.count = 0; splats.drop(); strokes.drop(); rough.fill(0); now?.dispose(); next?.dispose(); now = next = map.value = null; awake = 0; ground.visible = false; }
  return {
    map, wide: WIDE, deep: DEEP, kindAt, splat, smear, drop, gush, guts, wetAt, update, clear,
    show(yes) { if (yes === shown) return; shown = yes; if (!yes) clear(); },
    state: () => ({ drops: drops.length, ropes: ropes.length, awake, made: !!now }),
    free() { clear(); splats.free(); strokes.free(); round.dispose(); gloss.dispose(); tube.dispose(); slime.dispose(); sheet.geometry.dispose(); sheet.material.dispose(); }
  };
}
