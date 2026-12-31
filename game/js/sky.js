// Sky dome with clouds, a real star field, and the moon.
import * as THREE from '../lib/three.module.min.js';
import { material, U } from './glsl.js';

export const CLOUDS = /* glsl */`
uniform vec3 uCloudSun;
float cloudN(vec2 p){return texture(uNoise,p).r*.56+texture(uNoise,p*2.63+.17).g*.26+texture(uNoise,p*6.7-.11).r*.12+texture(uNoise,p*15.1).g*.06;}
// returns light in rgb, cover in a
vec4 clouds(vec3 d){
  if(d.y<.012)return vec4(0.);
  vec2 p=d.xz/(d.y+.085),w=uTime*vec2(.00042,.0002);
  vec2 q=p*.036+w;float n=cloudN(q),th=mix(.70,.43,uCloud),a=smoothstep(th,th+.17,n);
  vec2 s=normalize(uSunDir.xz+1e-4)*.010;float shade=smoothstep(th-.02,th+.27,cloudN(q+s));
  float mu=max(dot(d,uSunDir),0.);
  vec3 lit=uCloudSun*(mix(1.,.24,shade)*(.42+.5*pow(mu,3.))+pow(mu,24.)*(1.-a)*1.6);
  vec3 c=lit+uSkyCol*mix(.95,.55,shade)*1.05;
  // thin high streaks
  vec2 r=vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)*vec2(.006,.021)+w*.6;float ci=smoothstep(.52,.86,texture(uNoise,r).r*.7+texture(uNoise,r*3.1).g*.3)*.5*(1.-a);
  float al=a*.94+ci;c=mix(uCloudSun*(.55+.7*pow(mu,5.))+uSkyCol*.8,c,a/max(al,1e-3));
  return vec4(c,al*smoothstep(.012,.17,d.y));
}`;

const DOME = /* glsl */`
varying vec3 vD;uniform mat4 uStar;uniform vec3 uSunTint;uniform vec4 uMoonD;uniform vec3 uMoonU,uMoonR;
void main(){
  vec3 d=normalize(vD),c=skyAt(d);float mu=dot(d,uSunDir),night=uNight;
  // Milky Way: a soft uneven band round the galactic equator
  if(night>.01){
    vec3 e=(transpose(mat3(uStar))*d).xyz;
    vec3 ngp=vec3(-.8677,-.1980,.4559),gc=vec3(-.0549,-.8734,-.4839);float b=dot(e,ngp),l=dot(e,gc);
    float n=texture(uNoise,vec2(atan(dot(e,cross(ngp,gc)),l)*.32,b*1.1)).r,n2=texture(uNoise,vec2(atan(dot(e,cross(ngp,gc)),l)*1.1,b*3.3)).g;
    float band=exp(-b*b*32.)*(.35+.65*smoothstep(-.4,1.,l))*(.35+1.3*n)*(1.-.75*smoothstep(.48,.62,n2)*exp(-b*b*160.));
    c+=night*band*vec3(.0125,.0130,.0155)*smoothstep(0.,.25,d.y)*(1.-.6*uMoonD.w);
  }
  c+=uSunTint*(smoothstep(.999925,.999965,mu)*60.+pow(max(mu,0.),900.)*2.2+pow(max(mu,0.),60.)*.10);
  // moon
  vec3 m=uMoonD.xyz;float mm=dot(d,m);
  if(mm>.9990&&night+.25>0.){vec2 q=vec2(dot(d,uMoonR),dot(d,uMoonU))/.0125;float r=dot(q,q);
    if(r<1.){vec3 sn=vec3(q,sqrt(1.-r));float ph=acos(1.-2.*uMoonD.w);vec3 sl=vec3(sin(ph),0.,-cos(ph));float li=smoothstep(-.04,.16,dot(sn,sl));
      float sea=smoothstep(.45,.62,texture(uNoise,q*.11+.31).r);c=mix(c,c*.6,step(r,1.)*uNight)+vec3(1.,.96,.88)*li*(1.-.45*sea)*mix(.35,.30,uNight)*smoothstep(1.,.92,r);}
  }
  c+=uNight*uMoonD.w*vec3(.030,.034,.042)*pow(max(mm,0.),260.);
  vec4 cl=clouds(d);c=mix(c,mix(cl.rgb,skyAt(d),.12),cl.a);
  gl_FragColor=vec4(finish(c),1.);
}`;

export class Sky {
  constructor(world, env) {
    this.env = env; this.group = new THREE.Group();
    this.u = { uStar: { value: env.starMatrix }, uSunTint: { value: new THREE.Vector3() }, uMoonD: { value: new THREE.Vector4() }, uMoonU: { value: new THREE.Vector3() }, uMoonR: { value: new THREE.Vector3() }, uCloudSun: Sky.cloudSun };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), material({
      uniforms: this.u, side: THREE.BackSide, depthTest: false, depthWrite: false, fragPre: CLOUDS,
      vert: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+uCam,1.);}', frag: DOME,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.group.add(this.dome);
    this.stars(world.stars);
  }
  stars({ stars, lines }) {
    const p = [], m = [], col = [];
    for (const [ra, de, mag, bv] of stars) {
      const a = ra * Math.PI / 180, d = de * Math.PI / 180; p.push(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)); m.push(mag);
      const t = Math.max(-.2, Math.min(1.6, bv)); col.push(t > .4 ? 1 : .72 + .28 * (t + .2) / .6, t > .4 ? 1 - .22 * (t - .4) : .82 + .18 * (t + .2) / .6, t > .3 ? 1 - .48 * (t - .3) : 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('mag', new THREE.Float32BufferAttribute(m, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.pix = { value: 1 };
    const blend = { blending: THREE.AdditiveBlending };
    this.starPts = new THREE.Points(g, material({
      uniforms: { uStar: this.u.uStar, uPix: this.pix, uCloudSun: Sky.cloudSun }, transparent: true, depthTest: false, depthWrite: false, blend, vertPre: 'uniform mat4 uStar;uniform float uPix;' + CLOUDS,
      vert: `attribute float mag;attribute vec3 color;varying vec3 vC;varying float vA;void main(){vec3 d=(uStar*vec4(position,0.)).xyz;float b=pow(2.0,-mag*.86);
        float tw=.82+.18*sin(uTime*(3.+4.*hash(position.xy*91.))+40.*hash(position.yz*53.))*smoothstep(.9,.1,d.y);
        vA=uNight*tw*min(1.7,.62+b*3.6)*smoothstep(.0,.14,d.y)*(1.-clouds(d).a);vC=color;gl_PointSize=max(1.7,uPix*(2.2+min(4.2,b*6.0)));gl_Position=d.y<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(d*800.+uCam,1.);}`,
      frag: 'varying vec3 vC;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*vA*(exp(-r*r*4.)*1.1),1.);}',
    }));
    this.starPts.frustumCulled = false; this.starPts.renderOrder = -9; this.group.add(this.starPts);
    // constellation figures, drawn only when the player looks for them
    this.figures = {};
    for (const [id, ls] of Object.entries(lines)) {
      const v = [], c = new THREE.Vector3();
      for (const l of ls) for (let i = 0; i + 1 < l.length; i++) for (const [ra, de] of [l[i], l[i + 1]]) { const a = ra * Math.PI / 180, d = de * Math.PI / 180, q = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; v.push(...q); c.add(new THREE.Vector3(...q)); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const show = { value: 0 }, mesh = new THREE.LineSegments(lg, material({ uniforms: { uStar: this.u.uStar, uShow: show }, transparent: true, depthTest: false, depthWrite: false, blend,
        vert: 'uniform mat4 uStar;varying float vY;void main(){vec3 d=(uStar*vec4(position,0.)).xyz;vY=d.y;gl_Position=projectionMatrix*viewMatrix*vec4(d*800.+uCam,1.);}',
        frag: 'uniform float uShow;varying float vY;void main(){gl_FragColor=vec4(vec3(.55,.75,.95)*uShow*.55*smoothstep(0.,.1,vY),1.);}' }));
      mesh.frustumCulled = false; mesh.renderOrder = -8; mesh.visible = false; this.group.add(mesh); this.figures[id] = { mesh, show, centre: c.normalize() };
    }
  }
  figureDir(id, out) { return out.copy(this.figures[id].centre).transformDirection(this.env.starMatrix); }
  update(dt, pix) {
    const e = this.env, k = U.uKeyCol.value, alt = e.sunAlt;
    // clouds stay lit for a while after the ground has lost the sun
    const lift = Math.max(0, Math.min(1, (alt + 5) / 5)), warm = Math.max(0, 1 - Math.abs(alt) / 9);
    if (alt > -1) Sky.cloudSun.value.set(k.x * .30, k.y * .29, k.z * .285); else Sky.cloudSun.value.set(.40 * lift * lift + k.x * .1, .13 * lift * lift + k.y * .1, .10 * lift * lift + k.z * .1);
    Sky.cloudSun.value.x += warm * .10 * lift; this.u.uSunTint.value.set(k.x, k.y, k.z).multiplyScalar(alt > -1.2 ? .55 : 0);
    this.u.uMoonD.value.set(e.moon.x, e.moon.y, e.moon.z, e.moonLit);
    const side = this.u.uMoonR.value.crossVectors(e.moon, new THREE.Vector3(0, 1, 0)).normalize().negate(); this.u.uMoonU.value.crossVectors(side, e.moon).normalize().negate();
    this.pix.value = pix; this.starPts.visible = U.uNight.value > .01;
    for (const f of Object.values(this.figures)) f.mesh.visible = f.show.value > .01 && U.uNight.value > .2;
  }
}
Sky.cloudSun = { value: new THREE.Vector3(1, 1, 1) };
