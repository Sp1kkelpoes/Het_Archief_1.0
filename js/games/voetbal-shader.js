// The glass in front of the camera: draws the match into a picture first and then once more
// through a small shader. "none" costs nothing, because then there is no second picture.
const LOOKS = {
  // Drawn: light in a few clear steps with a soft edge, blue shade, warm lamps, and a line of ink
  // where one thing stands in front of another (that comes from the depth, so grass stays grass).
  cel: `float l = lum(uv), e = sqrt(max(l, 0.)), n = 6., b = e * n, f = floor(b), w = fwidth(b) * .8 + .06; e = (f + smoothstep(.5 - w, .5 + w, b - f)) / n;
    vec3 tone = c / max(l, .002); float lit = e * e; c = tone * lit; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.28);
    c *= mix(vec3(.72, .82, 1.22), vec3(1.07, 1.02, .94), smoothstep(.03, .42, l)); c += vec3(1., .93, .8) * smoothstep(.75, 1.5, l) * .1;
    float d = far_(uv), o = dot_ * clamp(9. / d, .6, 1.7); vec2 s = o / size; float a = far_(uv + vec2(s.x, 0.)) + far_(uv - vec2(s.x, 0.)) + far_(uv + vec2(0., s.y)) + far_(uv - vec2(0., s.y)) - 4. * d;
    float ink = smoothstep(.035, .09, max(-a, a * .32) / d) * smoothstep(90., 40., d); c = mix(c, vec3(.012, .008, .014), ink * .92); c *= 1. - .34 * pow(length(at) * 1.25, 3.);`,
  // Warmer light, darker corners, a glow around everything bright and a little grain.
  film: `vec3 bright = vec3(0.); float spin = dice(uv * size) * 6.2832; for (int i = 0; i < 20; i++) { float q = spin + float(i) * 2.4, r = sqrt(float(i) + .5) * 4.4 * dot_; bright += clamp(texture2D(map, uv + vec2(cos(q), sin(q)) * r / size).rgb - .8, 0., .7) * (1. - float(i) / 24.); }
    c += bright * .085; float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.16); c *= mix(vec3(.92, .98, 1.1), vec3(1.08, 1.01, .9), smoothstep(0., .7, l));
    c *= 1. - .55 * pow(length(at) * 1.25, 2.6); c += (dice(uv * size + time) - .5) * .035;`,
  // A comic: flat colours, ink around the edges, dots in the shade.
  strip: `float l = lum(uv), x = lum(uv + vec2(1.5, 0.) / size) - lum(uv - vec2(1.5, 0.) / size), y = lum(uv + vec2(0., 1.5) / size) - lum(uv - vec2(0., 1.5) / size), ink = smoothstep(.16, .34, length(vec2(x, y)) / (.25 + l));
    vec3 tone = c / max(l, .001); float steps = floor(sqrt(l) * 5. + .5) / 5.; c = tone * steps * steps; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.05);
    vec2 cell = mat2(.707, -.707, .707, .707) * uv * size / (4. * dot_); float dots = length(fract(cell) - .5); c *= mix(1., smoothstep(.18, .34, dots), (1. - smoothstep(.02, .16, l)) * .7);
    c = mix(c, vec3(.005), ink);`,
  // An old television game: big pixels, few colours, lines.
  retro: `vec2 grid = size / (4. * dot_), p = (floor(uv * grid) + .5) / grid; c = texture2D(map, p).rgb; c = sqrt(c); float d = mod(floor(p.x * grid.x) + floor(p.y * grid.y) * 2., 4.) / 4. - .375; c = floor(c * 7. + d + .5) / 7.; c = c * c * 1.08;
    c *= .9 + .1 * sin(uv.y * grid.y * 6.2832);`,
  // Floodlights in the dark: blue shade, hard light.
  night: `float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l) * vec3(.38, .56, 1.15), c, smoothstep(.12, .8, l)) * mix(.42, 1.3, smoothstep(.05, .75, l)); c *= 1. - .7 * pow(length(at) * 1.2, 2.2);`
};

export function createLens(renderer, THREE) {
  let kind = "none", target = null, material = null, wide = 1, high = 1;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; scene.add(quad);
  const uniforms = { map: { value: null }, size: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, dot_: { value: 1 }, deep: { value: null }, range: { value: new THREE.Vector2(.1, 500) } };
  function drop() { target?.depthTexture?.dispose(); target?.dispose(); material?.dispose(); target = material = null; }
  function make() {
    drop();
    if (!LOOKS[kind]) return;
    target = new THREE.WebGLRenderTarget(wide, high, { type: THREE.HalfFloatType, samples: 4 });
    uniforms.map.value = target.texture; uniforms.deep.value = null;
    if (kind === "cel") { target.depthTexture = new THREE.DepthTexture(wide, high); target.depthTexture.type = THREE.UnsignedIntType; uniforms.deep.value = target.depthTexture; }
    material = new THREE.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 at; void main() { at = position.xy * .5; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform float time, dot_; uniform sampler2D deep; uniform vec2 range; varying vec2 at;
        float far_(vec2 p) { float z = texture2D(deep, p).r * 2. - 1.; return 2. * range.x * range.y / (range.y + range.x - z * (range.y - range.x)); }
        float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float lum(vec2 p) { return dot(min(texture2D(map, p).rgb, 1.5), vec3(.3, .59, .11)); }
        void main() { vec2 uv = at + .5; vec3 c = texture2D(map, uv).rgb; ${LOOKS[kind]}
          gl_FragColor = vec4(max(c, 0.), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    quad.material = material;
  }
  return {
    // Grain that moves is left out for somebody who asked for less motion.
    choose(next, calm) { uniforms.time.still = calm; if (next === kind && (target || !LOOKS[kind])) return; kind = next; make(); },
    resize(w, h) { wide = Math.max(1, w); high = Math.max(1, h); uniforms.size.value.set(wide, high); uniforms.dot_.value = Math.max(1, renderer.getPixelRatio()); target?.setSize(wide, high); },
    render(world, eye, time) {
      if (!target) { eye.layers.enable(1); renderer.render(world, eye); return; }
      uniforms.time.value = uniforms.time.still ? 0 : time % 7;
      eye.layers.set(0); uniforms.range.value.set(eye.near, eye.far); renderer.setRenderTarget(target); renderer.render(world, eye); renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      // The names (layer 1) go on top of the glass, so that they stay readable.
      const { background } = world, { shadowMap } = renderer, shadows = shadowMap.autoUpdate, placed = world.matrixWorldAutoUpdate;
      world.background = null; world.matrixWorldAutoUpdate = false; renderer.autoClear = false; shadowMap.autoUpdate = false; eye.layers.set(1);
      renderer.clearDepth(); renderer.render(world, eye);
      world.background = background; world.matrixWorldAutoUpdate = placed; renderer.autoClear = true; shadowMap.autoUpdate = shadows; eye.layers.enable(0);
    },
    free() { drop(); quad.geometry.dispose(); }
  };
}
