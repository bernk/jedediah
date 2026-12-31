// The land: a 1 m lidar tile drawn with patches that coarsen with distance,
// and the real mountains and neighbouring islands around it.
import * as THREE from '../lib/three.module.min.js';
import { material, U } from './glsl.js';
import { HEIGHT, heightUniforms } from './bake.js';

const G = 16; // quads along one side of a patch

const LAND_FRAG = /* glsl */`
varying vec3 vP;
uniform sampler2D uNrm,uG0,uG1,uG2,uG3,uB0,uB1,uB2,uB3;
vec2 bm(sampler2D t,vec2 p){return texture(t,p).rg*2.-1.;}
void main(){
  vec3 P=vP;vec2 uv=tileUv(P.xz);
  vec2 e=texture(uNrm,uv).rg*2.-1.;vec3 N=normalize(vec3(e.x,sqrt(max(.02,1.-dot(e,e))),e.y));
  vec4 c1=texture(uCover1,uv),c2=texture(uCover2,uv);
  float D=distance(P,uCam),y=P.y,can=c1.r,mead=c1.g,trail=smoothstep(mix(.25,.70,mead),mix(.75,1.02,mead),c2.r),soft=c2.g,lush=c2.b,steep=1.-N.y;
  float m1=texture(uNoise,P.xz*.0131).r,m2=texture(uNoise,P.xz*.052+.3).g,m3=texture(uNoise,P.xz*.0031).g;
  float shore=smoothstep(3.6,2.3,y+m2*.8-.4);
  float rock=max(smoothstep(.22,.62,c1.b+(m2-.5)*.5),smoothstep(.17,.33,steep+(m2-.5)*.12));
  float sand=soft*shore*(1.-smoothstep(.12,.26,steep));
  sand=max(sand,smoothstep(-1.2,-3.,y)*smoothstep(.35,.55,m1+.12)*(1.-smoothstep(.2,.4,steep)));
  // nothing green grows where the tide reaches: bare ground there is gravel and shell
  sand=max(sand,smoothstep(2.25,1.55,y+(m2-.5)*.7)*(1.-rock));rock*=1.-sand*.85;
  float open=1.-smoothstep(.15,.7,can);
  float patchy=m2*.5+texture(uNoise,P.xz*.21+.6).r*.32+texture(uNoise,P.xz*.93).g*.18;
  float turf=max(mead,open*(1.-rock))*(1.-sand);
  // sample the four ground materials, rock from the side on steep faces
  vec4 g0=texture(uG0,P.xz*.33),g1=texture(uG1,P.xz*.42),g3=texture(uG3,P.xz*.5);
  float sw=smoothstep(.18,.4,steep),ax=smoothstep(.35,.65,abs(N.x)/(abs(N.x)+abs(N.z)+1e-4));
  vec4 g2=mix(texture(uG2,P.xz*.17),mix(texture(uG2,vec2(P.x,P.y*1.1)*.17),texture(uG2,vec2(P.z,P.y*1.1)*.17),ax),sw);
  g2.rgb*=(.68+.6*texture(uG2,P.xz*.031).a)*mix(vec3(1.),vec3(1.12,1.0,.90),smoothstep(.45,.62,m3*.6+m1*.4));
  g3.rgb*=mix(.86,1.24,smoothstep(.2,.75,soft));
  g0.rgb*=.72+.56*m1;g1.rgb*=.74+.52*m2;
  // colours seen from space: tan mossy balds, golden field, damp green hollows
  vec3 dry=mix(vec3(1.14,1.03,.95),vec3(1.20,1.04,.94),sat(c1.b*1.6)),green=vec3(.90,.95,.82);
  g1.rgb*=mix(dry,green,smoothstep(.40,.70,lush*.85+(m3-.5)*.6+(m1-.5)*.7+(m2-.5)*.3));g1.rgb=mix(g1.rgb,vec3(.50,.44,.29)*(.6+.8*g1.a),mead*smoothstep(.52,.70,m2+.25*(m1-.5))*.45);
  // moss: golden mats with ragged edges on open rock, thick green blankets over stones and slopes under the trees
  float fz=texture(uNoise,P.xz*2.7+y*.6).g,fz2=texture(uNoise,P.xz*.61+y*.3).r,dryland=smoothstep(2.8,4.6,y),shade=smoothstep(.35,.85,can);
  vec3 mossy=mix(vec3(.47,.415,.275),vec3(.42,.395,.20),sat(shade+lush*.5-.1))*(.42+.62*fz+.50*fz2);
  float mat_=smoothstep(.525,.555,patchy+.10*(.5-g2.a)+.02*m1)*(1.-sw)*dryland,blanket=smoothstep(.44,.56,patchy+.10*steep+.06*(rock-.2))*shade*dryland;
  g2.rgb=mix(g2.rgb,mossy,max(mat_*.88*(1.-shade),blanket*.95));g2.a=mix(g2.a,.45+.4*fz,max(mat_,blanket));
  g0.rgb=mix(g0.rgb,mossy,blanket*.92);g0.a=mix(g0.a,.4+.5*fz,blanket);
  // reindeer lichen, nearly white, along the edges of the bluffs
  float deer=smoothstep(.565,.59,texture(uNoise,P.xz*.083+.21).g*.5+patchy*.28+fz*.22)*smoothstep(.10,.35,can)*smoothstep(1.,.7,can)*(1.-mead)*(1.-sw)*smoothstep(6.,14.,y);
  g2.rgb=mix(g2.rgb,vec3(.62,.635,.53)*(.45+.8*fz),deer*.85);g0.rgb=mix(g0.rgb,vec3(.60,.615,.51)*(.45+.8*fz),deer*.7);
  // blend by height so moss sits in cracks and needles pile round stones
  vec4 w=vec4(sat(1.-turf-rock-sand),turf,rock,sand);
  vec4 h=vec4(g0.a,g1.a*.9,g2.a*1.15,g3.a);w*=.18+h;w=max(w-(max(max(w.x,w.y),max(w.z,w.w))-.15),0.);w/=dot(w,vec4(1.));
  vec3 a=g0.rgb*w.x+g1.rgb*w.y+g2.rgb*w.z+g3.rgb*w.w;float ht=dot(h,w);
  vec3 dirt=mix(vec3(.385,.325,.255),g0.rgb*1.35,.35)*(.8+.4*m2);a=mix(a,dirt,trail*.8*(1.-w.z*.7));
  // the shore's stripes: black lichen, barnacles, rockweed
  if(y<3.4){
    float n=(m2-.5)*.7,r=w.z*(1.-sand*.6),yy=y+n;
    float black=smoothstep(1.55,1.9,yy)*smoothstep(2.9,2.3,yy),barn=smoothstep(.35,.75,yy)*smoothstep(1.75,1.35,yy),weed=smoothstep(-2.6,-1.4,yy)*smoothstep(.62,.18,yy);
    float sp=texture(uNoise,P.xz*1.4+P.y*.6).b;
    a=mix(a,vec3(.15,.15,.145)*(.7+.6*g2.a),black*r*.8);
    a=mix(a,mix(vec3(.33,.30,.245),vec3(.56,.525,.455),smoothstep(.45,.2,sp)),barn*r*.75);
    float line=smoothstep(1.0,1.25,yy)*smoothstep(1.72,1.5,yy);a=mix(a,vec3(.70,.69,.64)*(.75+.35*g2.a),line*r*.42);
    a=mix(a,mix(vec3(.21,.19,.07),vec3(.36,.30,.09),texture(uNoise,P.xz*.33).g),weed*r*.85);
    float mud=sand*smoothstep(1.0,.1,yy);a=mix(a,vec3(.36,.335,.285)*(.82+.3*g3.a),mud*.72);
    float shell=sand*smoothstep(.8,1.5,yy)*smoothstep(2.8,2.0,yy);a=mix(a,vec3(.80,.775,.72)*(.72+.4*g3.a),shell*mix(.12,.45,soft));
    float eel=sand*smoothstep(-.7,-1.5,yy)*smoothstep(-7.,-3.,yy)*smoothstep(.52,.62,m1);a=mix(a,vec3(.12,.19,.09),eel*.8);
  }
  vec3 base=toLin(a);
  float wetEdge=uSea+.16+.10*sin(uTime*.7+m1*20.),damp=smoothstep(wetEdge+.35,wetEdge-.05,y);
  base*=mix(1.,.52,damp*step(uSea-.4,y));
  float near=1.-smoothstep(20.,64.,D);
  if(near>0.){
    vec2 b0=bm(uB0,P.xz*.33),b1=bm(uB1,P.xz*.42),b3=bm(uB3,P.xz*.5),r0=bm(uB2,P.xz*.17),r1=bm(uB2,vec2(P.x,P.y*1.1)*.17),r2=bm(uB2,vec2(P.z,P.y*1.1)*.17);
    vec3 d=vec3(b0.x,0.,b0.y)*w.x*(1.-.7*blanket)+vec3(b1.x,0.,b1.y)*w.y*.8+vec3(b3.x,0.,b3.y)*w.w*1.2+w.z*(1.-.6*max(mat_,blanket))*2.*mix(vec3(r0.x,0.,r0.y),mix(vec3(r1,0.),vec3(0.,r2.y,r2.x),ax),sw);
    N=normalize(N+d*near*(1.-.5*trail));
  }
  float vis=keyVis(P+N*.25,can),ndl=dot(N,uKeyDir);
  float ao=mix(1.,.88,can*smoothstep(2.,5.,y))*mix(1.,.55+.55*ht,near);
  vec3 key=uKeyCol*vis;
  if(P.y<uSea){vec2 q=P.xz*.21;float k=min(texture(uNoise,q+uTime*vec2(.013,.009)).b,texture(uNoise,q*1.17-uTime*vec2(.011,.015)+.4).b);
    key*=mix(1.,.55+2.6*pow(1.-k,5.),smoothstep(0.,.5,uSea-P.y)*smoothstep(9.,1.,uSea-P.y));}
  vec3 col=base*(key*sat(ndl)+ambient(N,ao)+lamp(P,N));
  vec3 V=normalize(uCam-P),Hh=normalize(V+uKeyDir);
  col+=damp*step(uSea-.05,y)*(key*.35*pow(sat(dot(N,Hh)),90.)+skyAt(reflect(-V,N))*.35*pow(1.-sat(dot(N,V)),4.));
  col=haze(wet(col,P),P);
  gl_FragColor=vec4(finish(col),1.);
}`;

export class Terrain {
  constructor(world, baked, tex, q) {
    this.world = world; this.q = q; this.near = q.lodNear;
    const pos = [], idx = [];
    for (let z = 0; z <= G; z++) for (let x = 0; x <= G; x++) pos.push(x, 0, z);
    for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) { const i = z * (G + 1) + x; idx.push(i, i + G + 1, i + 1, i + 1, i + G + 1, i + G + 2); }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.data = new Float32Array(1400 * 4); this.attr = new THREE.InstancedBufferAttribute(this.data, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('patch4', this.attr);
    this.mat = material({
      uniforms: { ...heightUniforms, uNrm: { value: baked.normal }, uG0: { value: tex.ground[0] }, uG1: { value: tex.ground[1] }, uG2: { value: tex.ground[2] }, uG3: { value: tex.ground[3] }, uB0: { value: tex.bumps[0] }, uB1: { value: tex.bumps[1] }, uB2: { value: tex.bumps[2] }, uB3: { value: tex.bumps[3] } },
      vertPre: HEIGHT,
      vert: `attribute vec4 patch4;varying vec3 vP;void main(){vec2 g=position.xz,w=patch4.xy+g*patch4.z;float d=distance(uCam,vec3(w.x,groundAt(w),w.y));
        float m=clamp((d/patch4.w-.7)/.27,0.,1.);w-=fract(g*.5)*2.*patch4.z*m;vP=vec3(w.x,groundAt(w),w.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      frag: LAND_FRAG,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.buildBounds();
    this.frustum = new THREE.Frustum(); this.box = new THREE.Box3(); this.m = new THREE.Matrix4();
  }
  // lowest and highest ground in every node of the quadtree
  buildBounds() {
    const { data, w } = this.world.heights(this.q.half), s = w / 128; let n = 128;
    let lo = new Float32Array(n * n).fill(1e9), hi = new Float32Array(n * n).fill(-1e9);
    for (let j = 0; j < w; j++) { const r = ((j / s) | 0) * n, o = j * w; for (let i = 0; i < w; i++) { const k = r + ((i / s) | 0), v = data[o + i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } }
    for (let k = 0; k < n * n; k++) { lo[k] = lo[k] * .02 - 62; hi[k] = hi[k] * .02 - 58; }
    this.levels = [{ n, lo, hi }];
    while (n > 1) {
      const p = this.levels[this.levels.length - 1], m = n / 2, l = new Float32Array(m * m), h = new Float32Array(m * m);
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = j * 2 * n + i * 2; l[j * m + i] = Math.min(p.lo[a], p.lo[a + 1], p.lo[a + n], p.lo[a + n + 1]); h[j * m + i] = Math.max(p.hi[a], p.hi[a + 1], p.hi[a + n], p.hi[a + n + 1]); }
      this.levels.push({ n: m, lo: l, hi: h }); n = m;
    }
  }
  update(camera) {
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.m);
    const c = U.uCam.value, d = this.data; let n = 0;
    const top = this.levels.length - 1;
    // a level l node is 32 * 2^l m wide; its four quarters are the patches
    const dist = (l, i, j) => { const L = this.levels[l], s = 32 << l, x = i * s - 2048, z = j * s - 2048, k = j * L.n + i;
      const dx = Math.max(x - c.x, 0, c.x - x - s), dz = Math.max(z - c.z, 0, c.z - z - s), dy = Math.max(L.lo[k] - c.y, 0, c.y - L.hi[k]); return Math.hypot(dx, dy, dz); };
    const seen = (l, i, j) => { const L = this.levels[l], s = 32 << l, k = j * L.n + i; this.box.min.set(i * s - 2048, L.lo[k], j * s - 2048); this.box.max.set((i + 1) * s - 2048, L.hi[k], (j + 1) * s - 2048); return this.box.max.y > -26 && this.frustum.intersectsBox(this.box); };
    const put = (l, x, z) => { if (n >= 1400) return; const s = (32 << l) / G / 2, o = n++ * 4; d[o] = x; d[o + 1] = z; d[o + 2] = s; d[o + 3] = this.near * (1 << l); };
    const walk = (l, i, j) => {
      if (!seen(l, i, j)) return;
      const s = 32 << l, x = i * s - 2048, z = j * s - 2048;
      if (l === 0) { for (let q = 0; q < 4; q++) put(0, x + (q & 1) * s / 2, z + (q >> 1) * s / 2); return; }
      for (let q = 0; q < 4; q++) {
        const a = i * 2 + (q & 1), b = j * 2 + (q >> 1);
        if (dist(l - 1, a, b) < this.near * (1 << (l - 1))) walk(l - 1, a, b); else if (seen(l - 1, a, b)) put(l, x + (q & 1) * s / 2, z + (q >> 1) * s / 2);
      }
    };
    walk(top, 0, 0);
    this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, n * 4); this.attr.needsUpdate = true; this.geo.instanceCount = n; this.count = n;
  }
}

// ---------- the rest of the Strait of Georgia ----------
export const CURVE = 'float drop(vec3 p){vec2 d=p.xz-uCam.xz;return dot(d,d)/1.486e7;}';

function ring(src, res, unit, spacing, hole, half) { // regular grid with a hole, only where there is land
  const cells = Math.round(half * 2 / spacing), W = cells + 1, H = new Float32Array(W * W), S = src.w * res / 2;
  const at = (x, z) => { const u = Math.min(src.w - 1.001, Math.max(0, (x + S) / res - .5)), v = Math.min(src.w - 1.001, Math.max(0, (z + S) / res - .5)), i = u | 0, j = v | 0, fx = u - i, fz = v - j, o = j * src.w + i, d = src.data;
    return ((d[o] * (1 - fx) + d[o + 1] * fx) * (1 - fz) + (d[o + src.w] * (1 - fx) + d[o + src.w + 1] * fx) * fz) * unit - 60; };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = at(i * spacing - half, j * spacing - half);
  const map = new Int32Array(W * W).fill(-1), pos = [], nor = [], idx = [];
  const vtx = (i, j) => { const k = j * W + i; if (map[k] < 0) { map[k] = pos.length / 3; const x = i * spacing - half, z = j * spacing - half; pos.push(x, H[k], z);
    const e = Math.max(res, spacing * .5), nx = Math.max(at(x - e, z), 0) - Math.max(at(x + e, z), 0), nz = Math.max(at(x, z - e), 0) - Math.max(at(x, z + e), 0), l = Math.hypot(nx, 2 * e, nz); nor.push(nx / l, 2 * e / l, nz / l); } return map[k]; };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const x = i * spacing - half, z = j * spacing - half, k = j * W + i;
    if (x >= -hole && x + spacing <= hole && z >= -hole && z + spacing <= hole) continue;
    if (Math.max(H[k], H[k + 1], H[k + W], H[k + W + 1]) < 0) continue;
    const a = vtx(i, j), b = vtx(i + 1, j), c = vtx(i, j + 1), d = vtx(i + 1, j + 1); idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

export function surroundings(world, baked) {
  const vert = `varying vec3 vP,vN;varying float vY;${CURVE}void main(){vP=position;vN=normal;vY=position.y;vP.y-=drop(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
  const light = `float ndl=sat(dot(n,uKeyDir));vec3 col=base*(uKeyCol*ndl*.9+ambient(n,.8));vec3 q=vP;q.y=max(q.y,0.);col=haze(col,q);gl_FragColor=vec4(finish(col),1.);`;
  const mid = new THREE.Mesh(ring(world.mid, 16, .25, 32, 2016, 8192), material({
    uniforms: { uCol: { value: baked.midcolor } }, vert,
    frag: `varying vec3 vP,vN;varying float vY;uniform sampler2D uCol;void main(){if(vY<-1.)discard;vec3 n=normalize(vN);
      float f=texture(uNoise,vP.xz*.0123).r,g=texture(uNoise,vP.xz*.047).g;vec3 s=texture(uCol,vP.xz/16384.+.5).rgb;
      float tan=smoothstep(.02,.14,s.r-s.g);s=mix(s,vec3(.27,.30,.20),tan*.62);s=mix(s,vec3(.23,.27,.20),(1.-tan)*.65);vec3 base=toLin(s)*.25*mix(.45+.9*f*g*2.,.8+.5*g,tan)*mix(vec3(.88,.93,.90),vec3(1.),tan);base=mix(base,vec3(.22,.21,.185),smoothstep(3.5,1.2,vY)*.7);
      n=normalize(n+vec3(f-.5,0.,g-.5)*(1.-tan)*.9);${light}}`,
  }));
  const far = new THREE.Mesh(ring(world.far, 125, 1, 400, 7600, 63600), material({
    vert,
    frag: `varying vec3 vP,vN;varying float vY;void main(){if(vY<-1.)discard;vec3 n=normalize(vN);float f=texture(uNoise,vP.xz*.0011).r,g=texture(uNoise,vP.xz*.0067).g;
      vec3 base=mix(vec3(.020,.030,.018),vec3(.036,.050,.026),f);base=mix(base,vec3(.12,.115,.105),smoothstep(1150.,1500.,vY+400.*(g-.5)));base=mix(base,vec3(.80,.83,.87),smoothstep(1330.,1560.,vY+500.*(g-.5))*smoothstep(.62,.8,n.y));${light}}`,
  }));
  mid.frustumCulled = far.frustumCulled = false; mid.renderOrder = 2; far.renderOrder = 1;
  return [far, mid];
}
