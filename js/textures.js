// Small helpers and the few textures that are painted at load.
import * as THREE from 'three';
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
// tileable value noise
function noiseGrid(n, r) { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r(); return g; }
export function fbm(size, base, oct, seed, gain = .5) {
  const r = rng(seed), out = new Float32Array(size * size); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = base << o; if (n > size) break; const g = noiseGrid(n, r), k = n / size;
    for (let y = 0; y < size; y++) { const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % n) * n, b = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) { const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n, xx = x0 % n;
        const p = g[a + xx], q = g[a + x1], s = g[b + xx], t = g[b + x1]; out[y * size + x] += amp * (p + (q - p) * sx + (s - p) * sy + (p - q - s + t) * sx * sy); } }
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function paint(ctx, size, f) { const im = ctx.createImageData(size, size), d = im.data; for (let i = 0; i < size * size; i++) { const c = f(i, i % size, i / size | 0); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = c[3] === undefined ? 255 : c[3]; } ctx.putImageData(im, 0, 0); }
const tex = (c, rep = true, srgb = true) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

export function cutouts() { // four strips: balcony rail, stair, wire fence, spear fence (tinted by vertex colour)
  const S = 1024, [c, x] = cv(S, S), h = 256; x.fillStyle = '#fff';
  x.fillRect(0, 6, S, 14); x.fillRect(0, h - 18, S, 12); x.fillRect(0, 128, S, 7); for (let i = 0; i < 32; i++) x.fillRect(i * 32 + 12, 8, i % 8 ? 6 : 13, h - 16);
  x.fillRect(0, h + 6, S, 26); x.fillRect(0, h * 2 - 32, S, 26); for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#e8e8e8' : '#fff'; x.fillRect(i * S / 24 + 6, h + 20, 24, h - 40); }
  x.strokeStyle = '#d0d4d6'; x.lineWidth = 3; for (let i = -16; i < 48; i++) { x.beginPath(); x.moveTo(i * 32, h * 2); x.lineTo(i * 32 + h, h * 3); x.moveTo(i * 32 + h, h * 2); x.lineTo(i * 32, h * 3); x.stroke(); } x.fillStyle = '#fff'; x.fillRect(0, h * 2, S, 9); x.fillRect(0, h * 2, 12, h); x.fillRect(512, h * 2, 12, h);
  x.fillRect(0, h * 3 + 48, S, 11); x.fillRect(0, h * 4 - 34, S, 11); for (let i = 0; i < 32; i++) { const X = i * 32 + 16; x.fillRect(X - 4, h * 3 + 30, 8, h - 36); x.beginPath(); x.moveTo(X, h * 3 + 8); x.lineTo(X + 9, h * 3 + 32); x.lineTo(X - 9, h * 3 + 32); x.fill(); }
  const t = tex(c); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
export function soft(size = 128, pow = 1.6) { const [c, x] = cv(size), h = size / 2, im = x.createImageData(size, size), n = fbm(size, 4, 4, 66); for (let i = 0; i < size * size; i++) { const dx = i % size - h + .5, dy = (i / size | 0) - h + .5, d = Math.min(1, Math.hypot(dx, dy) / h); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * Math.pow(1 - d, pow) * (.55 + n[i] * .9); } x.putImageData(im, 0, 0); return tex(c, false); }
// the darkness under a parked car: solid beneath the floor, gone half a metre outside it
export function underTex() { const W = 128, H = 256, [c, x] = cv(W); c.height = H; const im = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = Math.abs((i + .5) / W * 2 - 1) * 1.45, v = Math.abs((j + .5) / H * 2 - 1) * 2.85, qx = u - .62, qy = v - 2.0, d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - .30; let t = Math.min(1, Math.max(0, (.40 - d) / .52)); t = t * t * (3 - 2 * t); im.data[(j * W + i) * 4 + 3] = 255 * Math.pow(t, 1.25); } x.putImageData(im, 0, 0); const t = tex(c, false); t.wrapS = t.wrapT = 1001; return t; }
export function glowTex() { const [c, x] = cv(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c, false); }
