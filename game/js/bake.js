// Things drawn once (or now and then) into textures: noise, ground materials, normals, tree tops and shadows.
import * as THREE from '../lib/three.module.min.js';
import { U, COMMON } from './glsl.js';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false; scene.add(quad);

export function pass(frag, uniforms = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: VERT, fragmentShader: COMMON + 'varying vec2 vUv;\n' + frag, depthTest: false, depthWrite: false });
}
export function run(renderer, mat, target) {
  const old = renderer.getRenderTarget();
  quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(old);
}
export function target(w, h, o = {}) {
  const t = new THREE.WebGLRenderTarget(w, h, {
    type: o.type ?? THREE.UnsignedByteType, format: o.format ?? THREE.RGBAFormat, depthBuffer: false, generateMipmaps: !!o.mips,
    minFilter: o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, anisotropy: o.aniso ?? 1,
  });
  return t;
}

// ---------- height on the GPU ----------
export const HEIGHT = /* glsl */`
uniform usampler2D uHgt; uniform float uHn;
float hTexel(ivec2 i){return float(texelFetch(uHgt,clamp(i,ivec2(0),ivec2(int(uHn)-1)),0).r)*.02-60.;}
float groundAt(vec2 xz){
  vec2 p=(xz/4096.+.5)*uHn-.5,f=fract(p);ivec2 i=ivec2(floor(p));
  return mix(mix(hTexel(i),hTexel(i+ivec2(1,0)),f.x),mix(hTexel(i+ivec2(0,1)),hTexel(i+ivec2(1,1)),f.x),f.y);
}`;
export const heightUniforms = { uHgt: { value: null }, uHn: { value: 4096 } };

// ---------- tiling noise ----------
const NOISE = /* glsl */`
vec2 gr(vec2 i,float per,float s){return hash2(mod(i,per)+s)*2.-1.;}
float gn(vec2 p,float per,float s){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(gr(i,per,s),f),dot(gr(i+vec2(1,0),per,s),f-vec2(1,0)),u.x),mix(dot(gr(i+vec2(0,1),per,s),f-vec2(0,1)),dot(gr(i+vec2(1,1),per,s),f-vec2(1,1)),u.x),u.y);}
float fbm(vec2 uv,float f,int o,float s){float a=.5,r=0.;for(int i=0;i<o;i++){r+=a*gn(uv*f,f,s+float(i)*7.);f*=2.;a*=.5;}return r;}
vec3 vor(vec2 p,float per,float s){vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=hash2(mod(i+g,per)+s);float d=length(g+o*.86+.07-f);if(d<a){b=a;a=d;id=hash(mod(i+g,per)+s+3.7);}else if(d<b)b=d;}return vec3(a,b,id);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=b-a;float h=sat(dot(p-a,q)/dot(q,q));return length(p-a-q*h);}
`;

const GROUND = NOISE + /* glsl */`
uniform int uKind;
// loose straight things lying every which way: needles, blades, twigs
float litter(vec2 uv,float G,float w,float len,float s,out float id){
  vec2 p=uv*G,i=floor(p),f=p-i;float best=0.;id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,G)+s,r=hash2(c);float a=hash(c+1.3)*PI*2.,l=len*(.5+.5*hash(c+4.1));
    vec2 o=g+r,d=vec2(cos(a),sin(a))*l*.5;float k=smoothstep(w,w*.35,seg(f,o-d,o+d))*(.4+.6*hash(c+8.8));if(k>best){best=k;id=hash(c+2.9);}}
  return best;
}
void main(){
  vec2 uv=vUv;vec3 c;float h,id;
  if(uKind==0){ // forest floor: duff, needles, twigs, moss
    float n=fbm(uv,4.,6,1.)+.5,m=fbm(uv,3.,5,21.)+.5;
    c=mix(vec3(.165,.137,.108),vec3(.285,.240,.186),n);h=n*.35;
    for(int k=0;k<6;k++){float s=float(k)*13.1,a=litter(uv+hash2(vec2(s)),30.-float(k)*2.,.055,1.5,s,id);vec3 q=mix(vec3(.36,.285,.205),vec3(.215,.17,.13),id);q=mix(q,vec3(.45,.40,.30),step(.86,id));c=mix(c,q,a*.75);h=max(h,a*(.3+.08*float(k)));}
    for(int k=0;k<2;k++){float s=70.+float(k)*9.,a=litter(uv,6.+float(k)*3.,.045,1.7,s,id);c=mix(c,mix(vec3(.25,.19,.14),vec3(.40,.34,.28),id),a);h=max(h,a*.95);}
    float mo=smoothstep(.54,.66,m+gn(uv*24.,24.,5.)*.12);float fz=fbm(uv,48.,3,9.)+.5;
    c=mix(c,mix(vec3(.20,.20,.12),vec3(.40,.395,.255),fz),mo*.88);h=mix(h,.55+fz*.45,mo);
  }else if(uKind==1){ // grazed turf: short blades, straw, clover
    float n=fbm(uv,5.,5,31.)+.5;c=mix(vec3(.21,.21,.135),vec3(.33,.325,.215),n);h=n*.25;
    for(int k=0;k<11;k++){float s=float(k)*11.3+3.,a=litter(uv+hash2(vec2(s,1.)),52.-float(k)*2.,.085,1.1,s,id);float t=float(k)/10.;vec3 q=mix(vec3(.225,.24,.15),vec3(.395,.405,.27),t*.7+id*.3);q=mix(q,vec3(.52,.485,.375),step(.72,id));c=mix(c,q,a*.7);h=max(h,a*(.25+.7*t));}
    vec3 v=vor(uv*40.,40.,4.);float cl=step(.90,v.z)*smoothstep(.34,.22,v.x);c=mix(c,vec3(.27,.36,.17),cl*.8);
  }else if(uKind==2){ // rock: worn grey stone, cracks, lichen
    // measured from photographs of the bluffs: dark grey-brown, rusty in places, crusted with pale lichen that has ragged edges
    float n=fbm(uv,3.,8,41.)+.5,f=fbm(uv,24.,5,43.)+.5,g=fbm(uv,60.,3,47.)+.5;c=mix(vec3(.175,.158,.148),vec3(.435,.405,.375),sat(n*.75+f*.45+g*.25-.22));h=n*.62+f*.3+g*.12;
    c*=mix(vec3(1.),vec3(1.14,.985,.86),smoothstep(.50,.72,fbm(uv+.41,4.,4,61.)+.5)*.6);
    vec2 bend=vec2(fbm(uv,5.,4,2.),fbm(uv,5.,4,6.));vec3 jo=vor(uv*4.+bend*1.7,4.,33.),j2=vor(uv*11.+bend*3.,11.,35.);
    float cr=smoothstep(.05,.0,jo.y-jo.x)*smoothstep(.36,.60,fbm(uv+.3,3.,3,77.)+.5),c2=smoothstep(.07,.0,j2.y-j2.x)*smoothstep(.48,.66,fbm(uv+.6,5.,3,79.)+.5);c*=(1.-cr*.62)*(1.-c2*.42)*(.86+.28*jo.z);h=h*(.9+.2*jo.z)-cr*.38-c2*.2;
    float p1=fbm(uv,11.,6,91.)+.5,p2=fbm(uv+.2,27.,5,93.)+.5,l1=smoothstep(.53,.66,p1+(g-.5)*.35),l2=smoothstep(.60,.67,p2+(g-.5)*.3);
    c=mix(c,vec3(.50,.51,.47)*(.62+.75*f),l1*.55);c=mix(c,vec3(.66,.66,.62)*(.7+.5*g),l2*.55);
    vec3 a=vor(uv*36.,36.,51.);c=mix(c,vec3(.74,.74,.70),step(.86,a.z)*smoothstep(.30,.20,a.x+.12*g)*.7);
    c=mix(c,vec3(.115,.11,.105),smoothstep(.60,.68,fbm(uv+.7,20.,5,97.)+.5)*.7);c=mix(c,vec3(.47,.36,.15),smoothstep(.70,.75,fbm(uv+.1,13.,5,99.)+.5)*.6);
  }else{ // upper beach: pebbles, sand, broken shell
    float n=fbm(uv,6.,5,61.)+.5;c=mix(vec3(.37,.345,.295),vec3(.55,.52,.455),n);h=n*.3;
    for(int k=0;k<3;k++){float G=k==0?34.:k==1?19.:10.;vec3 v=vor(uv*G,G,71.+float(k)*5.);float r=k==0?.40:k==1?.38:.36,on=step(k==0?.25:k==1?.45:.66,v.z),d=min(smoothstep(r+.10,r-.03,v.x),smoothstep(.05,.16,v.y-v.x))*on;float t=fract(v.z*17.3);
      vec3 q=t<.42?vec3(.265,.265,.265):t<.68?vec3(.40,.375,.335):t<.86?vec3(.335,.285,.24):vec3(.62,.60,.555);q*=.82+.3*fbm(uv,64.,2,3.)+.28*(1.-v.x/r);c=mix(c*(1.-.35*on*smoothstep(r+.16,r-.02,v.x)*(1.-d)),q,d);h=max(h,d*(.35+.3*float(k))*(1.-v.x*v.x*2.));}
    for(int k=0;k<3;k++){float a=litter(uv+.37*float(k),26.-float(k)*4.,.085,.30,90.+float(k)*4.,id)*step(.55,id);c=mix(c,vec3(.90,.88,.83)*(.86+.2*id),a);h=max(h,a*.8);}
  }
  gl_FragColor=vec4(sat3(c),sat(h));
}`;

export function bakeTextures(renderer, q) {
  const aniso = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy());
  const noise = target(512, 512, { mips: true, repeat: true });
  run(renderer, pass(NOISE + 'void main(){vec3 v=vor(vUv*24.,24.,2.);gl_FragColor=vec4(sat(fbm(vUv,4.,7,5.)*.95+.5),sat(fbm(vUv,9.,6,17.)*1.05+.5),v.x,hash(floor(vUv*512.)));}'), noise);
  U.uNoise.value = noise.texture;
  const ground = [0, 1, 2, 3].map(k => {
    const t = target(q.detail, q.detail, { mips: true, repeat: true, aniso });
    run(renderer, pass(GROUND, { uKind: { value: k } }), t); return t.texture;
  });
  const bumps = ground.map(g => {
    const t = target(q.detail, q.detail, { mips: true, repeat: true, aniso, format: THREE.RGFormat });
    run(renderer, pass(`uniform sampler2D uSrc;void main(){vec2 e=vec2(1./${q.detail}.,0.);float s=${(q.detail / 1024 * 2.2).toFixed(2)};
      vec2 d=vec2(texture(uSrc,vUv-e.xy).a-texture(uSrc,vUv+e.xy).a,texture(uSrc,vUv-e.yx).a-texture(uSrc,vUv+e.yx).a)*s+vec2(texture(uSrc,vUv-e.xy*4.).a-texture(uSrc,vUv+e.xy*4.).a,texture(uSrc,vUv-e.yx*4.).a-texture(uSrc,vUv+e.yx*4.).a)*s*.5;
      gl_FragColor=vec4(clamp(d,-1.,1.)*.5+.5,0.,1.);}`, { uSrc: { value: g } }), t); return t.texture;
  });
  return { noise: noise.texture, ground, bumps, aniso };
}

export function bakeLand(renderer, world, q) {
  const H = world.heights(q.half), tex = new THREE.DataTexture(H.data, H.w, H.h, THREE.RedIntegerFormat, THREE.UnsignedShortType);
  tex.internalFormat = 'R16UI'; tex.unpackAlignment = 2; tex.needsUpdate = true;
  heightUniforms.uHgt.value = tex; heightUniforms.uHn.value = H.w;
  const nrm = target(H.w, H.h, { mips: true, format: THREE.RGFormat, aniso: Math.min(4, q.aniso) });
  run(renderer, pass(HEIGHT + `void main(){ivec2 i=ivec2(gl_FragCoord.xy);float e=4096./uHn;
    float l=hTexel(i-ivec2(1,0)),r=hTexel(i+ivec2(1,0)),u=hTexel(i-ivec2(0,1)),d=hTexel(i+ivec2(0,1));
    float a=hTexel(i+ivec2(-1,-1)),b=hTexel(i+ivec2(1,-1)),c=hTexel(i+ivec2(-1,1)),f=hTexel(i+ivec2(1,1));
    vec3 n=normalize(vec3((l-r)*2.+a-b+c-f,8.*e,(u-d)*2.+a-c+b-f));gl_FragColor=vec4(n.xz*.5+.5,0.,1.);}`, heightUniforms), nrm);
  const wrap = b => { const t = new THREE.Texture(b); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  U.uCover1.value = wrap(world.cover1); U.uCover2.value = wrap(world.cover2);
  return { normal: nrm.texture, midcolor: wrap(world.midcolor) };
}

// ---------- tree tops and shadows ----------
// The canopy is drawn from above as a height map, then the key light is marched across it.
// Trees, ground and animals all read the result, so shade is consistent at every distance.
export class Shade {
  constructor(renderer, world, trees, q) {
    this.r = renderer; this.q = q; this.world = world; this.trees = trees;
    const half = { type: THREE.HalfFloatType, format: THREE.RGFormat };
    this.surf = target(q.surf, q.surf, { ...half, mips: true });
    this.local = target(q.shNear, q.shNear, half);
    this.far = [target(q.shFar, q.shFar, half), target(q.shFar, q.shFar, half)];
    this.near = [target(q.shNear, q.shNear, half), target(q.shNear, q.shNear, half)];
    U.uSurf.value = this.surf.texture;
    this.size = q.nearSize; this.box = new THREE.Vector4(0, 0, this.size, 0); this.next = this.box.clone();
    this.region = { value: new THREE.Vector4(0, 0, 2048, 0) };
    this.ground = pass(HEIGHT + 'uniform vec4 uReg;void main(){float h=groundAt(uReg.xy+(vUv*2.-1.)*uReg.z);gl_FragColor=vec4(h,h,0.,1.);}', { ...heightUniforms, uReg: this.region });
    this.march = pass(HEIGHT + /* glsl */`
      uniform vec4 uReg;uniform sampler2D uLocal;uniform vec4 uLoc;uniform float uStep;
      float top(vec2 p,float w){vec2 q=(p-uLoc.xy)/uLoc.z;if(uLoc.w>0.&&max(abs(q.x),abs(q.y))<.995&&w<9.)return textureLod(uLocal,q*.5+.5,0.).g;return textureLod(uSurf,tileUv(p),max(0.,log2(w*${(q.surf / 4096).toFixed(3)}))).g;}
      void main(){
        vec2 p=uReg.xy+(vUv*2.-1.)*uReg.z,d=normalize(uKeyDir.xz+1e-5);float k=uKeyDir.y/max(length(uKeyDir.xz),1e-3);
        float s=top(p,1.),g=textureLod(uSurf,tileUv(p),0.).r,t=uStep*(.4+.6*hash(gl_FragCoord.xy)),w=.45;
        // directly under the sun a leaf shades itself; start from the crown but keep its edge soft
        for(int i=0;i<44;i++){float h=top(p+d*t,t*.09)-t*k;if(h>s){s=h;w=.45+t*.022;}if(t*k>75.)break;t*=1.13;t+=uStep*.25;}
        gl_FragColor=vec4(s,max(w,(s-g)*.02),0.,1.);
      }`, { ...heightUniforms, uReg: this.region, uLocal: { value: this.local.texture }, uLoc: { value: new THREE.Vector4() }, uStep: { value: 2 } });
    this.buildCaps();
    this.drawTops(this.surf, 0, 0, 2048, true);
    this.phase = -1; this.lastKey = new THREE.Vector3(9, 9, 9); this.i = 0; this.first = true;
  }

  buildCaps() { // a coarse dome per tree, only ever seen from straight above
    const { trees } = this, seg = 7, pos = [], idx = [], ring = [[0, 1], [.38, .8], [.75, .52], [1, .26]];
    pos.push(0, 1, 0);
    for (let r = 1; r < 4; r++) for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2 + r * .4; pos.push(Math.cos(a) * ring[r][0], ring[r][1], Math.sin(a) * ring[r][0]); }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; idx.push(0, 1 + j, 1 + i); for (let r = 0; r < 2; r++) { const a = 1 + r * seg + i, b = 1 + r * seg + j; idx.push(a, b, a + seg, b, b + seg, a + seg); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.capData = new Float32Array(trees.n * 4); this.capR = new Float32Array(trees.n);
    this.capA = new THREE.InstancedBufferAttribute(this.capData, 4); this.capB = new THREE.InstancedBufferAttribute(this.capR, 1);
    this.capA.setUsage(THREE.DynamicDrawUsage); this.capB.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('a', this.capA); g.setAttribute('r', this.capB);
    this.capU = { uReg: { value: new THREE.Vector4() }, uFine: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, ...this.capU }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true,
      vertexShader: COMMON + 'uniform vec4 uReg;attribute vec4 a;attribute float r;varying vec3 vW;varying float vE;void main(){vec3 p=vec3(a.x+position.x*r,a.y+position.y*a.w,a.z+position.z*r);vW=p;vE=length(position.xz);vec2 q=(p.xz-uReg.xy)/uReg.z;gl_Position=vec4(q,0.,1.);}',
      fragmentShader: COMMON + 'uniform float uFine;varying vec3 vW;varying float vE;void main(){if(uFine>0.){float n=textureLod(uNoise,vW.xz*.061,0.).g+textureLod(uNoise,vW.xz*.19,0.).r*.6;if(n<.42+vE*vE*.46)discard;}gl_FragColor=vec4(-500.,vW.y,0.,1.);}',
    });
    this.caps = new THREE.Mesh(g, m); this.caps.frustumCulled = false; this.capScene = new THREE.Scene(); this.capScene.add(this.caps);
  }

  drawTops(tgt, x, z, half, all) {
    const { trees, r } = this, d = this.capData, R = this.capR; let n = 0;
    const put = i => { const o = n * 4; d[o] = trees.x[i]; d[o + 1] = trees.y[i]; d[o + 2] = trees.z[i]; d[o + 3] = trees.h[i]; R[n++] = trees.r[i]; };
    if (all) for (let i = 0; i < trees.n; i++) put(i); else this.world.near(trees, x, z, half * 1.45, put);
    this.capA.clearUpdateRanges(); this.capB.clearUpdateRanges(); this.capA.addUpdateRange(0, n * 4); this.capB.addUpdateRange(0, n);
    this.capA.needsUpdate = this.capB.needsUpdate = true; this.caps.geometry.instanceCount = n;
    this.capU.uReg.value.set(x, z, half, 0); this.capU.uFine.value = all ? 0 : 1;
    this.region.value.set(x, z, half, 0); run(r, this.ground, tgt);
    const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(tgt); r.render(this.capScene, cam); r.setRenderTarget(old); r.autoClear = ac;
  }

  strip(tgt, reg, step, loc, k, of) {
    const h = tgt.height, y0 = Math.floor(h * k / of), y1 = Math.floor(h * (k + 1) / of), ac = this.r.autoClear;
    this.region.value.copy(reg); this.march.uniforms.uStep.value = step; this.march.uniforms.uLoc.value.copy(loc);
    tgt.scissorTest = true; tgt.scissor.set(0, y0, tgt.width, y1 - y0); this.r.autoClear = false; run(this.r, this.march, tgt); this.r.autoClear = ac; tgt.scissorTest = false;
  }

  // The work is spread over many frames; the finished map is swapped in at the end.
  update(px, pz, key) {
    const F = this.q.shSlices, off = new THREE.Vector4(0, 0, 1, 0), whole = new THREE.Vector4(0, 0, 2048, 0);
    const all = () => { while (this.phase >= 0) this.tick(F, off, whole); };
    if (this.phase < 0) {
      const moved = Math.max(Math.abs(px - this.box.x), Math.abs(pz - this.box.y)) > this.size * .22, turned = key.angleTo(this.lastKey) > .004;
      if (!moved && !turned) return;
      const jump = Math.max(Math.abs(px - this.box.x), Math.abs(pz - this.box.y)) > this.size * .8 || key.angleTo(this.lastKey) > .08;
      const s = this.size * 2 / this.q.shNear; // snap to texels so nothing shimmers
      this.next.set(Math.round(px / s) * s, Math.round(pz / s) * s, this.size, 1); this.lastKey.copy(key); this.moved = moved || this.first; this.phase = 0;
      if (jump || this.first) { all(); this.first = false; }
      return;
    }
    this.tick(F, off, whole);
  }
  tick(F, off, whole) {
    const p = this.phase++;
    if (p === 0) { if (this.moved) this.drawTops(this.local, this.next.x, this.next.y, this.size, false); return; }
    if (p <= F) return this.strip(this.near[1], this.next, 1.0, this.next, p - 1, F);
    if (p <= F * 2) return this.strip(this.far[1], whole, 2.6, off, p - 1 - F, F);
    this.near.reverse(); this.far.reverse(); this.box.copy(this.next);
    U.uShNear.value = this.near[0].texture; U.uShFar.value = this.far[0].texture; U.uShBox.value.copy(this.box); this.phase = -1;
  }
}
