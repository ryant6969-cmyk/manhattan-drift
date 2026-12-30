// Vertex builders for the shared texture-array material and for flat ground pieces.
import * as THREE from 'three';
const PI = Math.PI, LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); // colours are kept as the square root of linear light
// growing lists of plain numbers in typed memory, handed from one block of the city to the next. Ordinary lists here cost eight times the room and left the cleaning up to the browser, which on a phone came too late
const POOL = {}; class Bin { constructor(T) { this.T = T; this.a = null; this.length = 0; }
  need(n) { const w = this.length + n; if (this.a && w <= this.a.length) return; const P = POOL[this.T.name] ??= []; let b = null; for (let k = P.length - 1; k >= 0; k--) if (P[k].length >= w) { b = P.splice(k, 1)[0]; break; } b ??= new this.T(Math.max(w, 8192, this.a ? this.a.length * 2 : 0)); if (this.a) { b.set(this.a.subarray(0, this.length)); this.back(this.a); } this.a = b; }
  back(a) { const P = POOL[this.T.name] ??= []; P.push(a); if (P.length > 8) { let m = 0; for (let k = 1; k < P.length; k++) if (P[k].length < P[m].length) m = k; P.splice(m, 1); } }
  push() { const n = arguments.length; this.need(n); const a = this.a; let l = this.length; for (let i = 0; i < n; i++) a[l++] = arguments[i]; this.length = l; }
  take() { const r = this.a ? this.a.slice(0, this.length) : new this.T(0); if (this.a) this.back(this.a); this.a = null; this.length = 0; return r; } }
export const slim = () => { for (const k in POOL) POOL[k].length = 0; };
const got = (b, T) => b instanceof Bin ? b.take() : new T(b), index = (b, n) => { const T = n > 65535 ? Uint32Array : Uint16Array; if (!(b instanceof Bin)) return new THREE.BufferAttribute(new T(b), 1); if (T === Uint32Array) return new THREE.BufferAttribute(b.take(), 1); const r = new T(b.length); if (b.a) r.set(b.a.subarray(0, b.length)); b.take2(); return new THREE.BufferAttribute(r, 1); };
Bin.prototype.take2 = function () { if (this.a) this.back(this.a); this.a = null; this.length = 0; };
// ------------------------------------------------------------------ vertex builder for the shared texture-array material
export class Geo {
  constructor() { this.clear(); this.r = this.g = this.b = 1; this.k = 0; this.sd = 0; this.fl = 0; }
  clear() { this.p = new Bin(Float32Array); this.n = new Bin(Int8Array); this.u = new Bin(Float32Array); this.c = new Bin(Uint8Array); this.l = new Bin(Uint8Array); this.i = new Bin(Uint32Array); }
  col(h, k = 1) { this.r = LIN[(h >> 16) & 255] * k; this.g = LIN[(h >> 8) & 255] * k; this.b = LIN[h & 255] * k; return this; }
  vt(x, y, z, nx, ny, nz, u, v, ao) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.u.push(u, v); this.c.push(Math.min(255, Math.sqrt(this.r) * 255), Math.min(255, Math.sqrt(this.g) * 255), Math.min(255, Math.sqrt(this.b) * 255), Math.min(255, ao * 255)); this.l.push(this.k, this.sd, this.fl, this.sw || 0); return this.k0++; }
  // corners counter-clockwise seen from outside
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1, lay, a0 = 1, a1 = 1) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax, fy = dy - ay, fz = dz - az; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = this.p.length / 3; this.k = lay; this.vt(ax, ay, az, nx, ny, nz, u0, v0, a0); this.vt(bx, by, bz, nx, ny, nz, u1, v0, a0); this.vt(cx, cy, cz, nx, ny, nz, u1, v1, a1); this.vt(dx, dy, dz, nx, ny, nz, u0, v1, a1); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, uv, lay, a = 1) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = cx - ax, fy = cy - ay, fz = cz - az; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = this.p.length / 3; this.k = lay; this.vt(ax, ay, az, nx, ny, nz, uv[0], uv[1], a); this.vt(bx, by, bz, nx, ny, nz, uv[2], uv[3], a); this.vt(cx, cy, cz, nx, ny, nz, uv[4], uv[5], a); this.i.push(o, o + 1, o + 2);
  }
  box(f, x, y, z, w, h, d, lay, t = 2, top = true) { // f: local frame -> world, centred base
    const P = (a, b, c) => f(x + a * w / 2, y + b * h, z + c * d / 2), q = (A, B, C, D, uw, vh, a0 = .8) => this.quad(...A, ...B, ...C, ...D, 0, 0, uw / t, -vh / t, lay, a0, 1);
    q(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), w, h); q(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), w, h); q(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), d, h); q(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), d, h); if (top) q(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), w, d, 1);
  }
  cyl(x, y0, z, y1, r0, r1, n, lay, vs = 2) { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, ca = Math.sin(a), sa = Math.cos(a), cb = Math.sin(b), sb = Math.cos(b); this.quad(x + ca * r0, y0, z + sa * r0, x + cb * r0, y0, z + sb * r0, x + cb * r1, y1, z + sb * r1, x + ca * r1, y1, z + sa * r1, i / n, -y0 / vs, (i + 1) / n, -y1 / vs, lay, .85, 1); } }
  poly(rings, y, lay, t) { // flat polygon from xz rings, facing up
    const c = rings[0].map(p => new THREE.Vector2(p[0], p[1])), h = rings.slice(1).map(r => r.map(p => new THREE.Vector2(p[0], p[1]))), f = THREE.ShapeUtils.triangulateShape(c, h), all = c.concat(...h), o = this.p.length / 3; this.k = lay;
    for (const p of all) this.vt(p.x, y, p.y, 0, 1, 0, p.x / t, p.y / t, 1);
    for (const [a, b, d] of f) { const A = all[a], B = all[b], D = all[d]; ((B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x)) > 0 ? this.i.push(o + a, o + d, o + b) : this.i.push(o + a, o + b, o + d); }
  }
  build() {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new THREE.BufferAttribute(got(this.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(got(this.n, Int8Array), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(got(this.u, Float32Array), 2)); g.setAttribute('color', new THREE.BufferAttribute(got(this.c, Uint8Array), 4, true)); g.setAttribute('layer', new THREE.BufferAttribute(got(this.l, Uint8Array), 4, false)); g.setIndex(index(this.i, n)); g.computeBoundingSphere(); return g;
  }
}
// ------------------------------------------------------------------ surfaces laid over the terrain, split along its triangles so nothing floats or sinks
const CS = 16; // terrain cell
function cut(P, f, out) { // convex polygon [x,z,...] split by f = 0
  const a = [], b = [], n = P.length / 2; let px = P[n * 2 - 2], pz = P[n * 2 - 1], pd = f(px, pz); for (let i = 0; i < n; i++) { const x = P[i * 2], z = P[i * 2 + 1], d = f(x, z); if (pd * d < -1e-9) { const t = pd / (pd - d), qx = px + (x - px) * t, qz = pz + (z - pz) * t; a.push(qx, qz); b.push(qx, qz); } if (d <= 1e-6) a.push(x, z); if (d >= -1e-6) b.push(x, z); px = x; pz = z; pd = d; } out[0] = a; out[1] = b;
}
const o2 = [null, null];
export function split(P, emit) { // P convex
  let q = [P]; for (let ax = 0; ax < 3; ax++) { const g = ax === 0 ? (x, z) => x : ax === 1 ? (x, z) => z : (x, z) => x + z, nx = []; for (const p of q) { let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i += 2) { const v = g(p[i], p[i + 1]); if (v < lo) lo = v; if (v > hi) hi = v; } let r = p; for (let k = Math.floor(lo / CS + 1e-4) + 1; k * CS < hi - 1e-3; k++) { cut(r, (x, z) => g(x, z) - k * CS, o2); if (o2[0].length > 5) nx.push(o2[0]); r = o2[1]; if (r.length < 6) break; } if (r.length > 5) nx.push(r); } q = nx; }
  for (const p of q) emit(p);
}
export function triangles(rings, f) { const c = rings[0].map(p => new THREE.Vector2(p[0], p[1])), h = rings.slice(1).map(r => r.map(p => new THREE.Vector2(p[0], p[1]))), t = THREE.ShapeUtils.triangulateShape(c, h), all = c.concat(...h); for (const [a, b, d] of t) { const A = all[a], B = all[b], D = all[d], w = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); if (Math.abs(w) < 1e-4) continue; w > 0 ? f([A.x, A.y, B.x, B.y, D.x, D.y]) : f([A.x, A.y, D.x, D.y, B.x, B.y]); } }
export class Drape { // ground sheets: position, slope normal, kind
  constructor(T) { this.T = T; this.p = new Bin(Float32Array); this.n = new Bin(Int8Array); this.k = new Bin(Float32Array); this.i = new Bin(Uint32Array); }
  conv(P, y, kind) { const m = new Map(), T = this.T, g = this._g ??= { gx: 0, gz: 0 }; split(P, q => { const ix = []; for (let i = 0; i < q.length; i += 2) { const x = q[i], z = q[i + 1], key = Math.round(x * 50) + ',' + Math.round(z * 50); let v = m.get(key); if (v === undefined) { v = this.p.length / 3; const h = T.h(x, z); T.grad(x, z, g); const l = 1 / Math.sqrt(1 + g.gx * g.gx + g.gz * g.gz); this.p.push(x, h + y, z); this.n.push(-g.gx * l * 127, l * 127, -g.gz * l * 127, 0); this.k.push(kind); m.set(key, v); } ix.push(v); } for (let i = 1; i < ix.length - 1; i++) if (ix[0] !== ix[i] && ix[i] !== ix[i + 1] && ix[0] !== ix[i + 1]) this.i.push(ix[0], ix[i + 1], ix[i]); }); }
  poly(rings, y, kind = 0) { triangles(rings, t => this.conv(t, y, kind)); }
  build() { if (!this.i.length) return null; const g = new THREE.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new THREE.BufferAttribute(got(this.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(got(this.n, Int8Array), 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(got(this.k, Float32Array), 1)); g.setIndex(index(this.i, n)); g.computeBoundingSphere(); return g; }
}
// paint and plates on the ground: a quad a-b-c-d (xz, counter-clockwise from above) with uv corners, draped
export function drapeQuad(G, T, ax, az, bx, bz, cx, cz, dx, dz, u0, v0, u1, v1, lay, y) {
  const ex = bx - ax, ez = bz - az, fx = dx - ax, fz = dz - az, D = ex * fz - ez * fx || 1e-6, w = ex * (cz - az) - ez * (cx - ax); G.k = lay; const P = w > 0 ? [ax, az, bx, bz, cx, cz, dx, dz] : [ax, az, dx, dz, cx, cz, bx, bz];
  split(P, q => { const o = G.p.length / 3, n = q.length / 2; for (let i = 0; i < n; i++) { const x = q[i * 2], z = q[i * 2 + 1], s = ((x - ax) * fz - (z - az) * fx) / D, t = (ex * (z - az) - ez * (x - ax)) / D; G.vt(x, T.h(x, z) + y, z, 0, 1, 0, u0 + (u1 - u0) * s, v0 + (v1 - v0) * t, 1); } for (let i = 1; i < n - 1; i++) G.i.push(o, o + i + 1, o + i); });
}

// One mesh that reaches across the whole city is drawn in full from everywhere. The same points, cut into pieces by where they stand, so only what is in view is drawn
export const CUT = []; // the pieces, so that ones too far away to matter can be left out
export function chop(m, size = 700) { const g = m.geometry, ix = g.index?.array, p = g.attributes.position; if (!ix || ix.length < 1500) return [m]; const B = new Map(), n = p.count; for (let i = 0; i < ix.length; i += 3) { const x = (p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2])) / 3, z = (p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])) / 3, k = Math.floor(x / size) * 1000 + Math.floor(z / size); let l = B.get(k); if (!l) B.set(k, l = []); l.push(ix[i], ix[i + 1], ix[i + 2]); }
  if (B.size < 2) return [m]; const out = []; for (const l of B.values()) { const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1)); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of l) b.expandByPoint(v.fromBufferAttribute(p, i)); h.boundingBox = b; h.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(h, m.material); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.layers.mask = m.layers.mask; o.renderOrder = m.renderOrder; out.push(o); CUT.push(o); } return out; }
