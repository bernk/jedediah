// Loads the packed island files and answers questions about the ground:
// how high is it here, how steep, what is it made of.
// World units are metres. x runs east, z runs south, y is height above mean sea level.
// The island tile is 4096 m square with its centre at the origin.

export const N = 4096, HALF = 2048, STEP = 0.02, BASE = -60;

// ---------- loading ----------

const FILES = {
  height: 'data/height.png', cover1: 'data/cover1.jpg', cover2: 'data/cover2.jpg',
  plants: 'data/plants.png', mid: 'data/mid.png', far: 'data/far.png', midcolor: 'data/midcolor.jpg',
  trails: 'data/trails.json', stars: 'data/stars.json',
};
// Sizes in bytes, only used to draw an honest progress bar.
const SIZES = { height: 4956697, cover1: 682724, cover2: 630578, plants: 228293, mid: 292997, far: 536854, midcolor: 209498, trails: 5474, stars: 64574 };
const TOTAL = Object.values(SIZES).reduce((a, b) => a + b, 0);

async function fetchBytes(url, onChunk) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  if (!res.body) { const b = new Uint8Array(await res.arrayBuffer()); onChunk(b.length); return b; }
  const reader = res.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length; onChunk(value.length);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// Reads a plain 8 bit grey PNG whose rows use no filter. The browser's own decoder is avoided
// because privacy modes may add noise to pixels read back from a canvas.
async function greyPng(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8, w = 0, h = 0;
  const idat = [];
  while (p < bytes.length) {
    const len = v.getUint32(p), type = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    if (type === 'IHDR') { w = v.getUint32(p + 8); h = v.getUint32(p + 12); }
    if (type === 'IDAT') idat.push(bytes.subarray(p + 8, p + 8 + len));
    p += len + 12;
  }
  const stream = new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  return { w, h, raw, at: (x, y) => raw[y * (w + 1) + 1 + x] };
}

// Undoes the predictor used when the heights were packed. Low bytes fill the top half of the image,
// high bytes the bottom half.
function unpredict({ w, h, raw }) {
  const H = h / 2, out = new Uint16Array(w * H), row = w + 1;
  for (let y = 0; y < H; y++) {
    const lo = y * row + 1, hi = (y + H) * row + 1, o = y * w, u = o - w;
    for (let x = 0; x < w; x++) {
      const z = raw[lo + x] | (raw[hi + x] << 8), r = (z & 1) ? -((z + 1) >> 1) : z >> 1;
      let q;
      if (y === 0) q = x === 0 ? 0 : out[x - 1];
      else if (x === 0) q = out[u];
      else {
        const a = out[o + x - 1], b = out[u + x], c = out[u + x - 1];
        if (a > b) q = c >= a ? b : c <= b ? a : a + b - c;
        else q = c >= b ? a : c <= a ? b : a + b - c;
      }
      out[o + x] = q + r;
    }
  }
  return { w, h: H, data: out };
}

function halve({ w, h, data }) {
  const W = w >> 1, H = h >> 1, out = new Uint16Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * 2) * w + x * 2;
    out[y * W + x] = (data[i] + data[i + 1] + data[i + w] + data[i + w + 1] + 2) >> 2;
  }
  return { w: W, h: H, data: out };
}

async function bitmap(bytes) {
  return createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

function pixels(bmp, size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, size, size);
  return g.getImageData(0, 0, size, size).data;
}

const breathe = () => new Promise(r => setTimeout(r, 0));

export async function loadWorld(onProgress) {
  let got = 0;
  const raw = {};
  await Promise.all(Object.entries(FILES).map(async ([k, url]) => {
    raw[k] = await fetchBytes(url, n => { got += n; onProgress(Math.min(got / TOTAL, 1), 'Fetching the island'); });
  }));
  onProgress(1, 'Raising the land'); await breathe();
  const W = {};
  W.height = unpredict(await greyPng(raw.height)); await breathe();
  W.mid = unpredict(await greyPng(raw.mid)); W.far = unpredict(await greyPng(raw.far));
  onProgress(1, 'Planting the forest'); await breathe();
  W.cover1 = await bitmap(raw.cover1); W.cover2 = await bitmap(raw.cover2); W.midcolor = await bitmap(raw.midcolor);
  W.c1 = pixels(W.cover1, 1024); W.c2 = pixels(W.cover2, 1024);
  const txt = b => JSON.parse(new TextDecoder().decode(b));
  W.trails = txt(raw.trails); W.stars = txt(raw.stars);
  readPlants(W, await greyPng(raw.plants));
  return new World(W);
}

// Trees, boulders and driftwood are stored as byte columns, sorted by 64 m chunk.
function readPlants(W, png) {
  let p = 0;
  const byte = () => { const v = png.at(p % png.w, (p / png.w) | 0); p++; return v; };
  const col = n => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = byte(); return a; };
  const group = cols => {
    const lo = col(4096), hi = col(4096), start = new Uint32Array(4097);
    for (let i = 0; i < 4096; i++) start[i + 1] = start[i] + (lo[i] | (hi[i] << 8));
    const n = start[4096], dx = col(n), dz = col(n), rest = cols.map(() => col(n));
    const x = new Float32Array(n), z = new Float32Array(n);
    for (let c = 0; c < 4096; c++) for (let i = start[c]; i < start[c + 1]; i++) {
      x[i] = (c & 63) * 64 + dx[i] / 4 - HALF; z[i] = (c >> 6) * 64 + dz[i] / 4 - HALF;
    }
    return { n, start, x, z, rest };
  };
  const t = group([0, 0]); W.trees = { n: t.n, start: t.start, x: t.x, z: t.z, h: Float32Array.from(t.rest[0], v => v / 4), kind: t.rest[1] };
  const r = group([0]); W.rocks = { n: r.n, start: r.start, x: r.x, z: r.z, size: Float32Array.from(r.rest[0], v => v / 80) };
  const l = group([0, 0]); W.logs = { n: l.n, start: l.start, x: l.x, z: l.z, len: Float32Array.from(l.rest[0], v => v / 20), ang: Float32Array.from(l.rest[1], v => v / 255 * Math.PI * 2) };
}

// x, z, half length, half width, angle, height, blend
const PADS = [
  [267.5, 2.5, 6.6, 4.8, 44, 10.2, 5], [155.6, -66.3, 6.6, 4, 0, 12.6, 3], [-585.1, 165.7, 6.3, 4.4, 55.7, 8.95, 3],
  [384, 223, 2.4, 2.4, 0, null, 3], [-557, 132, 2.4, 2.4, 0, null, 3], [-638, -410, 2.4, 2.4, 0, null, 3], [188, -110, 2.4, 2.4, 0, null, 3], [-752, 246, 2.4, 2.4, 0, null, 3], [18, 91, 1.4, 1.2, 0, null, 2], [703.4, 990.8, .8, .5, 125, null, 1.6],
];

// ---------- asking about the ground ----------

export class World {
  constructor(o) {
    Object.assign(this, o);
    this.scale = this.height.w / N; // samples per metre
    this.pads();
  }

  // Lidar cannot see the ground under a roof, so give buildings, camps and the bench a level footing.
  pads() {
    const { w, data } = this.height, s = this.scale, T = this.trees;
    for (const [x, z, a, b, deg, y, soft] of PADS) {
      const c = Math.cos(deg * Math.PI / 180), d = Math.sin(deg * Math.PI / 180), R = Math.hypot(a, b) + soft + 1, q0 = ((y ?? this.ground(x, z)) - BASE) / STEP;
      for (let j = Math.floor((z - R + HALF) * s); j <= (z + R + HALF) * s; j++) for (let i = Math.floor((x - R + HALF) * s); i <= (x + R + HALF) * s; i++) {
        const px = (i + .5) / s - HALF - x, pz = (j + .5) / s - HALF - z, u = Math.max(0, Math.abs(px * c + pz * d) - a), v = Math.max(0, Math.abs(pz * c - px * d) - b), t = 1 - Math.min(1, Math.hypot(u, v) / soft);
        if (t > 0) { const k = j * w + i, m = t * t * (3 - 2 * t); data[k] = Math.round(data[k] + (q0 - data[k]) * m); }
      }
      for (let i = 0; i < T.n; i++) { const px = T.x[i] - x, pz = T.z[i] - z; if (Math.abs(px * c + pz * d) < a + .8 && Math.abs(pz * c - px * d) < b + .8) T.h[i] = .01; }
    }
  }

  // full heights, or half as many for small graphics cards
  heights(half) { return half ? this.small ??= halve(this.height) : this.height; }

  // height in metres at any point of the tile
  ground(x, z) {
    const { w, data } = this.height, s = this.scale;
    let u = (x + HALF) * s - 0.5, v = (z + HALF) * s - 0.5;
    u = u < 0 ? 0 : u > w - 1.001 ? w - 1.001 : u; v = v < 0 ? 0 : v > w - 1.001 ? w - 1.001 : v;
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, o = j * w + i;
    const a = data[o], b = data[o + 1], c = data[o + w], d = data[o + w + 1];
    return ((a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz) * STEP + BASE;
  }

  normal(x, z, e = 1) {
    const dx = this.ground(x - e, z) - this.ground(x + e, z), dz = this.ground(x, z - e) - this.ground(x, z + e);
    const l = Math.hypot(dx, 2 * e, dz);
    return { x: dx / l, y: 2 * e / l, z: dz / l };
  }

  slope(x, z, e = 1) { const n = this.normal(x, z, e); return Math.sqrt(1 - n.y * n.y) / n.y; }

  // ground cover, each 0..1
  cover(x, z) {
    const u = Math.min(1023, Math.max(0, ((x + HALF) / 4) | 0)), v = Math.min(1023, Math.max(0, ((z + HALF) / 4) | 0)), o = (v * 1024 + u) * 4;
    const a = this.c1, b = this.c2;
    return { canopy: a[o] / 255, meadow: a[o + 1] / 255, rock: a[o + 2] / 255, trail: b[o] / 255, soft: b[o + 1] / 255, lush: b[o + 2] / 255 };
  }

  // calls fn(index) for every item of a plant group within r metres
  near(group, x, z, r, fn) {
    const c0 = Math.max(0, Math.floor((x - r + HALF) / 64)), c1 = Math.min(63, Math.floor((x + r + HALF) / 64));
    const d0 = Math.max(0, Math.floor((z - r + HALF) / 64)), d1 = Math.min(63, Math.floor((z + r + HALF) / 64)), rr = r * r;
    for (let d = d0; d <= d1; d++) for (let c = c0; c <= c1; c++) {
      const k = d * 64 + c;
      for (let i = group.start[k], e = group.start[k + 1]; i < e; i++) {
        const dx = group.x[i] - x, dz = group.z[i] - z;
        if (dx * dx + dz * dz < rr) fn(i, dx, dz);
      }
    }
  }
}
