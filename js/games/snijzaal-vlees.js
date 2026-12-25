// What he looks like, outside and inside. The skin is painted by where a spot lies on the body.
// Under it everything is worked out in depth: fat, muscle, ribs, lungs, bone, brain. A cut shows
// that by itself, and in a wound you look along your line of sight into the hole.
export const MOST = 72;               // wounds on one body
// Looking noise up is much quicker than working it out, and the program is ready in a moment.
const NOISE = `
uniform sampler3D uNoise,uCells;
vec4 grit4(vec3 p){ return textureLod(uNoise,p*.03125,0.); }
float grit3(vec3 p){ vec3 i=floor(p),f=p-i; return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)*.03125,0.).r; }
float soft3(vec3 p){ return grit3(p)*.55+grit3(p*2.1+7.)*.3+grit3(p*4.3+3.)*.15; }
vec2 cell3(vec3 p){ return textureLod(uCells,p*.125,0.).rg*1.5; }
`;
function noises(THREE) {
  const make = (list, n, format) => { const t = new THREE.Data3DTexture(list, n, n, n); t.format = format; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const grain = Uint8Array.from({ length: 32 ** 3 * 4 }, () => Math.random() * 256), n = 64, spots = Float32Array.from({ length: 512 * 3 }, Math.random), cells = new Uint8Array(n ** 3 * 2);
  for (let z = 0, o = 0; z < n; z += 1) for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1, o += 2) {
    const px = (x + .5) / 8, py = (y + .5) / 8, pz = (z + .5) / 8, X = px | 0, Y = py | 0, Z = pz | 0; let a = 9, b = 9;
    for (let c = Z - 1; c < Z + 2; c += 1) for (let d = Y - 1; d < Y + 2; d += 1) for (let e = X - 1; e < X + 2; e += 1) { const k = ((c & 7) * 64 + (d & 7) * 8 + (e & 7)) * 3, u = e + spots[k] - px, v = d + spots[k + 1] - py, w = c + spots[k + 2] - pz, l = u * u + v * v + w * w; if (l < a) { b = a; a = l; } else if (l < b) b = l; }
    cells[o] = Math.min(255, Math.sqrt(a) * 170); cells[o + 1] = Math.min(255, Math.sqrt(b) * 170);
  }
  return { uNoise: { value: make(grain, 32, THREE.RGBAFormat) }, uCells: { value: make(cells, n, THREE.RGFormat) } };
}
const INSIDE = source => { const j = source.joints, v = a => `vec3(${a.map(x => x.toFixed(4)).join(",")})`, limb = (a, b, r) => `rod(q,${v(j[a])},${v(j[b])},${r.toFixed(4)})`; return `
uniform sampler3D uDepth; uniform vec3 uLow, uSpan; uniform sampler2D uHoles; uniform int uCount; uniform float uGore; uniform vec3 uSkinTone;
float deep(vec3 r){ return (textureLod(uDepth,(r-uLow)/uSpan,0.).r*255.-128.)*.001; }
vec2 rod(vec3 p,vec3 a,vec3 b,float r){ vec3 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); float w=r*(1.+.55*smoothstep(.16,0.,min(t,1.-t))); return vec2(length(p-a-d*t)-w,w); }
float egg(vec3 p,vec3 c,vec3 r){ vec3 q=(p-c)/r; float k=length(q); return k*(k-1.)/max(length(q/r),.0001); }
// Colour of the matter at a spot, depth in metres under the skin. w: how wet it shines.
vec3 matter(vec3 r,float depth,out float w){
  vec3 q=vec3(r.x,r.y,abs(r.z)); w=.3; float n=grit3(r*90.),m=soft3(r*38.);
  float torso=smoothstep(.03,-.03,q.z-.21)*smoothstep(${(j.hip[1] - .09).toFixed(3)},${(j.hip[1] - .02).toFixed(3)},r.y)*step(r.y,${(j.neck[1] - .015).toFixed(3)});
  bool head=r.y>${(j.neck[1] + .055).toFixed(3)}&&q.z<.14;
  float fat=mix(.0028,.0095,torso)*(1.-.75*smoothstep(${(j.shoulder[1] - .16).toFixed(3)},${j.shoulder[1].toFixed(3)},r.y))*(.75+.5*m); if(head) fat=.0025;
  if(depth<.0014) return mix(vec3(.82,.5,.4),vec3(.75,.34,.28),n);
  // Bone
  vec2 b=rod(q,${v(j.hip)},${v(j.knee)},.0135); vec2 c=${limb("knee", "ankle", .0125)}; if(c.x<b.x)b=c; c=rod(q,${v([j.knee[0] - .012, j.knee[1] - .03, j.knee[2] + .022])},${v([j.ankle[0], j.ankle[1], j.ankle[2] + .02])},.0055); if(c.x<b.x)b=c;
  c=${limb("ankle", "toe", .013)}; if(c.x<b.x)b=c; c=${limb("shoulder", "elbow", .0115)}; if(c.x<b.x)b=c;
  { vec3 e=${v(j.elbow)},h=${v(j.wrist)},s=vec3(.0,.007,.0085); c=rod(q,e+s,h+s,.0072); if(c.x<b.x)b=c; c=rod(q,e-s,h-s,.0072); if(c.x<b.x)b=c; }
  { vec3 spine=vec3(${(j.neck[0] - .012).toFixed(3)}-.052*smoothstep(${j.neck[1].toFixed(3)},${(j.neck[1] - .2).toFixed(3)},r.y)+.03*smoothstep(.28,.05,r.y),0.,0.); float ring=.016+.004*abs(sin(r.y*105.)); if(r.y<${(j.head[1] + .02).toFixed(3)}&&r.y>-.03){ c=vec2(length(vec2(r.x-spine.x,r.z))-ring,ring); if(c.x<b.x)b=c; } }
  // Shoulder blade, collar bone and pelvis
  c=vec2(egg(q,vec3(-.075,${(j.shoulder[1] - .07).toFixed(3)},.105),vec3(.011,.075,.05)),.01); if(c.x<b.x)b=c;
  c=rod(q,vec3(.055,${(j.shoulder[1] + .035).toFixed(3)},.02),${v([j.shoulder[0], j.shoulder[1] + .02, j.shoulder[2] - .02])},.0065); if(c.x<b.x)b=c;
  { float e=egg(q,vec3(-.01,.055,.075),vec3(.085,.085,.072)); c=vec2(abs(e)-.0065,.0065); if(r.y<.1&&r.y>-.06&&c.x<b.x)b=c; }
  if(head){
    float above=smoothstep(${(j.head[1] + .005).toFixed(3)},${(j.head[1] + .03).toFixed(3)},r.y+max(0.,-r.x)*.5);
    if(above>.5){
      if(depth>.0055&&depth<.0125){ float edge=min(depth-.0055,.0125-depth); w=.35; return mix(vec3(.5,.22,.16),mix(vec3(.88,.82,.68),vec3(.93,.89,.78),n),smoothstep(.0,.0014,edge)); }
      if(depth>=.0125){ if(depth<.0145) return vec3(.42,.06,.06); vec2 e=cell3(r*62.+soft3(r*30.)*2.2); w=.12; float fold=smoothstep(.02,.22,e.y-e.x); return mix(vec3(.42,.12,.12),mix(vec3(.82,.6,.54),vec3(.74,.5,.47),n),fold); }
    } else { if(depth>.012){ float e=egg(q,vec3(${(j.head[0] + .035).toFixed(3)},${(j.head[1] - .005).toFixed(3)},0.),vec3(.04,.014,.026)); if(e<0.){ w=.15; return vec3(.62,.2,.22)*(.8+.4*n);} } if(depth>.007&&depth<.0125&&r.x>${(j.head[0] + .0).toFixed(3)}) return mix(vec3(.9,.85,.72),vec3(.8,.7,.55),n); }
  }
  if(b.x<0.){ float in_=-b.x/b.y; w=.4; if(in_>.45&&b.y>.008){ vec2 e=cell3(r*230.); return mix(vec3(.5,.1,.07),vec3(.78,.45,.3),smoothstep(.1,.35,e.x)); } return mix(vec3(.86,.78,.62),vec3(.95,.91,.8),smoothstep(0.,.3,in_)*(.7+.3*n)); }
  if(b.x<.0016){ w=.3; return vec3(.78,.6,.55); }
  if(torso>.5){
    float ribs=smoothstep(.16,.2,r.y);
    if(ribs>.5&&depth>.017&&depth<.027&&q.z>.012){ float s=sin((r.y+.16*q.z-.22*r.x)*150.); if(s>.12){ w=.35; float edge=min(min(depth-.017,.027-depth)*260.,(s-.12)*2.2); return mix(vec3(.62,.3,.24),mix(vec3(.9,.84,.7),vec3(.95,.9,.79),n),clamp(edge,0.,1.)); } return mix(vec3(.45,.06,.055),vec3(.6,.13,.1),grit3(r*vec3(60.,300.,60.))); }
    float wall=mix(.021,.029,ribs);
    if(depth>wall){
      w=.1; float dome=r.y+2.6*dot(r.xz-vec2(.03,0.),r.xz-vec2(.03,0.))-.03+.012*(m-.5);
      if(depth<wall+.0016) return vec3(.72,.42,.38);
      if(egg(r,vec3(.035,.335,-.028),vec3(.05,.066,.052))<0.){ float v2=smoothstep(.06,.0,abs(soft3(r*26.)-.5)); return mix(mix(vec3(.36,.02,.03),vec3(.5,.06,.05),m),vec3(.8,.6,.3),v2*.55); }
      if(dome>.235){ vec2 e=cell3(r*120.); vec3 lung=mix(vec3(.5,.19,.2),vec3(.8,.47,.46),smoothstep(.08,.4,e.x)); return length(vec2(q.x-.0,q.z-.028))<.011?vec3(.24,.01,.02):lung; }
      if(dome>.226) return mix(vec3(.4,.05,.05),vec3(.62,.2,.17),grit3(r*vec3(200.,40.,200.)));
      if(egg(r,vec3(.03,.165,.05),vec3(.085,.055,.105))<0.) return mix(vec3(.2,.035,.03),vec3(.33,.075,.055),m);
      if(egg(r,vec3(.03,.155,-.07),vec3(.05,.045,.055))<0.) return mix(vec3(.7,.38,.34),vec3(.82,.55,.45),m);
      if(egg(q,vec3(-.055,.12,.075),vec3(.025,.05,.028))<0.) return mix(vec3(.3,.05,.05),vec3(.42,.1,.09),n);
      // Guts: a tangle of tubes.
      vec3 g=r*vec3(26.,30.,26.); g+=vec3(sin(g.y*1.3),sin(g.z*1.7),sin(g.x*1.1))*.8; vec2 e=cell3(g); float edge=smoothstep(.02,.2,e.y-e.x); vec3 tube=mix(vec3(.78,.45,.4),vec3(.62,.3,.3),m); if(e.x<.24) tube=mix(vec3(.4,.27,.12),vec3(.3,.18,.08),n);
      return mix(vec3(.55,.32,.16),tube,edge);
    }
  }
  if(depth<.0014+fat){ vec2 e=cell3(r*170.); float edge=smoothstep(.02,.16,e.y-e.x); w=.2; return mix(vec3(.7,.36,.18),mix(vec3(.9,.68,.32),vec3(.95,.78,.45),m),edge); }
  // Muscle: strands along the limb, in bundles with white skins between them.
  bool arm=q.z>.24||(q.z>.19&&r.y>.2); vec3 along=arm?normalize(${v([j.wrist[0] - j.shoulder[0], j.wrist[1] - j.shoulder[1], j.wrist[2] - j.shoulder[2]])}):vec3(0.,1.,0.); vec3 s=q-along*dot(q,along)*.93; vec2 bundle=cell3(s*36.+.6*soft3(q*14.)); float strand=grit3(s*420.),skin2=smoothstep(.1,.02,bundle.y-bundle.x);
  vec3 meat=mix(vec3(.3,.022,.022),vec3(.52,.075,.06),strand*.6+m*.4); w=.22; return mix(meat,vec3(.8,.62,.55),skin2*.6);
}
vec4 hole(int i,int k){ return texelFetch(uHoles,ivec2(k,i),0); }
vec3 spin(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bowl(vec3 p,int i){ vec4 c=hole(i,0),q=hole(i,1),r=hole(i,2); vec3 l=spin(vec4(-q.xyz,q.w),p-c.xyz); l+=(grit4(p*150.).rgb-.5)*r.w; vec3 e=l/r.xyz; float k=length(e); return k*(k-1.)/max(length(e/r.xyz),.001); }
`; };

export function createFlesh(THREE, source, { envMap }) {
  const depth = new THREE.Data3DTexture(source.depth, ...source.dim); depth.format = THREE.RedFormat; depth.type = THREE.UnsignedByteType; depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.unpackAlignment = 1; depth.needsUpdate = true; const shared = noises(THREE);
  const span = source.dim.map(n => n * source.step), low = source.low.map(v => v - source.step / 2), eye = source.eye.map((v, k) => (k === 2 ? Math.abs(v) : v));
  function material({ skin = "#c98d6b", hair = "#1d1310", shorts = "#c8102e", stripe = "#f4f1ea" } = {}) {
    const holes = new Float32Array(MOST * 3 * 4), map = new THREE.DataTexture(holes, 3, MOST, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
    const uniforms = { ...shared, uDepth: { value: depth }, uLow: { value: new THREE.Vector3(...low) }, uSpan: { value: new THREE.Vector3(...span) }, uHoles: { value: map }, uCount: { value: 0 }, uGore: { value: 1 }, uSkinTone: { value: new THREE.Color(skin) }, uHairTone: { value: new THREE.Color(hair) }, uShorts: { value: new THREE.Color(shorts) }, uStripe: { value: new THREE.Color(stripe) }, uTime: { value: 0 }, uPale: { value: 0 }, uShut: { value: 0 }, uXray: { value: 0 } };
    const made = new THREE.MeshPhysicalMaterial({ roughness: .5, metalness: 0, envMap, envMapIntensity: .42, specularIntensity: .7, clearcoat: 0, clearcoatRoughness: .12 });
    made.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = `attribute vec3 rest, was; attribute vec4 paint, mark; attribute float part, dark; varying vec3 vRest, vWas, vSpot, vFace; varying vec4 vPaint, vMark; varying float vPart, vDark;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest=rest; vWas=was; vPaint=paint; vMark=mark; vPart=part; vDark=dark; vSpot=(modelMatrix*vec4(position,1.)).xyz; vFace=normal;");
      shader.fragmentShader = `varying vec3 vRest, vWas, vSpot, vFace; varying vec4 vPaint, vMark; varying float vPart, vDark; uniform vec3 uHairTone,uShorts,uStripe; uniform float uTime,uPale,uShut,uXray;\n${NOISE}${INSIDE(source)}
      vec3 skinPaint(vec3 r,float fine,out float rough,out float raise){
        vec3 q=vec3(r.x,r.y,abs(r.z)); float n=soft3(r*55.),pore=grit3(r*900.); vec3 c=uSkinTone*(.86+.22*n); c=mix(c*vec3(.62,.5,.47),c,smoothstep(.12,.62,vDark)); raise=pore*.00012*fine; rough=.52+.1*pore;
        // Redder where blood runs close to the skin, blue veins on arms and legs.
        float red=smoothstep(.05,.0,distance(q,vec3(${eye[0].toFixed(3)}+.0,${(eye[1] - .045).toFixed(3)},.035)))*.5+smoothstep(.06,.0,abs(q.y-${source.joints.elbow[1].toFixed(3)}))*step(.3,q.z)*.4+smoothstep(.07,.0,abs(q.y-${source.joints.knee[1].toFixed(3)}))*.35; c=mix(c,c*vec3(1.12,.78,.74),clamp(red,0.,1.));
        float vein=smoothstep(.035,.0,abs(soft3(r*vec3(20.,9.,20.)+3.)-.5))*(step(.27,q.z)+step(r.y,-.12)); c=mix(c,c*vec3(.82,.9,1.),vein*.4); raise+=vein*.0003*fine;
        if(r.y>${(source.joints.neck[1] + .04).toFixed(3)}){
          vec3 f=vec3(r.x-${eye[0].toFixed(4)},r.y-${eye[1].toFixed(4)},q.z-${eye[2].toFixed(4)});
          float top=smoothstep(.0,.022,r.y-(${(eye[1] + .012).toFixed(3)}+.052*smoothstep(-.085,-.012,f.x)-.012*smoothstep(.02,.05,q.z))-.014*soft3(r*70.)); float behind=smoothstep(-.075,-.1,f.x)*smoothstep(-.05,-.03,f.y+.012*soft3(r*60.)); float hair=max(top,behind); float cut=grit3(r*vec3(700.,260.,700.)); c=mix(c,uHairTone*(.35+.75*cut),hair*(.82+.18*cut)); rough=mix(rough,.8,hair); raise+=hair*cut*.0011*fine;
          float brow=smoothstep(.0055,.002,abs(f.y-.0195-.004*smoothstep(-.01,.012,f.z)+.010*smoothstep(.006,.028,f.z)))*smoothstep(-.022,-.012,f.z)*smoothstep(.031,.02,f.z)*step(-.03,f.x); c=mix(c,uHairTone*(.5+.7*cut),brow*(.5+.5*cut)*.9);
          float beard=smoothstep(-.035,-.055,f.y)*smoothstep(-.085,-.03,f.x)*(1.-smoothstep(.006,.0,abs(f.y+.0635))*step(q.z,.026)); c=mix(c,mix(c,uHairTone,.42),beard*(.35+.65*step(.52,grit3(r*1100.))));
          float lips=smoothstep(.0105,.006,length(vec2((f.y+.0655)*1.05,max(0.,q.z-.008)*.42)))*step(-.012,f.x+.012); c=mix(c,vec3(.56,.23,.2)*(.85+.3*grit3(r*vec3(300.,60.,900.))),lips*.75); rough=mix(rough,.36,lips);
          c*=1.-.45*smoothstep(.0014,.0,abs(f.y+.0658))*smoothstep(.027,.021,q.z)*step(-.02,f.x+.02);
        }
        float nail=0.; return mix(c,mix(vec3(dot(c,vec3(.3,.5,.2))),vec3(.66,.68,.62),.35),uPale*.62);
      }\n`.replace(/--/g, "+") + shader.fragmentShader
        .replace("#include <color_fragment>", `
        vec3 T1=dFdx(vSpot),T2=dFdy(vSpot),R1=dFdx(vRest),R2=dFdy(vRest); float wetness=0.,rough=.5,raise=0.,glow=0.,buried=0.; vec3 dent=vec3(0.); bool raw=vPart>2.5; vec3 spot=vRest; float fine=smoothstep(.0021,.0004,length(fwidth(vRest)));
        vec3 colour; float near=9.;
        if(vMark.w>.02||raw){
          vec3 Ng=normalize(cross(T1,T2)),Nr=normalize(cross(R1,R2)); if(dot(Ng,vFace)<0.)Ng=-Ng; if(dot(Nr,vWas)<0.)Nr=-Nr;
          vec3 V=normalize(vSpot-cameraPosition); float a=dot(T1,T1),b=dot(T1,T2),c=dot(T2,T2),e=dot(V,T1),f=dot(V,T2),det=max(a*c-b*b,1e-18); vec3 ray=normalize(((e*c-f*b)*R1+(f*a-e*b)*R2)/det+dot(V,Ng)*Nr);
          int own[6]; int many=0; for(int i=0;i<uCount&&many<6;i++){ vec4 h=hole(i,0); vec3 r=hole(i,2).xyz; float reach=max(r.x,max(r.y,r.z))+.012; vec3 d=vRest-h.xyz; if(dot(d,d)<reach*reach){ own[many]=i; many++; } }
          for(int i=0;i<many;i++) near=min(near,bowl(vRest,own[i]));
          if(near<0.){
            float t=0.; vec3 at3=vRest; for(int s=0;s<30;s++){ float m=9.; for(int i=0;i<many;i++) m=min(m,bowl(at3,own[i])); if(m>-.00035)break; t+=max(-m*.85,.0007); at3=vRest+ray*t; if(t>.3)break; }
            float under=-deep(at3); if(under<-.002&&t>.004) discard;
            spot=at3; buried=t; raw=true; vec3 e2=vec3(.0012,0.,0.); vec3 g=vec3(0.); for(int k=0;k<3;k++){ vec3 o=k==0?e2.xyz:k==1?e2.yxz:e2.yzx; float p=9.,m=9.; for(int i=0;i<many;i++){ p=min(p,bowl(at3+o,own[i])); m=min(m,bowl(at3-o,own[i])); } g+=o*(p-m); }
            vec3 inward=-normalize(g+1e-9); float A=dot(R1,R1),B=dot(R1,R2),C=dot(R2,R2),E=dot(inward,R1),F=dot(inward,R2),D=max(A*C-B*B,1e-18); dent=normalize(((E*C-F*B)*T1+(F*A-E*B)*T2)/D+dot(inward,Nr)*Ng);
          }
        }
        float acid=raw?0.:smoothstep(.1,.6,vMark.z+.4*(soft3(vRest*45.)-.5)),shine=.3; vec3 within=vec3(.4,.05,.04); if(raw||acid>.02) within=matter(spot,raw?max(-deep(spot),.0004):.006+.02*vMark.z,shine);
        if(raw){
          colour=within; rough=shine+.12; wetness=.75; raise=(soft3(spot*160.)+.5*grit3(spot*520.))*.0011*mix(.35,1.,fine);
          float soaked=soft3(spot*24.+4.); colour=mix(colour,vec3(.2,.004,.008),clamp(.2+.62*smoothstep(.42,.72,soaked)*uGore+buried*7.,0.,.9)); colour*=exp(-buried*16.);
        } else if(vPart>1.5){
          vec3 c=vec3(${eye.slice(0, 2).map(v => v.toFixed(4)).join(",")},sign(vRest.z)*${eye[2].toFixed(4)}); vec3 d=normalize(vRest-c); float a=length(d.yz); colour=mix(vec3(.86,.83,.79),vec3(.75,.35,.3),smoothstep(.55,1.,a)*.6+.25*smoothstep(.04,.0,abs(soft3(d*9.)-.5))); if(d.x>0.){ float iris=smoothstep(.5,.47,a); colour=mix(colour,mix(vec3(.12,.2,.24),vec3(.3,.42,.42),grit3(vec3(atan(d.y,d.z)*9.,a*6.,1.))),iris); colour=mix(colour,vec3(.004),smoothstep(.24,.21,a)); colour*=1.-.6*smoothstep(.04,.0,abs(a-.48)); } rough=.06; wetness=1.;
          float lid=step(uShut*2.2-1.15,-d.y); if(uShut>.02&&d.y>1.05-uShut*2.1){ colour=uSkinTone*.75; rough=.5; wetness=0.; }
        } else if(vRest.y<.086+.042*smoothstep(.0,-.08,vRest.x)&&vRest.y>-.343&&abs(vRest.z)<.3){
          float weave=fine*sin(vRest.y*2600.)*sin((vRest.z+vRest.x)*2600.); vec3 q=vec3(vRest.x,vRest.y,abs(vRest.z)); colour=uShorts*(.82+.14*weave+.16*soft3(vRest*30.)); float band=smoothstep(.0145,.0125,abs(vRest.x-.0)); if(q.z>.1) colour=mix(colour,uStripe*(.9+.1*weave),band); colour=mix(colour,uStripe*.9,smoothstep(.0,.002,vRest.y-.06-.042*smoothstep(.0,-.08,vRest.x))); rough=.92; raise=weave*.00018+soft3(vRest*vec3(34.,12.,34.))*.0016;
        } else colour=skinPaint(vRest,fine,rough,raise);
        // Everything that happened to him, on top.
        if(!raw){
          colour=mix(colour,mix(vec3(.32,.09,.14),vec3(.2,.07,.2),soft3(vRest*40.)),clamp(vMark.x*1.3-.25*soft3(vRest*60.),0.,.78));
          float cooked=clamp(vMark.y,0.,1.); colour=mix(colour,vec3(.62,.17,.1)*(.7+.6*soft3(vRest*70.)),smoothstep(.04,.4,cooked)*.85);
          if(acid>.02){ colour=mix(colour,within*vec3(.9,1.02,.62),acid); wetness=max(wetness,acid*.8); raise+=acid*soft3(vRest*120.)*.002; rough=mix(rough,.25,acid); }
          if(near<.0065){ float rim=smoothstep(.0065,.0,near); colour=mix(colour,vec3(.33,.015,.02),rim*.88); wetness=max(wetness,rim*.7); rough=mix(rough,.25,rim); raise+=rim*.0012; }
        }
        float burnt=clamp(vPaint.y*1.25-.3*soft3(vRest*50.),0.,1.); if(burnt>.01){ vec2 e=cell3(vRest*75.); float crack=smoothstep(.09,.0,e.y-e.x); colour=mix(colour,mix(vec3(.022,.017,.015),vec3(.3,.045,.02),crack*(1.-.6*vPaint.y)),smoothstep(.12,.65,burnt)); rough=mix(rough,.85,burnt); raise-=crack*burnt*.0024; glow=crack*burnt*smoothstep(.35,1.,vMark.y)*(.6+.4*sin(uTime*7.+vRest.y*50.)); wetness*=1.-burnt; }
        float blood=vPaint.x*uGore; { float wave=soft3(vRest*vec3(95.,34.,95.)),film=smoothstep(.16,.42,blood+.5*(wave-.5)*min(1.,blood*5.)); if(blood>.004&&film>0.){ vec3 ink=mix(vec3(.3,.008,.012),vec3(.09,.0,.004),smoothstep(.3,1.,blood)); colour=mix(colour,ink,film*(raw?.55:.93)); wetness=max(wetness,film); rough=mix(rough,.16,film); raise+=film*blood*.0012; } }
        float ice=vPaint.z; if(ice>.01){ vec2 e=cell3(vRest*120.); float rime=smoothstep(.1,.9,ice+.45*(soft3(vRest*30.)-.5)); colour=mix(colour,mix(vec3(.5,.68,.82),vec3(.92,.97,1.),smoothstep(.0,.3,e.y-e.x)),rime*.82); rough=mix(rough,.32,rime); raise+=rime*e.x*.0016; }
        if(vPaint.w>.01){ colour*=1.-.22*vPaint.w; wetness=max(wetness,vPaint.w*.85); }
        diffuseColor.rgb=colour;`.replace(/--/g, "+"))
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(rough,min(rough,.2),wetness*.8);")
        .replace("#include <normal_fragment_maps>", `if(dot(dent,dent)>.1) normal=normalize((viewMatrix*vec4(dent,0.)).xyz+(grit4(spot*260.).xyz-.5)*.55+normal*.35); else { vec3 base=normal; vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,base),r2=cross(base,X); float area=dot(X,r1),most=.55*min(length(X),length(Y)); vec3 slope=sign(area)*(clamp(dFdx(raise),-most,most)*r1+clamp(dFdy(raise),-most,most)*r2); normal=normalize(abs(area)*base-slope*1.6); }`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vec3(4.,.7,.08)*glow; if(!raw&&vPart<1.5) totalEmissiveRadiance+=colour*vec3(.10,.018,.012)*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);")
        .replace("#include <clearcoat_normal_fragment_maps>", "#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normal;")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat=clamp(wetness,0.,1.);");
    };
    // The coat of wetness is always compiled in; how much of it there is, every spot decides.
    made.clearcoat = 1;
    return { material: made, uniforms, holes, sync(list) { list.forEach((w, i) => { holes.set([...w.spot, 0, ...w.turn, ...w.size, w.rough ?? .003], i * 12); }); uniforms.uCount.value = list.length; map.needsUpdate = true; }, free() { made.dispose(); map.dispose(); } };
  }
  return { material, free() { depth.dispose(); shared.uNoise.value.dispose(); shared.uCells.value.dispose(); } };
}
