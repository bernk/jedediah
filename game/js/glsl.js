// Shader code shared by everything that is drawn: light, haze, tone.
import * as THREE from '../lib/three.module.min.js';

// One set of uniforms, shared by reference. Change U.uSea.value once and every shader sees it.
const t = v => ({ value: v });
export const U = {
  uTime: t(0), uSea: t(0), uWind: t(0.5), uCam: t(new THREE.Vector3()),
  uSunDir: t(new THREE.Vector3(0, 1, 0)), uKeyDir: t(new THREE.Vector3(0, 1, 0)),
  uKeyCol: t(new THREE.Vector3(1, 1, 1)), uSkyCol: t(new THREE.Vector3(.3, .4, .6)), uGndCol: t(new THREE.Vector3(.1, .1, .1)),
  uExposure: t(1), uNight: t(0), uCloud: t(0.4), uHaze: t(new THREE.Vector4(1 / 15000, 0, 14, 0)), // clear air, mist, mist height
  uSkyLut: t(null), uNoise: t(null), uShNear: t(null), uShFar: t(null), uShBox: t(new THREE.Vector4(0, 0, 256, 0)),
  uCover1: t(null), uCover2: t(null), uSurf: t(null), uLamp: t(new THREE.Vector4(0, -999, 0, 0)), uLampCol: t(new THREE.Vector3(1, .62, .28)),
};

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
#define PI 3.14159265
uniform float uTime,uSea,uWind,uExposure,uNight,uCloud;
uniform vec3 uCam,uSunDir,uKeyDir,uKeyCol,uSkyCol,uGndCol,uLampCol;
uniform vec4 uHaze,uShBox,uLamp;
uniform sampler2D uSkyLut,uNoise,uShNear,uShFar,uCover1,uCover2,uSurf;
float sat(float x){return clamp(x,0.,1.);}
vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 tileUv(vec2 xz){return xz/4096.+.5;}
vec3 toLin(vec3 c){return c*c*(c*.305306011+.682171111)+c*.012522878;}
`;

export const LIGHT = /* glsl */`
// Sky colour in a direction, read from a small table that is redrawn as the sun moves.
vec3 skyAt(vec3 d){
  vec2 a=normalize(d.xz+1e-5),s=normalize(uSunDir.xz+1e-5);
  float u=acos(clamp(dot(a,s),-1.,1.))/PI,e=asin(clamp(d.y,-1.,1.))/(PI*.5);
  return textureLod(uSkyLut,vec2(u*.984+.008,.5+.5*sign(e)*sqrt(abs(e))),0.).rgb;
}
// The shadow maps store, for every spot, the height above which the key light gets through.
vec2 shadowAt(vec2 xz){
  vec2 a=textureLod(uShFar,tileUv(xz),0.).rg,q=(xz-uShBox.xy)/uShBox.z;
  float e=max(abs(q.x),abs(q.y));
  if(e<1.&&uShBox.w>0.)a=mix(textureLod(uShNear,q*.5+.5,0.).rg,a,smoothstep(.86,.99,e));
  return a;
}
// How much key light reaches a point. Under trees, small flecks slip through the leaves.
float keyVis(vec3 p,float canopy){
  vec2 s=shadowAt(p.xz);
  float v=smoothstep(-s.y,s.y,p.y-s.x);
  if(canopy>.02&&v<.99){
    vec2 q=p.xz-uKeyDir.xz/max(uKeyDir.y,.12)*p.y+vec2(sin(uTime*.6+p.x*.1),cos(uTime*.5))*.12*uWind;
    float n=textureLod(uNoise,q*.021,0.).r*.6+textureLod(uNoise,q*.083+.37,0.).g*.55;
    float leak=smoothstep(.62,.72,n)*(1.-smoothstep(12.,46.,s.x-p.y))*smoothstep(.02,.25,uKeyDir.y);
    v=max(v,leak*.9*(1.-.55*canopy)*smoothstep(.10,.40,canopy));
  }
  // drifting cloud shade
  float c=textureLod(uNoise,(p.xz+uTime*vec2(5.,2.4))*.00021,0.).r;
  return v*mix(1.,.38,smoothstep(.56,.74,c+uCloud*.28-.06)*sat(uCloud*1.6));
}
vec3 ambient(vec3 n,float ao){
  vec3 up=uSkyCol*(.62+.38*n.y);
  return (up+uGndCol*(.5-.5*n.y))*ao;
}
// A lantern or camp stove the player can stand beside.
vec3 lamp(vec3 p,vec3 n){
  vec3 d=uLamp.xyz-p;float r=dot(d,d);
  return uLampCol*uLamp.w*(.35+.65*sat(dot(n,d)/sqrt(r+.01)))/(1.+r*.35)*smoothstep(420.,60.,r);
}
// Air between the eye and the thing: thin blue haze, plus mist that hugs the water at dawn.
vec4 airTo(vec3 p){
  vec3 v=p-uCam;float d=length(v);v/=max(d,1e-3);
  float H=uHaze.z,k=v.y/H,a=exp(-max(uCam.y,0.)/H);
  float m=abs(k*d)<1e-3?a*d:a*(1.-exp(-clamp(k*d,-30.,30.)))/k;
  float f=1.-exp(-(d*uHaze.x+max(m,0.)*uHaze.y));
  vec3 s=normalize(vec3(v.x,max(v.y,0.)*.35+.03,v.z));
  return vec4(skyAt(s),f);
}
vec3 haze(vec3 c,vec3 p){vec4 a=airTo(p);return mix(c,a.rgb,a.a);}
// Sea water swallows red first, then blue. Applied to anything seen below the surface.
vec3 wet(vec3 c,vec3 p){
  float d=uSea-p.y;if(d<=0.)return c;
  float path=d*(1.+1./max(.25,normalize(uCam-p).y));
  return c*exp(-path*vec3(.42,.105,.135));
}
vec3 finish(vec3 c){
  c=max(c,0.)*uExposure;
  // in the dark, eyes lose colour and lean blue
  float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,mix(vec3(l)*vec3(.80,.95,1.22),c,sat(l*3.2+.30)),uNight);
  // a film-like curve (AgX) that lets bright colours fade gently instead of turning neon
  c=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*c;
  c=(clamp(log2(max(c,1e-10)),-12.47393,4.026069)+12.47393)/16.5;
  vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  c=pow(max(c,0.),vec3(1.12));l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.13;
  c=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.151074)*c;
  return c+(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.;
}
`;

// Shared by plants: a sway that grows with height and travels with the wind.
export const SWAY = /* glsl */`
vec3 sway(vec3 p,vec2 root,float amt){
  float g=textureLod(uNoise,(root+uTime*vec2(3.1,1.7))*.004,0.).r;
  float w=uWind*(.35+g*1.3);
  p.x+=amt*w*(.6+.4*sin(uTime*1.3+root.x*.21+root.y*.13));
  p.z+=amt*w*.55*sin(uTime*1.05+root.y*.19);
  return p;
}
`;

export function material(o) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, ...(o.uniforms || {}) },
    vertexShader: COMMON + (o.vertPre || '') + o.vert,
    fragmentShader: COMMON + LIGHT + (o.fragPre || '') + o.frag,
    side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true,
    blending: o.blending ?? THREE.NormalBlending, alphaToCoverage: !!o.a2c, polygonOffset: !!o.offset, polygonOffsetFactor: o.offset || 0, polygonOffsetUnits: o.offset || 0,
    defines: o.defines || {},
  });
  m.toneMapped = false;
  if (o.blend) Object.assign(m, o.blend);
  return m;
}

// Solid things with painted vertices: buildings, animals, boats, boulders.
export function solid(o = {}) {
  return material({
    side: o.side,
    uniforms: o.uniforms, defines: o.defines, vertPre: o.vertPre, fragPre: o.fragPre,
    vert: /* glsl */`
      attribute vec3 color; varying vec3 vC,vN,vP,vL;
      void main(){
        vec4 p=vec4(position,1.);vec3 n=normal;vL=position;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
        #endif
        ${o.vertMain || ''}
        p=modelMatrix*p;vN=normalize(mat3(modelMatrix)*n);vP=p.xyz;vC=color;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    frag: /* glsl */`
      varying vec3 vC,vN,vP,vL; uniform float uGlow;
      void main(){
        vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
        vec3 base=vC;float gloss=0.;
        ${o.fragMain || ''}
        vec4 c1=texture(uCover1,tileUv(vP.xz));
        float can=c1.r,vis=keyVis(vP+vec3(0.,.35,0.),can*.7);
        float ndl=dot(n,uKeyDir);
        vec3 col=base*(uKeyCol*vis*(sat(ndl)*.92+.08*sat(ndl+.6))+ambient(n,mix(1.,.5,can))+lamp(vP,n));
        vec3 v=normalize(uCam-vP),h=normalize(v+uKeyDir);
        col+=uKeyCol*vis*gloss*pow(sat(dot(n,h)),60.)*step(0.,ndl);
        col+=skyAt(reflect(-v,n))*gloss*.5*pow(1.-sat(dot(n,v)),4.);
        col+=base*uGlow;
        col=haze(wet(col,vP),vP);
        gl_FragColor=vec4(finish(col),1.);
      }`,
  });
}
export const solidUniforms = () => ({ uGlow: { value: 0 } });
