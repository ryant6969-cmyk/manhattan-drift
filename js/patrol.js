// What the police drive: patrol SUVs and sedans, highway patrol, the tactical truck and plain cars with the lights hidden behind the glass.
import * as THREE from 'three';
const ri = n => Math.random() * n | 0;
// m model, lv row of the livery sheet (5 = nothing painted on), col body, rim, tm nature that goes with the job
export const KIT = {
  suv: { m: 'police', lv: 1, col: 0xf2f3f4, rim: 1 }, sedan: { m: 'psed', lv: 2, col: 0xf2f3f4, rim: 1 },
  hwy: { m: 'psed', lv: 3, col: 0x101d3d, rim: 3 }, tac: { m: 'police', lv: 4, col: 0x1b2431, rim: 0 }, plain: { m: 'punm', lv: 5, col: 0x0d0f12, rim: 0 }
};
const DARK = [0x0d0f12, 0x23272d, 0x1a2538, 0x3b3f45, 0x5c6167];
// who gets sent: the worse it is, the heavier they come. On the wide roads it is mostly highway patrol
export function pickKit(lvl, wide, seen) {
  const w = lvl >= 4 ? [['suv', 3], ['sedan', 2], ['hwy', 2], ['tac', 4], ['plain', 1]] : lvl === 3 ? [['suv', 3], ['sedan', 3], ['hwy', 3], ['tac', 1], ['plain', 1.4]] : [['suv', 4.6], ['sedan', 3.4], ['hwy', wide ? 3.4 : .7], ['plain', 1.6]];
  let t = 0; for (const q of w) { q[1] /= 1 + (seen?.[q[0]] || 0) * .8; t += q[1]; } let r = Math.random() * t; for (const [k, p] of w) if ((r -= p) <= 0) return k; return 'suv'; }
export function outfit(M, by, o, k) { const K = KIT[k] || KIT.suv, V = M[by[K.m]]; o.kit = k; o.md = by[K.m]; o.lv = K.lv; o.ty = K.m === 'police' ? 1 : 0; o.col = k === 'plain' ? DARK[ri(DARK.length)] : K.col; o.rim = K.rim; o.hl = (V.hi[2] - V.lo[2]) / 2 - .05; o.hw = Math.min(1, V.hi[0] - .06); o.r0 = V.r; return o; }

// boxes bolted on to a body: [x0, x1, y0, y1, z0, z1, [r, g, b] square root of the color, lamp code, metal, rough]
const BLK = [.16, .16, .17], LENS = [.62, .12, .12], BLU = [.12, .2, .66], CLR = [.7, .72, .75], STL = [.55, .56, .58], DR = [.22, .05, .05], DB = [.05, .07, .24];
const bar = (y, z, w) => { const l = [[-w, w, y, y + .035, z - .15, z + .15, BLK, 0, .2, .5]]; for (const s of [-1, 1]) { const c = s < 0 ? LENS : BLU, e = s < 0 ? 3 : 4; l.push([Math.min(s * .13, s * w), Math.max(s * .13, s * w), y + .035, y + .1, z - .135, z + .135, c, e, 0, .15]); } l.push([-.12, .12, y + .035, y + .095, z - .12, z + .12, CLR, 0, 0, .2]); return l; };
const push = (z, y0, y1) => [[-.36, -.29, y0, y1, z - .04, z + .05, BLK, 0, .3, .45], [.29, .36, y0, y1, z - .04, z + .05, BLK, 0, .3, .45], [-.62, .62, y0 + .06, y0 + .13, z, z + .06, BLK, 0, .3, .45], [-.62, .62, y1 - .12, y1 - .05, z, z + .06, BLK, 0, .3, .45]];
const sed = [...bar(1.435, -.35, .56), ...push(2.52, .34, .84), [.8, .9, 1.0, 1.1, .82, .93, STL, 0, .8, .2]];
const pln = [[-.42, -.06, 1.30, 1.335, .16, .2, DR, 3, 0, .2], [.06, .42, 1.30, 1.335, .16, .2, DB, 4, 0, .2], [-.34, -.1, .60, .64, 2.51, 2.545, DR, 3, 0, .2], [.1, .34, .60, .64, 2.51, 2.545, DB, 4, 0, .2], [-.4, -.08, 1.17, 1.205, -1.94, -1.9, DR, 3, 0, .2], [.08, .4, 1.17, 1.205, -1.94, -1.9, DB, 4, 0, .2]];
function bolt(l, arr, B) { // the body's arrays with the boxes added at the end
  const P = arr(l[1]), N = arr(l[2]), C = arr(l[3]), R = arr(l[4]), W = arr(l[5]), I = arr(l[6]), n = P.length / 3, k = B.length * 24, mk = (a, s) => { const b = new a.constructor(a.length + k * s); b.set(a); return b; }, p = mk(P, 3), q = mk(N, 3), c = mk(C, 4), r = mk(R, 4), w = mk(W, 3), i = new I.constructor(I.length + B.length * 36); i.set(I); let v = n, t = I.length;
  for (const [x0, x1, y0, y1, z0, z1, K, e, me, ro] of B) for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const lo = [x0, y0, z0], hi = [x1, y1, z1], b = (a + 1) % 3, d = (a + 2) % 3, v0 = v; for (const [u, f] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const o = [0, 0, 0]; o[a] = s > 0 ? hi[a] : lo[a]; o[b] = u ? hi[b] : lo[b]; o[d] = f ? hi[d] : lo[d]; for (let j = 0; j < 3; j++) p[v * 3 + j] = Math.round(o[j] / 3.2767 * 32767); q[v * 3 + a] = s * 127; for (let j = 0; j < 3; j++) c[v * 4 + j] = K[j] * 255; r[v * 4] = me * 255; r[v * 4 + 1] = ro * 255; r[v * 4 + 2] = e; v++; } for (const j of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) i[t++] = v0 + j; }
  return [l[0], p, q, c, r, w, i]; }
export function models(H, arr) { const v = H.v.find(q => q.n === 'v8'); if (!v) return []; return [['psed', sed], ['punm', pln]].map(([n, B]) => ({ ...v, n, l: v.l.map(l => bolt(l, arr, B)) })); }

// one sheet for every marking: four designs, left flank then right flank, front of the car toward the middle of the picture's left or right edge
export function livery() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const x = cv.getContext('2d'), F = '"Arial Black",Arial,sans-serif', NAVY = '#123a8c', SKY = '#2f7fd6';
  const row = (r, f) => { for (const k of [0, 1]) { x.save(); x.beginPath(); x.rect(0, (r * 2 + k) * 128, 1024, 128); x.clip(); x.translate(0, (r * 2 + k) * 128); x.scale(1, .5); const X = u => k ? u : 1024 - u; f({ poly: (c, ...p) => { x.fillStyle = c; x.beginPath(); p.forEach(([u, v], i) => i ? x.lineTo(X(u), v) : x.moveTo(X(u), v)); x.fill(); }, text: (s, c, u, v, h, w, b = 900) => { x.fillStyle = c; x.textAlign = 'center'; x.font = `${b} ${h}px ${F}`; x.fillText(s, X(u), v, w); } }); x.restore(); } }; // u runs from the tail to the nose, v from the roof line down
  const wedge = (d, c, a, b) => d.poly(c, [0, a], [560, a], [1024, a - 32], [1024, b - 32], [560, b], [0, b]);
  row(0, d => { wedge(d, NAVY, 150, 178); wedge(d, SKY, 184, 194); d.text('POLICE', NAVY, 512, 140, 84, 400); d.text('CALL 911', NAVY, 72, 226, 26, 108, 700); });
  row(1, d => { d.poly(NAVY, [0, 128], [620, 134], [1024, 140], [1024, 152], [620, 146], [0, 140]); d.text('POLICE', NAVY, 500, 210, 70, 350); d.poly(SKY, [0, 218], [1024, 218], [1024, 228], [0, 228]); d.text('CALL 911', NAVY, 72, 200, 26, 108, 700); });
  row(2, d => { d.poly('#f2f3f4', [300, 118], [690, 118], [724, 256], [300, 256]); d.text('HIGHWAY', '#101d3d', 506, 178, 52, 330); d.text('PATROL', '#101d3d', 506, 224, 44, 300); d.poly('#e0b13a', [0, 146], [290, 146], [290, 158], [0, 158]); d.poly('#e0b13a', [704, 146], [1024, 150], [1024, 162], [708, 158]); d.text('POLICE', '#e9ecf2', 70, 200, 32, 112); });
  row(3, d => { d.text('POLICE', '#e9ecf2', 512, 140, 84, 400); d.poly('#8d97a5', [0, 156], [1024, 156], [1024, 162], [0, 162]); d.text('TACTICAL RESPONSE', '#c9d0da', 512, 200, 34, 350, 800); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
