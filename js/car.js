// Cars are lofted from side/plan curves. The hero coupe is an original design; traffic shares the same lofting code.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
// monotone-ish cubic through [[z,val]...] sorted descending or ascending in z
function curve(t) {
  const p = t.slice().sort((a, b) => a[0] - b[0]), n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return z => { if (z <= p[0][0]) return p[0][1]; if (z >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (z > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (z - p[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h * m[i] + (-2 * b + 3 * a) * p[i + 1][1] + (b - a) * h * m[i + 1]; };
}
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cr = (p, t) => { const n = p.length - 1, f = clamp(t, 0, 1) * n, i = Math.min(n - 1, f | 0), u = f - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)], q = k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return [q(0), q(1)]; };

export const SHAPES = {
  c4: { a: 1.33, b: 1.527, wb: 2.857, zf: 2.19, zr: -2.6, W: [[2.19, .70], [2.13, .80], [2.02, .865], [1.8, .912], [1.33, .94], [.5, .905], [-.6, .905], [-1.1, .932], [-1.527, .962], [-2.1, .935], [-2.45, .875], [-2.6, .81]], S: [[2.19, .69], [1.95, .768], [1.33, .856], [.75, .886], [0, .898], [-.9, .908], [-1.5, .93], [-2.1, .935], [-2.45, .915], [-2.6, .88]], C: [[2.19, .735], [1.95, .83], [1.33, .927], [.72, .982], [.2, .99], [-1.7, 1.022], [-2.2, 1.032], [-2.46, 1.035], [-2.6, .985]], B: [[2.19, .16], [1.9, .125], [-1.9, .14], [-2.3, .19], [-2.6, .27]], roof: [[.86, .965], [.5, 1.135], [.12, 1.295], [-.22, 1.365], [-.6, 1.383], [-1.0, 1.345], [-1.45, 1.21], [-1.88, 1.05], [-2.0, 1.01]], gw: [[.86, .74], [.3, .795], [-.6, .80], [-1.4, .755], [-2.0, .64]], rw: [[.86, .7], [.12, .585], [-.6, .58], [-1.4, .51], [-2.0, .52]], qz: -1.3, bz: -.42 },
  s3: { a: 1.36, b: 1.497, wb: 2.857, zf: 2.2, zr: -2.6, W: [[2.2, .70], [2.12, .80], [2.0, .865], [1.8, .91], [1.36, .94], [.5, .9], [-.6, .9], [-1.1, .922], [-1.5, .952], [-2.1, .925], [-2.45, .875], [-2.6, .81]], S: [[2.2, .70], [1.95, .78], [1.36, .87], [.85, .90], [0, .922], [-.9, .935], [-1.5, .955], [-2.1, .96], [-2.45, .94], [-2.6, .90]], C: [[2.2, .745], [1.95, .845], [1.36, .945], [.82, .995], [.2, 1.005], [-1.7, 1.055], [-2.2, 1.07], [-2.46, 1.07], [-2.6, 1.01]], B: [[2.2, .17], [1.9, .13], [-1.9, .14], [-2.3, .19], [-2.6, .27]], roof: [[.94, .96], [.6, 1.14], [.25, 1.32], [-.1, 1.41], [-.6, 1.435], [-1.1, 1.4], [-1.5, 1.27], [-1.85, 1.12], [-1.95, 1.07]], gw: [[.94, .73], [.3, .785], [-.6, .79], [-1.4, .76], [-1.95, .66]], rw: [[.94, .7], [.2, .59], [-.6, .585], [-1.4, .53], [-1.95, .55]], qz: -1.42, bz: -.28, four: 1 },
  c2: { a: 1.32, b: 1.427, wb: 2.747, zf: 2.15, zr: -2.42, W: [[2.15, .70], [2.08, .80], [1.95, .87], [1.76, .915], [1.32, .942], [.5, .9], [-.6, .905], [-1.05, .935], [-1.43, .962], [-1.95, .93], [-2.3, .875], [-2.42, .82]], S: [[2.15, .70], [1.92, .775], [1.32, .865], [.75, .893], [0, .905], [-.9, .92], [-1.43, .95], [-1.95, .955], [-2.3, .935], [-2.42, .90]], C: [[2.15, .745], [1.92, .84], [1.32, .935], [.75, .988], [.2, 1.0], [-1.6, 1.045], [-2.0, 1.06], [-2.3, 1.06], [-2.42, 1.0]], B: [[2.15, .17], [1.88, .13], [-1.8, .14], [-2.15, .19], [-2.42, .27]], roof: [[.86, .955], [.52, 1.125], [.14, 1.305], [-.2, 1.385], [-.6, 1.4], [-1.0, 1.365], [-1.4, 1.24], [-1.72, 1.11], [-1.82, 1.06]], gw: [[.86, .73], [.3, .785], [-.6, .79], [-1.35, .75], [-1.82, .66]], rw: [[.86, .7], [.12, .575], [-.6, .57], [-1.35, .51], [-1.82, .54]], qz: -1.24, bz: -.4 },
  sedan: { a: 1.35, b: 1.45, zf: 2.3, zr: -2.45, W: [[2.3, .68], [2.15, .82], [1.8, .89], [0, .9], [-1.8, .89], [-2.3, .82], [-2.45, .72]], S: [[2.3, .62], [1.9, .75], [1.0, .9], [0, .95], [-1.5, 1.0], [-2.3, .98], [-2.45, .9]], C: [[2.3, .68], [1.9, .83], [1.0, 1.0], [-1.6, 1.08], [-2.3, 1.07], [-2.45, 1.0]], B: [[2.3, .24], [1.9, .2], [-1.9, .2], [-2.45, .32]], roof: [[1.05, .98], [.35, 1.36], [-.1, 1.45], [-.7, 1.46], [-1.2, 1.4], [-1.85, 1.09]], gw: [[1.05, .74], [0, .8], [-1.85, .7]], rw: [[1.05, .7], [0, .6], [-1.2, .57], [-1.85, .6]], qz: -1.35, bz: -.25, four: 1 },
  suv: { a: 1.35, b: 1.4, zf: 2.2, zr: -2.4, W: [[2.2, .74], [2.08, .86], [1.8, .93], [0, .94], [-2.1, .93], [-2.32, .88], [-2.4, .82]], S: [[2.2, .82], [1.9, .95], [1.0, 1.05], [0, 1.08], [-2.1, 1.13], [-2.4, 1.1]], C: [[2.2, .9], [1.9, 1.04], [1.0, 1.14], [-2.1, 1.18], [-2.4, 1.12]], B: [[2.2, .32], [1.9, .27], [-1.9, .27], [-2.4, .36]], roof: [[1.05, 1.13], [.45, 1.55], [0, 1.68], [-.8, 1.71], [-1.9, 1.67], [-2.2, 1.5], [-2.38, 1.14]], gw: [[1.05, .8], [0, .86], [-2.38, .82]], rw: [[1.05, .76], [0, .7], [-1.9, .68], [-2.38, .74]], qz: -1.75, bz: -.25, four: 1, wr: .37 },
  truck: { a: 1.75, b: 1.9, zf: 2.75, zr: -3.0, W: [[2.75, .8], [2.65, .92], [2.3, .98], [0, .98], [-2.9, .98], [-3.0, .95]], S: [[2.75, 1.0], [2.4, 1.1], [1.4, 1.16], [0, 1.18], [-3.0, 1.2]], C: [[2.75, 1.08], [2.4, 1.2], [1.4, 1.26], [-.6, 1.24], [-3.0, 1.2]], B: [[2.75, .42], [2.3, .36], [-2.3, .4], [-3.0, .48]], roof: [[1.45, 1.24], [.95, 1.66], [.5, 1.83], [-.5, 1.86], [-.85, 1.82], [-1.1, 1.22]], gw: [[1.45, .84], [.5, .9], [-1.1, .89]], rw: [[1.45, .8], [.5, .74], [-.85, .76], [-1.1, .84]], qz: -.95, bz: .15, four: 1, wr: .41 },
  van: { a: 1.5, b: 1.5, zf: 2.45, zr: -2.6, W: [[2.45, .72], [2.3, .88], [1.9, .97], [-2.3, .98], [-2.6, .92]], S: [[2.45, .8], [2.0, .98], [1.3, 1.1], [-2.6, 1.12]], C: [[2.45, .88], [2.0, 1.08], [1.4, 1.18], [-2.6, 1.14]], B: [[2.45, .28], [2.0, .22], [-2.1, .22], [-2.6, .34]], roof: [[1.6, 1.15], [.8, 1.6], [.3, 1.74], [-1.6, 1.77], [-2.35, 1.72], [-2.58, 1.15]], gw: [[1.6, .8], [.3, .9], [-2.58, .86]], rw: [[1.6, .74], [.3, .74], [-2.35, .74], [-2.58, .8]], qz: -2.0, bz: -.1, four: 1, wr: .36 }
};

class Shape {
  constructor(o) { Object.assign(this, o); for (const k of ['W', 'S', 'C', 'B', 'roof', 'gw', 'rw']) this['f' + k] = curve(o[k]); this.wr = o.wr || .342; }
  // lower body: t in [-1,1], -1 = right sill, 0 = centre top, 1 = left sill
  body(z, t) {
    const w = this.fW(z), s = this.fS(z), c = this.fC(z), b = this.fB(z), h = s - b, k = Math.abs(t);
    const p = [[0, c], [w * .5, lerp(c, s, .13)], [w * .83, lerp(c, s, .56)], [w * .94, s - .002], [w * .982, s - .045], [w * .99, s - h * .22], [w * .957, s - h * .5], [w * .978, b + h * .24], [w * .972, b + h * .09], [w * .9, b]];
    const r = cr(p, k); let x = r[0], y = r[1];
    for (const [az, am] of [[this.a, this.flF ?? .034], [-this.b, this.flR ?? .05]]) { const d = Math.hypot(z - az, y - .34), q = Math.max(0, (d - .435) / .085); if (y < s && k > .3) x += this.hero ? am * (1.25 - .25 * clamp((d - .36) / .08, 0, 1)) * (1 - ss(.43, .66, d)) * clamp((s - .02 - y) / .05, 0, 1) : am * Math.exp(-q * q) * clamp((s - .01 - y) / .07, 0, 1); }
    if (this.hero) { const e = ss(this.zr + .12, this.zr + .7, z) * (1 - ss(this.zf - .75, this.zf - .15, z));
      if (k > .3) { const y1 = s - .118, d = y - y1; x += .017 * e * (d >= 0 ? Math.exp(-d / .045) : Math.exp(d / .009)); const u = clamp((1.0 - z) / 1.95, 0, 1), e2 = ss(-.98, -.55, z) * (1 - ss(.62, 1.0, z)), d2 = y - (.285 + .13 * u * u); x += e2 * (.016 * (d2 <= 0 ? Math.exp(d2 / .07) : Math.exp(-d2 / .009)) - .024 * Math.exp(-Math.pow((d2 - .075) / .062, 2))); }
      else { const f2 = ss(.92, 1.12, z) * (1 - ss(this.zf - .22, this.zf - .02, z)), xl = lerp(.52, .33, clamp((z - .9) / 1.2, 0, 1)); y += .013 * f2 * (1 - ss(xl - .018, xl + .018, x)); } }
    return V(Math.sign(t) * x, y, z);
  }
  // side parameter at a given height
  ty(z, y) { let a = .33, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.body(z, m).y > y) a = m; else b = m; } return (a + b) / 2; }
  // closed nose / tail face: x across, y up
  end(front) {
    const z = front ? this.zf : this.zr, dir = front ? 1 : -1, d = front ? .075 : .05, tab = []; for (let i = 0; i <= 60; i++) { const q = this.body(z, i / 60); tab.push([q.y, q.x]); } const top = tab[0][0], bot = tab[60][0];
    const hw = y => { if (y >= tab[20][0]) { const k = clamp((top - y) / Math.max(.001, top - tab[20][0]), 0, 1); return tab[20][1] * Math.sqrt(k); } for (let i = 20; i < 60; i++) if (tab[i + 1][0] <= y) return lerp(tab[i][1], tab[i + 1][1], (tab[i][0] - y) / Math.max(1e-5, tab[i][0] - tab[i + 1][0])); return tab[60][1]; };
    const zz = (x, y) => { const W = Math.max(.05, hw(y)), u = clamp(Math.abs(x) / W, 0, 1), v = clamp((y - bot) / (tab[20][0] - bot), 0, 1), e = Math.pow(1 - Math.pow(u, 5), .5) * Math.pow(1 - Math.pow(Math.abs(v * 2 - 1), 7), .5); return z + dir * d * e; };
    return { hw, zz, top, bot, z, tab, at: (x, y, o = 0) => V(x, y, zz(x, y) + dir * o) };
  }
  // cabin: k 0 = belt line, 1 = roof centre
  cabin(z, t) {
    const y0 = lerp(this.fS(z), this.fC(z), .35) - .02, yr = Math.max(this.froof(z), y0 + .001), w0 = this.fgw(z), w1 = this.frw(z), k = 1 - Math.abs(t), H = yr - y0;
    const p = [[w0, y0], [lerp(w0, w1, .36), y0 + H * .38], [lerp(w0, w1, .72), y0 + H * .72], [w1, y0 + H * .905], [w1 * .72, y0 + H * .975], [w1 * .36, yr - .002], [0, yr]];
    const r = cr(p, k); return V(Math.sign(t || 1) * r[0], r[1], z);
  }
}
const up = (f, z, t, o) => { const e = .004, p = f(z, t), a = f(z + e, t).sub(f(z - e, t)), b = f(z, t + e).sub(f(z, t - e)), n = a.cross(b).normalize(); if (n.dot(V(p.x, p.y - .55, 0)) < 0) n.negate(); return p.addScaledVector(n, o); };

export class Mesher {
  constructor() { this.p = []; this.i = []; this.c = []; this.m = []; this.col = [1, 1, 1]; this.pt = 0; }
  v(p) { this.p.push(p.x, p.y, p.z); this.c.push(...this.col); this.m.push(this.pt); return this.p.length / 3 - 1; }
  grid(nu, nv, f, flip) { const o = this.p.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) this.v(f(i / nu, j / nv)); const w = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * w + j, b = a + 1, c = a + w, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } return this; }
  fan(pts, flip) { const c = pts.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(pts.length), o = this.v(c), q = pts.map(p => this.v(p)); for (let i = 0; i < q.length - 1; i++) flip ? this.i.push(o, q[i + 1], q[i]) : this.i.push(o, q[i], q[i + 1]); return this; }
  box(cx, cy, cz, w, h, d, ry = 0, taper = 1) { const s = Math.sin(ry), c = Math.cos(ry), P = (x, y, z) => { const k = y > 0 ? taper : 1; x *= w / 2 * k; z *= d / 2 * k; return V(cx + x * c + z * s, cy + y * h / 2, cz - x * s + z * c); }, F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]; for (const f of F) { const q = f.map(a => this.v(P(...a))); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } return this; }
  tube(cx, cy, cz, r0, r1, len, axis, n = 14, cap = true) { const A = (a, l, r) => axis === 'x' ? V(cx + l, cy + Math.cos(a) * r, cz + Math.sin(a) * r) : axis === 'y' ? V(cx + Math.sin(a) * r, cy + l, cz + Math.cos(a) * r) : V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + l); this.grid(1, n, (u, v) => A(v * 6.2832, (u - .5) * len, lerp(r0, r1, u)), axis !== 'z' ? false : false); if (cap) for (const s of [0, 1]) this.fan([...Array(n + 1)].map((_, i) => A(i / n * 6.2832, (s - .5) * len, s ? r1 : r0)), !s); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('paint', new THREE.Float32BufferAttribute(this.m, 1)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
// surface patch between two (z,t) edges given as functions of u
const patch = (M, f, nu, nv, e0, e1, off, flip) => M.grid(nu, nv, (u, v) => { const a = e0(u), b = e1(u); return up(f, lerp(a[0], b[0], v), lerp(a[1], b[1], v), off); }, flip);
const ribbon = (M, f, pts, w, off) => { const n = pts.length - 1; M.grid(n * 6, 1, (u, v) => { const k = u * n, i = Math.min(n - 1, k | 0), q = k - i, z = lerp(pts[i][0], pts[i + 1][0], q), t = lerp(pts[i][1], pts[i + 1][1], q), dz = pts[i + 1][0] - pts[i][0], dt = pts[i + 1][1] - pts[i][1], l = Math.hypot(dz, dt * .9) || 1; return up(f, z - dt * .9 / l * w * (v - .5), t + dz / l * w / .9 * (v - .5), off); }); };


export function heroMaterials() {
  const P = (o) => new THREE.MeshPhysicalMaterial(o), S = o => new THREE.MeshStandardMaterial(o), D = THREE.DoubleSide;
  return {
    paint: P({ color: 0x0b3d2a, metalness: .3, roughness: .24, clearcoat: 1, clearcoatRoughness: .015, side: D }),
    glass: P({ color: 0x05070a, metalness: .1, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, side: D, envMapIntensity: 1.25 }),
    black: S({ color: 0x0b0c0d, metalness: .3, roughness: .3, side: D }), matte: S({ color: 0x0a0a0b, metalness: 0, roughness: .92, side: D }),
    rim: S({ color: 0x2b2d30, metalness: .85, roughness: .27, side: D }), tyre: S({ color: 0x16171a, roughness: .82, side: D }), disc: S({ color: 0x9a9da0, metalness: .95, roughness: .34, side: D }),
    caliper: S({ color: 0xc9a114, metalness: .2, roughness: .4, side: D }), chrome: S({ color: 0xb9bcc0, metalness: 1, roughness: .22, side: D }),
    head: S({ color: 0x20262c, metalness: .6, roughness: .12, side: D }), led: S({ color: 0xffffff, emissive: 0xe8f2ff, emissiveIntensity: 2.4, side: D }),
    tail: S({ color: 0x3a0406, emissive: 0xff1410, emissiveIntensity: .55, roughness: .15, side: D }), brake: S({ color: 0x3a0406, emissive: 0xff1a12, emissiveIntensity: .25, roughness: .2, side: D }), rev: S({ color: 0x888888, emissive: 0xffffff, emissiveIntensity: 0, side: D }),
    gap: S({ color: 0x030303, roughness: 1, side: D }), seat: S({ color: 0x17181a, roughness: .85, side: D }), accent: S({ color: 0x8c1d18, roughness: .8, side: D })
  };
}
export const CAB = { value: 0 }; // 1 while the driver's-eye view is on: opens the body deck inside the cabin
export const trafficGeo = (type, lod) => bigGeo(type, lod);
function bigGeo(type, lod) { // city bus and box truck
  const M = new Mesher(), bus = type === 'bus', hi = lod === 0, W2 = bus ? 1.27 : 1.12, wheel = (x, z, R) => { const s = Math.sign(x), n = hi ? 16 : 8; M.pt = 0; M.col = [.02, .02, .022]; M.tube(x, R, z, R, R, .3, 'x', n); M.col = [.45, .46, .48]; if (hi) M.fan([...Array(11)].map((_, i) => { const a = i / 10 * 6.2832; return V(x + s * .155, R + Math.sin(a) * R * .58, z + Math.cos(a) * R * .58); }), s > 0); }, box = (p, col, ...a) => { M.pt = p; M.col = col; M.box(...a); }, G = [.03, .04, .05], BK = [.03, .03, .033];
  if (bus) { box(1, [1, 1, 1], 0, 1.72, 0, 2.54, 2.66, 12.1); box(0, [.05, .12, .32], 0, .98, 0, 2.565, .34, 12.12); box(0, [.05, .12, .32], 0, 2.84, 0, 2.565, .30, 12.12); box(0, BK, 0, .36, 0, 2.4, .34, 11.6); box(0, G, 0, 1.95, -.1, 2.575, 1.02, 11.2); if (hi) for (let i = 0; i < 9; i++) for (const s of [1, -1]) box(0, [.10, .10, .11], s * 1.287, 1.95, -5.2 + i * 1.28, .02, 1.04, .09); box(0, G, 0, 1.85, 6.03, 2.3, 1.5, .08); box(0, [1.2, .55, .08], 0, 2.83, 6.075, 1.5, .24, .02); box(0, G, 0, 2.2, -6.04, 1.9, .8, .06); box(1, [.92, .92, .92], 0, 3.12, -1, 2.1, .22, 8.4); for (const s of [1, -1]) { box(0, [.9, .92, .95], s * .95, .82, 6.06, .34, .2, .04); box(0, [.5, .03, .03], s * 1.05, 1.15, -6.07, .2, .5, .03); if (hi) box(0, BK, s * 1.42, 2.1, 5.95, .22, .42, .12); } for (const z of [3.5, -3.1]) for (const s of [1, -1]) wheel(s * 1.13, z, .49); }
  else { box(1, [1, 1, 1], 0, 1.98, -.95, 2.24, 2.36, 5.5); box(0, BK, 0, .62, -.4, 1.0, .26, 6.8); box(0, [.62, .63, .64], 0, .78, -.95, 2.28, .08, 5.54); if (hi) { box(0, [.5, .5, .5], 0, 1.98, -3.715, 2.0, 2.1, .03); for (let i = 0; i < 6; i++) box(0, [.35, .35, .36], 0, 1.05 + i * .36, -3.74, 1.96, .02, .02); } box(0, [.86, .86, .85], 0, 1.12, 2.75, 2.02, .98, 2.0); box(0, [.86, .86, .85], 0, 1.95, 2.45, 1.96, .9, 1.35, 0, .93); box(0, G, 0, 1.96, 2.55, 1.985, .60, 1.05, 0, .95); box(0, G, 0, 1.92, 3.10, 1.7, .62, .1, 0, .95); box(0, BK, 0, .98, 3.76, 1.5, .5, .04); box(0, BK, 0, .55, 3.74, 2.06, .28, .16); for (const s of [1, -1]) { box(0, [.9, .92, .95], s * .84, 1.0, 3.765, .28, .24, .03); box(0, [.5, .03, .03], s * .95, .72, -3.72, .16, .16, .03); if (hi) box(0, BK, s * 1.22, 1.75, 3.05, .2, .4, .1); wheel(s * .92, 2.65, .40); wheel(s * .94, -2.2, .40); } }
  return M.geo();
}
export function instMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .25, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float paint;varying float vPt;').replace('#include <color_vertex>', '#include <color_vertex>\nvPt=paint;\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz=color.xyz*mix(vec3(1.),instanceColor.xyz,paint);\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPt;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vPt>.5?.3:(vColor.g<.06&&vColor.b>.05?.06:.55);'); };
  m.customProgramCacheKey = () => 'inst'; return m;
}
export const TYPES = ['sedan', 'suv', 'truck', 'van', 'sedan'];
export const PAINTS = [0xe9ebec, 0xd9dbdd, 0x14161a, 0x1b1d21, 0x6d7278, 0x9aa0a6, 0x8c9094, 0x23364f, 0x5b0f14, 0x8e1a1a, 0x2f4a3b, 0xb7a98d, 0x3d4a57, 0xf2f2f0, 0x101114, 0x40464c];
