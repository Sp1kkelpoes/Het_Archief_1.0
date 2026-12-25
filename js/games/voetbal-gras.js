// Real blades of grass, but only where you look from close by: one field of blades that walks along
// with the camera. A blade takes its colour from the pitch under it, so lines stay white, and is as
// red as the blood it stands in.
export function createGrass(THREE, scene, { map, wide, deep, wet, wetWide, wetDeep, calm = false }) {
  const COUNT = 42000, REACH = 11;
  const shape = new THREE.InstancedBufferGeometry(), spots = new Float32Array(COUNT * 4);
  shape.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.75, .5, 0, .75, .5, 0, 0, 1, 0], 3));
  shape.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  shape.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]);
  for (let i = 0; i < COUNT; i += 1) spots.set([(Math.random() * 2 - 1) * REACH, (Math.random() * 2 - 1) * REACH, Math.random() * 6.283, Math.random()], i * 4);
  shape.setAttribute("blade", new THREE.InstancedBufferAttribute(spots, 4)); shape.instanceCount = COUNT;
  const uniforms = { gMap: { value: map }, gWet: wet, gHas: { value: 0 }, gEye: { value: new THREE.Vector2() }, gTime: { value: 0 } };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute vec4 blade; uniform sampler2D gMap; uniform sampler2D gWet; uniform float gHas; uniform vec2 gEye; uniform float gTime; varying vec3 gInk;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `
      float all = ${(REACH * 2).toFixed(1)}; vec2 spot = blade.xy + floor((gEye - blade.xy) / all + .5) * all; float far = length(spot - gEye), grow = 1. - smoothstep(${(REACH * .45).toFixed(1)}, ${(REACH * .98).toFixed(1)}, far);
      vec4 pool = gHas > .5 ? texture2D(gWet, spot / vec2(${wetWide}., ${wetDeep}.) + .5) : vec4(0.); float red = clamp(smoothstep(.02, .3, pool.r) + pool.g * .8, 0., 1.);
      vec2 side = vec2(cos(blade.z), sin(blade.z)); float tall = (.022 + blade.w * .034) * grow * (1. - .45 * smoothstep(.1, 1., pool.r)), bend = position.y * position.y * (.012 + fract(blade.w * 7.) * .026 ${calm ? "" : "+ sin(gTime * 1.7 + spot.x * 1.3 + spot.y * .8) * .005"});
      vec3 transformed = vec3(spot.x + side.x * position.x * .0042 * (1. + far * .16) - side.y * bend, position.y * tall + (grow > .01 ? 0. : -1.), spot.y + side.y * position.x * .0042 * (1. + far * .16) + side.x * bend);
      vec3 turf = texture2D(gMap, vec2(spot.x / ${wide.toFixed(1)} + .5, .5 - spot.y / ${deep.toFixed(1)})).rgb;
      gInk = mix(turf * mix(.62, 1.32, position.y) * (.82 + fract(blade.w * 13.) * .36), vec3(.05, .001, .002) * (.5 + position.y), red);`);
    shader.fragmentShader = `varying vec3 gInk;\n${shader.fragmentShader}`.replace("#include <color_fragment>", "diffuseColor.rgb = gInk;").replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);");
  };
  const mesh = new THREE.Mesh(shape, material); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);
  return {
    mesh,
    draw(on, x, z, time) { mesh.visible = on; if (!on) return; uniforms.gEye.value.set(x, z); uniforms.gTime.value = time; uniforms.gHas.value = wet.value ? 1 : 0; }
  };
}
