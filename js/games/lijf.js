// The people on the pitch. One soft skin over bones, and no recorded animation at all: feet are
// put down on the grass and stay there, muscles pull eighteen points to where they should be, and
// a knock makes those muscles let go for a moment. Flesh hangs on springs of its own.
// The body itself (mens.bin) is made from the MakeHuman base model, which is free to use (CC0).
import { lookOf, paintPattern } from "./cosmetica.js?v=editie-28";

const SKIN = ["#e0ab84", "#bd8156", "#74472d", "#e9bd98", "#4d2e1e", "#9d6540"], HAIR = ["#1a1411", "#3b2416", "#6b4226", "#1a1411", "#0e0b0a", "#a87a3c"];
// Without a choice everybody still looks like somebody.
const IRIS = ["#6d4727", "#5f7f9c", "#3b2415", "#6b7a4a", "#4a2f1c", "#7f97a8"], STYLES = ["kort", "fade", "krul", "kort", "fade", "lang", "kaal"], SIZE = 1.2;
// The points that are pulled along. 4-9 arms, 10-17 legs; even is left (z below 0), odd is right.
// The dances that go on the beat of a song (js/kist/dans.js), next to the eight of the football pitch.
export const DANCE = { step: 9, roof: 10, kick: 11, wave: 12, spin: 13, fit: 14, heart: 15, gore: 16, knife: 17, tickle: 18, pain: 19 };
const PELVIS = 0, SPINE = 1, THROAT = 2, FACE = 3, SHOULDER = 4, ELBOW = 6, WRIST = 8, HIP = 10, KNEE = 12, ANKLE = 14, TOE = 16, POINTS = 18;
const BONES = ["pelvis", "chest", "head", "armL", "armR", "foreL", "foreR", "fistL", "fistR", "thighL", "thighR", "shinL", "shinR", "footL", "footR"], N = Object.fromEntries(BONES.map((name, i) => [name, i]));
const clamp = (v, low = 0, high = 1) => (v < low ? low : v > high ? high : v), mix = (a, b, t) => a + (b - a) * t, smooth = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
const SOLE = .084, TOES = .2, INSTEP = .06;

/* The body, from a file -------------------------------------------------------------------------------- */
let human = null;
// Once, before the first createBodies.
export function loadBodies() {
  human ||= fetch(new URL("./mens.bin?v=editie-28", import.meta.url)).then(answer => { if (!answer.ok) throw new Error(`mens.bin ${answer.status}`); return answer.arrayBuffer(); }).then(unpack).catch(error => { human = null; throw error; });
  return human;
}
function unpack(buffer) {
  const long = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long))), from = 4 + long, take = (Kind, [at, count]) => new Kind(buffer, from + at, count), metres = part => Float32Array.from(take(Int16Array, part), v => v / 25000);
  const lods = head.lods.map(lod => {
    const at = metres(lod.at), count = at.length / 3, fist = new Float32Array(count * 3), spots = take(Uint16Array, lod.fistOf), bent = metres(lod.fist); spots.forEach((n, i) => fist.set(bent.subarray(i * 3, i * 3 + 3), n * 3));
    const moved = take(Uint16Array, lod.faceOf);
    // Everybody the same body, with his own head on it.
    const faces = lod.faces.map(part => { const own = at.slice(), d = metres(part); moved.forEach((n, i) => { for (let k = 0; k < 3; k += 1) own[n * 3 + k] += d[i * 3 + k]; }); return own; });
    // Four bytes hardly ever add up to one, and a body is very precise about that.
    const weights = Float32Array.from(take(Uint8Array, lod.weights)); for (let i = 0; i < weights.length; i += 4) { const all = weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3] || 1; for (let k = 0; k < 4; k += 1) weights[i + k] /= all; }
    return { at, faces, fist, way: Float32Array.from(take(Int8Array, lod.way), v => v / 127), part: Float32Array.from(take(Uint8Array, lod.part)), dark: Float32Array.from(take(Uint8Array, lod.dark), v => v / 255), arm: metres(lod.arm), bones: Uint16Array.from(take(Uint8Array, lod.bones)), weights, index: take(Uint16Array, lod.index) };
  });
  return { ...head, lods };
}

/* The paint: which cloth where, and mud, sweat and blood on top -------------------------------------------- */
const NOISE = `
float hash3(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float clouds(vec3 p){return noise3(p)*.55+noise3(p*2.3+7.)*.3+noise3(p*5.1+3.)*.15;}`;
const HURT = 8, HEM = { sleeve: .165 };
const SKIN_PAINT = `
  if(vPart>.5&&vPart<1.5) if(uBare.x>.5) discard;
  vec3 r=vRest; vec3 q=vec3(r.x,r.y,abs(r.z)); float u=vArm; bool onArm=u>.0; float wide1=clamp(r.z/.235,-1.,1.)*1.5708; float round1=r.x>.028?wide1:3.14159-wide1; vec2 slip=vec2(.94,1.61);
  // Clothes off: skin everywhere, down to the pants with hearts. Those stay on.
  float nude=step(.5,uMash.w)*step(2.5,vPart)*step(vPart,3.5)+step(1.5,uMash.w)*step(3.5,vPart)*step(vPart,5.5); bool pants=uMash.w>1.5&&vPart>2.5&&vPart<4.5&&u<=0.&&r.y>-.175+q.z*.3&&r.y<.062;
  // Hems hang loose from the body. Without the clothes there is an arm and a leg under there already.
  if(nude>.5&&((vPart<3.5&&(u>.127||(!onArm&&r.y<.018)))||(vPart>3.5&&vPart<4.5&&r.y<-.212))) discard;
  vec3 ink=uSkin; float gloss=.56; float bump=0.; float cloth=0.; float hairy=0.; float flesh=0.; float grain=noise3(r*420.);
  if(vPart<2.5||(nude>.5&&!pants)){
    flesh=1.; ink=uSkin*mix(.74,1.1,smoothstep(.12,.72,vDark));
    if(uBare.y>.5&&r.y<-.2&&abs(r.z)<.32&&vPart<.5){ ink=uShorts; cloth=1.; flesh=0.; }
    else if(nude>.5){ ink=uSkin*(.86+.2*clouds(r*9.)); }
    else if(vPart>1.5){ ink=mix(ink,uGlove*(.8+.4*vDark),uWear.x); flesh=1.-uWear.x; gloss=mix(.55,.8,uWear.x); bump=uWear.x*noise3(r*160.)*.0009; }
    else if(vPart>.5){ PAINT_FACE }
    else if(onArm){ ink=mix(ink,uUnder,uWear.w); cloth=uWear.w*.4; flesh=1.-uWear.w; if(uWear.z>.5&&uWear.z<1.5&&u>.46&&u<.51){ ink=uBandA; cloth=1.; flesh=0.; } }

    // A black hood with a slit for the eyes.
    if(uMore.x>.5&&vPart>.5&&vPart<1.5&&!(r.y>.676&&r.y<.712&&r.x>.03)){ ink=vec3(.022,.022,.026)*(.7+.6*noise3(r*320.)); cloth=1.; flesh=0.; gloss=.92; bump=noise3(r*vec3(160.,420.,160.))*.0012; }
  }
  else if(pants){ cloth=1.; vec2 at=vec2(round1/6.28318*18.,r.y/.052); at.x+=step(1.,mod(at.y,2.))*.5; vec2 h=(fract(at)-.5)*3.1; h.y+=.12; float k=h.x*h.x+h.y*h.y-1.; ink=k*k*k-h.x*h.x*h.y*h.y*h.y<0.?vec3(.72,.012,.03):vec3(.86,.84,.8); if(r.y>.042||r.y<-.162+q.z*.3) ink=vec3(.72,.012,.03); }
  else if(vPart<3.5){
    cloth=1.; float raglan=q.z-(.07+max(0.,.54-r.y)*.62);
    if(onArm||raglan>0.){ ink=uSleeve; if(u>${(HEM.sleeve - .013).toFixed(3)}||(raglan<.007&&r.y>.33&&u<.05)) ink=uTrim; if(uWear.z>1.5&&r.z<0.&&u>.075&&u<.135) ink=(u>.098&&u<.112)?uBandB:uBandA; }
    else { ink=textureGrad(uShirt,vec2(fract(round1/6.28318+.5),(r.y+.1)/.62),dFdx(r.zy)*slip,dFdy(r.zy)*slip).rgb; if(r.x<.02&&abs(r.z)<.12&&r.y>.16&&r.y<.4){ vec4 n=texture2D(uInk,vec2(.5+r.z/.24,(r.y-.16)/.24)); ink=mix(ink,n.rgb,n.a); } }
    if(r.y-(.55-.62*r.x+.9*max(0.,q.z-.03))>0.&&q.z<.13) ink=uTrim;
  }
  else if(vPart<4.5){ cloth=1.; ink=r.y>.022?uTrim:uShorts; float side=atan(q.z-.11,r.x-.03); if(q.z>.11&&abs(side-1.5708)<.12) ink=uTrim; if(r.y<-.257) ink=uTrim; }
  else if(vPart<5.5){ cloth=.7; ink=uBare.y>.5?uShorts:uSocks; if(uBare.y<.5&&r.y>-.56&&r.y<-.535) ink=uTrim; bump=abs(sin(atan(q.z-.17,r.x)*26.))*.0007; }
  else if(vPart<6.5){ ink=r.y<-.947?uBootB:uBootA; float lace=abs(q.z-.185); if(r.x>.05&&r.x<.14&&lace<.024&&r.y>-.925) ink=mix(uBootA,uBootB,step(.5,fract(r.x*56.))); if(q.z>.2&&r.x>.02&&r.x<.11&&fract(r.x*24.+r.y*9.)<.4&&r.y>-.94) ink=uBootB; gloss=.36; }
  else { if(r.y<.693||fract(abs(r.z)*1700.+r.y*160.)>.36) discard; ink=vec3(.012,.008,.006); gloss=.8; }
  if(cloth>.5&&vPart<4.5){ float fold=clouds(vec3(r.x*13.,r.y*7.,r.z*13.)); bump+=fold*.011+noise3(r*700.)*.00035; ink*=.84+fold*.28; gloss=.86; }
  // Skin is never one colour: red over the joints, yellow over the bones, freckles and fine hair on arms and legs.
  if(flesh>0.){ float t=clouds(r*19.+3.); ink*=mix(vec3(1.),mix(vec3(1.06,.9,.86),vec3(.97,1.02,.97),smoothstep(.35,.65,t)),flesh*.7); ink*=1.-.22*flesh*smoothstep(.86,.92,noise3(r*150.));
    if(vPart<.5){ float strand=1.-smoothstep(0.,.05,abs(noise3(vec3(r.x*260.,(r.y+q.z)*52.,r.z*260.))-.5)); ink*=1.-strand*.18*flesh; }
    if(vPart>1.5) ink*=mix(vec3(1.),vec3(1.06,.84,.8),smoothstep(.55,.66,u)*.5);
    bump+=flesh*(noise3(r*900.)*.00016+noise3(r*vec3(210.,90.,210.))*.00022); gloss-=flesh*.08*noise3(r*90.); }
  // Sweat first: dark patches in the cloth, a shine on the skin.
  float wetspot=clouds(r*11.+2.); float damp=0.;
  if(cloth>.5){ damp=uDirt.z*smoothstep(.35,.75,wetspot+.35*exp(-pow((r.y-.3)*5.,2.))-.2*step(r.y,-.1)); ink*=1.-damp*.36; gloss=mix(gloss,.6,damp); } else if(vPart<2.5) gloss=mix(gloss,.26,uDirt.z*.85*flesh);
  // Mud and grass: from the boots up, and on knees, elbows and behind.
  float low=smoothstep(.45,-1.,r.y)*.62+.42*exp(-pow((r.y+.44)*9.,2.))+.25*exp(-pow((r.y+.05)*9.,2.))*step(r.x,0.)+.22*exp(-pow((u-.27)*14.,2.))*float(onArm);
  float dirt=smoothstep(.0,.16,uDirt.x*(low+.42)+clouds(r*8.5+11.)*.95-1.02); float green=smoothstep(.5,.62,noise3(r*5.+31.));
  vec3 mud=mix(vec3(.105,.062,.03),vec3(.07,.12,.03),green*.75)*(.65+.7*noise3(r*90.)); ink=mix(ink,mud,dirt*.93); gloss=mix(gloss,.42+.4*noise3(r*60.),dirt); bump+=dirt*(.0016+noise3(r*150.)*.0022);
  // Blood: a spray over all of him, and what runs down from every wound.
  float red=smoothstep(0.,.1,uDirt.y*.72+clouds(r*17.+5.)-1.03)+(1.-smoothstep(0.,.02,abs(noise3(vec3(r.x*30.,r.y*4.,r.z*30.))-.5)))*smoothstep(.75,1.4,uDirt.y+clouds(r*6.)*.5)*.8; float pit=0.;
  for(int i=0;i<${HURT};i++){ vec4 h=uHurt[i]; if(h.w<=0.) continue; vec3 d=r-h.xyz; float drip=noise3(vec3(d.x*42.+float(i)*9.,2.,d.z*42.)); vec3 e=d; if(d.y<0.) e.y*=mix(.75,.16,drip); float l=length(e); red=max(red,smoothstep(1.,.72,l/h.w+(noise3(r*55.)-.5)*.42)); pit=max(pit,smoothstep(.017,.009,length(d))); }
  // Beaten to a pulp: raw all over, and the head first.
  red=max(red,smoothstep(.0,.22,uMash.x*1.35+clouds(r*8.)-.98)); if(vPart>.5&&vPart<1.5) red=max(red,smoothstep(0.,.25,uMash.y*1.5+clouds(r*13.)-.95));
  red=clamp(red,0.,1.)*uDirt.w; pit*=uDirt.w;
  vec3 blood=mix(vec3(.2,.005,.006),vec3(.06,.002,.002),clamp(red*.75+noise3(r*24.)*.5-.25,0.,1.)); ink=mix(ink,blood,red*.96); gloss=mix(gloss,mix(.4,.13,red),red); bump+=red*(.0012+.0008*noise3(r*110.)); ink=mix(ink,vec3(.03,.0,.0),pit); bump-=pit*.006;
  if(uMash.z>0.&&vPart>.5&&vPart<1.5&&r.x>.06){ float f=smoothstep(.02,.0,length(vec2(r.z*.8,(r.y-.612)*(r.y<.612?.55:1.4)))-.019*uMash.z*(.6+.8*noise3(r*90.))); f=max(f,smoothstep(.012,.0,abs(r.z+.012*sin(r.y*60.))-.016*uMash.z*noise3(vec3(r.z*140.,r.y*24.,2.)))*step(r.y,.6)*step(.6-.055*uMash.z,r.y)*step(1.2,uMash.z)); ink=mix(ink,vec3(.93,.94,.9)*(.7+.4*noise3(r*300.)),f); gloss=mix(gloss,.22,f); }
  // Whole part: how brown he is. What is behind the point: how wet his trousers are.
  if(uMore.w>0.){ float brown=floor(uMore.w)/10.,damp=fract(uMore.w),low=smoothstep(.0,-.12,r.y)*smoothstep(-.7,-.2,r.y); float leak=smoothstep(.35,.62,clouds(vec3(r.x*9.,r.y*2.2,r.z*13.))+damp*.55-.12-abs(q.z-.1)*.8)*low*step(.02,damp); ink=mix(ink,ink*vec3(.62,.52,.2)+vec3(.05,.035,0.),leak*.8); gloss=mix(gloss,.3,leak*.7);
    float spot=smoothstep(.62-brown*.45,.7-brown*.45,clouds(r*11.+3.)+smoothstep(.03,-.09,r.x)*exp(-pow((r.y+.1)/.12,2.))*.5)*step(.05,brown); ink=mix(ink,vec3(.075,.034,.01)*(.6+.8*noise3(r*90.)),spot*.96); gloss=mix(gloss,.35,spot); }
  ink=mix(ink,vec3(.012,.01,.009)*(.5+noise3(r*60.)),clamp(uMore.y*1.5+clouds(r*7.)-.95,0.,1.)*.95);
  diffuseColor.rgb=ink; float alive=flesh*(1.-red)*(1.-dirt)*(1.-hairy);`;
// On the head: the painted face, and stubble where the hair grows.
const FACE_PAINT = `vec3 face=texture2D(uFace,vec2(r.z/.18+.5,(r.y-.56)/.24)).rgb; ink=mix(ink,min(ink*face*4.63,vec3(1.)),smoothstep(.05,.1,r.x));
  float line=scalp(r)+(noise3(r*170.)-.5)*.012; hairy=(1.-smoothstep(-.006,.006,line))*uWear.y; ink=mix(ink,uHair*.8,hairy); gloss=mix(.5,.72,hairy); bump=hairy*noise3(r*vec3(500.,240.,500.))*.001;`;
// Below zero: hair grows here. Over the forehead, along the temple, round the ear and down to the neck.
const SCALP = `float scalp(vec3 p){ float z=abs(p.z); return max(max((p.x-.05)*.86-(p.y-.735)*.62-.079+z*z*1.4,.625-p.y+max(p.x-.03,0.)*1.7),(z>.06&&p.y<.708&&p.x>.022&&p.x<.082)?.02:-1.); }`;
const scalp = (x, y, side) => { const z = Math.abs(side); return Math.max((x - .05) * .86 - (y - .735) * .62 - .079 + z * z * 1.4, .625 - y + Math.max(x - .03, 0) * 1.7, z > .06 && y < .708 && x > .022 && x < .082 ? .02 : -1); };
// Loose locks: count, length, how far they stand up, how wide, which way they lie, and how thick the hair is under them.
const lumps = (x, y, z, f) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.1 + z * f * .4) * Math.sin(z * f + 2.1 - x * f * .3), CROWN = [.03, .8];
const LOCKS = {
  fade: [5200, .011, .5, .0011, (x, y, z) => [.5, .2, z * 2], (x, y) => .0015 + .005 * smooth(.735, .77, y)], kort: [8000, .026, .16, .0012, (x, y, z) => [1, -.25, z * 7], (x, y) => .003 + .006 * smooth(.7, .78, y)], band: [6000, .034, .24, .0014, (x, y, z) => [-1, -.3, z * 6], () => .006],
  kuif: [9000, .056, .36, .0013, (x, y, z) => [-1, x > .09 ? .75 : -.15, z * 2.5], (x, y) => .0025 + .02 * smooth(.735, .79, y) * smooth(-.04, .1, x)], krul: [6500, .034, .62, .0019, (x, y, z, r) => [r() - .5, r() - .5, r() - .5], (x, y, z) => .016 + lumps(x, y, z, 105) * .008], lang: [7000, .15, .07, .0019, (x, y, z) => [-.35, -1, z * 3], () => .007],
  knot: [6000, .05, .04, .0013, (x, y) => [-1, (.76 - y) * 4, 0], () => .003], hanenkam: [3600, .085, 1.5, .0018, () => [-.35, .4, 0], (x, y, z) => .0015 + .03 * smooth(.02, .01, Math.abs(z))], vlechten: [0, 0, 0, 0, null, (x, y, z) => .003 + Math.abs(Math.sin(z * 95)) * .006]
};

export function createBodies(THREE, data, { fine = 1 } = {}) {
  const { joints, eyes: EYES, lods } = data, FLESH = data.flesh.map(([x, y, z, wide, soft, bone]) => [x, y, z, wide, soft, BONES[bone]]), sided = ([x, y, z], s) => [x, y, z * s], both = name => [-1, 1].map(s => sided(joints[name], s)), away = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const NECK = [joints.neck[0], joints.neck[1] - .02, 0], FACE_AT = [NECK[0] + .03, .7, 0], REST = [[0, 0, 0], [-.004, .24, 0], NECK, FACE_AT, ...["shoulder", "elbow", "wrist", "hip", "knee", "ankle", "toe"].flatMap(both)];
  const ARM = { upper: away(joints.shoulder, joints.elbow), lower: away(joints.elbow, joints.wrist) }, THIGH = away(joints.hip, joints.knee), SHIN = away(joints.knee, joints.ankle);
  const kept = [], keep = thing => { kept.push(thing); return thing; }, shapes = new Map(), prints = new Map(), once = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
  function picture(w, h, draw, linear) { const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); draw(canvas.getContext("2d"), w, h); const map = keep(new THREE.CanvasTexture(canvas)); if (!linear) map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map; }
  // One shadow material for everything with bones. Sharing it with the rest makes three.js look up its program for every body, every frame.
  const boneDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const geometry = (lod, face) => once(shapes, `body${lod},${face}`, () => {
    const mesh = lods[lod], g = keep(new THREE.BufferGeometry()), at = mesh.faces[face];
    for (const [name, list, size] of [["position", at, 3], ["rest", mesh.at, 3], ["normal", mesh.way, 3], ["fist", mesh.fist, 3], ["part", mesh.part, 1], ["dark", mesh.dark, 1], ["arm", mesh.arm, 1], ["skinIndex", mesh.bones, 4], ["skinWeight", mesh.weights, 4]]) g.setAttribute(name, new THREE.BufferAttribute(list, size));
    g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
    // The head of somebody else bends the light differently too.
    const n = g.attributes.normal = new THREE.BufferAttribute(mesh.way.slice(), 3), own = new Float32Array(at.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < mesh.index.length; i += 3) { const k = [0, 1, 2].map(j => mesh.index[i + j] * 3); if (mesh.part[k[0] / 3] !== 1) continue; a.fromArray(at, k[0]); b.fromArray(at, k[1]).sub(a); c.fromArray(at, k[2]).sub(a); b.cross(c); for (const j of k) { own[j] += b.x; own[j + 1] += b.y; own[j + 2] += b.z; } }
    for (let i = 0; i < mesh.part.length; i += 1) if (mesh.part[i] === 1 && mesh.at[i * 3 + 1] > .52) { a.fromArray(own, i * 3).normalize(); n.setXYZ(i, a.x, a.y, a.z); }
    return g;
  });
  // Hair: a cap a little above the scalp, with thousands of locks on it: thin ribbons that lie the way they are combed.
  const locks = (style, face, level) => once(shapes, `hair${style},${face},${level}`, () => {
    const close = level === 2;
    const { attributes: { position, normal, rest: restAt, part: kind2 }, index: list } = geometry(close ? 0 : 1, face), [count, long, stand, wide, comb, thick] = LOCKS[style], at = [], way = [], tone = [], index = [], own = new Map(), p = new THREE.Vector3(), n = new THREE.Vector3(), f = new THREE.Vector3(), side = new THREE.Vector3(), q = new THREE.Vector3(), v3 = new THREE.Vector3(), roots = [];
    let seed = 77; const any = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, grows = i => kind2.getX(i) === 1 && scalp(restAt.getX(i), restAt.getY(i), restAt.getZ(i)) < .002, was = [];
    const put = i => { if (!own.has(i)) { p.fromBufferAttribute(position, i); n.fromBufferAttribute(normal, i); const edge = smooth(.004, -.02, scalp(restAt.getX(i), restAt.getY(i), restAt.getZ(i))); p.addScaledVector(n, thick(p.x, p.y, p.z) * edge - (edge > 0 ? .0006 : .0014)); own.set(i, at.length / 3); at.push(p.x, p.y, p.z); was.push(restAt.getX(i), restAt.getY(i), restAt.getZ(i)); way.push(n.x, n.y, n.z); tone.push(.6); } return own.get(i); };
    for (let i = 0; i < list.count; i += 3) { const k = [0, 1, 2].map(j => list.getX(i + j)); if (!k.some(grows)) continue; index.push(...k.map(put)); }
    const tri = index.length / 3; if (tri) for (let i = 0; i < tri; i += 1) { const [a, b, c] = [0, 1, 2].map(j => index[i * 3 + j] * 3); roots.push((roots.at(-1) || 0) + Math.hypot((at[b + 1] - at[a + 1]) * (at[c + 2] - at[a + 2]) - (at[b + 2] - at[a + 2]) * (at[c + 1] - at[a + 1]), (at[b + 2] - at[a + 2]) * (at[c] - at[a]) - (at[b] - at[a]) * (at[c + 2] - at[a + 2]), (at[b] - at[a]) * (at[c + 1] - at[a + 1]) - (at[b + 1] - at[a + 1]) * (at[c] - at[a]))); }
    const find = v => { let lo = 0, hi = roots.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (roots[m] < v) lo = m + 1; else hi = m; } return lo; };
    for (let k = 0; k < count * fine * [.05, .22, 1][level]; k += 1) {
      const i = find(any() * roots.at(-1)) * 3; let u = any(), v = any(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [a, b, c] = [0, 1, 2].map(j => index[i + j] * 3); p.set(0, 0, 0); n.set(0, 0, 0); q.set(0, 0, 0);
      for (const [o, w] of [[a, 1 - u - v], [b, u], [c, v]]) { p.x += at[o] * w; p.y += at[o + 1] * w; p.z += at[o + 2] * w; n.x += way[o] * w; n.y += way[o + 1] * w; n.z += way[o + 2] * w; q.x += was[o] * w; q.y += was[o + 1] * w; q.z += was[o + 2] * w; } if (scalp(q.x, q.y, q.z) > 0) continue; n.normalize();
      if (style === "hanenkam" && Math.abs(p.z) > .014) continue;
      f.set(...comb(p.x, p.y, p.z, any)); f.x += (any() - .5) * .5; f.y += (any() - .5) * .4; f.z += (any() - .5) * .5; f.addScaledVector(n, -f.dot(n)).normalize(); side.crossVectors(n, f).normalize();
      // On the sides it is short, on top long.
      const upper = style === "kuif" || style === "fade" ? smooth(.735, .775, p.y) : style === "kort" ? .2 + .8 * smooth(.71, .775, p.y) : 1, size = long * (.55 + any() * .7) * mix(.22, 1, upper), half = wide * (.6 + any() * .7) * mix(.6, 1, upper) * [4, 2, 1][level], first = at.length / 3, shade = .72 + any() * .5, up = stand * (.6 + any() * .7);
      // Long hair follows the head down and then simply hangs.
      if (style === "lang") {
        q.copy(p).addScaledVector(n, .001 + any() * .009); const part = p.z < .012 ? -1 : 1, steps = 8, step = size / steps;
        for (let s = 0; s <= steps; s += 1) { const t = s / steps, w = half * (1 - t ** 3 * .8); for (const e of [-1, 1]) { at.push(q.x + side.x * w * e, q.y + side.y * w * e, q.z + side.z * w * e); way.push(n.x + side.x * e * .5, n.y + side.y * e * .5, n.z + side.z * e * .5); tone.push(shade * (.62 + t * .5)); } if (s) { const o = first + s * 2; index.push(o - 2, o - 1, o, o - 1, o + 1, o); }
          side.set((q.x - .045) / .0155, (q.y - .712) / .0125, q.z / .0079).normalize(); if (q.y > .69 || p.x > .09) { f.set(-.55 - Math.max(0, q.x - .03) * 9, -.55 - Math.max(0, .75 - q.y) * 9, part * .62 * smooth(.7, .78, q.y)); f.addScaledVector(side, -f.dot(side)).normalize(); } else f.lerp(v3.set(-.05, -1, 0), .5).normalize(); n.copy(side); q.addScaledVector(f, step); side.crossVectors(n, f).normalize(); }
        continue;
      }
      for (let s = 0; s <= 4; s += 1) { const t = s / 4; q.copy(p).addScaledVector(n, -.001 + size * up * Math.sin(t * 1.9) * .8 + .0015 * t).addScaledVector(f, size * t); if (style === "krul") q.addScaledVector(side, Math.sin(t * 9 + k) * .006).addScaledVector(n, Math.cos(t * 9 + k) * .004); const w = half * (1 - t * t * .92); for (const e of [-1, 1]) { at.push(q.x + side.x * w * e, q.y + side.y * w * e, q.z + side.z * w * e); way.push(n.x + side.x * e * .5, n.y + side.y * e * .5, n.z + side.z * e * .5); tone.push(shade * (.6 + t * .55)); } if (s) { const o = first + s * 2; index.push(o - 2, o - 1, o, o - 1, o + 1, o); } }
    }
    // A knot, or braids that hang down behind.
    const bead = (x, y, z, size, high = size) => { const ball = new THREE.IcosahedronGeometry(1, 2), from = at.length / 3, g = ball.attributes.position; for (let i = 0; i < g.count; i += 1) { const bump = 1 + lumps(g.getX(i), g.getY(i), g.getZ(i), 5) * .12; at.push(x + g.getX(i) * size * bump, y + g.getY(i) * high * bump, z + g.getZ(i) * size * bump); way.push(g.getX(i), g.getY(i), g.getZ(i)); tone.push(.8 + bump * .2); index.push(from + i); } ball.dispose(); };
    if (style === "knot") bead(-.062, .77, 0, .032); if (style === "vlechten") for (const z of [-.055, -.028, 0, .028, .055]) for (let i = 0; i < 9; i += 1) bead(-.045 - .02 * smooth(0, 3, i) - i * .001 + Math.abs(z) * .5, .69 - i * .017, z * (1 + i * .02), .0098 - i * .0005, .0125);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(way, 3)); g.setAttribute("tone", new THREE.Float32BufferAttribute(tone, 1)); g.setIndex(index); return g;
  });
  const shirtOf = look => once(prints, `s${JSON.stringify(look)}`, () => picture(512, 256, (c, w, h) => paintPattern(c, look, w, h)));
  const inkOf = (number, color) => once(prints, `n${number}${color}`, () => picture(128, 128, c => { c.font = "400 112px Anton, Impact, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = color; c.fillText(number, 64, 70, 116); }));
  // Seen from the front, half grey is plain skin: brows, lips, stubble, lines, and red where blood runs close to the skin.
  const faceOf = (color, kind) => once(prints, `f${color}${kind}`, () => picture(1024, 1024, (c, w) => {
    let seed = kind * 131 + 7; const any = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, X = z => (z / .18 + .5) * w, Y = y => (1 - (y - .56) / .24) * w, spot = (z, y, a, b, ink, turn = 0) => { c.fillStyle = ink; c.beginPath(); c.ellipse(X(z), Y(y), a / .18 * w, b / .24 * w, turn, 0, 7); c.fill(); }, line = (ink, thick, ...p) => { c.strokeStyle = ink; c.lineWidth = thick; c.beginPath(); c.moveTo(X(p[0]), Y(p[1])); c.quadraticCurveTo(X(p[2]), Y(p[3]), X(p[4]), Y(p[5])); c.stroke(); };
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, w); c.lineCap = "round"; c.filter = "blur(24px)";
    for (const s of [-1, 1]) { spot(s * .038, .667, .015, .012, "rgba(146, 112, 104, .3)"); spot(s * .03, .682, .014, .005, "rgba(104, 78, 80, .5)"); spot(s * .03, .703, .015, .005, "rgba(108, 82, 74, .4)"); spot(s * .05, .642, .009, .02, "rgba(114, 108, 104, .5)"); }
    spot(0, .654, .01, .01, "rgba(160, 102, 92, .55)"); spot(0, .75, .035, .016, "rgba(142, 134, 126, .6)"); spot(0, .59, .02, .01, "rgba(146, 116, 106, .4)");
    const beardInk = `#${new THREE.Color(color).lerp(new THREE.Color("#2a1a10"), .62).getHexString()}`;
    // Stubble: a shadow, with thousands of short hairs in it.
    const beard = [.35, .7, .12, 1, .5, .2][kind % 6], grows = (z, y) => { const q = Math.abs(z), top = q < .03 ? .6425 - q * .12 : .639 + (q - .03) * 1.15; return y < top && !(q < .027 && y > .6135 && y < .632 + (.006 - q) * .1) && !(q > .012 && q < .03 && y < .612 && y > .604 && beard < .8); };
    c.fillStyle = beardInk; c.globalAlpha = .1 + beard * .26; c.beginPath(); c.moveTo(X(-.078), Y(.694)); c.quadraticCurveTo(X(-.05), Y(.646), X(-.027), Y(.64)); c.lineTo(X(.027), Y(.64)); c.quadraticCurveTo(X(.05), Y(.646), X(.078), Y(.694)); c.lineTo(X(.078), Y(.56)); c.lineTo(X(-.078), Y(.56)); c.fill();
    c.filter = "none"; c.strokeStyle = beardInk; c.lineWidth = 1.3; for (let i = 0; i < 15000 * beard; i += 1) { const z = (any() - .5) * .156, y = .562 + any() * .13; if (!grows(z, y)) continue; c.globalAlpha = .2 + any() * .5; c.beginPath(); c.moveTo(X(z), Y(y)); c.lineTo(X(z) + (any() - .5) * 3 + Math.sign(z) * 1.5, Y(y) + 3 + any() * 5); c.stroke(); }
    c.globalAlpha = 1; c.filter = "blur(4px)"; const lip = (ink, list) => { c.fillStyle = ink; c.beginPath(); list.forEach(([z, y], i) => c[i ? "lineTo" : "moveTo"](X(z), Y(y))); c.closePath(); c.fill(); };
    lip("rgba(120, 88, 87, .8)", [[-.0255, .6225], [-.012, .6305], [-.004, .6325], [0, .6312], [.004, .6325], [.012, .6305], [.0255, .6225], [.012, .6222], [0, .6232], [-.012, .6222]]); lip("rgba(132, 98, 95, .8)", [[-.0245, .6225], [-.012, .6222], [0, .6232], [.012, .6222], [.0245, .6225], [.014, .6145], [0, .612], [-.014, .6145]]);
    c.filter = "blur(2px)"; line("rgba(62, 30, 30, .8)", 4, -.0255, .6225, 0, .6238, .0255, .6225);
    // Lines around the mouth, on the forehead and by the eyes.
    c.filter = "blur(3px)"; for (const s of [-1, 1]) { line("rgba(92, 70, 62, .34)", 7, s * .017, .651, s * .031, .641, s * .033, .622); line("rgba(92, 70, 64, .4)", 5, s * .0145, .686, s * .026, .677, s * .04, .681); line("rgba(84, 62, 56, .4)", 5, s * .005, .708, s * .0068, .716, s * .004, .725); for (const q of [0, 1, 2]) line("rgba(94, 72, 64, .3)", 3, s * .047, .692 + q * .004 - .004, s * .053, .692 + q * .006 - .006, s * .059, .692 + q * .009 - .009); }
    for (const y of [.738, .748]) line("rgba(104, 84, 76, .26)", 5, -.034, y, 0, y + .004, .034, y);
    // Eyebrows, hair by hair.
    c.filter = "none"; c.strokeStyle = `#${new THREE.Color(color).lerp(new THREE.Color("#1c100a"), .6).getHexString()}`; for (const s of [-1, 1]) for (let i = 0; i < 620; i += 1) { const p = any(), z = s * (.0095 + p * .041), y = .7135 + Math.sin(p * 2.5) * .0062 - p * .0015 + (any() - .5) * .0085 * (1 - p * .72); c.lineWidth = 1 + any() * 1.3; c.globalAlpha = .35 + any() * .45; c.beginPath(); c.moveTo(X(z), Y(y)); c.lineTo(X(z + s * (.0015 + p * .0055)), Y(y + .0042 * (1 - p * 1.4))); c.stroke(); }
    c.globalAlpha = 1; for (let i = 0; i < 40; i += 1) spot((any() - .5) * .13, .58 + any() * .16, .0004 + any() * .0004, .0004 + any() * .0004, `rgba(84, 54, 44, ${.2 + any() * .35})`);
  }));
  const eyeball = keep(new THREE.SphereGeometry(1, 24, 18));
  const eyeOf = iris => once(prints, `e${iris}`, () => keep(new THREE.MeshStandardMaterial({ roughness: .08, envMapIntensity: 1, map: picture(512, 256, (c, w, h) => {
    c.fillStyle = "#d9d0c8"; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 110); g.addColorStop(0, "rgba(190, 110, 100, 0)"); g.addColorStop(1, "rgba(176, 92, 84, .5)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const ring = (r, ink) => { c.fillStyle = ink; c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.fill(); }; ring(35, "#171110"); ring(31, iris); for (let i = 0; i < 70; i += 1) { const q = i / 70 * 6.283; c.strokeStyle = i % 2 ? "rgba(255, 235, 200, .2)" : "rgba(10, 5, 0, .3)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(w / 2 + Math.cos(q) * 13, h / 2 + Math.sin(q) * 13); c.lineTo(w / 2 + Math.cos(q) * 30, h / 2 + Math.sin(q) * 30); c.stroke(); } ring(14, "#040303");
  }) })));
  const meat = keep(new THREE.MeshStandardMaterial({ color: "#6d0a0c", roughness: .22 })), boneInk = keep(new THREE.MeshStandardMaterial({ color: "#e6dcc4", roughness: .5 })), lump = keep(new THREE.IcosahedronGeometry(.056, 3)), stick = keep(new THREE.CylinderGeometry(.017, .02, .07, 12));
  { const p = lump.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * Math.sin(x * 120) * Math.sin(y * 130 + 1) + .1 * Math.sin(z * 170); p.setXYZ(i, x * k, y * k * .55, z * k); } lump.computeVertexNormals(); }

  const Q = () => new THREE.Quaternion(), V = () => new THREE.Vector3();
  // For sums that need a spare; never kept between calls.
  const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = Q(), q2 = Q(), frame = new THREE.Matrix4(), e1 = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), NONE = new THREE.Vector3(1e-4, 1e-4, 1e-4), rest = REST.map(p => new THREE.Vector3(...p));
  const dirs = { arm: [0, 1].map(s => rest[ELBOW + s].clone().sub(rest[SHOULDER + s]).normalize()), fore: [0, 1].map(s => rest[WRIST + s].clone().sub(rest[ELBOW + s]).normalize()), thigh: [0, 1].map(s => rest[KNEE + s].clone().sub(rest[HIP + s]).normalize()), shin: [0, 1].map(s => rest[ANKLE + s].clone().sub(rest[KNEE + s]).normalize()), toe: [0, 1].map(s => rest[TOE + s].clone().sub(rest[ANKLE + s]).normalize()), neck: rest[FACE].clone().sub(rest[THROAT]).normalize(), up: new THREE.Vector3(0, 1, 0) };
  // An upright frame: y along up, z as close to side as it goes.
  function upright(out, up, side) { v1.copy(up).normalize(); v3.copy(side).addScaledVector(v1, -side.dot(v1)).normalize(); v2.crossVectors(v1, v3); return out.setFromRotationMatrix(frame.makeBasis(v2, v1, v3)); }
  const spineRest = upright(Q(), rest[SPINE].clone().sub(rest[PELVIS]), new THREE.Vector3(0, 0, 1)).invert(), chestRest = upright(Q(), rest[THROAT].clone().sub(rest[SPINE]), new THREE.Vector3(0, 0, 1)).invert();

  /* What keeps its length, and what may not come too close -------------------------------------------------- */
  const LINKS = [[0, 1], [1, 2], [0, 2, .5], [2, 4], [2, 5], [4, 5], [1, 4], [1, 5], [2, 3], [0, 10], [0, 11], [10, 11], [1, 10, .7], [1, 11, .7], [4, 6], [5, 7], [6, 8], [7, 9], [10, 12], [11, 13], [12, 14], [13, 15], [14, 16], [15, 17], [12, 16, .3], [13, 17, .3]].map(([a, b, firm = 1]) => [a, b, rest[a].distanceTo(rest[b]), firm]);
  const APART = [[3, 4, .19], [3, 5, .19], [3, 0, .5], [8, 4, .16], [9, 5, .16], [14, 10, .3], [15, 11, .3], [12, 13, .13], [14, 15, .12], [6, 0, .24], [7, 0, .24], [6, 1, .2], [7, 1, .2], [8, 1, .15], [9, 1, .15], [12, 1, .32], [13, 1, .32], [8, 0, .15], [9, 0, .15]];
  const RADIUS = [.12, .12, .1, .115, .075, .075, .05, .05, .04, .04, .1, .1, .062, .062, .08, .08, .024, .024];
  // How hard each point is pulled to its place (turns a second), and how much of the swing is braked.
  const PULL = [30, 26, 24, 18, 24, 24, 15, 15, 12.5, 12.5, 32, 32, 30, 30, 48, 48, 42, 42], BRAKE = [.8, .62, .55, .42, .55, .55, .3, .3, .24, .24, .8, .8, .7, .7, .95, .95, .8, .8];

  function figure({ kit, number = 0, kind = 0, keeper = false }) {
    const face = kind % EYES.length, root = new THREE.Group(); root.scale.setScalar(SIZE);
    const skin = SKIN[kind * 5 % SKIN.length], hairColor = HAIR[(kind * 7 + 1) % HAIR.length], own = { kind: STYLES[kind * 3 % STYLES.length], colors: [hairColor] };
    const paint = {
      uShirt: { value: null }, uInk: { value: null }, uFace: { value: null }, ...Object.fromEntries(["uSkin", "uShorts", "uSocks", "uSleeve", "uTrim", "uBootA", "uBootB", "uHair", "uGlove", "uBandA", "uBandB", "uUnder"].map(name => [name, { value: new THREE.Color("#fff") }])),
      uWear: { value: new THREE.Vector4() }, uBare: { value: new THREE.Vector2() }, uGrip: { value: new THREE.Vector2(.25, .25) }, uMash: { value: new THREE.Vector4(0, 0, 0, 0) }, uMore: { value: new THREE.Vector4() }, uDirt: { value: new THREE.Vector4(0, 0, 0, 1) }, uHurt: { value: Array.from({ length: HURT }, () => new THREE.Vector4(0, 0, 0, 0)) }
    };
    paint.uSkin.value.set(skin);
    const { value: mashed } = paint.uMash, { value: more2 } = paint.uMore, { value: dirt } = paint.uDirt, { value: wear } = paint.uWear, { value: hurt } = paint.uHurt;
    const material = keep(new THREE.MeshStandardMaterial({ color: "#fff", roughness: .7, envMapIntensity: .8 }));
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, paint);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float part,dark,arm; attribute vec3 rest,fist; uniform vec2 uGrip; uniform vec4 uMash,uMore; varying vec3 vRest; varying float vPart,vDark,vArm;").replace("#include <begin_vertex>", `#include <begin_vertex>
transformed+=fist*(position.z>0.?uGrip.y:uGrip.x); vRest=rest; vPart=part; vDark=dark; vArm=arm;
// Without a shirt what is left is thinner than the shirt was, most of all at the sleeves.
if(uMash.w>.5&&part>2.5&&part<3.5) transformed-=normal*(.007+.017*smoothstep(0.,.06,arm)+.012*smoothstep(.06,.12,arm)+.01*(1.-smoothstep(.02,.12,rest.y))*(1.-step(.001,arm)));
if(uMash.w>1.5&&part>3.5&&part<4.5) transformed-=normal*(.004+.026*smoothstep(-.07,-.2,rest.y));
// Too much of everything: a belly first, then the rest of him catches up.
if(uMore.z>0.){ float fat=uMore.z,trunk=step(arm,.0005)*step(.5,1.-step(.5,part)*step(part,1.5))*smoothstep(.36,.24,abs(rest.z))*smoothstep(-.42,-.12,rest.y)*smoothstep(.6,.4,rest.y),low=exp(-pow((rest.y-.1)/.2,2.));
  transformed.x+=fat*trunk*(low*.3*smoothstep(-.12,.1,rest.x)-low*.1*smoothstep(.02,-.12,rest.x)+.03); transformed.z*=1.+fat*trunk*(.35+.62*low); transformed.y-=fat*trunk*low*.05*smoothstep(0.,.1,rest.x);
  float limb=smoothstep(.0005,.06,arm)*(1.-smoothstep(.34,.5,arm))*.055+smoothstep(-.16,-.3,rest.y)*smoothstep(-.86,-.6,rest.y)*step(arm,.0005)*.05; if(part<5.6) transformed+=normal*fat*limb;
  if(rest.y>.5&&arm<.0005){ float chin=smoothstep(.5,.58,rest.y)*smoothstep(.72,.6,rest.y); transformed.xz+=normalize(rest.xz+vec2(.0001))*fat*chin*.05; if(rest.y>.56&&rest.y<.85) transformed.z*=1.+fat*.16; } }
{ float lumps=sin(rest.x*37.+rest.y*19.)*sin(rest.z*31.+rest.y*23.)+.5*sin(rest.y*71.+rest.z*53.);
  if(uMash.x>0.){ float mid=smoothstep(.27,.2,abs(rest.z))*smoothstep(-.3,-.1,rest.y)*smoothstep(.62,.5,rest.y); transformed.x*=1.-.5*uMash.x*mid; transformed.z*=1.+.24*uMash.x*mid; transformed.y+=.03*lumps*uMash.x*mid; transformed+=normal*lumps*.017*uMash.x*(1.-smoothstep(.5,.6,rest.y)); }
  if(uMash.y>0.&&rest.y>.55){ float c=uMash.y*smoothstep(.55,.63,rest.y); transformed.y=mix(transformed.y,.6+(rest.y-.6)*.3+lumps*.012,c); transformed.x=mix(transformed.x,(rest.x-.03)*1.4+.02+lumps*.014,c); transformed.z=mix(transformed.z,rest.z*1.5+lumps*.012,c); } }`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest; varying float vPart,vDark,vArm; uniform vec2 uBare; uniform sampler2D uShirt,uInk,uFace; uniform vec3 uSkin,uShorts,uSocks,uSleeve,uTrim,uBootA,uBootB,uHair,uGlove,uBandA,uBandB,uUnder; uniform vec4 uWear,uDirt,uMash; uniform vec4 uMore; uniform vec4 uHurt[${HURT}];${NOISE}${SCALP}`)
        .replace("#include <color_fragment>", SKIN_PAINT.replace("PAINT_FACE", FACE_PAINT)).replace("#include <roughnessmap_fragment>", "float roughnessFactor=gloss;")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=ink*vec3(.085,.026,.017)*alive;").replace("#include <normal_fragment_maps>", "{ vec3 sx=dFdx(vViewPosition), sy=dFdy(vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec2 dh=clamp(vec2(dFdx(bump),dFdy(bump)),-.004,.004); vec3 g=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal+g*1.4); }");
    };
    material.customProgramCacheKey = () => "voetballer";
    const bones = Array.from({ length: BONES.length + FLESH.length }, () => { const bone = new THREE.Bone(); bone.matrixAutoUpdate = false; root.add(bone); return bone; }), still = bones.map(() => new THREE.Matrix4());
    const mesh = new THREE.SkinnedMesh(geometry(1, face), material); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = boneDepth; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 2.4); mesh.bind(new THREE.Skeleton(bones, still), new THREE.Matrix4()); root.add(mesh);
    const hairInk = keep(new THREE.MeshStandardMaterial({ color: hairColor, roughness: .46, side: THREE.DoubleSide })); hairInk.onBeforeCompile = shader => { shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float tone; varying float vTone; varying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest=position; vTone=tone;"); shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;").replace("#include <common>", `#include <common>\nvarying float vTone; varying vec3 vRest;${NOISE}`).replace("#include <color_fragment>", "float lock=noise3(vec3(vRest.x*70.,vRest.y*60.,vRest.z*420.))*.6+noise3(vRest*vec3(260.,60.,260.))*.4; diffuseColor.rgb*=vTone*(.7+.6*lock);").replace("#include <normal_fragment_maps>", "{ vec3 sx=dFdx(vViewPosition), sy=dFdy(vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec2 dh=clamp(vec2(dFdx(lock),dFdy(lock))*.0028,-.003,.003); normal=normalize(abs(det)*normal+sign(det)*(dh.x*r1+dh.y*r2)); }"); }; hairInk.customProgramCacheKey = () => "voetbalhaar";
    const top = new THREE.Mesh(locks("kort", face, 1), hairInk); top.castShadow = false;
    const eyes = [-1, 1].map(s => { const [x, y, z, size] = EYES[face], eye = new THREE.Mesh(eyeball, eyeOf(IRIS[kind % IRIS.length])); eye.position.set(x - .0008, y, -s * z); eye.scale.setScalar(size * 1.0); return eye; });
    const crown = new THREE.Group(); crown.add(top, ...eyes); bones[N.head].add(crown);
    const ring = keep(new THREE.TorusGeometry(.0905, .0046, 8, 36)), headband = new THREE.Mesh(ring, keep(new THREE.MeshStandardMaterial({ roughness: .9 }))); headband.scale.set(1.12, .88, 3); headband.rotation.x = Math.PI / 2; headband.rotation.y = .16; headband.position.set(.043, .742, 0); crown.add(headband);

    let hooded = false, worn = null, close = 1, style = "kort", gun = null, armed = 0, lost = 0, hidden = 0;
    function team(next) {
      kit = next; const [first, second = kit.ink] = kit.shirt.colors;
      paint.uShirt.value = shirtOf(kit.shirt); paint.uInk.value = inkOf(number, kit.ink); paint.uShorts.value.set(kit.shorts); paint.uSocks.value.set(kit.socks); paint.uSleeve.value.set(kit.sleeve || first); paint.uTrim.value.set(kit.trim || (second === first ? kit.ink : second)); worn = null;
    }
    // What this man wears of his own: hair, boots and something on his arms.
    function dress(outfit) {
      const key = JSON.stringify(outfit || {}); if (key === worn) return; worn = key;
      const look = lookOf(outfit, "haar") || own, color = look.colors[0] || hairColor, bald = look.kind === "kaal";
      hairInk.color.set(color); paint.uHair.value.set(color); paint.uFace.value = faceOf(bald ? hairColor : color, kind);
      top.visible = !bald && !hooded; if (!bald) { style = LOCKS[look.kind] ? look.kind : "kort"; top.geometry = locks(style, face, close); } headband.visible = look.kind === "band" && !hooded; headband.material.color.set(look.colors[1] || "#fff");
      const [a, b] = lookOf(outfit, "schoenen")?.colors || ["#151515", "#f2f2f2"]; paint.uBootA.value.set(a); paint.uBootB.value.set(b);
      const on = lookOf(outfit, "armen"), gloves = keeper ? "#f4f4f4" : on?.kind === "handschoenen" ? on.colors[0] : null, long = on?.kind === "ondershirt" ? on.colors[0] : keeper ? kit.shirt.colors[0] : null;
      paint.uGlove.value.set(gloves || "#fff"); paint.uUnder.value.set(long || "#fff"); paint.uBandA.value.set(on?.colors[0] || "#fff"); paint.uBandB.value.set(on?.colors[1] || "#fff");
      wear.set(gloves ? 1 : 0, bald ? 0 : ["fade", "hanenkam", "kuif"].includes(look.kind) ? .8 : 1, on?.kind === "polsband" ? 1 : on?.kind === "aanvoerder" ? 2 : 0, long ? 1 : 0);
    }
    team(kit); dress(null);
    // What he has turned into. Body and head from 0 to 1; foam at his mouth, nothing on, a hood, long trousers, burnt.
    function shapeOf({ body = 0, skull = 0, foam = 0, bare = 0, hood = 0, long = 0, burnt = 0, fat = 0, muck = 0 }) {
      mashed.set(clamp(body), clamp(skull), foam, bare); more2.set(hood, burnt, fat, muck); paint.uBare.value.y = long;
      const flat = clamp(skull); crown.scale.set(1 + flat * .4, 1 - flat * .68, 1 + flat * .45); crown.position.set(0, flat * .41, 0); eyes.forEach(eye => { eye.visible = flat < .4; }); hooded = hood > 0; if (hooded) top.visible = headband.visible = false;
    }

    /* Where everything wants to be ------------------------------------------------------------------------------ */
    // 0 lean, 1 bow, 2 height; per leg out, forward, knee; per arm out, forward, elbow; head.
    const now = new Float32Array(16), goal = new Float32Array(16), pace = new Float32Array(16), aim = Array.from({ length: POINTS }, V), was = Array.from({ length: POINTS }, V), at = Array.from({ length: POINTS }, V), old = Array.from({ length: POINTS }, V), move = Array.from({ length: POINTS }, V);
    const place = V(), before = V(), speed = V(), rush = V(), jerk = V(), facing = V(), feet = [0, 1].map(() => ({ x: 0, z: 0, fx: 0, fz: 0, p: 1, y: 0, long: .3, down: true })), turnOf = Q(), rootOf = Q(), hipsQ = Q(), chestQ = Q(), gaze = V();
    let started = false, step = 0, tone = 1, crouch = 0, look = 0, tilt = 0, press = 0, flail = 0, kickLeg = 0, limp = false, up = 1, clock = 0, filth = 0, spot = 0, sag = .945;
    const soft = FLESH.map(([x, y, z, wide, loose, bone]) => ({ home: new THREE.Vector3(x, y, z), wide, loose, bone: N[bone], at: V(), v: V(), off: V() }));

    // The dances, in the order of DANCES in voetbal-instel.js. t: seconds since it began.
    function dancing(kind, t) {
      const armTo = (s, out, way, bend) => { goal[9 + s * 3] = s ? -out : out; goal[10 + s * 3] = way; goal[11 + s * 3] = bend; }, legTo = (s, out, way, bend) => { goal[3 + s * 3] = s ? -out : out; goal[4 + s * 3] = way; goal[5 + s * 3] = -bend; };
      goal[0] = goal[1] = goal[15] = 0;
      if (kind === 1) {
        // Floss: straight arms, both to the same side, one in front and one behind; the hips go the other way.
        const p = t * 2.1 % 4, side = clamp(Math.sin(p * Math.PI) * 1.7, -1, 1), front = p < 2 ? 1 : -1;
        goal[9] = goal[12] = side * .85; goal[10] = front * .42; goal[13] = -front * .42; goal[11] = goal[14] = .04;
        goal[0] = -side * .2; goal[3] = goal[6] = side * .2; goal[4] = goal[7] = .14; goal[5] = goal[8] = -.28; goal[2] = .925;
        return side * .16;
      }
      if (kind === 2) {
        // The juice press: squeeze something big from above your head down to your knees, then shake it off your feet.
        const p = t / 1.5 % 1, low = p < .55 ? Math.sin(p / .55 * 1.5708) : Math.max(0, 1 - (p - .55) * 6), kicks = p > .66 ? Math.sin((p - .66) / .34 * 6.283 * 2) : 0, s = Math.floor(t / 1.5) % 2;
        armTo(0, -.3, 2.8 - low * 1.9, .7); armTo(1, -.3, 2.8 - low * 1.9, .7); legTo(0, .28, low * .95, low * 1.7); legTo(1, .28, low * .95, low * 1.7);
        goal[2] = .94 - low * .27; goal[1] = -low * .3; if (kicks) { legTo(s, .5 + kicks * .3, .35, .3); goal[0] = (s ? 1 : -1) * .12; }
        return Math.sin(t * 8.4) * .28 * low;
      }
      if (kind === 3) {
        // Low down, arms folded, kick after kick.
        const p = t * 2.6, s = Math.floor(p) % 2, high = Math.sin(p % 1 * Math.PI);
        armTo(0, -.5, 1.25, 1.5); armTo(1, -.5, 1.05, 1.5); legTo(s, .1, 1.45, 2.3 - high * 2.2); legTo(1 - s, .3, 1.2, 2.1); goal[2] = .52 + high * .1; goal[1] = .12;
        return 0;
      }
      if (kind === 4) {
        // A robot: jerks from one square pose to the next.
        const k = Math.floor(t * 2.5), n = i => (k * 7 + i * 5 + (k >> 2) * 3) % 3;
        armTo(0, 0, [0, 1.57, .8][n(1)], [1.57, 0, 1.57][n(2)]); armTo(1, 0, [1.57, 0, 1.57][n(3)], [0, 1.57, 1.57][n(4)]); goal[1] = [-.12, 0, .1][n(5)]; goal[15] = [.25, 0, -.25][n(6)]; goal[2] = .95 - n(7) * .02;
        return [-.6, 0, .6][k % 3];
      }
      if (kind === 5) { armTo(0, 1.55, 0, .05); armTo(1, 1.55, 0, .05); legTo(0, 0, .1, .2); legTo(1, .55, .2, 1.1); goal[2] = .95 + Math.abs(Math.sin(t * 5)) * .05; goal[1] = -.12; return t * 10; }
      if (kind === 6) {
        // Flat on the belly, in waves.
        const w = t * 7; armTo(0, .35, 2.4 + Math.sin(w) * .3, .5); armTo(1, .35, 2.4 + Math.sin(w) * .3, .5); legTo(0, .1, -.35 * Math.sin(w + 1), .5 + .5 * Math.sin(w + 2)); legTo(1, .1, -.35 * Math.sin(w + 1), .5 + .5 * Math.sin(w + 2));
        goal[1] = -1.5 + Math.sin(w) * .24; goal[2] = .25 + Math.max(0, Math.sin(w + .8)) * .16; goal[15] = .5 + Math.sin(w) * .3; return 0;
      }
      if (kind === 7) { const s = Math.floor(t / .8) % 2; armTo(s, 2.15, .15, .05); armTo(1 - s, -.35, 1.75, 1.75); goal[0] = (s ? 1 : -1) * .22; goal[15] = -.55; legTo(0, .16, .12, .24); legTo(1, .16, .12, .24); goal[2] = .92; return (s ? -1 : 1) * .5; }
      if (kind > 8) return onBeat(kind, t, armTo, legTo);
      // A bow for the crowd.
      const low = Math.max(0, Math.sin(t * 2.4)); armTo(0, -.3, .75, 1.7); armTo(1, .6 + low * .9, -.2, .15); goal[1] = -low * 1.15; goal[15] = -.3 * low; legTo(0, .05, low * 1.05, .1); legTo(1, .05, low * 1.05 - .15, .3); goal[2] = .93; return 0;
    }

    // Dances counted in beats: on every whole beat something lands. His feet stay on the floor until they
    // step (soles), and his hips move between them (stage), so nothing slides.
    let fate = 0;
    const stage = { on: false, x: 0, z: 0 }, soles = [[0, -.1, 0], [0, .1, 0]], dice = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    // Along a row with one spot per beat: he arrives on the beat, and leaves "early" before it.
    const track = (row, b, early = .55) => { const k = Math.floor(b), p = clamp((b - k - 1 + early) / early), n = row.length; return mix(row[k % n], row[(k + 1) % n], p * p * (3 - 2 * p)); };
    const hop = (row, b, early = .55) => { const k = Math.floor(b), p = clamp((b - k - 1 + early) / early), n = row.length; return row[k % n] === row[(k + 1) % n] ? 0 : Math.sin(p * Math.PI); };
    function onBeat(kind, b, armTo, legTo) {
      // Whoever has lost a leg dances what is left.
      if (kind < 16 && lost & 12) kind = 16;
      const turn = b * Math.PI, hit = Math.cos(turn * 2) * .5 + .5, side = Math.cos(turn), slow = Math.sin(turn / 4); stage.on = true; stage.x = stage.z = 0;
      const plant = (s, x, z, y = 0) => { soles[s][0] = x; soles[s][1] = z; soles[s][2] = y; };
      goal[2] = .93 - hit * .055; goal[15] = -.16 * hit;
      if (kind === 9) {
        // Side, together, side, together. Fists low, and a clap on the second and the fourth.
        const clap = track([0, 1, 0, 1], b, .7); stage.z = track([.16, .15, -.16, -.15], b, .8);
        plant(0, 0, track([-.3, .1, -.34, -.34], b), hop([-.3, .1, -.34, -.34], b) * .09); plant(1, 0, track([.34, .34, .3, -.1], b), hop([.34, .34, .3, -.1], b) * .09);
        for (const s of [0, 1]) armTo(s, mix(.42, -.46, clap), mix(.35 + (s ? side : -side) * .55, 1.2, clap), mix(1.5, 1.05, clap));
        goal[0] = track([-.12, .1, .12, -.1], b); goal[1] = -.08 - hit * .05; return slow * .35;
      }
      if (kind === 10) {
        // Feet wide, and the roof has to come off: both palms up on every beat, the hips the other way.
        plant(0, -.04, -.27); plant(1, .04, .27); stage.z = track([.1, -.1], b, .8); goal[0] = -track([.16, -.16], b, .8); goal[2] = .9 - hit * .1;
        for (const s of [0, 1]) armTo(s, -.62 + hit * .3, 2.2 + hit * .5, 1.35 - hit * 1.2);
        goal[1] = .05; goal[15] = .28 - hit * .3; return slow * .55;
      }
      if (kind === 11) {
        // Kick in front, back in place, the other one behind him, back in place. The arms go against it.
        const x = [track([.5, .02, -.02, -.02], b), track([-.02, -.02, -.46, -.02], b)], y = [track([.42, 0, 0, 0], b), track([0, 0, .16, 0], b)], way = Math.floor(b / 8) % 2, one = way ? 1 : 0;
        plant(one, x[0], one ? .1 : -.1, y[0] + hop([.5, .02, -.02, -.02], b) * .05); plant(1 - one, x[1], one ? -.1 : .1, y[1] + hop([-.02, -.02, -.46, -.02], b) * .06);
        stage.x = track([-.09, 0, .09, 0], b); goal[1] = track([.12, 0, -.26, -.04], b); const swing2 = track([1, .1, -1, .1], b);
        armTo(one, .3, -.75 * swing2, .55); armTo(1 - one, .3, .95 * swing2, .75); return track([.25, 0, -.25, 0], b) * (one ? 1 : -1);
      }
      if (kind === 12) {
        // A wave that runs in at one hand and out at the other, while his hips draw circles.
        const w = turn / 2, z = Math.sin(turn / 2) * .15; plant(0, .03, -.24); plant(1, -.03, .24); stage.z = z; stage.x = Math.cos(turn / 2) * .08;
        goal[0] = -Math.sin(w + .6) * .24; goal[1] = -.06 + Math.cos(w) * .16; goal[2] = .885 + Math.cos(turn) * .035; goal[15] = Math.sin(w) * .2;
        for (const s of [0, 1]) { const q = s ? w - 2.3 : w; goal[9 + s * 3] = (s ? -1 : 1) * (1.5 + Math.sin(q) * .5); goal[10 + s * 3] = .1 + Math.cos(q) * .25; goal[11 + s * 3] = .45 + Math.sin(q - .8) * .55; }
        return Math.sin(w / 2) * .3;
      }
      // The helicopter, once around in two beats.
      if (kind === 13) { stage.on = false; return dancing(5, b * .31416); }
      if (kind === 15) {
        // His heart beats along, and harder than he can take: he staggers, sinks to his knees, lies there jolting on every beat, and jumps up again.
        const c = b % 32, deep = Math.min(1, c / 16), throb = hit ** 4, clutch = s => armTo(s, -.34, .62 + throb * .12, 2.05);
        if (c < 16) {
          const zL = [-.12, -.34, -.12, .0], zR = [.12, .02, .3, .14], far = .5 + deep * .5; stage.z = track([0, -.15, .1, .06], b, .8) * far; stage.x = track([0, .07, -.09, .03], b) * far;
          plant(0, 0, track(zL, b), hop(zL, b) * .06); plant(1, 0, track(zR, b), hop(zR, b) * .06); clutch(1); if (c > 10) clutch(0); else armTo(0, .75 + side * .25, .3 + slow * .4, .5);
          goal[0] = track([.08, -.36, .34, -.04], b, .8) * far; goal[1] = -.08 - deep * .34 - throb * .16; goal[2] = .92 - deep * .06 - throb * .05; goal[15] = .3 * deep - throb * .3; return track([0, -.3, .3, .1], b) * far;
        }
        if (c < 20) { stage.on = false; const low = Math.min(1, (c - 16) / 1.5); clutch(0); clutch(1); for (const s of [0, 1]) legTo(s, .16, .3 * low, 2.05 * low); goal[1] = -.3 + Math.sin(c * 2) * .1 - throb * .14; goal[0] = Math.sin(c * 1.7) * .16; goal[2] = mix(.9, .53, low); goal[15] = .45 - throb * .4; return .4 * low; }
        if (c < 29) { stage.on = false; goal[1] = 1.5 - throb * .42; goal[0] = 0; goal[2] = .1 + throb * .24; goal[15] = -throb * .6; for (const s of [0, 1]) { armTo(s, .9 - throb * .3, .5 + throb * .8, .3 + throb * .5); legTo(s, .22, .1 + throb * .5, .2 + throb * .7); } return 1.25; }
        plant(0, 0, -.24); plant(1, 0, .24); goal[2] = .88 + hit * .06; goal[1] = .08; for (const s of [0, 1]) armTo(s, -.42, 2.55 + hit * .25, .5 - hit * .4); return 0;
      }
      if (kind === 18) {
        // Tickled. Before the comma: where (0 belly, 1 and 2 arms, 3 and 4 legs, 5 head, 7 he can take no more); behind it: how much.
        const where2 = Math.floor(fate), p = fate - where2, ha = Math.sin(b * 12.6), wag = Math.sin(b * 5.1);
        if (where2 === 7) { stage.on = false; goal[1] = 1.45 + ha * .1; goal[0] = wag * .5; goal[2] = .14 + Math.abs(ha) * .04; goal[15] = ha * .3; for (const s of [0, 1]) { armTo(s, -.3 + ha * .06, 1, 2); legTo(s, .15, 1.35 + Math.sin(b * 11 + s * 3.1) * .45, 1.7 + Math.cos(b * 11 + s * 3.1) * .5); } return 1.25 + wag * .3; }
        const away2 = where2 === 1 || where2 === 3 ? 1 : where2 === 2 || where2 === 4 ? -1 : wag;
        for (const s of [0, 1]) if (where2 === 5) armTo(s, -.25, 1.9 + ha * .08, 2.2); else if (where2 === 0 || where2 === s + 1) armTo(s, -.12 * p, .75 + ha * .07, 2.05); else armTo(s, .5 + p * .5, .7 + ha * .3 * p, 1.4);
        goal[0] = -away2 * .34 * p + ha * .03; goal[1] = -.1 - .3 * p * (where2 === 0 ? 1.4 : .5) + ha * .07 * p; goal[15] = .3 * p + ha * .16; stage.z = away2 * .13 * p; stage.x = -.07 * p; goal[2] = .92 - .06 * p + Math.abs(ha) * .02;
        const trot = [Math.max(0, Math.sin(b * 9)), Math.max(0, -Math.sin(b * 9))]; for (const s of [0, 1]) plant(s, where2 === s + 3 ? .16 * p : 0, (s ? .13 : -.13) + away2 * .06 * p, trot[s] * .11 * p + (where2 === s + 3 ? .2 * p : 0));
        if (lost & 12) { stage.on = false; legTo(0, .3, 1.5, .1); legTo(1, .3, 1.5, .1); goal[2] = lost & 4 && lost & 8 ? .05 : .24; } return away2 * .3 * p;
      }
      if (kind === 19) {
        // In pain, and he does not know where to go with it. Without legs he sits.
        const p = fate, shake = Math.sin(b * 27) * .05 * (.3 + p), sway = Math.sin(b * 1.7);
        goal[0] = sway * .1 + shake; goal[1] = -.12 + p * .3 + Math.sin(b * 2.3) * .06; goal[15] = .1 + p * .35 + shake * 2; for (const s of [0, 1]) armTo(s, .62 + p * .15 + shake, .3 + p * .35 + Math.sin(b * 2.9 + s * 2) * .16, .35 + p * .5);
        const legs2 = (lost & 4 ? 0 : 1) + (lost & 8 ? 0 : 1); if (!legs2) { stage.on = false; legTo(0, .3, 1.5, .1); legTo(1, .3, 1.5, .1); goal[2] = .05; return sway * .2; }
        if (legs2 < 2) { const s = lost & 4 ? 1 : 0, up = Math.max(0, Math.sin(b * 6)); plant(s, 0, s ? .04 : -.04, up * .06); plant(1 - s, 0, 0, .1); goal[2] = .92 + up * .04; goal[0] += s ? .1 : -.1; return sway * .25; }
        plant(0, 0, -.15); plant(1, 0, .15); stage.z = sway * .05; stage.x = -.08 * p; goal[2] = .9 - p * .05; return sway * .2;
      }
      if (kind > 15) {
        const legs = (lost & 4 ? 0 : 1) + (lost & 8 ? 0 : 1), c = b % 56, now2 = kind === 17 ? Math.floor(c / 8) : -1, saw = now2 >= 0 && now2 < 5 && c % 8 < 7, shiver = saw ? Math.sin(b * 25.1) * .05 : 0;
        // Every four beats a new dance that nobody has ever seen: two poses out of the dice, to and fro on the beat. With the knife at work he keeps it small.
        const k = kind === 16 ? Math.floor(b / 4) + fate * 97 : 3, r = i => dice(k, i) * 2 - 1, q = track([0, 1], b, .75), two = (i, size) => mix(r(i), r(i + 30), q) * size, calm2 = kind === 17 ? .4 : 1;
        for (const s of [0, 1]) armTo(s, .5 * calm2 + two(1 + s, .8) * calm2, .5 + two(3 + s, 1.9) * calm2, .9 + two(5 + s, .9));
        goal[0] = two(7, .26) * calm2; goal[1] = -.04 + two(8, .3) * calm2; goal[15] = two(9, .35) * calm2 - .12 * hit;
        // What is being sawn at is held out nicely.
        if (saw && now2 < 2) armTo(now2, .75 + shiver, .15, .15); if (saw) { goal[0] += shiver * .6; goal[15] += .2; }
        const yaw2 = two(10, .8) * calm2;
        if (!legs) { stage.on = false; legTo(0, .3, 1.5, .1); legTo(1, .3, 1.5, .1); goal[2] = .05 + hit * .07 + Math.abs(Math.sin(turn)) * .04; goal[1] *= .5; return yaw2 * .4; }
        if (legs < 2) { const s = lost & 4 ? 1 : 0, up = Math.abs(Math.sin(turn)); plant(s, 0, s ? .05 : -.05, up * .08); plant(1 - s, 0, s ? -.05 : .05, up * .08); stage.z = s ? .04 : -.04; goal[2] = .92 + up * .05; return yaw2 * .5; }
        const wide = .16 + dice(k, 20) * .16, zs = two(11, .12) * calm2; stage.z = zs; plant(0, r(12) * .08, -wide, saw && now2 === 2 ? .04 : Math.max(0, r(14)) * q * .22 * calm2); plant(1, r(13) * .08, wide, saw && now2 === 3 ? .04 : Math.max(0, r(15)) * (1 - q) * .22 * calm2);
        goal[2] = .92 - hit * .06; return yaw2;
      }
      // Nobody is at the wheel any more: a new wrong pose every quarter of a beat, six beats flat on his back, and up again.
      const p = b % 16, k = Math.floor(b * 4), r = i => dice(k, i) * 2 - 1;
      if (p >= 8 && p < 14.4) {
        stage.on = false; goal[1] = 1.5; goal[0] = r(1) * .22; goal[2] = .1 + Math.abs(r(2)) * .15; goal[15] = r(3) * .55;
        for (const s of [0, 1]) { armTo(s, .5 + r(4 + s) * .7, 1.2 + r(6 + s) * 1.4, .6 + r(8 + s) * .6); legTo(s, .15 + r(10 + s) * .3, .75 + r(12 + s) * .8, .9 + r(14 + s) * .9); }
        return 1.25 + r(16) * .25;
      }
      goal[0] = r(1) * .34; goal[1] = -.05 + r(2) * .4; goal[2] = .87 + r(3) * .07; goal[15] = .25 + r(4) * .5; stage.x = r(5) * .06; stage.z = r(6) * .09;
      for (const s of [0, 1]) { armTo(s, .55 + r(7 + s) * .75, .9 + r(9 + s) * 1.5, 1 + r(11 + s) * .95); const up = Math.floor(b * 2) % 2 === s; plant(s, up ? r(13 + s) * .14 : 0, (s ? .16 : -.16) + r(15 + s) * .05, up ? .08 + dice(k, 20) * .12 : 0); }
      return r(18) * .5;
    }

    // Two bones between a and c: where the joint goes, bending towards pole.
    function bend(a, c, one, two, pole, out) {
      v1.subVectors(c, a); let d = v1.length() || 1e-4; const most = (one + two) * .998; if (d > most) { c.copy(a).addScaledVector(v1, most / d); d = most; }
      v1.subVectors(c, a).divideScalar(d); const part = clamp((one * one + d * d - two * two) / (2 * one * d), -1, 1);
      v2.copy(pole).addScaledVector(v1, -pole.dot(v1)); if (v2.lengthSq() < 1e-6) v2.set(1, 0, 0); v2.normalize();
      return out.copy(a).addScaledVector(v1, one * part).addScaledVector(v2, one * Math.sqrt(1 - part * part));
    }

    /* The feet: each one stands still in the world until it is its turn to step ----------------------------------- */
    function walk(seconds, high, free) {
      const fast = Math.hypot(speed.x, speed.z), busy = fast > .35, rate = .95 + fast * .19, duty = mix(.62, .33, clamp(fast / 7)), wideness = mix(.105, .06, clamp(fast / 6)) + crouch * .3;
      if (busy) step = (step + rate * seconds) % 1; else step = Math.abs(step - .5) < .25 ? .5 : 0;
      if (stage.on) { feet.forEach((f, s) => { const [x, z, y] = soles[s]; v3.set(x, 0, z).applyQuaternion(rootOf); f.x = f.fx = place.x + v3.x; f.z = f.fz = place.z + v3.z; f.y = y; f.p = 1; f.down = y < .01; const low = y > .2 ? .35 : -Math.min(.7, y * 5); aim[ANKLE + s].set(x, SOLE + y, z); aim[TOE + s].set(x + TOES * Math.cos(low), SOLE + y - INSTEP + TOES * Math.sin(low), z + (s ? .012 : -.012)); }); return high; }
      feet.forEach((f, s) => {
        const side = s ? 1 : -1;
        // The spot under the hip, and how far ahead of it he lands.
        v3.set(crouch * .05 * side, 0, side * wideness).applyQuaternion(rootOf); const hx = place.x + v3.x, hz = place.z + v3.z, ahead = busy ? duty / rate * .5 : 0, wx = hx + speed.x * ahead, wz = hz + speed.z * ahead, phase = (step + s * .5) % 1, away = Math.hypot(f.x - hx, f.z - hz);
        if (away > 2 || !started) { f.x = f.fx = hx; f.z = f.fz = hz; f.down = true; f.p = 1; }
        if (f.down) { if (busy ? phase >= duty : away > .13 && feet[1 - s].down) { f.down = false; f.p = 0; f.fx = f.x; f.fz = f.z; f.long = busy ? (1 - duty) / rate : .24; } }
        if (!f.down) {
          f.p = Math.min(1, f.p + seconds / f.long); const p = f.p, ease = p * p * (3 - 2 * p);
          f.x = mix(f.fx, wx + (busy ? speed.x * (1 - p) * f.long : 0), ease); f.z = mix(f.fz, wz + (busy ? speed.z * (1 - p) * f.long : 0), ease); f.y = Math.sin(Math.pow(p, .8) * Math.PI) * (busy ? .05 + clamp(fast / 7.4) * .4 : .07);
          if (p >= 1) { f.down = true; f.y = 0; press -= .12 + fast * .05; }
        }
        // In the frame of the man himself.
        const ankle = aim[ANKLE + s], toe = aim[TOE + s]; ankle.set(f.x - place.x, 0, f.z - place.z); ankle.applyQuaternion(turnOf); ankle.y = SOLE + f.y;
        const point = f.down ? (busy ? -Math.max(0, phase / duty - .62) * 1.5 : 0) : -Math.sin(f.p * Math.PI) * .9 + (f.p > .7 ? (f.p - .7) * 1.2 : 0); toe.set(TOES * Math.cos(point), -INSTEP + TOES * Math.sin(point), 0); if (f.down && point < 0) { ankle.y += -.16 * Math.sin(point); } toe.add(ankle); toe.z += side * .012;
      });
      return high;
    }

    // From angles to eighteen points.
    const HANDS = [V(), V()], POLE = V();
    function shape({ sweep = 0, weapon, combo, under, reload, recoil, yaw, lift, legs, aimTilt, stuck }) {
      hipsQ.setFromEuler(e1.set(now[0] * .55, yaw, now[1] * .5)); chestQ.setFromEuler(e1.set(now[0], (weapon ? 0 : Math.abs(yaw) > 1.2 ? yaw : yaw * .8) + twist, now[1]));
      const flat = Math.abs(now[1]) > .8 || Math.abs(now[0]) > .8; if (flat) hipsQ.setFromEuler(e1.set(now[0], yaw, now[1]));
      const high = now[2] + lift, base = aim[PELVIS].set(stage.on ? stage.x : 0, high, stage.on ? stage.z : 0);
      if (legs < 1 && !flat) { // Low enough to reach the ground with both feet that are on it.
        let reach = high; feet.forEach((f, s) => { if (!f.down) return; const a = aim[ANKLE + s], side = Math.hypot(a.x - base.x, a.z - base.z - (s ? .09 : -.09)); reach = Math.min(reach, a.y + .04 + Math.sqrt(Math.max(.2, (THIGH + SHIN) ** 2 * .985 - side * side)) + lift); });
        sag = mix(sag, reach, .4); base.y = mix(sag + press * .5, high, legs);
      }
      const put = (i, q, from = PELVIS) => aim[i].copy(rest[i]).sub(rest[from]).applyQuaternion(q).add(aim[from]);
      put(SPINE, hipsQ); put(THROAT, chestQ, SPINE); for (const s of [0, 1]) { put(HIP + s, hipsQ); put(SHOULDER + s, chestQ, SPINE); }
      q1.setFromEuler(e1.set(-now[0] * .5, 0, now[15] - now[1] * .62)); aim[FACE].copy(rest[FACE]).sub(rest[THROAT]).applyQuaternion(q1).applyQuaternion(chestQ).add(aim[THROAT]);
      for (const s of [0, 1]) {
        const free = Math.max(legs, s ? kickLeg : 0), ankle = aim[ANKLE + s], toe = aim[TOE + s], knee = aim[KNEE + s];
        if (free < 1) { POLE.set(1, 0, (s ? .16 : -.16)); if (flat) POLE.applyQuaternion(hipsQ); v4.copy(ankle); bend(aim[HIP + s], ankle, THIGH, SHIN, POLE, knee); toe.add(v3.subVectors(ankle, v4)); }
        if (free > 0) {
          q1.setFromEuler(e1.set(now[3 + s * 3], 0, now[4 + s * 3])).premultiply(hipsQ); v3.set(0, -THIGH, 0).applyQuaternion(q1).add(aim[HIP + s]); knee.lerp(v3, free);
          q2.setFromEuler(e1.set(0, 0, now[5 + s * 3])); q1.multiply(q2); v3.add(v4.set(0, -SHIN, 0).applyQuaternion(q1)); ankle.lerp(v3, free); v4.set(TOES * Math.cos(-.35), TOES * Math.sin(-.35) - INSTEP, s ? .006 : -.006).applyQuaternion(q1); toe.lerp(v3.add(v4), free);
        }
      }
      for (const s of [0, 1]) {
        q1.setFromEuler(e1.set(now[9 + s * 3] - (s ? 1 : -1) * .1, 0, now[10 + s * 3])).premultiply(chestQ);
        aim[ELBOW + s].set(0, -ARM.upper, 0).applyQuaternion(q1).add(aim[SHOULDER + s]); q2.setFromEuler(e1.set(0, 0, now[11 + s * 3])); q1.multiply(q2); aim[WRIST + s].set(0, -ARM.lower, 0).applyQuaternion(q1).add(aim[ELBOW + s]);
      }
      if (weapon) {
        // Hands go to the weapon and the elbows follow.
        const { x, y, z, lx = .3, ly = -.03, long } = GRIPS[weapon] || GRIPS[1], dip = reload ? Math.sin(reload * 3.14) : 0, two = !tossed && (weapon === 6 || weapon > 9), level = aim[SHOULDER + 1].y; v4.set(Math.cos(aimTilt), Math.sin(aimTilt), 0);
        gunWay.set(v4.x, v4.y - dip * .55 + recoil * (long ? .1 : .3) + sagging.y, -dip * .3 + sagging.z).normalize();
        const right = HANDS[1].copy(aim[SHOULDER + 1]).add(v3.set(x, y, z)).addScaledVector(v4, -recoil * (long ? .06 : .09)); right.y -= dip * .1; if (!tossed) right.y += sagging.y * .22;
        if (sweep) { const q = Math.sin(sweep * 4.2), out = Math.cos(sweep * 4.2); right.set(.24 + out * .05, level - .44, .1 + q * .1); gunWay.set(.42 + out * .12, -1, q * .4).normalize(); }
        else if (two) swingAt(right, level, recoil, combo, under, weapon);
        if (weapon === 9 && !tossed) { const k = recoil ? 1 - recoil : 0, out = recoil ? k < .22 ? -k / .22 * .5 : Math.sin(Math.min(1, (k - .22) / .5) * 3.14) : 0; if (under) { right.set(.3 + out * .06, level - .28 - out * .34, .1); gunWay.set(.35, -1, -.08).normalize(); } else { right.set(.24 + out * .4, level - .24 + out * .1, .17 - out * .1); gunWay.set(1, .34 - Math.max(0, out) * .34 + aimTilt, -.16 + out * .12).normalize(); } }
        if (weapon === 7 || tossed) { const out = recoil ? Math.sin(Math.min(1, (1 - recoil) * 1.6) * 3.14) : 0; right.set(-.12 - Math.max(0, tossed - 1) * .24 + out * .62, level + .12 + out * .22, .24 - out * .1); gunWay.set(1, 1, 0).normalize(); }
        // The middle of the fist goes to the grip, and the wrist behind it, in line with the forearm.
        const blade = two || weapon === 9 || weapon === 7 || tossed; upOf.set(0, 1, 0).addScaledVector(gunWay, -gunWay.y).normalize();
        thumbs[1].copy(blade ? gunWay : v1.copy(upOf).addScaledVector(gunWay, .28).normalize()); POLE.set(-.25, -1, blade ? .5 : .55); grab(1, right, blade ? null : gunWay);
        if (two) { // Both fists around the handle, under each other.
          thumbs[0].copy(gunWay); HANDS[0].copy(right).addScaledVector(gunWay, sweep ? -.38 : weapon === 11 ? -.135 : -.098); POLE.set(-.1, -1, -.6); grab(0, HANDS[0], null);
        } else if (!blade) {
          const pistol = weapon === 5, top = weapon === 3, left = HANDS[0].copy(right).addScaledVector(gunWay, lx - dip * .16).addScaledVector(upOf, ly - dip * .1);
          if (pistol) { left.addScaledVector(upOf, -.012); left.z -= .03; thumbs[0].copy(thumbs[1]); } else if (!top) palmUp = true; else thumbs[0].copy(gunWay);
          POLE.set(-.1, -1, -.7); grab(0, left, pistol ? gunWay : null); palmUp = false;
        } else { goalHand.set(.24, level - .2, -.16); POLE.set(-.2, -1, -.5); aim[WRIST].copy(goalHand); bend(aim[SHOULDER], aim[WRIST], ARM.upper, ARM.lower, POLE, aim[ELBOW]); }
        gunUp.copy(upOf);
      }
    }
    // One hand around something: forearm first, then the hand at the end of it. ahead: the way the hand should rather look.
    const thumbs = [V(), V()], palms = [V(), V()], reach2 = [V(), V()], upOf = V(), goalHand = V(), gunUp = V(), gripAt = V(), poleKept = V(); let palmUp = false;
    function grab(s, to, ahead) {
      const f = reach2[s], n = palms[s]; f.subVectors(to, aim[SHOULDER + s]).normalize(); poleKept.copy(POLE);
      for (let k = 0; k < 2; k += 1) {
        if (ahead) f.lerp(ahead, .45);
        if (palmUp) { n.copy(upOf); f.addScaledVector(n, -f.dot(n)).normalize(); thumbs[s].crossVectors(n, f).multiplyScalar(s ? -1 : 1); } else { f.addScaledVector(thumbs[s], -f.dot(thumbs[s])).normalize(); if (s) n.crossVectors(thumbs[s], f); else n.crossVectors(f, thumbs[s]); }
        aim[WRIST + s].copy(to).addScaledVector(f, -.078).addScaledVector(n, -.022); bend(aim[SHOULDER + s], aim[WRIST + s], ARM.upper, ARM.lower, poleKept, aim[ELBOW + s]);
        if (!k) f.subVectors(aim[WRIST + s], aim[ELBOW + s]).normalize();
      }
    }
    // A long thing in two hands: from the right, back from the left, and then from over the head.
    // Somebody on the ground always gets it from above.
    function swingAt(right, level, recoil, combo, under, weapon) {
      const k = recoil ? 1 - recoil : 0, go = smooth(.2, .56, k), back = smooth(.72, 1, k), wind = smooth(0, .2, k);
      if (!recoil) { right.set(.24, level - .27, .13); gunWay.set(weapon === 6 ? .8 : -.1, weapon === 6 ? .62 : 1, weapon === 6 ? -.12 : .42).normalize(); return; }
      if (combo === 2 || under) { const q = mix(2.35, under ? -1.05 : -.55, go) * (1 - back * .3); right.set(.1 + Math.cos(q) * .4, level - .1 + Math.sin(q) * (under ? .5 : .42) + (under ? -.16 * go : 0), .07); gunWay.set(Math.cos(q - .1 + (1 - go) * .75), Math.sin(q - .1 + (1 - go) * .75), .03).normalize(); }
      else { const way = combo ? -1 : 1, q = way * mix(1.5, -1.35, go) * (.6 + .4 * wind); right.set(.16 + Math.cos(q) * .36, level - .2 - Math.sin(go * 3.14) * .05, .04 + Math.sin(q) * .34); gunWay.set(Math.cos(q + way * (1 - go) * .9), .22 - go * .2 + aimLow, Math.sin(q + way * (1 - go) * .9)).normalize(); }
      right.lerp(v1.set(.24, level - .27, .13), back * .8);
    }
    let aimLow = 0;
    // Per weapon: the right hand seen from the shoulder, and how far ahead of it the left hand is.
    const GRIPS = [null, { x: .24, y: -.1, z: -.09, lx: .26, ly: .02, long: 1 }, { x: .24, y: -.1, z: -.09, lx: .3, ly: .0, long: 1 }, { x: .16, y: -.32, z: .02, lx: .3, ly: .13, long: 1 }, { x: .24, y: -.09, z: -.09, lx: .28, ly: .0, long: 1 }, { x: .46, y: -.01, z: -.15, lx: .0, ly: -.02 }, {}, {}, { x: .16, y: -.08, z: -.02, lx: .22, ly: .0, long: 1 }, {}, {}, {}], gunWay = V();
    let twist = 0, tossed = 0;
    // Nobody in this league has any strength in his arms: the barrel hangs, swings after every step and
    // every turn, and flies up when it goes off. Where the bullets go is another matter.
    const sagging = V(), sagV = V(); let heading = null;
    function sag2(seconds, weapon, floppy, recoil, pace) {
      const now2 = Math.atan2(rootOf.y * rootOf.w * 2, 1 - 2 * rootOf.y * rootOf.y), dt = Math.min(.05, seconds); let turned = heading === null ? 0 : now2 - heading; turned = Math.atan2(Math.sin(turned), Math.cos(turned)); heading = now2;
      if (!weapon || !floppy || [6, 7, 9, 10, 11].includes(weapon)) { sagging.set(0, 0, 0); sagV.set(0, 0, 0); return; }
      const heavy = weapon === 3 || weapon === 8 ? 1.25 : weapon === 5 ? 1.1 : 1, rest2 = -.3 * heavy * Math.min(1.5, floppy);
      if (recoil > .9) { sagV.y += 5.5 / heavy; sagV.z += (Math.random() - .5) * 5; }
      if (dt > 0) for (let n = 0; n < 2; n += 1) { const d2 = dt / 2; sagV.y += ((rest2 - sagging.y) * 85 - sagV.y * 4.2 + Math.sin(step * 12.566) * pace * 9 - rush.y * .4) * d2; sagV.z += (-sagging.z * 70 - sagV.z * 3.6 + Math.sin(step * 6.283) * pace * 11) * d2; sagV.z += turned * 2.6 / 2; sagging.addScaledVector(sagV, d2); }
      sagging.y = clamp(sagging.y, -.95, .8); sagging.z = clamp(sagging.z, -.75, .75);
    }

    /* The body itself: every point has weight, and muscles pull -------------------------------------------------------- */
    function live(seconds, floppy, quick, armedNow, broke, slap, spasm, stiff) {
      const parts = Math.min(grain ? 4 : 7, Math.max(1, Math.ceil(seconds / (grain || .0085)))), dt = Math.min(.06, seconds) / parts, loose = floppy > 1 ? .5 : .82;
      for (let i = 0; i < POINTS; i += 1) move[i].subVectors(aim[i], was[i]).divideScalar(Math.max(.004, seconds)).clampLength(0, 14);
      for (let k = 0; k < parts; k += 1) {
        const all = limp ? stiff * .8 : tone, part = (k + 1) / parts;
        for (let i = 0; i < POINTS; i += 1) {
          const p = at[i], v = old[i], isArm = i >= ELBOW && i < HIP, isLeg = i >= HIP; v4.copy(p);
          // A broken limb only hangs on; without any bones at all only the hips are still carried.
          const snapped = broke && (isArm && broke >> (i & 1) & 1 || i >= KNEE && broke >> 2 + (i & 1) & 1), firm = all * (snapped ? .1 : 1) * (slap ? i === PELVIS ? 1 : i === SPINE ? .62 : i < SHOULDER ? .34 : .07 : 1);
          if (spasm) { const jerk2 = Math.max(0, Math.sin(clock * 31 + i * 2.4) * Math.sin(clock * 7.3 + i)) * spasm; v.x += Math.sin(clock * 57 + i * 5) * jerk2 * 95 * dt; v.y += Math.sin(clock * 63 + i * 3) * jerk2 * 80 * dt + jerk2 * 12 * dt; v.z += Math.cos(clock * 53 + i * 4) * jerk2 * 95 * dt; }
          const w = PULL[i] * (isArm ? armedNow ? armedNow : quick ? 1.9 : loose : isLeg ? quick ? 1.25 : 1 : armedNow ? 1.25 : mix(1, loose, .5)), b = armedNow && !isLeg ? .9 : quick ? Math.max(.62, BRAKE[i]) : BRAKE[i] * (floppy > 1 ? .7 : 1), force = w * w * firm * firm;
          v3.copy(was[i]).lerp(aim[i], part);
          v.x += ((v3.x - p.x) * force - (v.x - move[i].x) * 2 * b * w * firm - rush.x * (limp ? 1 : .62)) * dt; v.y += ((v3.y - p.y) * force - (v.y - move[i].y) * 2 * b * w * firm - 9.8 * (1 - firm * .88) - rush.y * .5) * dt; v.z += ((v3.z - p.z) * force - (v.z - move[i].z) * 2 * b * w * firm - rush.z * (limp ? 1 : .62)) * dt;
          if (limp) { const h = at[PELVIS], far = Math.hypot(h.x, h.z), pull = far > .25 ? (far - .25) / far * 22 * dt : 0; v.x -= h.x * pull + v.x * Math.min(.5, pull * .12); v.z -= h.z * pull + v.z * Math.min(.5, pull * .12); }
          if (whirl && i !== PELVIS) { const h = at[PELVIS], hv = old[PELVIS], g2 = Math.min(1, dt * 11), rx = p.x - h.x, ry = p.y - h.y, rz = p.z - h.z, out3 = splay && i >= ELBOW ? 5 : 0; v.x += (hv.x + spin.y * rz - spin.z * ry + rx * out3 - v.x) * g2; v.y += (hv.y + spin.z * rx - spin.x * rz + ry * out3 - v.y) * g2; v.z += (hv.z + spin.x * ry - spin.y * rx + rz * out3 - v.z) * g2; }
          p.addScaledVector(v, dt); held[i].copy(v4);
        }
        for (let n = 0; n < 4; n += 1) {
          for (const [a, b, short, firmness] of LINKS) { const p = at[a], q = at[b], long = b >= ELBOW && b !== HIP && b !== HIP + 1 || b === HEAD2 ? short * rubber : short; v1.subVectors(q, p); const d = v1.length() || 1e-4; v1.multiplyScalar((d - long) / d * .5 * firmness); p.add(v1); q.sub(v1); }
          for (const [a, b, long] of APART) { const p = at[a], q = at[b]; v1.subVectors(q, p); const d = v1.length() || 1e-4; if (d >= long) continue; v1.multiplyScalar((d - long) / d * .5); p.add(v1); q.sub(v1); }
          if ((limp || tone < .8 || slap) && !broke) hinges();
          for (let i = 0; i < POINTS; i += 1) if (at[i].y < RADIUS[i]) at[i].y = RADIUS[i];
          // Somebody has hold of him there.
          if (nailed && limp) for (const [i, x, y, z, tight] of nailed) at[i].lerp(v1.set(x, y, z), tight);
        }
        for (let i = 0; i < POINTS; i += 1) {
          const v = old[i].subVectors(at[i], held[i]).divideScalar(dt), low = at[i].y <= RADIUS[i] + .004;
          // On the grass he slides with friction, not with the frame he is drawn in.
          if (low && (limp || i < ANKLE)) { const rub = Math.exp(-dt * 7); v.x = (v.x + speed.x / SIZE) * rub - speed.x / SIZE; v.z = (v.z + speed.z / SIZE) * rub - speed.z / SIZE; if (v.y < 0) v.y *= -.2; }
          v.clampLength(0, 22);
        }
      }
    }
    const held = Array.from({ length: POINTS }, V), spin = V(), HEAD2 = 3; let nailed = null, grain = 0, whirl = 0, splay = 0, stretchy = 1, rubber = 1;
    // Knees bend backwards and elbows forwards, whatever happens.
    function hinges() {
      v2.subVectors(at[HIP + 1], at[HIP]); v1.subVectors(at[SPINE], at[PELVIS]); v3.crossVectors(v1, v2).normalize();
      for (const s of [0, 1]) { const a = at[HIP + s], b = at[KNEE + s], c = at[ANKLE + s]; v1.addVectors(a, c).multiplyScalar(.5); v2.subVectors(b, v1); const wrong = .015 - v2.dot(v3); if (wrong > 0) { b.addScaledVector(v3, wrong * .5); a.addScaledVector(v3, -wrong * .25); c.addScaledVector(v3, -wrong * .25); } }
      v2.subVectors(at[SHOULDER + 1], at[SHOULDER]); v1.subVectors(at[THROAT], at[SPINE]); v3.crossVectors(v1, v2).normalize();
      for (const s of [0, 1]) { const a = at[SHOULDER + s], b = at[ELBOW + s], c = at[WRIST + s]; v1.addVectors(a, c).multiplyScalar(.5); v2.subVectors(b, v1); const wrong = v2.dot(v3) - .01; if (wrong > 0) { b.addScaledVector(v3, -wrong * .4); c.addScaledVector(v3, wrong * .4); } }
    }

    // Skin over the points: every bone turns to where its points are.
    const turnBone = BONES.map(Q), local = Array.from({ length: POINTS }, V), lookQ = Q(), GONE = [["armL", "foreL", "fistL"], ["armR", "foreR", "fistR"], ["thighL", "shinL", "footL"], ["thighR", "shinR", "footR"], ["head"]].map(list => list.map(name => N[name])), OWNER = FLESH.map(([, , , , , bone]) => GONE.findIndex(list => list.includes(N[bone]))), JOINT = [SHOULDER, SHOULDER + 1, HIP, HIP + 1, THROAT], PIVOT = [PELVIS, SPINE, THROAT, SHOULDER, SHOULDER + 1, ELBOW, ELBOW + 1, WRIST, WRIST + 1, HIP, HIP + 1, KNEE, KNEE + 1, ANKLE, ANKLE + 1];
    let gripping = 0; const handRest = [0, 1].map(s => { const f = dirs.fore[s].clone(), n = new THREE.Vector3(0, 0, s ? -1 : 1); n.addScaledVector(f, -n.dot(f)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, new THREE.Vector3().crossVectors(f, n))).invert(); });
    const setBone = (i, q, p, from, size = ONE) => { v4.copy(from).multiply(size).applyQuaternion(q); bones[i].matrix.compose(v3.copy(p).sub(v4), q, size); };
    function wear2() {
      for (let i = 0; i < POINTS; i += 1) local[i].copy(at[i]).applyQuaternion(turnOf);
      upright(turnBone[N.pelvis], v4.subVectors(local[SPINE], local[PELVIS]), local[HIP + 1].clone().sub(local[HIP])).multiply(spineRest); upright(turnBone[N.chest], v4.subVectors(local[THROAT], local[SPINE]), local[SHOULDER + 1].clone().sub(local[SHOULDER])).multiply(chestRest);
      const point = (name, parent, a, b, dir) => { q1.copy(parent).invert(); v1.subVectors(local[b], local[a]).normalize().applyQuaternion(q1); return turnBone[name].setFromUnitVectors(dir, v1).premultiply(parent); };
      point(N.head, turnBone[N.chest], THROAT, FACE, dirs.neck).multiply(lookQ);
      for (const s of [0, 1]) {
        point(N.armL + s, turnBone[N.chest], SHOULDER + s, ELBOW + s, dirs.arm[s]); point(N.foreL + s, turnBone[N.armL + s], ELBOW + s, WRIST + s, dirs.fore[s]); turnBone[N.fistL + s].copy(turnBone[N.foreL + s]);
        // Around a weapon the hand turns to it, and the forearm turns along halfway: skin does not wring.
        if (gripping & 1 + s) { v1.copy(reach2[s]); v2.copy(palms[s]); q2.setFromRotationMatrix(frame.makeBasis(v1, v2, v3.crossVectors(v1, v2))).multiply(handRest[s]); turnBone[N.fistL + s].slerp(q2, .92); q1.copy(turnBone[N.foreL + s]).slerp(q2, .5); v1.copy(dirs.fore[s]).applyQuaternion(q1); v2.subVectors(local[WRIST + s], local[ELBOW + s]).normalize(); turnBone[N.foreL + s].copy(q1).premultiply(q2.setFromUnitVectors(v1, v2)); }
        point(N.thighL + s, turnBone[N.pelvis], HIP + s, KNEE + s, dirs.thigh[s]); point(N.shinL + s, turnBone[N.thighL + s], KNEE + s, ANKLE + s, dirs.shin[s]); point(N.footL + s, turnBone[N.shinL + s], ANKLE + s, TOE + s, dirs.toe[s]);
      }
      const off = lost | hidden;
      for (let i = 0; i < BONES.length; i += 1) { const l = off ? GONE.findIndex((list, k) => off >> k & 1 && list.includes(i)) : -1; if (l < 0) setBone(i, turnBone[i], local[PIVOT[i]], rest[PIVOT[i]]); else setBone(i, turnBone[N.chest], local[JOINT[l]], rest[JOINT[l]], NONE); }
      root.updateWorldMatrix(false, false); bones.forEach((bone, i) => { if (i < BONES.length) bone.matrixWorld.multiplyMatrices(root.matrixWorld, bone.matrix); });
    }
    // Flesh: each lump hangs on a spring in the world, so it stays behind, swings through and goes flat on the ground.
    function jiggle(seconds, amount) {
      const parts = Math.min(4, Math.max(1, Math.ceil(seconds / .012))), dt = Math.min(.05, seconds) / parts;
      soft.forEach((item, k) => {
        const bone = bones[item.bone], target = v1.copy(item.home).applyMatrix4(bone.matrixWorld), out = bones[BONES.length + k];
        if (!amount || item.at.distanceToSquared(target) > 1.2) { item.at.copy(target); item.v.set(0, 0, 0); }
        const stiff = 330 / (.6 + item.loose * 1.05) / (amount > 1 ? 2.4 : 1.15), brake = amount > 1 ? 3 : 5.2;
        for (let n = 0; n < parts; n += 1) { item.v.x += ((target.x - item.at.x) * stiff - item.v.x * brake) * dt; item.v.y += ((target.y - item.at.y) * stiff - item.v.y * brake) * dt; item.v.z += ((target.z - item.at.z) * stiff - item.v.z * brake) * dt; item.at.addScaledVector(item.v, dt); }
        item.off.subVectors(item.at, target); const most = item.wide * (amount > 1 ? 1.4 : .95) * SIZE; if (item.off.length() > most) { item.off.setLength(most); item.at.copy(target).add(item.off); }
        const floor = item.wide * .55 - target.y - item.off.y; if (floor > 0) { item.off.y += Math.min(floor, most); item.v.y = Math.max(0, item.v.y); }
        if (OWNER[k] >= 0 && (lost | hidden) >> OWNER[k] & 1) { out.matrix.copy(bone.matrix); return; }
        v2.copy(item.off).applyQuaternion(turnOf).divideScalar(SIZE); out.matrix.copy(bone.matrix); out.matrix.elements[12] += v2.x; out.matrix.elements[13] += v2.y; out.matrix.elements[14] += v2.z;
      });
    }

    // Every frame. speed in metres a second; the rest is 0 to 1 unless noted.
    // floppy: 0 stiff, 1 loose, 2 jelly. limp: no muscle at all, push is how he is thrown.
    function pose({ reel = 0, floppy = 1, limp: out = false, push = null, weapon = 0, reload = 0, recoil = 0, jelly = 0, dance = 0, beat = 0, luck = 0, speed: pace0 = 0, seconds = 0, time = 0, hold = 0, lift = 0, kick = 0, soft: gentle = false, head: nod = 0, slide = 0, jab = 0, down = 0, dive = 0, joy = 0, throwing = 0, holding = 0, stance = 0, still: fixed = false, tilt: aimTilt = 0, eye = null, punch = 0, hand = 0, neck = 0, kneel = 0, guard = 0, slack = 0, rough = 0, phone = 0, ninja = 0, sweep = 0, stomp = 0, slap = 0, air = 0, spasm = 0, stiff = 0, crawl = 0, broke = 0, combo = 0, low: under = 0, tired = 0, toss = 0, chest = 0, haul = 0, aloft = 0, squat = 0, pins = null }) {
      nailed = pins;
      // Nobody to point it at: it dangles from his hand like a wet fish.
      // A first frame can come from before the clock started; time never runs backwards here.
      seconds = Math.max(0, seconds) || 0;
      loose2 = slack && weapon && !reload && !recoil ? 1 : 0; if (loose2) weapon = 0;
      grain = rough; clock = time; rootOf.copy(root.quaternion); turnOf.copy(rootOf).invert();
      // How he moves over the pitch, and what that does to him.
      before.copy(place); place.copy(root.position).divideScalar(SIZE); place.y = 0; v1.subVectors(place, before);
      if (!started || v1.length() > 1.5) { v1.set(0, 0, 0); started = started && v1.length() < 1; speed.set(0, 0, 0); }
      const steady = seconds > 0 ? 1 - Math.exp(-seconds * 16) : 0; jerk.copy(speed); if (seconds > 0) speed.lerp(v2.copy(v1).divideScalar(seconds).clampLength(0, 14), steady);
      if (seconds > 0) rush.lerp(v2.subVectors(speed, jerk).divideScalar(seconds).clampLength(0, 34), .5); else rush.set(0, 0, 0);
      const fast = Math.hypot(speed.x, speed.z), run = Math.min(1, fast / 6.2), moving = Math.min(1, fast / 1.1); facing.copy(speed).applyQuaternion(turnOf); const swing = Math.sin(step * 6.283), bias = clamp(facing.x / (fast || 1), -1, 1);
      v4.copy(rush).applyQuaternion(turnOf); bounce += (-press * 230 - bounce * 15) * Math.min(.03, seconds); press = clamp(press + bounce * Math.min(.03, seconds), -.16, .1);
      goal[0] = clamp(v4.z * .012, -.24, .24) + Math.sin(time * .9) * .012; goal[1] = -(.03 + run * .2) * moving * bias - clamp(v4.x * .011, -.24, .24) + Math.sin(time * 1.6) * .012; goal[2] = .955 - run * .035;
      for (const s of [0, 1]) { const way = s ? -1 : 1; goal[3 + s * 3] = 0; goal[4 + s * 3] = .1; goal[5 + s * 3] = -.15; goal[9 + s * 3] = (s ? -1 : 1) * (.05 + run * .12); goal[10 + s * 3] = way * swing * (.28 + run * .85) * moving + Math.sin(time * 1.7 + s) * .03; goal[11 + s * 3] = .22 + (.3 + run * 1.05) * moving; }
      goal[15] = nod ? -.4 : 0; twist = -swing * run * .22 * bias; let legs = 0, legOne = 0, low = 0;
      if (stance) { goal[1] = -.26; goal[2] = .82; low = .4; for (const s of [0, 1]) { goal[9 + s * 3] = s ? -.6 : .6; goal[10 + s * 3] = .5 + Math.sin(time * 6 + s * 2) * .08; goal[11 + s * 3] = .55; } }
      if (hold) { legOne = 1; goal[6] = 0; goal[7] = -.35 - hold * .7; goal[8] = -.5 - hold * 1.15; goal[1] = -.1 + hold * .16; goal[9] = .3 + hold * .6; goal[10] = .55 * hold; goal[13] = -.75 * hold; twist = hold * .3; }
      if (kick && !nod) { const k = Math.sin(kick * 3.14) * .3 + kick; legOne = 1; goal[7] = (gentle ? .8 : 1.5) * k; goal[8] = -.08; goal[6] = gentle ? -.25 : 0; goal[1] = gentle ? -.05 : .14; goal[10] = .9 * kick; goal[13] = -.9 * kick; goal[9] = .6; twist = -kick * .35; }
      if (nod) { goal[1] = .28 - nod * .75; goal[9] = .7; goal[12] = -.7; }
      // A fist, left and right in turn, with the whole trunk behind it.
      if (punch) { const k = Math.sin(Math.min(1, (1 - punch) * 1.5) * 3.14), o = 9 + (hand ? 3 : 0), q = 9 + (hand ? 0 : 3), way = hand ? 1 : -1; goal[o] = way * .1; goal[o + 1] = .5 + k * 1.15; goal[o + 2] = 2 - k * 1.95; goal[q] = -way * .15; goal[q + 1] = .75; goal[q + 2] = 2.1; twist = way * (k * .75 - .3); goal[1] = -.12 - k * .22; goal[2] = .9; low = .3; }
      // Fists up in front of his chin, dancing from one foot to the other.
      else if (guard && !weapon) { const hop = Math.sin(time * 8); for (const s of [0, 1]) { goal[9 + s * 3] = (s ? 1 : -1) * .14; goal[10 + s * 3] = .85 + (s ? .1 : -.05) + hop * .06; goal[11 + s * 3] = 2.15; } goal[1] = -.2; goal[2] = .92 + Math.abs(hop) * .03; twist = -.35; low = .3; }
      // On his knees next to somebody, both hands on a chest, pushing.
      if (kneel) { legs = 1; const push2 = Math.sin(time * 11) * .5 + .5; goal[2] = .53 - push2 * .02; goal[1] = -.62 - push2 * .12; for (const s of [0, 1]) { goal[3 + s * 3] = s ? .16 : -.16; goal[4 + s * 3] = .35 + s * .5; goal[5 + s * 3] = -2.1; goal[9 + s * 3] = s ? -.22 : .22; goal[10 + s * 3] = .95 + push2 * .15; goal[11 + s * 3] = .12; } }
      // The heel: knee up to the chest, and down with everything he weighs.
      if (stomp) { const k = 1 - stomp, high = k < .4 ? k / .4 : Math.max(0, 1 - (k - .4) / .14); legOne = 1; goal[6] = -.05; goal[7] = .35 + high * 1.1; goal[8] = -.35 - high * 1.75; goal[2] = .97 - (1 - high) * .16; goal[1] = -.1 - (1 - high) * .32; goal[9] = .7 + high * .4; goal[12] = -.7 - high * .4; goal[10] = goal[13] = .3 + high * .9; }
      if (air && !kick) { legs = 1; goal[4] = 1.05; goal[5] = -1.6; goal[7] = -.15; goal[8] = -1.3; goal[9] = 1.15; goal[12] = -1.15; goal[10] = .9; goal[13] = .5; goal[1] = -.12; }
      if (air && kick) { legs = 1; goal[7] = 1.62; goal[8] = -.04; goal[4] = .7; goal[5] = -1.9; goal[1] = .62; goal[9] = 1; goal[12] = -1; goal[10] = .5; goal[13] = -.6; }
      if (tired && !weapon && !kick && !hold && !punch && !stomp) { const puff = Math.sin(time * 5.2); goal[1] -= (.52 + puff * .06) * tired; goal[2] -= .05 * tired; goal[15] = -.3 * tired; if (moving < .3) { for (const s of [0, 1]) { goal[10 + s * 3] = .3 * tired; goal[11 + s * 3] = .2; } } }
      if (broke & 12) { goal[0] += (broke & 4 ? -.2 : .2) * (.6 + Math.abs(swing) * .8); goal[2] -= .05; }
      // Flat out: bent forward, with both arms straight out behind him.
      if (ninja && !kick && !punch && !hold) { goal[1] = goal[1] * .4 - .5 * ninja; goal[2] -= .05 * ninja; goal[15] = .12; twist *= .35; if (!weapon) for (const s of [0, 1]) { goal[9 + s * 3] = (s ? -1 : 1) * .2; goal[10 + s * 3] = -.98 + swing * (s ? -.06 : .06); goal[11 + s * 3] = .06; } }
      if (slap) { goal[1] = -.35 * run + Math.sin(time * 9) * .3; goal[0] = Math.sin(time * 6.3) * .34; goal[2] = .66 + Math.abs(Math.sin(time * 9)) * .16; legs = .85; goal[4] = -.5 * run; goal[7] = -.75 * run; goal[5] = -.5; goal[8] = -.7; twist = Math.sin(time * 7) * .5; }
      if (jab) { legs = 1; goal[7] = .95; goal[8] = -.2; goal[4] = -.25; goal[5] = -.7; goal[2] = .85; goal[1] = .08; goal[9] = .6; goal[12] = -.6; }
      if (joy) { const high = 2.55 + Math.sin(time * 9) * .25; goal[10] = goal[13] = high; goal[9] = .35; goal[12] = -.35; goal[11] = goal[14] = .15; if (fast < 1) lift += Math.abs(Math.sin(time * 7)) * .2; }
      if (throwing) { goal[10] = goal[13] = kick ? 1.6 : 2.75; goal[11] = goal[14] = kick ? .1 : 1.1; goal[9] = -.12; goal[12] = .12; goal[1] = kick ? -.2 : .14; }
      // Dragging: one arm straight back, leaning into it. Lifting: both arms up, and the back hollow.
      if (haul) { goal[12] = -.2; goal[13] = -.85; goal[14] = .12; goal[1] -= .24; goal[2] -= .03; twist = -.25; }
      if (squat) { legs = 1; const push3 = Math.sin(time * 9) * .5 + .5; goal[2] = .56 - push3 * .03; goal[1] = -.5 - push3 * .08; goal[15] = .25; for (const s of [0, 1]) { goal[3 + s * 3] = s ? .34 : -.34; goal[4 + s * 3] = 1.35; goal[5 + s * 3] = -2.05; goal[9 + s * 3] = s ? -.2 : .2; goal[10 + s * 3] = .95; goal[11 + s * 3] = .7; } }
      if (aloft) { goal[1] = .1 + Math.sin(time * 14) * .025 * aloft; goal[2] = .9; low = .35; twist = 0; for (const s of [0, 1]) { goal[9 + s * 3] = (s ? -1 : 1) * .12; goal[10 + s * 3] = 2.95 + Math.sin(time * 17 + s) * .03 * aloft; goal[11 + s * 3] = .22; } }
      // And there he goes.
      if (throwing > 1) { goal[10] = goal[13] = 1.35; goal[11] = goal[14] = .05; goal[9] = -.05; goal[12] = .05; goal[1] = -.5; low = .3; }
      if (holding) { goal[10] = goal[13] = .95; goal[11] = goal[14] = 1; goal[9] = -.2; goal[12] = .2; }
      if (slide) { legs = 1; goal[1] = 1.12; goal[2] = .22; goal[4] = -.5; goal[5] = -1.5; goal[7] = .42; goal[8] = -.05; goal[10] = -.9; goal[13] = -.7; goal[9] = .4; goal[12] = -.4; goal[15] = -.5; }
      if (dive) { legs = 1; goal[0] = dive * 1.32; goal[1] = 0; goal[2] = .62; goal[10] = goal[13] = 2.9; goal[9] = goal[12] = 0; goal[11] = goal[14] = .1; goal[4] = .25; goal[5] = -.5; goal[7] = -.15; goal[8] = -.25; }
      // Getting up again: over one knee.
      if (down && !dive) { const flat = clamp(down / 14); legs = flat > .5 ? 1 : flat * 2; goal[0] = .3 * flat; goal[1] = -1.2 * flat; goal[2] = mix(.8, .2, flat); goal[4] = 1.3 * flat; goal[5] = -1.9 * flat; goal[7] = .2; goal[8] = -1.3 * flat; goal[10] = goal[13] = 1.5 * flat; goal[9] = .3; goal[12] = -.3; goal[11] = goal[14] = .5; }
      // On his belly over the grass, one arm reaching out in front of him.
      if (crawl) { const w = time * 2.6, a = Math.sin(w), b = Math.sin(w + 3.14); legs = 1; goal[0] = a * .14; goal[1] = -1.42; goal[2] = .17; goal[15] = .75 + Math.sin(time * 1.7) * .2; goal[9] = .3; goal[12] = -.3; goal[10] = 2.35 + a * .55; goal[13] = 2.35 + b * .55; goal[11] = .5 - a * .4; goal[14] = .5 - b * .4; goal[3] = .25; goal[6] = -.25; goal[4] = Math.max(0, b) * .7; goal[7] = Math.max(0, a) * .7; goal[5] = -Math.max(0, b) * 1.2; goal[8] = -Math.max(0, a) * 1.2; twist = a * .2; }
      stage.on = false; fate = luck; const yaw = dance && !down && !slide ? dancing(dance, beat) : 0; if (dance && !down && !slide) { legs = stage.on ? 0 : 1; twist = 0; }
      if (reel) { const sway = Math.sin(time * 13) * reel; goal[0] = sway * .42; goal[1] = -.34 * reel + Math.cos(time * 9) * .22 * reel; goal[9] = .5 + reel * .8; goal[12] = -.5 - reel * .8; goal[10] = Math.sin(time * 17) * 1.1 * reel; goal[13] = Math.cos(time * 15) * 1.1 * reel; goal[15] = Math.sin(time * 11) * .5 * reel; tone = Math.min(tone, 1 - reel * .5); }
      if (weapon && !slide && !down) { goal[1] = goal[1] * .5 - .05 + recoil * .1; goal[15] = -.04; const wide = weapon === 6 || weapon > 9, k = recoil ? 1 - recoil : 0; twist = twist * .3 + (toss ? mix(-.6, .5, smooth(.05, .5, k)) : wide && recoil && combo !== 2 && !under ? (combo ? 1 : -1) * mix(-.75, .85, smooth(.12, .62, k)) : wide ? .12 : weapon === 7 || weapon === 9 ? -.12 : weapon === 5 ? -.25 : -.5);
        if (wide && recoil && !toss && (combo === 2 || under)) { const fall = smooth(.25, .62, k); goal[1] = .16 - fall * (under ? .95 : .5); goal[2] -= fall * (under ? .2 : .07); } }
      // On the phone. He looks up while he waits.
      if (phone) { goal[12] = -.32; goal[13] = 1.15; goal[14] = 2.55; goal[15] = .3; }
      if (sweep) { goal[1] = -.24; goal[15] = -.2; twist = Math.sin(sweep * 4.2) * .16; }
      if (flail > .02) { goal[9] += .9 * flail; goal[12] -= .9 * flail; goal[10] += Math.sin(time * 15) * flail; goal[13] += Math.cos(time * 14) * flail; }
      // Both hands on his throat, and it does not help.
      if (neck && !down) { goal[1] = -.3 + Math.sin(time * 7) * .1; goal[0] = Math.sin(time * 4.3) * .16; goal[15] = .1; for (const s of [0, 1]) { goal[9 + s * 3] = s ? .12 : -.12; goal[10 + s * 3] = 1.02 + Math.sin(time * 19 + s) * .05; goal[11 + s * 3] = 2.2; } }
      // Both hands on his chest, bent over, looking for something to hold on to.
      if (chest && !down) { goal[1] = -.3 + Math.sin(time * 2.6) * .16; goal[0] = Math.sin(time * 1.9) * .2; goal[2] = .9 + Math.sin(time * 3.1) * .03; low = .3; goal[15] = .34 + Math.sin(time * 5) * .1; for (const s of [0, 1]) { goal[9 + s * 3] = s ? .34 : -.34; goal[10 + s * 3] = .62 + Math.sin(time * 9 + s) * .06; goal[11 + s * 3] = 2.05; } }
      const weak = (reel && !neck && !chest) || flail > .1, part = fixed ? 1 : 1 - Math.exp(-seconds * (kick || jab || dive || dance || punch || stomp ? 26 : slide ? 18 : 13)); for (let i = 0; i < 16; i += 1) now[i] += (goal[i] - now[i]) * (i > 2 && i < 9 && (legs || legOne) && !dance && !crawl ? Math.max(part, 1 - Math.exp(-seconds * 34)) : part);
      crouch = mix(crouch, low, Math.min(1, seconds * 8)); legsNow = fixed ? legs : mix(legsNow, legs, Math.min(1, seconds * 14)); kickLeg = fixed ? 0 : mix(kickLeg, legOne, Math.min(1, seconds * (legOne ? 30 : 10)));
      for (let i = 0; i < POINTS; i += 1) was[i].copy(aim[i]);
      walk(seconds, 0); tossed = toss; sag2(seconds, weapon, floppy, recoil, Math.min(1, fast / 8)); shape({ sweep, weapon: slide || down || dive || slap ? 0 : weapon, combo, under, reload, recoil, yaw, lift: lift / SIZE, legs: legsNow, aimTilt });
      for (let i = 0; i < POINTS; i += 1) aim[i].applyQuaternion(rootOf);
      // Watching the ball, or whatever he is asked to look at.
      let lookTo = 0, nodTo = 0; if (eye && !out && !dance) { v1.set(eye.x - root.position.x, eye.y - 1.7 * SIZE * .95, eye.z - root.position.z).applyQuaternion(turnOf); lookTo = clamp(-Math.atan2(v1.z, v1.x), -1.15, 1.15) * (Math.abs(Math.atan2(v1.z, v1.x)) > 2.5 ? 0 : 1); nodTo = clamp(Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -.6, .7); }
      look += (lookTo - look) * Math.min(1, seconds * 7); tilt += (nodTo - tilt) * Math.min(1, seconds * 7); lookQ.setFromEuler(e1.set(0, look * .85 - twist * .8, tilt * .8, "YZX")); e1.order = "XYZ"; eyes.forEach(item => { item.rotation.set(0, clamp(lookTo * .35, -.4, .4), clamp(nodTo * .3, -.3, .3)); });

      mend();
      const wasLimp = limp; limp = out && !!floppy && !crawl; if (stiff && limp) stretch();
      if (fixed || !floppy || !started) { for (let i = 0; i < POINTS; i += 1) { at[i].copy(aim[i]); old[i].set(0, 0, 0); was[i].copy(aim[i]); } started = true; }
      else if (seconds > 0) {
        if (limp && !wasLimp) { const { x = 0, y = 0, z = 0 } = push || {}, wild = floppy; for (let i = 0; i < POINTS; i += 1) { const high = at[i].y - .5, any = i >= ELBOW ? 1.8 * wild : .4; old[i].x += x * high * .8 + (Math.random() - .5) * any; old[i].y += y * .8 + (Math.random() - .5) * any; old[i].z += z * high * .8 + (Math.random() - .5) * any; }
          // Sent flying: now and then the body does something no body should do.
          const might = Math.hypot(x, y, z); whirl = 0; rubber = 1; if (might > 8 && Math.random() < (might > 15 ? .95 : .5)) { const flat = Math.hypot(x, z) || 1, kind2 = Math.floor(Math.random() * 5), hard = 9 + Math.random() * 11; whirl = 1.1 + Math.random() * .7; spin.set(z / flat * hard, 0, -x / flat * hard); if (kind2 === 1) spin.set(0, hard * 1.5 * (Math.random() < .5 ? -1 : 1), 0); else if (kind2 === 2) spin.set(x / flat * hard * 1.3, 0, z / flat * hard * 1.3); splay = kind2 === 1 || kind2 === 3 ? 1 : 0; if (kind2 === 4 || might > 15 && Math.random() < .5) stretchy = 1.55 + Math.random() * .75; else stretchy = 1; } }
        if (!limp) { whirl = 0; stretchy = 1; } whirl = Math.max(0, whirl - seconds); rubber = whirl ? 1 + (stretchy - 1) * (.65 + .35 * Math.sin(time * 19)) * Math.min(1, whirl * 2.5) : 1;
        if (limp) tone = .04; else if (slap) tone = .8; else tone += ((weak ? .62 : 1) - tone) * Math.min(1, seconds * (wasLimp || tone < .35 ? 2.1 : 3.6)); flail = Math.max(0, flail - seconds * 1.7);
        live(seconds, floppy, !!(kick || jab || dive || dance || slide || punch || stomp || air), weapon && !slide && !down && !slap ? [6, 7, 9, 10, 11].includes(weapon) ? 2.7 : 1.7 : 0, broke, slap, spasm, stiff);
      }
      // Dirt comes by itself.
      if (seconds > 0) {
        if (limp || slide || (down && at[PELVIS].y < .3)) dirt.x = Math.min(1.25, dirt.x + seconds * (.16 + fast * .11)); else dirt.x = Math.min(1.25, dirt.x + seconds * fast * .0011);
        dirt.z = clamp(dirt.z + seconds * (fast > 4 ? .012 : -.004)); dirt.y = Math.max(0, dirt.y - seconds * .004);
      }
      { const busy = weapon && !slide && !down && !dive && !slap && !limp; gripping = busy ? toss ? 2 : [6, 10, 11].includes(weapon) || ![7, 9].includes(weapon) ? 3 : 2 : 0; }
      wear2(); jiggle(seconds, fixed ? 0 : jelly);
      const grip = paint.uGrip.value, tight = (weapon && !slide && !down) || punch ? 1 : fast > 4 ? .62 : keeper || dive || holding || throwing ? .05 : .26; grip.x += ((weapon === 7 || weapon === 9 ? .5 : tight) - grip.x) * Math.min(1, seconds * 12 + (fixed ? 1 : 0)); grip.y += (tight - grip.y) * Math.min(1, seconds * 12 + (fixed ? 1 : 0));
      if (gun) { const s = local[WRIST + 1], way = weapon ? gunWay : phone ? v2.set(.15, 1, 0).normalize() : dangle(seconds, s); const real = gripping & 2; if (real) { v1.copy(way); v2.copy(gunUp).addScaledVector(v1, -gunUp.dot(v1)).normalize(); q2.setFromRotationMatrix(frame.makeBasis(v1, v2, v3.crossVectors(v1, v2))); } else q2.setFromUnitVectors(v3.set(1, 0, 0), way); if (weapon) hung = false; gun.quaternion.copy(q2); if (real) gun.position.copy(s).addScaledVector(reach2[1], .078).addScaledVector(palms[1], .022).addScaledVector(gunUp, [6, 7, 9, 10, 11].includes(weapon) ? 0 : .045); else gun.position.copy(s).addScaledVector(way, .075); if (reload) gun.rotateX(Math.sin(reload * 3.14) * .6); gun.visible = !(lost >> 1 & 1 || hidden & 2) && !(toss && recoil < .72 && recoil > .2); }
    }
    // A weight on a string: it hangs straight down, and it swings along with everything he does.
    const tip = V(), tipV = V(), tipWas = V(), wayOf = V(); let loose2 = 0, hung = false;
    function dangle(seconds, hand) {
      const h = v1.copy(hand).applyQuaternion(rootOf).add(place), dt = Math.min(.05, seconds); if (!hung || tip.distanceTo(h) > 1.5) { tip.copy(h); tip.y -= .4; tipV.set(0, 0, 0); hung = true; }
      if (dt > 0) { tipV.y -= 13 * dt; tipV.multiplyScalar(Math.exp(-dt * 1.5)); tipWas.copy(tip); tip.addScaledVector(tipV, dt); v2.subVectors(tip, h).setLength(.4); tip.copy(h).add(v2); tipV.subVectors(tip, tipWas).divideScalar(dt).clampLength(0, 9); }
      return gunWay.copy(wayOf.subVectors(tip, h).normalize().applyQuaternion(turnOf));
    }
    let bounce = 0, legsNow = 0;
    // One number that is no number any more spreads through the whole body and never leaves it:
    // that is a man who stays invisible. Whoever has one starts again from how he should stand.
    let mended = 0;
    // Rigid: flat on his back, arms bent up to his chest, everything hard.
    function stretch() { v1.subVectors(at[THROAT], at[PELVIS]).setY(0); if (v1.lengthSq() < .01) v1.set(1, 0, 0); v1.normalize(); v2.set(-v1.z, 0, v1.x); const mid = at[PELVIS]; for (let i = 0; i < POINTS; i += 1) { const p = rest[i], arm = i >= ELBOW && i < HIP; aim[i].copy(mid).addScaledVector(v1, arm ? (i < WRIST ? .3 : .42) : p.y).addScaledVector(v2, arm ? Math.sign(p.z) * (i < WRIST ? .27 : .08) : p.z); aim[i].y = arm && i >= WRIST ? .34 : .14; } }
    const whole = v => Number.isFinite(v.x + v.y + v.z);
    function mend() {
      if (at.every(whole) && old.every(whole) && aim.every(whole) && soft.every(item => whole(item.at) && whole(item.v)) && now.every(Number.isFinite) && whole(speed) && whole(rush) && Number.isFinite(tone + flail + bounce + press + look + tilt + step + legsNow + kickLeg + crouch + twist)) return;
      mended += 1; tone = 1; flail = bounce = press = look = tilt = step = legsNow = kickLeg = crouch = twist = 0; sag = .945; heading = null; sagging.set(0, 0, 0); sagV.set(0, 0, 0); limp = started = false;
      speed.set(0, 0, 0); rush.set(0, 0, 0); jerk.set(0, 0, 0); lookQ.identity(); now.fill(0); now[2] = .955;
      for (let i = 0; i < POINTS; i += 1) { aim[i].copy(rest[i]).applyQuaternion(rootOf); at[i].copy(aim[i]); was[i].copy(aim[i]); old[i].set(0, 0, 0); }
      soft.forEach(item => { item.at.set(0, -99, 0); item.v.set(0, 0, 0); });
    }

    // A blow: the points around it get the push, the muscles let go for a moment.
    function hit(x, y, z, high = .25) { const force = Math.hypot(x, y, z); if (force < .01) return; const middle = at[PELVIS].y + high; for (let i = 0; i < POINTS; i += 1) { const near2 = Math.exp(-((at[i].y - middle) ** 2) * 9) * .8; old[i].x += x * near2; old[i].y += y * near2; old[i].z += z * near2; } tone = Math.min(tone, Math.max(.16, 1 - force * .12)); flail = Math.min(1, flail + force * .07); soft.forEach(item => { const near2 = item.home.y > -.2 ? .3 : .12; item.v.x += x * near2 * 1.9; item.v.y += y * near2 * 1.7 + (Math.random() - .5) * force * .28; item.v.z += z * near2 * 1.9; }); }
    // Head over heels, along the way he goes.
    function twirl(x, z, hard) { const flat = Math.hypot(x, z) || 1; whirl = .9; rubber = stretchy = 1; splay = Math.random() < .5; spin.set(z / flat * hard, (Math.random() - .5) * hard, -x / flat * hard); }
    function shove(x, y, z) { for (let i = 0; i < POINTS; i += 1) { const k = i < ELBOW ? 1 : .6; old[i].x += x * k; old[i].y += y * k; old[i].z += z * k; } }
    // A hole in him, from the side the shot came from (x, z: the way it went, in the world).
    function wound(x, z, high = .3, size = .1) {
      v1.set(-x, 0, -z).applyQuaternion(turnOf).normalize(); const q = Math.atan2(v1.z, v1.x) + (Math.random() - .5) * .9, y = clamp(high + (Math.random() - .5) * .14, -.85, .77), leg = y < -.12, head = y > .56, side = Math.random() < .5 ? -1 : 1;
      hurt[spot = (spot + 1) % HURT]
        .set((head ? .06 : .03) + Math.cos(q) * (leg ? .065 : head ? .1 : .115), y, leg ? side * .145 + Math.sin(q) * .065 : Math.sin(q) * (head ? .07 : .16), size * (.75 + Math.random() * .6));
    }
    const soak = more => { filth = Math.min(11, filth + more); dirt.y = Math.min(1.25, dirt.y + more * .085); };
    function wash(all = true) { filth = 0; dirt.y = 0; hurt.forEach(item => item.set(0, 0, 0, 0)); if (all) dirt.x = dirt.z = 0; }
    const goreOn = on => { dirt.w = on ? 1 : 0; };

    // Which limbs are gone (bits as LIMB in the engine). Returns copies of what just came off,
    // standing where it was, so the pitch can let them fly.
    const stumps = [];
    const stub = i => { const group = new THREE.Group(), flesh = new THREE.Mesh(lump, meat), bone = new THREE.Mesh(stick, boneInk); bone.position.y = i === 4 ? .03 : -.03; group.add(flesh, bone); if (i === 2 || i === 3) group.scale.setScalar(1.45); group.traverse(item => { item.castShadow = true; }); return group; };
    function cut(mask) {
      if (mask === lost) return [];
      const off = [], fresh = mask & ~lost; lost = mask; root.updateWorldMatrix(true, true);
      for (let i = 0; i < 5; i += 1) {
        const gone = mask >> i & 1;
        if (fresh >> i & 1) off.push(part2(i));
        if (gone && !stumps[i]) { const s = stumps[i] = stub(i); s.position.copy(rest[JOINT[i]]); if (i < 2) { s.position.z += (i ? 1 : -1) * .01; s.rotation.x = i ? -1 : 1; } if (i === 4) s.position.y += .035; bones[i === 4 || i < 2 ? N.chest : N.pelvis].add(s); hurt[spot = (spot + 1) % HURT].set(s.position.x, s.position.y, s.position.z, .15); }
        if (stumps[i]) stumps[i].visible = !!gone;
      }
      crown.visible = !((lost | hidden) >> 4 & 1);
      return off;
    }
    // The same skin again, with everything but this limb folded away.
    function part2(i) {
      const piece = new THREE.Group(), from = JOINT[i], own2 = bones.map((bone, k) => { const copy = new THREE.Bone(), mine = k < BONES.length ? GONE[i].includes(k) : OWNER[k - BONES.length] === i; copy.matrixAutoUpdate = false; copy.userData.mine = mine; piece.add(copy); return copy; });
      v1.copy(local[from]).applyMatrix4(root.matrixWorld); piece.position.copy(v1); piece.updateMatrixWorld(); const back = new THREE.Matrix4().copy(piece.matrixWorld).invert();
      bones.forEach((bone, k) => { const item = own2[k]; if (item.userData.mine) item.matrix.multiplyMatrices(back, bone.matrixWorld); else item.matrix.compose(v2.copy(rest[from]).multiplyScalar(-1e-4), q1.identity(), NONE); });
      const copy = new THREE.SkinnedMesh(mesh.geometry, material); copy.castShadow = true; copy.frustumCulled = false; copy.customDepthMaterial = boneDepth; copy.bind(new THREE.Skeleton(own2, still), new THREE.Matrix4()); piece.add(copy);
      if (i === 4) { const same = crown.clone(true); same.visible = true; own2[N.head].add(same); }
      const end = stub(i); end.position.copy(rest[from]); if (i < 2) end.rotation.x = i ? -1 : 1; own2[GONE[i][0]].add(end); piece.userData.limb = i; piece.userData.free = () => copy.skeleton.dispose();
      return piece;
    }
    const where = V();
    // Where it bleeds, in the world.
    const wounds = () => JOINT.flatMap((joint, i) => (lost >> i & 1 ? [local[joint].clone().applyMatrix4(root.matrixWorld)] : []));
    // Something in his hands: a model, or nothing.
    function hold(kind3, model) { if (kind3 === armed) return; armed = kind3; gun?.removeFromParent(); gun = kind3 && model ? new THREE.Group() : null; if (gun) { gun.add(model); root.add(gun); } }
    // What you do not want to see of yourself, as the same bits as cut.
    function veil(mask) { if (mask === hidden) return; hidden = mask; crown.visible = !((lost | hidden) >> 4 & 1); }
    // How much of him there is to see: 2 with every finger and lock of hair, 1, or 0 for far away. A head casts its shadow without the hair.
    const detail = level => { if (close === level) return; close = level; const body = geometry(level === 2 ? 0 : 1, face); if (mesh.geometry !== body) mesh.geometry = body; if (style) top.geometry = locks(style, face, level); };
    const spotOf = (i, out2 = where) => out2.copy(local[i]).applyMatrix4(root.matrixWorld);
    pose({ still: true });
    return { skin: new THREE.Color(skin).getHexString(), shape: shapeOf, sleeve: () => paint.uSleeve.value.getHexString(), root, team, dress, pose, hold, hit, shove, twirl, wound, cut, wounds, soak, wash, veil, detail, gore: goreOn, mesh, limp: () => limp, mended: () => mended, dirt, points: at, face: out2 => spotOf(FACE, out2), at: (i, out2) => spotOf(i, out2),
      // A cut between two points of the body, that far along.
      slit: (a, b, part, size) => { v1.copy(rest[a]).lerp(rest[b], part); hurt[spot = (spot + 1) % HURT].set(v1.x + (a < 3 ? .1 : .05), v1.y, v1.z, size); }, belly: v => spotOf(PELVIS, v).add(v4.set(0, .1, 0)), muzzle: (v, long) => (loose2 ? v.copy(local[SHOULDER + 1]).add(v4.set(.3 + long, -.1, 0)) : v.copy(local[WRIST + 1]).addScaledVector(gunWay, long)).applyMatrix4(root.matrixWorld) };
  }
  // A real forearm with its hand closed, to hold in front of your own eyes. The middle of the fist is
  // the origin. way: from elbow to hand, palm: where the inside of the hand looks.
  function forearm(left, skin, way, palm) {
    const g = once(shapes, `arm${left}`, () => {
      const { at, fist, part, arm, dark, index } = lods[0], s = left ? -1 : 1, use = [], own = new Map(), spots = [], ink = [], f = rest[WRIST + (left ? 0 : 1)].clone().sub(rest[ELBOW + (left ? 0 : 1)]).normalize(), n = new THREE.Vector3(0, 0, -s), t = new THREE.Vector3(), p = new THREE.Vector3();
      n.addScaledVector(f, -n.dot(f)).normalize(); t.crossVectors(n, f).multiplyScalar(left ? 1 : -1);
      const mid = rest[WRIST + (left ? 0 : 1)].clone().addScaledVector(f, .078).addScaledVector(n, .022), to = new THREE.Matrix4().makeBasis(f, n, t).setPosition(mid).invert(), good = i => (part[i] === 2 || (part[i] === 0 && arm[i] > .24)) && at[i * 3 + 2] * s > .3;
      for (let i = 0; i < index.length; i += 3) { const k = [index[i], index[i + 1], index[i + 2]]; if (!k.every(good)) continue; for (const v of k) { if (!own.has(v)) { own.set(v, spots.length / 3); p.set(at[v * 3] + fist[v * 3], at[v * 3 + 1] + fist[v * 3 + 1], at[v * 3 + 2] + fist[v * 3 + 2]).applyMatrix4(to); spots.push(p.x, p.y, p.z); const tone = .62 + .5 * smooth(.1, .7, dark[v]); ink.push(tone * 1.02, tone * .97, tone * .95); } use.push(own.get(v)); } }
      const shape = keep(new THREE.BufferGeometry()); shape.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)); shape.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3)); shape.setIndex(use); shape.computeVertexNormals(); return shape;
    });
    const mesh = new THREE.Mesh(g, once(prints, `arm${skin}`, () => keep(new THREE.MeshStandardMaterial({ color: skin, vertexColors: true, roughness: .55 })))), f = new THREE.Vector3(...way).normalize(), n = new THREE.Vector3(...palm); n.addScaledVector(f, -n.dot(f)).normalize();
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, new THREE.Vector3().crossVectors(n, f).multiplyScalar(left ? 1 : -1))); return mesh;
  }
  return { figure, forearm, SIZE, free() { kept.splice(0).forEach(item => item.dispose()); shapes.clear(); prints.clear(); } };
}
