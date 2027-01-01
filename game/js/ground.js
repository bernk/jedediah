// Small things underfoot: turf, rushes, ferns, salal, wildflowers, boulders and driftwood.
// Plants live on a grid that wraps around the player, so there is always the same number of them.
import * as THREE from '../lib/three.module.min.js';
import { material, U, SWAY } from './glsl.js';
import { HEIGHT, heightUniforms } from './bake.js';
import { TREELIGHT, CELLS, Build, rng, frac } from './forest.js';

const WRAP = /* glsl */`
uniform vec2 uSpan;uniform sampler2D uNrm;attribute vec4 iP;
varying vec3 vP,vN;varying vec2 vUv;varying vec4 vA;varying vec3 vG;
uniform vec3 uClear[5];
vec2 place(out float fade){vec2 w=iP.xy*uSpan.x;w+=floor((uCam.xz-w)/uSpan.x+.5)*uSpan.x;fade=1.-smoothstep(uSpan.y*.72,uSpan.y,distance(w,uCam.xz));for(int i=0;i<5;i++)fade*=step(uClear[i].z,distance(w,uClear[i].xy));return w;}
vec3 groundN(vec2 w){vec2 e=textureLod(uNrm,tileUv(w),0.).rg*2.-1.;return vec3(e.x,sqrt(max(.02,1.-dot(e,e))),e.y);}
`;

const COVER = /* glsl */`
struct Cover{float can,mead,rock,trail,soft,lush;};
Cover coverAt(vec2 w){vec4 a=textureLod(uCover1,tileUv(w),0.),b=textureLod(uCover2,tileUv(w),0.);return Cover(a.r,a.g,a.b,smoothstep(mix(.2,.60,a.g),mix(.6,.92,a.g),b.r),b.g,b.b);}
`;

const LEAF_FRAG = /* glsl */`
varying vec3 vP,vN;varying vec2 vUv;varying vec4 vA;varying vec3 vG;uniform float uTexel;
void main(){
  vec3 base=vG;float a=1.;
  #ifdef PICTURE
    vec4 t=texture(uLeaf,vUv);vec2 dx=dFdx(vUv)*uTexel,dy=dFdy(vUv)*uTexel;float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
    a=t.a*(1.+mip*.28);a=(a-.45)/max(fwidth(a),.001)+.5;if(a<.35)discard;base*=toLin(t.rgb);
  #endif
  #ifdef CUSHION
    vec3 nn=normalize(vN);float f=texture(uNoise,vP.xz*3.1+vP.y*2.3).g,g=texture(uNoise,vP.xz*9.+vP.y*7.).r;base*=.42+.95*smoothstep(.30,.72,f*.55+g*.45);nn=normalize(nn+vec3(f-.5,0.,g-.5)*1.5);if(vA.x<.60+.5*(g-.35))discard;
  #endif
  #ifdef FLOWER
    vec2 q=vUv*2.-1.;float r=length(q),k=atan(q.y,q.x),pet=.72+.28*cos(k*vA.w);if(r>pet)discard;base=mix(base,vA.y>.5?vec3(.75,.5,.06):base*.55,smoothstep(.34,.22,r));
  #endif
  #ifdef CUSHION
  float can=texture(uCover1,tileUv(vP.xz)).r;vec3 c=base*(uKeyCol*keyVis(vP+nn*.25,can)*sat(dot(nn,uKeyDir)*.8+.2)+ambient(nn,mix(1.,.88,can)*vA.x)+lamp(vP,nn));
  #else
  vec3 c=treeLight(base,normalize(vN),vP,vA.x,1.);
  #endif
  gl_FragColor=vec4(finish(haze(wet(c,vP),vP)),a);
}`;

export class Ground {
  constructor(world, baked, tex, leaf, q) {
    this.group = new THREE.Group(); this.world = world; this.q = q;
    // nothing grows inside buildings, camps, or on top of small finds: the nearest few clearings go to the shader
    this.clearings = [[155.6, -66.3, 6.2], [267.5, 2.5, 8.2], [-585.1, 165.7, 7], [384, 223, 4.6], [-557, 132, 4.6], [-638, -410, 4.6], [188, -110, 3], [-752, 246, 4.6], [18, 91, 2.6], [714.3, 976.7, 1]]; this.clear = { value: Array.from({ length: 5 }, () => new THREE.Vector3(0, 0, -1)) }; this.clearedAt = [1e9, 0];
    const uni = { ...heightUniforms, uClear: this.clear, uNrm: { value: baked.normal }, uLeaf: { value: leaf }, uTexel: { value: q.leaf } };
    const field = (geo, side, span, seed, o) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      const n = side * side, a = new Float32Array(n * 4), r = rng(seed); for (let i = 0; i < n; i++) { a[i * 4] = ((i % side) + r()) / side; a[i * 4 + 1] = (Math.floor(i / side) + r()) / side; a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); }
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
      const m = new THREE.Mesh(g, material({ ...o, side: THREE.DoubleSide, a2c: q.msaa && !!o.defines?.PICTURE, uniforms: { ...uni, uSpan: { value: new THREE.Vector2(span, span / 2) }, ...(o.uniforms || {}) }, vertPre: HEIGHT + SWAY + WRAP + COVER, fragPre: TREELIGHT, frag: LEAF_FRAG }));
      m.frustumCulled = false; m.renderOrder = 3; this.group.add(m); return m;
    };

    // turf: each tuft is a handful of tapered blades
    const blades = (n, seed, spread) => { const b = { p: [], a: [], i: [] }, r = rng(seed); let k = 0; for (let j = 0; j < n; j++) { const an = r() * 6.28, d = spread * Math.sqrt(r()), x = Math.cos(an) * d, z = Math.sin(an) * d, f = r() * 6.28, h = .6 + .55 * r(), lean = .25 + .7 * r(); for (const [s, y] of [[-1, 0], [1, 0], [-1, .55], [1, .55], [0, 1]]) { b.p.push(x, y * h, z); b.a.push(Math.cos(f), Math.sin(f), s * (y > .5 ? .62 : 1), lean); } b.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); k += 5; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b.a, 4)); g.setIndex(b.i); return g; };
    const turf = tall => `attribute vec4 aB;void main(){
      float fade;vec2 w=place(fade);Cover c=coverAt(w);float gy=groundAt(w);vec3 N=groundN(w);
      float m1=textureLod(uNoise,w*.0131,0.).r,m2=textureLod(uNoise,w*.052+.3,0.).g,open=1.-smoothstep(.2,.75,c.can);
      float grow=max(c.mead,open*(1.-smoothstep(.35,.85,c.rock)))*(1.-c.trail)*(1.-c.soft)*smoothstep(2.0,2.9,gy+m2)*smoothstep(.72,.86,N.y);
      ${tall ? 'float patch_=smoothstep(.42,.62,m2*.7+m1*.3+.16*(c.lush-.45));grow*=patch_;float h=mix(.16,.50,iP.w)*(.6+patch_*.5);' : 'float h=mix(.045,.13,iP.w)*(.7+m1*.9);'}
      grow=step(.18+iP.z*.62,grow)*fade;h*=grow;
      vec2 dir=aB.xy,sd=vec2(-dir.y,dir.x);float y=position.y;vec3 p=vec3(position.x*(.6+h*2.)+w.x,0.,position.z*(.6+h*2.)+w.y);
      p.xz+=sd*aB.z*${tall ? '.0075' : '.0062'}*(1.+distance(uCam.xz,w)*.075)*step(.001,h)+dir*aB.w*h*y*y*${tall ? '.55' : '.8'};p.y=groundAt(p.xz)+y*h*(1.-.18*aB.w);
      p=sway(p,w,y*y*h*.9);p.xz+=y*h*.16*uWind*sin(uTime*3.6+w.x*1.7+w.y*1.3);
      vP=p;vN=normalize(N+vec3(dir.x,0.,dir.y)*.35);vUv=vec2(0.);vA=vec4(mix(.45,1.,y),0.,0.,0.);
      float dry=smoothstep(.62,.36,c.lush+(m1-.5)*.4);dry=max(dry,smoothstep(.15,.5,c.rock)*.9);vG=mix(vec3(.082,.110,.036),vec3(.215,.182,.092),dry*.7+.3*iP.z)*mix(.55,1.25,y)*(.75+.5*iP.w);
      gl_Position=h<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
    if (q.grass) {
      field(blades(q.blades, 1, .07), q.grass, q.grassSpan, 5, { vert: turf(false) });
      field(blades(q.blades + 2, 2, .09), Math.round(q.grass * .55), q.grassSpan * 1.35, 6, { vert: turf(true) });
    }

    // ferns, salal and rushes use the painted leaf pictures
    const fern = new Build(), r = rng(4); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + r() * .5, p = .75 + r() * .35, d = [Math.cos(a) * Math.cos(p), Math.sin(p), Math.sin(a) * Math.cos(p)]; fern.card([0, 0, 0], d, [-Math.sin(a), 0, Math.cos(a)], 1, .36, 4, .62, CELLS.fern, 1, .5, 1, () => [d[0] * .4, .85, d[2] * .4], 0); }
    const bush = new Build(); for (let i = 0; i < 5; i++) { const a = i / 5 * 3.14 + .2, s = [Math.cos(a), 0, Math.sin(a)], o = (r() - .5) * .5; bush.card([-s[2] * o, 0, s[0] * o], [0, 1, 0], s, 1, 1.15, 1, 0, CELLS.salal, 1, .45, 1, p => [p[0] * .8, .75, p[2] * .8], 0); }
    const rush = new Build(); for (let i = 0; i < 3; i++) { const a = i / 3 * 3.14, s = [Math.cos(a), 0, Math.sin(a)]; rush.card([0, 0, 0], [0, 1, 0], s, 1, .95, 1, 0, CELLS.rush, 1, .5, 1, () => [0, 1, 0], 0); }
    const pic = (test, size, tint) => `attribute vec4 aux;void main(){
      float fade;vec2 w=place(fade);Cover c=coverAt(w);float gy=groundAt(w);vec3 N=groundN(w);
      float m1=textureLod(uNoise,w*.0131,0.).r,m2=textureLod(uNoise,w*.052+.3,0.).g,m3=textureLod(uNoise,w*.0052+.7,0.).g;
      float ok=${test};float h=${size}*(.65+.7*iP.w)*step(iP.z,ok)*smoothstep(0.,.35,fade);
      float an=iP.w*40.;vec3 p=position*h;p.xz=vec2(p.x*cos(an)-p.z*sin(an),p.x*sin(an)+p.z*cos(an));vec3 n=normal;n.xz=vec2(n.x*cos(an)-n.z*sin(an),n.x*sin(an)+n.z*cos(an));
      p+=vec3(w.x,gy-.03,w.y);p=sway(p,w,aux.y*h*.10);vP=p;vN=normalize(n);vUv=uv;vA=vec4(aux.z*1.1,0.,0.,0.);vG=${tint}*(.8+.4*iP.z);
      gl_Position=h<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
    const land = 'smoothstep(2.6,3.4,gy)*(1.-c.trail)*(1.-c.soft)*smoothstep(.62,.8,N.y)';
    const n = q.shrub;
    field(fern.geometry(), n, 84, 7, { defines: { PICTURE: 1 }, vert: pic(`smoothstep(.58,.74,m2+.28*(c.lush-.5)+.10*(c.can-.4))*smoothstep(.15,.45,c.can)*(1.-c.rock)*${land}`, '.68', 'vec3(.74,.74,.56)') });
    field(bush.geometry(), Math.round(n * 1.5), 84, 8, { defines: { PICTURE: 1 }, vert: pic(`smoothstep(.47,.60,m3*.5+m2*.5)*smoothstep(.2,.55,c.can)*(1.-c.mead)*(1.-.8*smoothstep(.25,.6,c.rock))*${land}`, '.52', 'vec3(.72,.57,.46)') });
    // rushes in the wet meadow and beach grass above the drift line are long arching blades
    const reed = (test, tall, tint) => `attribute vec4 aB;void main(){
      float fade;vec2 w=place(fade);Cover c=coverAt(w);float gy=groundAt(w);vec3 N=groundN(w);float m1=textureLod(uNoise,w*.0131,0.).r,m2=textureLod(uNoise,w*.052+.3,0.).g;
      float h=${tall}*(.6+.7*iP.w)*step(iP.z,${test})*smoothstep(0.,.35,fade),y=position.y;vec2 dir=aB.xy,sd=vec2(-dir.y,dir.x);
      vec3 p=vec3(position.x*1.6+w.x,0.,position.z*1.6+w.y);p.xz+=sd*aB.z*.0058*(1.+distance(uCam.xz,w)*.07)+dir*aB.w*h*y*y*.62;p.y=groundAt(p.xz)+y*h*(1.-.22*aB.w);p=sway(p,w,y*y*h*.55);
      vP=p;vN=normalize(vec3(dir.x*.5,1.,dir.y*.5));vUv=vec2(0.);vA=vec4(mix(.35,1.,y),0.,0.,0.);vG=${tint}*mix(.5,1.2,y)*(.7+.6*iP.w);gl_Position=h<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
    field(blades(16, 3, .16), Math.round(n * .9), 70, 9, { vert: reed(`smoothstep(.54,.66,m2+.35*(c.lush-.5))*smoothstep(.35,.8,c.mead)*${land}`, '.72', 'mix(vec3(.050,.068,.020),vec3(.17,.125,.055),max(iP.z,smoothstep(.55,1.,y)*.7))') });
    field(blades(13, 13, .20), n, 62, 19, { vert: reed('smoothstep(1.55,1.9,gy)*smoothstep(3.1,2.5,gy)*smoothstep(.45,.62,m1+.25*c.soft)*(1.-smoothstep(.3,.7,c.rock))*(1.-c.trail)*smoothstep(.85,.93,N.y)', '.55', 'mix(vec3(.115,.145,.060),vec3(.27,.235,.12),iP.z)') });
    // cushions: green moss under the trees, pale reindeer lichen where the trees give way to rock
    const dome = new THREE.BufferGeometry(); { const P = [], N = []; for (let j = 0; j < 7; j++) { const a = j * 2.4 + r(), d = j ? .42 + .36 * r() : 0, s = (j ? .30 + .22 * r() : .55), D = new THREE.IcosahedronGeometry(1, j < 4 ? 1 : 0).attributes.position; for (let i = 0; i < D.count; i += 3) { if (Math.max(D.getY(i), D.getY(i + 1), D.getY(i + 2)) < .2) continue; for (let k = i; k < i + 3; k++) { P.push(Math.cos(a) * d + D.getX(k) * s, D.getY(k) * (s + .25), Math.sin(a) * d + D.getZ(k) * s); N.push(D.getX(k), D.getY(k), D.getZ(k)); } } } dome.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); dome.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); }
    field(dome, n, 30, 23, { defines: { CUSHION: 1 }, vert: `void main(){
      float fade;vec2 w=place(fade);Cover c=coverAt(w);float gy=groundAt(w);vec3 N=groundN(w);float m1=textureLod(uNoise,w*.0131,0.).r,m2=textureLod(uNoise,w*.052+.3,0.).g,k=textureLod(uNoise,w*.083+.21,0.).g;
      float pale=step(.52,k+.1*(iP.w-.5))*smoothstep(.10,.3,c.can)*smoothstep(1.,.75,c.can)*smoothstep(6.,14.,gy),green=smoothstep(.42,.56,m2*.6+m1*.4)*smoothstep(.5,.85,c.can);
      float on=step(.15+iP.z*.85,max(pale*.8,green))*(1.-c.mead)*(1.-c.trail)*(1.-c.soft)*smoothstep(3.4,4.4,gy)*smoothstep(.62,.8,N.y)*smoothstep(0.,.35,fade),s=mix(.10,.36,iP.w*iP.w)*on*mix(1.,.7,step(.5,pale));
      float an=iP.w*40.,q=1.+.22*sin(position.x*3.1+an)+.18*sin(position.z*4.3+an*1.7);vec3 p=position*s*vec3(q,.62,1.),n=normalize(normal*vec3(1.,1.7,1.));p.xz=vec2(p.x*cos(an)-p.z*sin(an),p.x*sin(an)+p.z*cos(an));n.xz=vec2(n.x*cos(an)-n.z*sin(an),n.x*sin(an)+n.z*cos(an));
      p.xz+=w;p.y+=groundAt(p.xz)-.16*s;vP=p;vN=n;vUv=vec2(0.);vA=vec4(mix(.5,1.,clamp(position.y+.25,0.,1.)),0.,step(.5,pale),0.);vG=mix(mix(vec3(.125,.112,.030),vec3(.180,.160,.052),iP.z),vec3(.33,.345,.26),step(.5,pale));
      gl_Position=s<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}` });
    // sticks and shed branches lying flat
    const stick = new Build(); stick.card([-.5, 0, 0], [1, 0, 0], [0, 0, 1], 1, .5, 3, 0, CELLS.twigs, 1, .8, 1, () => [0, 1, 0], 0);
    field(stick.geometry(), Math.round(n * .8), 52, 29, { defines: { PICTURE: 1 }, vert: `attribute vec4 aux;void main(){
      float fade;vec2 w=place(fade);Cover c=coverAt(w);float gy=groundAt(w),m2=textureLod(uNoise,w*.052+.3,0.).g;float on=step(.25+iP.z*.7,max(smoothstep(.3,.7,c.can),smoothstep(.1,.3,c.rock)*.6)*(.4+m2))*(1.-c.mead)*(1.-c.trail)*(1.-c.soft)*smoothstep(3.4,4.2,gy)*smoothstep(0.,.35,fade),s=mix(.35,1.15,iP.w)*on,an=iP.w*40.;
      vec3 p=position*s;p.xz=vec2(p.x*cos(an)-p.z*sin(an),p.x*sin(an)+p.z*cos(an))+w;p.y=groundAt(p.xz)+.035+.05*sin(position.x*5.+an);vP=p;vN=groundN(w);vUv=uv;vA=vec4(1.,0.,0.,0.);vG=mix(vec3(.9,.78,.66),vec3(1.9,1.8,1.7),step(.7,iP.z));gl_Position=s<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}` });
    // bracken along the paths and edges of the field and in the open woods, fresh green in May with last year's brown among it
    const brack = new Build(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + r() * .7, up = .35 + r() * .5, d = [Math.cos(a) * Math.cos(up * .6), .28, Math.sin(a) * Math.cos(up * .6)], s = [-Math.sin(a), .12 * (r() - .5), Math.cos(a)], h = .35 + .4 * r(); brack.card([d[0] * .06, h, d[2] * .06], d, s, .72, .66, 3, .45, CELLS.bracken, 1, .7, 1, () => [d[0] * .3, .9, d[2] * .3], 0); brack.card([0, 0, 0], [d[0] * .1, 1, d[2] * .1], [s[0], 0, s[2]], h, .016, 1, 0, CELLS.bracken, .5, .4, .6, () => [0, 1, 0], 0); }
    field(brack.geometry(), Math.round(n * 1.7), 60, 31, { defines: { PICTURE: 1 }, vert: pic(`smoothstep(.40,.50,m2*.55+m1*.45)*1.4*max(smoothstep(.35,.8,c.mead)*smoothstep(1.05,.80,c.lush+.35*(m3-.5)),smoothstep(.12,.3,c.can)*smoothstep(.75,.5,c.can)*(1.-c.rock)*smoothstep(.35,.55,c.lush)*.6)*${land}`, '.70', 'mix(mix(vec3(.50,.52,.36),vec3(.80,.73,.44),fract(iP.z*7.)),vec3(.85,.52,.34),step(.88,fract(iP.z*17.)))') });
    // grass in seed stands above the turf of the field
    const oats = new Build(); for (let i = 0; i < 2; i++) { const a = i * 1.57, s = [Math.cos(a), 0, Math.sin(a)]; oats.card([0, 0, 0], [0, 1, 0], s, 1, 1, 1, 0, CELLS.seed, 1, .55, 1, () => [0, 1, 0], 0); }
    field(oats.geometry(), Math.round(n * 1.3), 58, 37, { defines: { PICTURE: 1 }, vert: pic(`smoothstep(.40,.60,m2*.5+m1*.5+.06*(iP.w-.5))*max(smoothstep(.4,.8,c.mead),.55*smoothstep(.4,.1,c.can)*smoothstep(.12,.3,c.rock)*smoothstep(.8,.5,c.rock))*${land}`, '.44', 'mix(vec3(.80,.86,.62),vec3(1.0,.92,.72),m1)') });
    // rockweed hangs off the rocks between the tides and lifts when the water comes back
    field(rush.geometry(), Math.round(n * .9), 46, 12, { defines: { PICTURE: 1 }, vert: pic('smoothstep(-2.2,-1.2,gy)*smoothstep(.55,.15,gy)*smoothstep(.35,.7,c.rock+.3*(m2-.5))', '.42', 'vec3(.40,.35,.17)').replace('vec3 p=position*h;', `vec3 p=position*h;p.y*=mix(.28,1.,smoothstep(0.,.5,uSea-gy));`) });

    // wildflowers of mid May: sea blush and stonecrop on the bluffs, buttercups and daisies in the field
    const fl = new THREE.BufferGeometry(); { const p = [], u = [], c = []; for (const [x, z, y, s] of [[0, 0, 1, 1], [.6, .3, .8, .85], [-.4, .55, .9, .9], [.1, -.6, .7, .8]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); u.push(a * .5 + .5, b * .5 + .5); c.push(a * s, b * s); } fl.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fl.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); fl.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2)); }
    if (q.flowers) field(fl, q.flowers, 40, 10, { defines: { FLOWER: 1 }, vert: `attribute vec2 aC;void main(){
      float fade;vec2 w=place(fade);Cover c=coverAt(w);float gy=groundAt(w);vec3 N=groundN(w);float m2=textureLod(uNoise,w*.052+.3,0.).g,m1=textureLod(uNoise,w*.021+.6,0.).r,open=1.-smoothstep(.15,.6,c.can);
      float bald=open*(1.-c.mead)*smoothstep(3.,4.5,gy)*smoothstep(.1,.35,c.rock)*(1.-smoothstep(.7,.95,c.rock)),field_=c.mead*smoothstep(.40,.6,c.lush+.2);
      float ok=max(bald*smoothstep(.50,.62,m1),field_*smoothstep(.52,.68,m2)*.75)*(1.-c.trail)*(1.-c.soft);float on=step(iP.z*.9+.05,ok)*fade,b=step(field_,bald);
      float s=mix(iP.w<.72?.0085:.012,iP.w<.55?.016:.010,b)*on,h=mix(.10,.09,b)*(.7+.6*iP.w);
      vec3 p=vec3(w.x+position.x*.10,0.,w.y+position.z*.10);p.y=groundAt(p.xz)+h*position.y;p=sway(p,w,.02);
      vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*.55+vec3(0.,0.,0.)+vec3(viewMatrix[0][2],0.,viewMatrix[2][2])*-.45);p+=(r*aC.x+u*aC.y)*s*(1.+distance(uCam.xz,w)*.05);
      vP=p;vN=normalize(N+vec3(0.,.6,0.));vUv=uv;vA=vec4(1.,iP.w<.72&&b<.5?0.:(b>.5?0.:1.),0.,b>.5?(iP.w<.55?9.:5.):(iP.w<.72?5.:12.));
      vG=b>.5?(iP.w<.55?vec3(.72,.20,.38):vec3(.80,.58,.05)):(iP.w<.72?vec3(.85,.62,.03):vec3(.82,.82,.78));gl_Position=on<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}` });

    this.boulders(world, baked, tex); this.drift(world);
  }

  boulders(world, baked, tex) {
    const R = world.rocks; R.y = new Float32Array(R.n); for (let i = 0; i < R.n; i++) R.y[i] = world.ground(R.x[i], R.z[i]);
    const make = (seed, det) => {
      const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, r = rng(seed), k = Array.from({ length: 9 }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, .62 + r() * .3].map((v, i, a) => i < 3 ? v / Math.hypot(a[0], a[1], a[2]) : v)); // cut by random planes, like broken stone
      const w = Array.from({ length: 5 }, () => [r() * 5, r() * 5, r() * 5, r() * 6]);
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1; for (const [a, b, c, e] of k) { const q = x * a + y * b + z * c; if (q > e) d = Math.min(d, e / q); } let n = 0; for (const [a, b, c, e] of w) n += Math.sin(x * a + y * b + z * c + e) * .035; d += n; p.setXYZ(i, x * d * 1.15, y * d * .72, z * d); }
      const m = new Map(), idx = [], pos = []; for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!m.has(key)) { m.set(key, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(m.get(key)); }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
    };
    const mat = material({
      uniforms: { uG2: { value: tex.ground[2] } },
      vert: `attribute vec4 iA,iB;varying vec3 vP,vN,vL;void main(){vec3 p=position*vec3(1.,iB.z,1.),n=normal/vec3(1.,iB.z,1.);vL=p*iA.w;p.xz=vec2(p.x*iB.x-p.z*iB.y,p.x*iB.y+p.z*iB.x);n.xz=vec2(n.x*iB.x-n.z*iB.y,n.x*iB.y+n.z*iB.x);vP=p*iA.w+iA.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      frag: /* glsl */`varying vec3 vP,vN,vL;uniform sampler2D uG2;void main(){
        vec3 n=normalize(vN),b=pow(abs(n),vec3(4.));b/=b.x+b.y+b.z;vec4 t=texture(uG2,vL.zy*.31)*b.x+texture(uG2,vL.xz*.31)*b.y+texture(uG2,vL.xy*.31)*b.z;
        float N1=texture(uNoise,vP.xz*.11).r,can=texture(uCover1,tileUv(vP.xz)).r;vec3 a=t.rgb*(.8+.4*N1);float y=vP.y+(N1-.5)*.7;
        a=mix(a,vec3(.27,.31,.11)*(.7+.6*t.a),smoothstep(.35,.8,n.y+(N1-.5)*1.1)*smoothstep(3.2,4.6,vP.y)*.85);
        a=mix(a,vec3(.15,.15,.145),smoothstep(1.55,1.9,y)*smoothstep(3.,2.4,y)*.75);a=mix(a,mix(vec3(.45,.43,.39),vec3(.68,.66,.61),smoothstep(.45,.2,texture(uNoise,vL.xz*1.4+vL.y).b)),smoothstep(.35,.75,y)*smoothstep(1.75,1.35,y)*.7);a=mix(a,vec3(.205,.185,.095)*(.65+.7*t.a),smoothstep(.55,.1,y)*(.35+.5*smoothstep(.35,.62,texture(uNoise,vL.xz*.37+vL.y*.2).g)));
        vec3 base=toLin(a)*mix(1.,.55,smoothstep(uSea+.45,uSea+.05,vP.y));float vis=keyVis(vP+n*.3,can);
        vec3 c=base*(uKeyCol*vis*sat(dot(n,uKeyDir))+ambient(n,mix(1.,.45,can)*(.55+.45*t.a))+lamp(vP,n));gl_FragColor=vec4(finish(haze(wet(c,vP),vP)),1.);}`,
    });
    const make2 = (seed, det, cap) => { const src = make(seed, det), g = new THREE.InstancedBufferGeometry(); g.index = src.index; g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); const A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.group.add(m); return { g, A, B, n: 0, cap }; };
    this.rockSets = [[make2(1, 5, 300), make2(2, 5, 300)], [make2(1, 2, 2200), make2(2, 2, 2200)]]; this.rockAt = [1e9, 0];
  }

  drift(world) {
    const L = world.logs, b = new Build(), pts = [], rad = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([(t - .5), .03 * Math.sin(t * 7), .03 * Math.cos(t * 5)]); rad.push(i === 0 || i === 6 ? .001 : 1); } pts[0] = [-.499, 0, 0]; pts.splice(1, 0, [-.5, 0, 0]); rad.splice(1, 0, 1); pts.splice(7, 0, [.5, 0, 0]); rad.splice(7, 0, .8); pts[8] = [.499, 0, 0];
    b.tube(pts, rad, 9, 7); const src = b.geometry(), g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    const A = new Float32Array(L.n * 4), B = new Float32Array(L.n * 4); L.y = new Float32Array(L.n); L.r = new Float32Array(L.n);
    for (let i = 0; i < L.n; i++) { const l = L.len[i], c = Math.cos(L.ang[i]) * l * .42, s = Math.sin(L.ang[i]) * l * .42, a = world.ground(L.x[i] - c, L.z[i] - s), d = world.ground(L.x[i] + c, L.z[i] + s), rr = Math.min(.42, .07 + l * .022) * (.7 + .6 * frac(i, 8)); L.r[i] = rr; L.y[i] = (a + d) / 2 + rr * .55; A.set([L.x[i], L.y[i], L.z[i], l], i * 4); B.set([Math.cos(L.ang[i]), Math.sin(L.ang[i]), rr, Math.atan2(d - a, l * .84)], i * 4); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = L.n;
    const m = new THREE.Mesh(g, material({
      side: THREE.DoubleSide, vert: `attribute vec4 iA,iB,aux;varying vec3 vP,vN;varying vec3 vL;void main(){vec3 q=vec3(position.x*iA.w,0.,0.)+vec3(0.,normal.y*0.+position.y,position.z);float r=length(position.yz);vec3 p=vec3(position.x*iA.w,position.y*iB.z,position.z*iB.z),n=normal;
        float cs=cos(iB.w),sn=sin(iB.w);p.xy=vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs);n.xy=vec2(n.x*cs-n.y*sn,n.x*sn+n.y*cs);p.xz=vec2(p.x*iB.x-p.z*iB.y,p.x*iB.y+p.z*iB.x);n.xz=vec2(n.x*iB.x-n.z*iB.y,n.x*iB.y+n.z*iB.x);vL=vec3(position.x*iA.w,atan(position.y,position.z),r);vP=p+iA.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      frag: `varying vec3 vP,vN,vL;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float g=texture(uNoise,vec2(vL.y*.55,vL.x*.035)).g,f=texture(uNoise,vec2(vL.y*1.9,vL.x*.12)).r;vec3 a=mix(vec3(.30,.285,.265),vec3(.70,.67,.62),smoothstep(.3,.7,g*.65+f*.35));a=mix(a,vec3(.12),smoothstep(.62,.68,g)*.5);
        float can=texture(uCover1,tileUv(vP.xz)).r;vec3 c=toLin(a)*(uKeyCol*keyVis(vP+n*.2,can)*sat(dot(n,uKeyDir))+ambient(n,mix(.95,.5,can)*(.6+.4*smoothstep(-.6,.5,n.y)))+lamp(vP,n));gl_FragColor=vec4(finish(haze(wet(c,vP),vP)),1.);}`,
    })); m.frustumCulled = false; this.group.add(m);
  }

  clearing(x, z, r) { this.clearings.push([x, z, r]); this.clearedAt[0] = 1e9; }

  update(cam) {
    if ((cam.x - this.clearedAt[0]) ** 2 + (cam.z - this.clearedAt[1]) ** 2 > 9) { this.clearedAt = [cam.x, cam.z]; const d = c => Math.hypot(c[0] - cam.x, c[1] - cam.z) - c[2]; this.clearings.sort((a, b) => d(a) - d(b)); this.clear.value.forEach((v, i) => v.set(...this.clearings[i])); }
    if ((cam.x - this.rockAt[0]) ** 2 + (cam.z - this.rockAt[1]) ** 2 < 100) return;
    this.rockAt = [cam.x, cam.z]; const R = this.world.rocks, near = this.q.rock0, S = this.rockSets; for (const s of S.flat()) s.n = 0;
    this.world.near(R, cam.x, cam.z, this.q.rock1, (i, dx, dz) => { const e = S[dx * dx + dz * dz < near * near ? 0 : 1][i & 1]; if (e.n >= e.cap) return; const o = e.n++ * 4, a = frac(i, 5) * 6.283, s = R.size[i]; e.A.array.set([R.x[i], R.y[i] + s * .12, R.z[i], s * .62], o); e.B.array.set([Math.cos(a), Math.sin(a), .75 + .6 * frac(i, 6), 0], o); });
    for (const s of S.flat()) { s.g.instanceCount = s.n; s.A.needsUpdate = s.B.needsUpdate = true; }
  }
}
