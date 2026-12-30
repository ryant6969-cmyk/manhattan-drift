// Procedural generators that run once while the game loads: hydraulic erosion for ground relief and wave function collapse for paving.
import * as THREE from 'three';
export const NAT = { ero: { value: null }, wfc: { value: null }, h: null, N: 256 };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ hydraulic erosion on a tile that wraps at the edges
export function erode(N = 256, drops = 26000, seed = 7) {
  const R = rng(seed), h = new Float32Array(N * N), flow = new Float32Array(N * N), M = N - 1;
  let amp = 1, tot = 0; for (const n of [4, 8, 16, 32, 64]) { const g = Float32Array.from({ length: n * n }, R), s = n / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, v = y * s, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % n, j1 = (j + 1) % n; h[y * N + x] += amp * lerp(lerp(g[j * n + i], g[j * n + i1], p), lerp(g[j1 * n + i], g[j1 * n + i1], p), q); } tot += amp; amp *= .5; } for (let i = 0; i < h.length; i++) h[i] = h[i] / tot * 34;
  const B = []; let bs = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = Math.max(0, 1 - Math.hypot(i, j) / 2.6); if (w > 0) { B.push([i, j, w]); bs += w; } } for (const b of B) b[2] /= bs; const at = (x, y) => h[((y & M) * N) + (x & M)];
  for (let n = 0; n < drops; n++) { // one raindrop: run downhill, cut where it is fast, settle where it slows
    let x = R() * N, y = R() * N, dx = 0, dy = 0, v = 1, w = 1, s = 0; for (let k = 0; k < 42; k++) {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, t = y - j, a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1), gx = (b - a) * (1 - t) + (d - c) * t, gy = (c - a) * (1 - u) + (d - b) * u, h0 = a * (1 - u) * (1 - t) + b * u * (1 - t) + c * (1 - u) * t + d * u * t; dx = dx * .1 - gx * .9; dy = dy * .1 - gy * .9; const l = Math.hypot(dx, dy); if (l < 1e-6) break; dx /= l; dy /= l; flow[(j & M) * N + (i & M)] += w;
      x += dx; y += dy; const I = Math.floor(x), J = Math.floor(y), U = x - I, T = y - J, h1 = at(I, J) * (1 - U) * (1 - T) + at(I + 1, J) * U * (1 - T) + at(I, J + 1) * (1 - U) * T + at(I + 1, J + 1) * U * T, dh = h1 - h0, cap = Math.max(-dh, .012) * v * w * 3.4;
      if (s > cap || dh > 0) { const q = dh > 0 ? Math.min(dh, s) : (s - cap) * .3; s -= q; h[(j & M) * N + (i & M)] += q * (1 - u) * (1 - t); h[(j & M) * N + ((i + 1) & M)] += q * u * (1 - t); h[((j + 1) & M) * N + (i & M)] += q * (1 - u) * t; h[((j + 1) & M) * N + ((i + 1) & M)] += q * u * t; }
      else { const q = Math.min((cap - s) * .3, -dh); for (const [p, r, e] of B) h[((j + r) & M) * N + ((i + p) & M)] -= q * e; s += q; } v = Math.min(3, Math.sqrt(Math.max(0, v * v - dh * 3))); w *= .97;
    }
  }
  let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const o = new Uint8Array(N * N * 4); let fm = 0; for (let i = 0; i < flow.length; i++) { flow[i] = Math.log1p(flow[i]); fm = Math.max(fm, flow[i]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, gx = (at(x + 1, y) - at(x - 1, y)) * .5, gy = (at(x, y + 1) - at(x, y - 1)) * .5, l = 1 / Math.sqrt(1 + gx * gx + gy * gy); o[k] = (-gx * l * .5 + .5) * 255; o[k + 1] = (-gy * l * .5 + .5) * 255; o[k + 2] = (h[y * N + x] - lo) / (hi - lo) * 255; o[k + 3] = flow[y * N + x] / fm * 255; }
  for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) / (hi - lo); const t = new THREE.DataTexture(o, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return { h, t };
}

// ------------------------------------------------------------------ wave function collapse
// Each paving slab starts as "could be anything". Fix the least certain one, rule out neighbours whose granite bands would not meet, repeat.
export function collapse(N = 48, seed = 3) {
  const T = []; const add = (s, w, v = 0) => T.push({ s, w, v }); add(0, 11); add(0, 1.6, 1); add(0, .5, 2); add(5, 3.2); add(10, 3.2); for (const s of [3, 6, 12, 9]) add(s, .55); for (const s of [7, 14, 13, 11]) add(s, .42); add(15, .5); add(15, .35, 3); // sides: 1 north, 2 east, 4 south, 8 west
  const n = T.length, full = (1 << n) - 1, D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]], ok = D.map(([, , a, b]) => [0, 1].map(q => T.reduce((m, t, i) => m | (((t.s & b) ? 1 : 0) === q ? 1 << i : 0), 0))), has = D.map(([, , a]) => T.reduce((m, t, i) => m | ((t.s & a) ? 1 << i : 0), 0));
  for (let tr = 0; tr < 40; tr++) {
    const R = rng(seed + tr * 101), C = new Int32Array(N * N).fill(full), Q = []; let dead = false; const spread = k0 => { Q.push(k0); while (Q.length && !dead) { const k = Q.pop(), x = k % N, y = k / N | 0, c = C[k]; for (let d = 0; d < 4; d++) { const q = ((y + D[d][1] + N) % N) * N + (x + D[d][0] + N) % N, m = (c & has[d] ? ok[d][1] : 0) | (c & ~has[d] ? ok[d][0] : 0), v = C[q] & m; if (v !== C[q]) { if (!v) { dead = true; break; } C[q] = v; Q.push(q); } } } Q.length = 0; };
    for (let left = N * N; left > 0 && !dead; left--) { let b = -1, bh = 1e9; for (let k = 0; k < C.length; k++) { const c = C[k]; if (!(c & (c - 1))) continue; let s = 0, e = 0; for (let i = 0; i < n; i++) if (c >> i & 1) { s += T[i].w; e += T[i].w * Math.log(T[i].w); } const H = Math.log(s) - e / s + R() * 1e-3; if (H < bh) { bh = H; b = k; } } if (b < 0) break; let s = 0; for (let i = 0; i < n; i++) if (C[b] >> i & 1) s += T[i].w; let r = R() * s, p = 0; for (let i = 0; i < n; i++) if (C[b] >> i & 1) { p = i; r -= T[i].w; if (r <= 0) break; } C[b] = 1 << p; spread(b); }
    if (dead) continue; const o = new Uint8Array(N * N * 4); for (let k = 0; k < C.length; k++) { const t = T[31 - Math.clz32(C[k])]; o[k * 4] = t.s * 16; o[k * 4 + 1] = t.v * 64; o[k * 4 + 3] = 255; } const t = new THREE.DataTexture(o, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return { t, o, tries: tr + 1 };
  } return null;
}
export function grow(low) { const e = erode(256, low ? 12000 : 26000); NAT.h = e.h; NAT.ero.value = e.t; const c = collapse(36), o = c.o, w = new Uint32Array(260); for (let k = 0; k < 1296; k++) w[k / 5 | 0] |= ((o[k * 4] >> 4) | (o[k * 4 + 1] >> 6) << 4) << (k % 5 * 6); c.t.dispose(); NAT.wfc.value = w; } // 36 x 36 paving pieces, six bits each: a list of numbers instead of a picture, because Windows allows a surface only sixteen pictures
export const eroH = (u, v) => { const N = NAT.N, M = N - 1, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, h = NAT.h, g = (p, q) => h[(q & M) * N + (p & M)]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
