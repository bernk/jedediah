// Real-world coordinates. The game's metres are UTM zone 10 north (WGS 84, EPSG:32610) with the origin moved to the
// centre of the lidar tile, so latitude and longitude come straight from the map projection (Krüger's series, good to a millimetre).
const EAST = 413135, NORTH = 5483608, rad = Math.PI / 180, F = 1 / 298.257223563, n = F / (2 - F), n2 = n * n, n3 = n2 * n;
const A = .9996 * 6378137 / (1 + n) * (1 + n2 / 4 + n2 * n2 / 64), E = 2 * Math.sqrt(n) / (1 + n), LON0 = -123 * rad;
const AL = [n / 2 - 2 * n2 / 3 + 5 * n3 / 16, 13 * n2 / 48 - 3 * n3 / 5, 61 * n3 / 240], BE = [n / 2 - 2 * n2 / 3 + 37 * n3 / 96, n2 / 48 + n3 / 15, 17 * n3 / 480], DE = [2 * n - 2 * n2 / 3 - 2 * n3, 7 * n2 / 3 - 8 * n3 / 5, 56 * n3 / 15];
export const EDGE = 2000; // metres from the centre that a pin or waypoint may be placed

export function toLatLon(x, z) {
  const u = (NORTH - z) / A, v = (EAST + x - 500000) / A; let a = u, b = v; BE.forEach((k, i) => { const j = 2 * i + 2; a -= k * Math.sin(j * u) * Math.cosh(j * v); b -= k * Math.cos(j * u) * Math.sinh(j * v); });
  const c = Math.asin(Math.sin(a) / Math.cosh(b)); let lat = c; DE.forEach((k, i) => { lat += k * Math.sin((2 * i + 2) * c); }); return [lat / rad, (LON0 + Math.atan2(Math.sinh(b), Math.cos(a))) / rad];
}
export function fromLatLon(lat, lon) { // to game metres [x, z], or null when it is off the map
  if (!(Math.abs(lat - 49.5) < 1 && Math.abs(lon + 124.2) < 1)) return null;
  const s = Math.sin(lat * rad), t = Math.sinh(Math.atanh(s) - E * Math.atanh(E * s)), d = lon * rad - LON0, a = Math.atan2(t, Math.cos(d)), b = Math.atanh(Math.sin(d) / Math.hypot(1, t)); let u = a, v = b;
  AL.forEach((k, i) => { const j = 2 * i + 2; u += k * Math.sin(j * a) * Math.cosh(j * b); v += k * Math.cos(j * a) * Math.sinh(j * b); }); const x = 500000 + A * v - EAST, z = NORTH - A * u; return Math.abs(x) <= EDGE && Math.abs(z) <= EDGE ? [x, z] : null;
}
export const degrees = (x, z) => toLatLon(x, z).map(v => v.toFixed(5)).join(', '); // five decimals is about a metre

// Reads "49.49832, -124.20113", with or without N and W. Returns [lat, lon], or null if it is not two decimal numbers.
export function readDegrees(text) {
  const t = text.toUpperCase().replace(/[−–]/g, '-'), num = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g, v = (t.match(num) || []).map(Number), side = t.match(/[NSEW]/g) || []; if (v.length !== 2 || /[^\s,;°NSEW]/.test(t.replace(num, ' '))) return null;
  if (side.length) { if (side.length !== 2) return null; for (const i of [0, 1]) if (/[SW]/.test(side[i])) v[i] = -Math.abs(v[i]); if (/[EW]/.test(side[0])) { v.reverse(); side.reverse(); } if (!/[NS]/.test(side[0]) || !/[EW]/.test(side[1])) return null; }
  else { if (Math.abs(v[0]) > 90) v.reverse(); if (v[1] > 0 && fromLatLon(v[0], -v[1])) v[1] = -v[1]; } // longitude first, or a forgotten minus sign
  return Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 ? v : null;
}
