// Puts the pieces together: quality settings, scenes, cameras and one frame of drawing.
import * as THREE from '../lib/three.module.min.js';
import { U } from './glsl.js';
import { Env } from './env.js';
import { bakeTextures, bakeLand, Shade } from './bake.js';
import { Terrain, surroundings } from './terrain.js';
import { Sky } from './sky.js';
import { Water, waveHeight } from './water.js';
import { Forest, bakeLeaves } from './forest.js';
import { Ground } from './ground.js';
import { Deadwood } from './deadwood.js';
import { Built } from './build.js';
import { Fauna } from './animals.js';

export const QUALITY = {
  low: { msaa: false, pixel: 1.0, half: true, detail: 512, aniso: 2, lodNear: 34, surf: 1024, shNear: 512, shFar: 512, nearSize: 150, shSlices: 12, waterSeg: 72, waterRings: 70, mirror: false, cloudy: false, leaf: 1024, imp: 1024, tree0: 15, tree1: 42, grass: 56, blades: 3, grassSpan: 24, shrub: 22, flowers: 40, rock0: 26, rock1: 260 },
  medium: { msaa: true, pixel: 1.4, half: false, detail: 512, aniso: 4, lodNear: 46, surf: 2048, shNear: 768, shFar: 768, nearSize: 200, shSlices: 10, waterSeg: 110, waterRings: 100, mirror: true, cloudy: true, leaf: 2048, imp: 2048, tree0: 26, tree1: 74, grass: 92, blades: 4, grassSpan: 34, shrub: 34, flowers: 64, rock0: 45, rock1: 420 },
  high: { msaa: true, pixel: 2, half: false, detail: 1024, aniso: 8, lodNear: 62, surf: 2048, shNear: 1024, shFar: 1024, nearSize: 230, shSlices: 8, waterSeg: 150, waterRings: 130, mirror: true, cloudy: true, leaf: 2048, imp: 2048, tree0: 42, tree1: 112, grass: 136, blades: 5, grassSpan: 46, shrub: 46, flowers: 84, rock0: 70, rock1: 700 },
};
const NEAR_END = 5200;

export class Engine {
  constructor(canvas, name) {
    this.name = name; this.q = { ...QUALITY[name], nearEnd: NEAR_END }; this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.q.msaa, alpha: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false; r.setClearColor(0x000000, 1);
    this.camera = new THREE.PerspectiveCamera(62, 1, .16, NEAR_END); this.farCam = new THREE.PerspectiveCamera(62, 1, 60, 120000);
    this.scene = new THREE.Scene(); this.farScene = new THREE.Scene(); this.frustum = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.scale = 1;
    this.scene.matrixWorldAutoUpdate = true;
  }
  static supported() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

  async build(world, step) {
    const { renderer: r, q } = this; this.world = world;
    step('Painting stone and moss'); await pause(); const tex = bakeTextures(r, q), baked = this.baked = bakeLand(r, world, q);
    this.env = new Env(r);
    step('Growing the trees'); await pause(); const leaf = this.leaf = bakeLeaves(r, q); this.forest = new Forest(r, world, leaf, q); this.scene.add(this.forest.group);
    step('Filling the sea'); await pause(); this.shade = new Shade(r, world, world.trees, q);
    this.terrain = new Terrain(world, baked, tex, q); this.terrain.mesh.renderOrder = 0; this.scene.add(this.terrain.mesh);
    this.sky = new Sky(world, this.env); this.farScene.add(this.sky.group); this.farScene.add(...surroundings(world, baked));
    this.water = new Water(r, q); this.scene.add(this.water.near); this.farScene.add(this.water.far);
    this.ground = new Ground(world, baked, tex, leaf, q); this.scene.add(this.ground.group);
    this.dead = new Deadwood(world, leaf, q, this.ground.clearings); this.scene.add(this.dead.group);
    step('Waking the animals'); await pause(); this.env.update(0, this.camera); this.built = new Built(world); this.scene.add(this.built.group); this.fauna = new Fauna(world, this.scene);
    this.me = { x: 0, z: 0, speed: 0, boat: false }; this.waves = (x, z) => waveHeight(world, x, z);
    this.resize(); step('Letting the light in'); await pause();
  }

  dispose() { this.renderer.dispose(); this.renderer.forceContextLoss(); }

  resize() {
    const c = this.canvas, w = Math.max(1, c.clientWidth), h = Math.max(1, c.clientHeight), p = Math.min(this.q.pixel, window.devicePixelRatio || 1) * this.scale;
    this.renderer.setPixelRatio(p); this.renderer.setSize(w, h, false); this.pix = p * Math.max(1, h / 900); this.w = w; this.h = h;
    this.camera.aspect = this.farCam.aspect = w / h; this.setFov(this.fov ?? 62);
  }
  setFov(v) { this.fov = v; const a = this.camera.aspect, f = a < 1 ? Math.min(82, v * 1.18) : v; if (this.camera.fov === f && this.lastA === a) return; this.lastA = a; this.camera.fov = this.farCam.fov = f; this.camera.updateProjectionMatrix(); this.farCam.updateProjectionMatrix(); }

  frame(dt) {
    const { renderer: r, camera: c, farCam: f, env } = this; c.updateMatrixWorld(); f.position.copy(c.position); f.quaternion.copy(c.quaternion); f.updateMatrixWorld();
    env.update(dt, c); this.shade.update(c.position.x, c.position.z, env.key);
    this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse.copy(c.matrixWorld).invert()); this.frustum.setFromProjectionMatrix(this.m);
    this.terrain.update(c); this.forest.update(c.position, this.frustum); this.ground.update(c.position); this.dead.update(c.position); this.sky.update(dt, this.pix); this.water.update(dt); this.built.update(env.t, env.sea, this.waves); this.fauna.me = this.me; this.fauna.update(dt, this.me, env);
    r.info.reset(); r.setRenderTarget(null); r.clear(); r.render(this.farScene, f); r.clearDepth(); r.render(this.scene, c);
  }
}
const pause = () => new Promise(r => setTimeout(r, 0));
export { U };
