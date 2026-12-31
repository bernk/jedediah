// Time of day, sun, moon, stars' turning, tide, weather, and the light they make.
import * as THREE from '../lib/three.module.min.js';
import { U, COMMON } from './glsl.js';

const rad = Math.PI / 180, LAT = 49.5 * rad, SIN = Math.sin(LAT), COS = Math.cos(LAT);
const SUN_LON0 = 54 * rad;          // mid May
const NOON = 13.22;                 // solar noon on the clock here, Pacific daylight time
const OBL = 23.44 * rad, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// direction in world space from hour angle and declination
function skyDir(H, dec, out) {
  const c = Math.cos(dec), s = Math.sin(dec);
  return out.set(-c * Math.sin(H), SIN * s + COS * c * Math.cos(H), -(COS * s - SIN * c * Math.cos(H)));
}
function ecliptic(lon) { return { ra: Math.atan2(Math.cos(OBL) * Math.sin(lon), Math.cos(lon)), dec: Math.asin(Math.sin(OBL) * Math.sin(lon)) }; }

// ---------- a small model of the atmosphere, used on the CPU for light colours and on the GPU for the sky ----------
const RE = 6360e3, RA = 6460e3, BR = [5.802e-6, 13.558e-6, 33.1e-6], BM = 3.996e-6, BA = 8.4e-6, BO = [.65e-6, 1.881e-6, .085e-6], E = 20;
function sunThrough(py, sy, out) { // transmittance from height py (m) towards the sun with elevation sine sy
  const r = RE + py, b = r * sy, c = r * r;
  const disc = b * b - c + RA * RA, L = (-b + Math.sqrt(disc)) / 10;
  let shade = 1;
  if (b < 0) shade = smooth(-3000, 9000, Math.sqrt(Math.max(c - b * b, 0)) - RE);
  let r1 = 0, m1 = 0, o1 = 0;
  for (let i = 0; i < 10; i++) {
    const t = (i + .5) * L, h = Math.max(0, Math.sqrt(c + 2 * b * t + t * t) - RE);
    r1 += Math.exp(-h / 8000) * L; m1 += Math.exp(-h / 1200) * L; o1 += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * L;
  }
  for (let k = 0; k < 3; k++) out[k] = shade * Math.exp(-(BR[k] * r1 + BA * m1 + BO[k] * o1));
  return out;
}
const tmpT = [0, 0, 0];
function skyRadiance(d, sun, out) {
  const mu = d.dot(sun), pr = .0597 * (1 + mu * mu), g = .78, pm = .0796 * (1 - g * g) / Math.pow(1 + g * g - 2 * g * mu, 1.5);
  const b = RE * d.y, L = -b + Math.sqrt(b * b - RE * RE + RA * RA), n = 14;
  let or = 0, om = 0, oo = 0, last = 0; out[0] = out[1] = out[2] = 0;
  for (let i = 0; i < n; i++) {
    const t1 = L * Math.pow((i + 1) / n, 2), dt = t1 - last, t = (t1 + last) / 2; last = t1;
    const x = d.x * t, y = RE + d.y * t, z = d.z * t, r = Math.hypot(x, y, z), h = Math.max(0, r - RE);
    const dr = Math.exp(-h / 8000) * dt, dm = Math.exp(-h / 1200) * dt; or += dr; om += dm; oo += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * dt;
    sunThrough(h, (x * sun.x + y * sun.y + z * sun.z) / r, tmpT);
    for (let k = 0; k < 3; k++) {
      const tv = Math.exp(-(BR[k] * or + BA * om + BO[k] * oo));
      out[k] += tv * E * tmpT[k] * (BR[k] * dr * (pr + .028) + BM * dm * (pm + .028));
    }
  }
  return out;
}

const SKY_FRAG = COMMON + /* glsl */`
varying vec2 vUv; uniform vec4 uMoon; uniform float uTwi;
const float RE=6360e3,RA=6460e3; const vec3 BR=vec3(5.802,13.558,33.1)*1e-6,BO=vec3(.65,1.881,.085)*1e-6; const float BM=3.996e-6,BA=8.4e-6;
float oz(float h){return max(0.,1.-abs(h-25e3)/15e3);}
vec3 sunT(vec3 p,vec3 s){
  float b=dot(p,s),c=dot(p,p),L=(-b+sqrt(b*b-c+RA*RA))/8.,sh=1.;
  if(b<0.)sh=smoothstep(-3e3,9e3,sqrt(max(c-b*b,0.))-RE);
  vec3 o=vec3(0.);for(int i=0;i<8;i++){float h=max(0.,length(p+s*(float(i)+.5)*L)-RE);o+=vec3(exp(-h/8e3),exp(-h/1.2e3),oz(h))*L;}
  return sh*exp(-(BR*o.x+BA*o.y+BO*o.z));
}
void main(){
  float u=(vUv.x-.008)/.984*PI,v=(vUv.y-.5)*2.,e=sign(v)*v*v*PI*.5;
  bool below=e<0.;e=max(e,.0015);
  vec3 s=normalize(vec3(length(uSunDir.xz),uSunDir.y,0.)),d=vec3(cos(u)*cos(e),sin(e),sin(u)*cos(e));
  float mu=dot(d,s),pr=.0597*(1.+mu*mu),g=.78,pm=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
  vec3 o=vec3(0.,RE+30.,0.);float b=dot(o,d),L=-b+sqrt(b*b-dot(o,o)+RA*RA),last=0.;vec3 od=vec3(0.),c=vec3(0.);
  for(int i=0;i<30;i++){
    float t1=L*pow(float(i+1)/30.,2.),dt=t1-last,t=(t1+last)*.5;last=t1;vec3 p=o+d*t;float h=max(0.,length(p)-RE);
    vec3 k=vec3(exp(-h/8e3),exp(-h/1.2e3),oz(h))*dt;od+=k;
    c+=exp(-(BR*od.x+BA*od.y+BO*od.z))*20.*sunT(p,s)*(BR*k.x*(pr+.028)+BM*k.y*(pm+.028));
  }
  // clear night: a little airglow, and moonlight in the air
  float up=sin(e);
  c+=uNight*(mix(vec3(.0050,.0068,.0100),vec3(.0007,.0014,.0034),pow(up,.42))+uMoon.w*vec3(.0032,.0052,.0092)*(1.-.5*up));
  // twilight: light scattered many times keeps the sky blue long after the sun has gone
  c+=uTwi*(mix(vec3(.028,.039,.062),vec3(.014,.027,.055),sqrt(up))+vec3(.040,.017,.007)*exp(-up*7.)*pow(.5+.5*cos(u),3.));
  if(below)c*=mix(1.,.72,sat(-v*1.6));
  gl_FragColor=vec4(c,1.);
}`;

export class Env {
  constructor(renderer) {
    this.renderer = renderer;
    this.hours = 6.4; this.day = 1; this.rate = 1 / 100; // game hours per real second: a full day takes 40 minutes
    this.sun = new THREE.Vector3(); this.moon = new THREE.Vector3(); this.starMatrix = new THREE.Matrix4();
    this.key = new THREE.Vector3(0, 1, 0); this.sea = 0; this.wind = .5; this.cloud = .4; this.t = 0; this.lutAge = 9; this.sunAlt = 0;
    this.lut = new THREE.WebGLRenderTarget(160, 96, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.moonU = { value: new THREE.Vector4() }; this.twi = { value: 0 };
    this.pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { ...U, uMoon: this.moonU, uTwi: this.twi }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false,
    }));
    this.pass.frustumCulled = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.scene.add(this.pass);
    U.uSkyLut.value = this.lut.texture;
  }

  get absHours() { return (this.day - 1) * 24 + this.hours; }

  tideAt(abs) { return .12 + 1.02 * Math.cos(TAU * (abs - 4.3) / 12.42) + .34 * Math.cos(TAU * (abs - 7) / 24.84); }
  // rising or falling, and when the next low comes
  tideInfo() {
    const a = this.absHours, now = this.tideAt(a), rising = this.tideAt(a + .1) > now;
    let t = a; while (!(this.tideAt(t) < this.tideAt(t - .1) && this.tideAt(t) <= this.tideAt(t + .1)) && t < a + 26) t += .1;
    return { level: now, rising, nextLow: t % 24, lowLevel: this.tideAt(t), low: now < -.35, high: now > .95 };
  }

  setTime(h) { while (h >= 24) { h -= 24; this.day++; } this.hours = h; this.lutAge = 9; }

  update(dt, camera) {
    this.t += dt;
    const night = this.hours > 22.3 || this.hours < 4.2;
    this.hours += dt * this.rate * (night ? 1.7 : 1);
    if (this.hours >= 24) { this.hours -= 24; this.day++; }
    const abs = this.absHours, lon = SUN_LON0 + abs / 24 * .9856 * rad, s = ecliptic(lon), H = (this.hours - NOON) * 15 * rad;
    skyDir(H, s.dec, this.sun).normalize(); this.sunAlt = Math.asin(this.sun.y) / rad;
    const el = (128 + 12.2 * abs / 24) * rad, m = ecliptic(lon + el), lst = s.ra + H;
    skyDir(lst - m.ra, m.dec, this.moon).normalize(); this.moonLit = (1 - Math.cos(el)) / 2; this.moonAngle = el;
    const cl = Math.cos(lst), sl = Math.sin(lst);
    this.starMatrix.set(-sl, cl, 0, 0, COS * cl, COS * sl, SIN, 0, SIN * cl, SIN * sl, -COS, 0, 0, 0, 0, 1);

    this.sea = this.tideAt(abs);
    this.cloud = this.forceCloud ?? clamp(.42 + .3 * Math.sin(abs * .21 + 1.2) + .16 * Math.sin(abs * .73), .06, .85) * lerp(1, .42, smooth(20.2, 22, this.hours) + smooth(4.8, 3.4, this.hours));
    this.wind = .38 + .22 * Math.sin(abs * .9) + .12 * Math.sin(this.t * .13) + .1 * Math.sin(this.t * .41 + 2);

    // the key light is the sun until it sets, then the moon
    const alt = this.sunAlt, c = [0, 0, 0];
    const useSun = alt > -1.2;
    if (useSun) {
      sunThrough(40, Math.max(this.sun.y, -.02), c);
      const k = 3.7 * smooth(-1.2, 1.2, alt); U.uKeyCol.value.set(c[0] * k, c[1] * k * .97, c[2] * k * .93); this.key.copy(this.sun);
    } else {
      const k = .19 * this.moonLit * smooth(-1, 6, Math.asin(this.moon.y) / rad) * smooth(-2, -7, alt);
      U.uKeyCol.value.set(.62 * k, .8 * k, 1.08 * k); this.key.copy(this.moon);
    }
    if (this.key.y < .035) { this.key.y = .035; this.key.normalize(); }
    U.uKeyDir.value.copy(this.key); U.uSunDir.value.copy(this.sun);
    const nightAmt = smooth(-4, -13, alt), twi = this.twi.value = smooth(8, 1, alt) * smooth(-14, -.5, alt); U.uNight.value = nightAmt;
    this.moonU.value.set(this.moon.x, this.moon.y, this.moon.z, this.moonLit * smooth(-.03, .2, this.moon.y));

    this.lutAge += dt;
    if (this.lutAge > .5) {
      this.lutAge = 0;
      const d = this._d ??= new THREE.Vector3(), a = [0, 0, 0], sum = [0, 0, 0]; let w = 0;
      const az = Math.atan2(this.sun.z, this.sun.x);
      for (const [e, n] of [[12, 3], [38, 3], [70, 1]]) for (let i = 0; i < n; i++) {
        const p = az + (i + .5) * TAU / n, ce = Math.cos(e * rad), k = Math.sin(e * rad) / n; d.set(Math.cos(p) * ce, Math.sin(e * rad), Math.sin(p) * ce);
        skyRadiance(d, this.sun, a); const q = Math.sqrt(d.y), g = Math.exp(-d.y * 7) * (.5 + .5 * Math.cos(p - az)) ** 3; a[0] += twi * (lerp(.028, .014, q) + .040 * g); a[1] += twi * (lerp(.039, .027, q) + .017 * g); a[2] += twi * (lerp(.062, .055, q) + .007 * g); for (let j = 0; j < 3; j++) sum[j] += a[j] * k; w += k;
      }
      const nb = nightAmt * (1 + this.moonU.value.w * 1.5), ov = .17 + this.cloud * .20;
      const sky = U.uSkyCol.value.set(sum[0] / w * 1.55 + .0072 * nb, sum[1] / w * 1.55 + .0112 * nb, sum[2] / w * 1.55 + .0185 * nb);
      const g = (sky.x + sky.y + sky.z) / 3; sky.set(lerp(sky.x, g * 1.02, ov), lerp(sky.y, g, ov), lerp(sky.z, g * .98, ov));
      const k = U.uKeyCol.value, ny = Math.max(this.key.y, 0); U.uGndCol.value.set((k.x * ny + sky.x) * .13, (k.y * ny + sky.y) * .115, (k.z * ny + sky.z) * .075);
      const r = this.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.lut); r.render(this.scene, this.cam); r.setRenderTarget(old);
    }
    // eyes adapt: dusk and night are opened up, but stay clearly dark
    U.uExposure.value = lerp(lerp(lerp(1.0, 1.35, smooth(24, 5, alt)), 3.2, smooth(3, -6, alt)), 5.0, smooth(-6, -13, alt)) * (this.adapt ?? 1);
    const h = this.hours, mist = Math.max(smooth(3.6, 5.2, h) * smooth(8.9, 6.6, h), .35 * smooth(20.6, 21.8, h) * smooth(24, 22.5, h));
    this.mist = mist * (.45 + .55 * Math.sin(this.day * 2.4 + .6) ** 2);
    U.uHaze.value.set(lerp(1 / 21000, 1 / 12000, smooth(12, 0, alt)), this.mist / 620, 11, 0);
    U.uTime.value = this.t % 3600; U.uSea.value = this.sea; U.uWind.value = this.wind; U.uCloud.value = this.cloud;
    if (camera) U.uCam.value.setFromMatrixPosition(camera.matrixWorld);
  }

  clock() { const h = Math.floor(this.hours), m = Math.floor((this.hours - h) * 60 / 5) * 5; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }
  part() { const h = this.hours; return h < 4.6 ? 'Night' : h < 6.2 ? 'Dawn' : h < 11.5 ? 'Morning' : h < 14.5 ? 'Midday' : h < 18.5 ? 'Afternoon' : h < 20.6 ? 'Evening' : h < 21.9 ? 'Dusk' : 'Night'; }
}
export { smooth, clamp, lerp };
