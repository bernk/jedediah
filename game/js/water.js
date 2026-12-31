// The sea: gentle chop, tide, see-through shallows, shoreline reflections, foam and night glow.
import * as THREE from '../lib/three.module.min.js';
import { material, U } from './glsl.js';
import { pass, run, target } from './bake.js';
import { CURVE } from './terrain.js';
import { CLOUDS, Sky } from './sky.js';

// The same waves are summed here for the kayak and in the shader for the eye.
const WAVES = [[.80, .60, 17, .085], [.45, -.89, 10.5, .052], [-.35, .94, 6.2, .030], [.97, -.24, 3.7, .017]]
  .map(([x, z, l, a]) => ({ x, z, k: Math.PI * 2 / l, a, w: Math.sqrt(9.81 * Math.PI * 2 / l) }));

export const wakes = { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 99, 0)) };
let wakeI = 0;
export function wake(x, z, strength = 1) { wakes.value[wakeI].set(x, z, 0, strength); wakeI = (wakeI + 1) % wakes.value.length; }

export function waveHeight(world, x, z) {
  const depth = U.uSea.value - world.ground(x, z), s = Math.min(1, Math.max(0, depth / 7)) * .8 + .2, A = (.35 + U.uWind.value * 1.3) * s, t = U.uTime.value;
  let y = 0; for (const w of WAVES) y += w.a * A * Math.sin((x * w.x + z * w.z) * w.k + t * w.w); return U.uSea.value + y;
}

const VERT = /* glsl */`
varying vec3 vP;varying vec2 vS;${CURVE}
void main(){
  vec3 p=vec3(position.x+uCam.x,0.,position.z+uCam.z);float r=length(position.xz);
  float dep=uSea-textureLod(uSurf,tileUv(p.xz),0.).r;if(max(abs(p.x),abs(p.z))>2040.)dep=30.;
  float A=(.35+uWind*1.3)*(sat(dep/7.)*.8+.2)*smoothstep(700.,120.,r);vec2 g=vec2(0.);float y=0.;
  ${WAVES.map(w => `{float f=dot(p.xz,vec2(${w.x.toFixed(3)},${w.z.toFixed(3)}))*${w.k.toFixed(5)}+uTime*${w.w.toFixed(5)};y+=${w.a.toFixed(4)}*A*sin(f);g+=vec2(${w.x.toFixed(3)},${w.z.toFixed(3)})*${(w.a * w.k).toFixed(5)}*A*cos(f);}`).join('\n  ')}
  p.y=uSea+y;vS=g;vP=p;p.y-=drop(p);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const FRAG = /* glsl */`
varying vec3 vP;varying vec2 vS;uniform sampler2D uWaveN;uniform vec4 uWake[14];
#ifndef FARPASS
#endif
vec2 rip(vec2 p){return texture(uWaveN,p).rg*2.-1.;}
void main(){
  vec3 P=vP;vec2 e=P.xz-uCam.xz;float D=length(P-uCam);vec3 V=(uCam-P)/D;
  #ifdef FARPASS
    if(D<uNearEnd*.96)discard;
  #endif
  bool inside=max(abs(P.x),abs(P.z))<2040.;
  float ground=inside?texture(uSurf,tileUv(P.xz)).r:-40.,dep=P.y-ground;
  if(dep<-.6)discard;
  float calm=mix(.45,1.,sat(dep/9.))*(.30+uWind*1.05);
  float lull=texture(uNoise,P.xz*.0017+uTime*.0012).r;calm*=mix(.45,1.35,smoothstep(.38,.62,lull));
  vec2 r=rip(P.xz*.052+uTime*vec2(.010,.006))*.42+rip(P.xz*.019-uTime*vec2(.0036,.0052)+.4)*.34+rip(P.xz*.171+uTime*vec2(-.021,.017))*.38*smoothstep(160.,20.,D)+rip(P.xz*.61+uTime*vec2(.05,.043))*.22*smoothstep(30.,4.,D);
  vec2 sl=vS+r*.30*calm;float glow=0.,stir=0.;
  for(int i=0;i<14;i++){vec4 w=uWake[i];if(w.z>6.)continue;vec2 d=P.xz-w.xy;float l=length(d),R=.35+w.z*.95,f=exp(-pow((l-R)*2.4,2.))*w.w*exp(-w.z*.75);
    sl+=d/max(l,.05)*sin((l-R)*7.)*f*.35;stir+=f;glow+=exp(-l*l/(.25+w.z*w.z*.5))*w.w*exp(-w.z*1.1);}
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
  float nv=max(dot(N,V),.02),rough=mix(.07,.27,sat(D/700.))*(.6+calm*.5);
  float F=.02+.98*pow(1.-nv,5.);F*=mix(1.,.62,sat(D/1500.)*sat(calm));
  vec3 R=reflect(-V,N);R.y=abs(R.y)+rough*.22;R=normalize(R);
  vec3 refl=skyAt(R);
  #ifdef CLOUDY
    {vec4 c=clouds(R);refl=mix(refl,c.rgb,c.a*.85);}
  #endif
  #ifdef MIRROR
    // march the reflected ray over the tree tops to find the far shore
    // the ray widens as it goes, so tree lines in the reflection stay soft instead of breaking into dots
    if(R.y<.62){float t=2.6,far=t,best=-9.,top=0.;vec2 q=P.xz;
      for(int i=0;i<22;i++){vec3 s=P+R*t;if(max(abs(s.x),abs(s.z))>2030.)break;float h=textureLod(uSurf,tileUv(s.xz),max(0.,log2(t*.022))).g,k=(h-s.y)/(.25+t*.040);if(k>best){best=k;q=s.xz;top=h;far=t;}if(k>1.)break;t*=1.26;}
      float hit=smoothstep(-.75,.75,best);t=far;if(hit>0.){vec4 c=textureLod(uCover1,tileUv(q),2.);vec3 b=mix(vec3(.17,.145,.105),vec3(.026,.042,.018),smoothstep(.2,.6,c.r));vec2 s=shadowAt(q);float v=smoothstep(-4.,2.,top-s.x);
        vec3 w=vec3(q.x,P.y+R.y*t,q.y);vec4 a=airTo(w);b*=uKeyCol*v*.42+uSkyCol*.62;refl=mix(refl,mix(b,a.rgb,a.a),hit*smoothstep(.62,.5,R.y));}}
  #endif
  // light scattered back out of the water: green-gold over shell, deep teal beyond
  vec3 light=uKeyCol*max(uKeyDir.y,0.)*.5+uSkyCol;float clear=exp(-dep*.17);
  vec3 body=mix(vec3(.0062,.0215,.0265),vec3(.030,.078,.068),clear)*light*1.15;
  body+=vec3(.012,.055,.045)*uKeyCol*pow(sat(dot(-V,uKeyDir)*.5+.5),3.)*sat(vS.x*2.+.3)*.5;
  float path=max(dep,0.)*(1.+.6/nv),T=exp(-path*.19)*step(.0,dep)+step(dep,0.);
  // sun glitter, widened with distance
  vec3 H=normalize(V+uKeyDir);float nh=max(dot(N,H),0.),al=rough*rough+.0012,q2=nh*nh*(al-1.)+1.,spec=al/(PI*q2*q2)*.25/max(nv,.12);
  float vis=keyVis(P,0.);vec3 sun=uKeyCol*vis*min(spec,mix(26.,7.,sat(D/260.)))*(.02+.98*pow(1.-max(dot(V,H),0.),5.))*smoothstep(-.01,.05,uKeyDir.y);
  // foam: lace at the edge, broken streaks when it blows
  float g1=texture(uSurf,tileUv(P.xz+vec2(3.,0.))).r-ground,g2=texture(uSurf,tileUv(P.xz+vec2(0.,3.))).r-ground,out_=dep/max(length(vec2(g1,g2))/3.,.03);
  float edge=inside?smoothstep(1.5,.0,out_+.55*sin(uTime*.8+lull*30.)+.25):0.,fn=texture(uNoise,P.xz*.16+uTime*vec2(.012,-.009)).r*.6+texture(uNoise,P.xz*.47-uTime*.014).g*.5;
  float foam=edge*smoothstep(.52,.72,fn+edge*.12)*.62;foam+=smoothstep(.80,.90,texture(uNoise,P.xz*.052+uTime*.006).r*.6+fn*.42+calm*.06)*smoothstep(.75,1.05,calm)*smoothstep(400.,60.,D)*.35;foam+=stir*smoothstep(.45,.75,fn)*.55*(1.-uNight);
  foam*=inside?1.:0.;
  vec3 col=refl*F+sun;float a=1.-(1.-F)*T;
  col+=(1.-F)*(1.-T)*body;
  vec3 fc=vec3(.80,.84,.84)*(uKeyCol*vis*max(uKeyDir.y,.1)*.75+uSkyCol);col=mix(col,fc,sat(foam));a=mix(a,1.,sat(foam));
  // stirred plankton light up at night
  float spark=smoothstep(.55,.9,texture(uNoise,P.xz*1.7+uTime*.05).r+texture(uNoise,P.xz*3.1).a*.35-.1);
  col+=uNight*(glow*(.35+spark*2.2)+edge*smoothstep(.60,.8,fn)*.10)*vec3(.010,.115,.135);
  vec4 h=airTo(P);col=mix(col,h.rgb*a,h.a);a=mix(a,1.,h.a*.0);
  col=mix(col,h.rgb,h.a*(1.-a));a=mix(a,1.,h.a);
  // tone the premultiplied colour as if it were opaque, then restore coverage
  gl_FragColor=vec4(finish(col/max(a,.02))*a,a);
}`;

export class Water {
  constructor(renderer, q) {
    // tiling slope map: many small waves with whole-number periods
    const n = target(512, 512, { mips: true, repeat: true, aniso: 4 });
    run(renderer, pass(`void main(){vec2 s=vec2(0.);for(int i=0;i<46;i++){float f=float(i),k=2.+floor(26.*pow(hash(vec2(f,1.)),1.6)),a=(hash(vec2(f,2.))-.5)*2.7+.6;vec2 d=floor(vec2(cos(a),sin(a))*k+.5);if(dot(d,d)<1.)d=vec2(1.,2.);
      float m=length(d),p=dot(vUv,d)*2.*PI+hash(vec2(f,3.))*6.283;float w=pow(.5+.5*sin(p),1.7);s+=normalize(d)*cos(p)*w*.9/pow(m,.28);}gl_FragColor=vec4(s*.105+.5,0.,1.);}`), n);
    const seg = q.waterSeg, rings = q.waterRings, pos = [], idx = []; pos.push(0, 0, 0);
    for (let r = 0; r < rings; r++) { const R = 1.1 * Math.pow(68000 / 1.1, r / (rings - 1)); for (let s = 0; s < seg; s++) { const a = (s + (r & 1) * .5) / seg * Math.PI * 2; pos.push(Math.cos(a) * R, 0, Math.sin(a) * R); } }
    for (let s = 0; s < seg; s++) { const t = (s + 1) % seg; idx.push(0, 1 + t, 1 + s); for (let r = 0; r < rings - 1; r++) { const a = 1 + r * seg + s, b = 1 + r * seg + t, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const uniforms = { uWaveN: { value: n.texture }, uWake: wakes, uNearEnd: { value: q.nearEnd }, uCloudSun: Sky.cloudSun };
    const defs = {}; if (q.mirror) defs.MIRROR = 1; if (q.cloudy) defs.CLOUDY = 1;
    const mk = d => material({ uniforms, vert: VERT, frag: FRAG, fragPre: 'uniform float uNearEnd;' + CLOUDS, side: THREE.DoubleSide, transparent: true, depthWrite: !!d.FARPASS, defines: d, blend: { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } });
    this.near = new THREE.Mesh(g, mk(defs)); this.far = new THREE.Mesh(g, mk({ FARPASS: 1, ...(q.cloudy ? { CLOUDY: 1 } : {}) }));
    this.near.frustumCulled = this.far.frustumCulled = false; this.near.renderOrder = 20; this.far.renderOrder = 5;
  }
  update(dt) { for (const w of wakes.value) w.z += dt; }
}
