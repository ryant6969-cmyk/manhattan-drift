// Draw less, look the same. Every big merged piece of city is sorted so the largest faces come first; from far away the ones that would be smaller than a dot on the screen are simply not reached.
// Shadows get the same treatment: a bolt on a lamp post, or a tree that is nowhere near the little map around the car, has no business being drawn into it.
import * as THREE from 'three';
const CUT = [40, 16, 8, 4, 2, 1, .5, .2, .1, .05, .02, .01, 0], NB = CUT.length;
export function sortFaces(g) { // before the positions are packed down
  const I = g?.index?.array; if (!I || I.length < 900) return g; const P = g.attributes.position.array, n = I.length / 3, B = new Uint8Array(n), C = new Uint32Array(NB + 1);
  for (let i = 0; i < n; i++) { const a = I[i * 3] * 3, b = I[i * 3 + 1] * 3, c = I[i * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, A = Math.sqrt(x * x + y * y + z * z) / 2; let k = 0; while (k < NB - 1 && A < CUT[k]) k++; B[i] = k; C[k + 1]++; }
  for (let k = 0; k < NB; k++) C[k + 1] += C[k]; const L = g.userData.faces = Array.from(C.subarray(1)), O = new I.constructor(I.length), at = C.slice(0, NB); for (let i = 0; i < n; i++) { const j = at[B[i]]++ * 3; O[j] = I[i * 3]; O[j + 1] = I[i * 3 + 1]; O[j + 2] = I[i * 3 + 2]; } g.index.array.set(O); void L; return g; }
const upTo = (g, area) => { const L = g.userData.faces; if (!L) return Infinity; let k = NB - 1; while (k > 0 && CUT[k - 1] <= area) k--; return L[k] * 3; };
// d: how far the nearest part of it is, k: how big one dot is per metre of distance
export function byDistance(o, d, k) { const g = o.geometry; if (!g.userData.faces) return; const n = d < 25 ? Infinity : upTo(g, (d * k) ** 2); g.userData.dc = n; if (!g.userData.hid) g.drawRange.count = n; }
// behind something: nothing in the picture, but its shadow still falls
export function hide(g, h) { g.userData.hid = h; g.drawRange.count = h ? 0 : g.userData.dc ?? Infinity; }

export function light(g, on) { const L = g.userData.faces; if (L) g.drawRange.count = on ? L[11] * 3 : Infinity; } // the thinnest twigs inside the leaves

// ---- shadows
const cam = { near: null, wide: null, tight: () => false }; const v = new THREE.Vector3(); let hooked = new WeakSet();
export const shadowCams = (wide, near, tight, rough) => { cam.wide = wide; cam.near = near; cam.tight = tight; cam.rough = rough; };
function instances(r, o, c, sc, g) { const n = o._n = o.count; if (!n) return; if (!g.boundingSphere) g.computeBoundingSphere(); const M = o.instanceMatrix.array, E = sc.matrixWorldInverse.elements, w = sc.right, s = Math.hypot(M[0], M[1], M[2]) || 1, R = w + Math.min(14, (g.boundingSphere.radius + g.boundingSphere.center.length()) * s * 1.3); let i = n - 1; for (; i >= 0; i--) { const k = i * 16, x = M[k + 12], y = M[k + 13], z = M[k + 14]; if (Math.abs(E[0] * x + E[4] * y + E[8] * z + E[12]) < R && Math.abs(E[1] * x + E[5] * y + E[9] * z + E[13]) < R) break; } o.count = i + 1; if (sc === cam.wide && g.userData.faces) { o._d = g.drawRange.count; g.drawRange.count = Math.min(o._d, g.userData.faces[11] * 3); } else o._d = -1; }
function instancesBack(r, o, c, sc, g) { o.count = o._n; if (o._d !== undefined && o._d !== -1) g.drawRange.count = o._d; o._d = -1; }
function mine(r, o, c, sc, g) { o._d = -1; if (sc === cam.wide && cam.tight()) { o._d = g.drawRange.count; g.drawRange.count = 0; } } // your own car is in the small sharp map already
function faces(r, o, c, sc, g) { o._d = g.drawRange.count; g.drawRange.count = Math.min(g.userData.hid ? g.userData.dc ?? Infinity : o._d, upTo(g, sc === cam.near ? .0005 : cam.rough ? .1 : .02)); }
function rangeBack(r, o, c, sc, g) { if (o._d !== -1) g.drawRange.count = o._d; }
// one shadow material for single things and others for repeated ones: sharing one made the graphics driver switch back and forth two dozen times a frame
const DM = [0, 1].map(() => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })), plain = m => m && !Array.isArray(m) && !m.alphaMap && !(m.alphaTest > 0) && !m.alphaToCoverage && !m.displacementMap && !m.clippingPlanes?.length;
export function hookShadows(scene, hero) { scene.traverse(o => { if (!o.castShadow || hooked.has(o)) return; hooked.add(o); if (o.isInstancedMesh) { if (!o.customDepthMaterial && plain(o.material)) o.customDepthMaterial = DM[o.instanceColor ? 1 : 0]; o.onBeforeShadow = instances; o.onAfterShadow = instancesBack; } else if (o.isMesh && o.geometry.userData.faces) { o.onBeforeShadow = faces; o.onAfterShadow = rangeBack; } }); hero?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.onBeforeShadow !== mine) { if (o.castShadow) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < (cam.rough ? .40 : .16)) o.castShadow = false; } /* a badge or a bolt casts no shadow anybody sees */ o.onBeforeShadow = mine; o.onAfterShadow = rangeBack; } }); }

// ---- what stands behind other buildings. Each block gets an invisible box; the graphics chip is asked now and then whether a single dot of that box would show. If not, the block isn't drawn until it would be.
export class Hidden {
  constructor(r, scene) { this.gl = r.getContext(); this.r = r; this.scene = scene; this.T = new Map(); this.f = 0; this.on = !!this.gl.beginQuery; this.free = []; this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.g = new THREE.BoxGeometry(1, 1, 1); this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }); this.sph = new THREE.Sphere(); this.n = 0; }
  // o: what is drawn, d: called with true or false to show or hide it
  add(key, box, set) { if (!this.on || this.T.has(key) || box.isEmpty()) return; const b = new THREE.Mesh(this.g, this.mat), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).addScalar(1.6); b.position.copy(c); b.scale.copy(s); b.updateMatrixWorld(true); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.renderOrder = 9e4; b.frustumCulled = false; b.visible = false; b.layers.set(7); b.name = 'peek';
    const t = { b, set, q: null, wait: false, hid: false, no: 0, at: (this.n++ * 7) % 12, c, r: s.length() / 2, box: box.clone().expandByScalar(3) }; const gl = this.gl; b.onBeforeRender = (r, sc, cam) => { t.go = !t.wait && cam === this.cam && !!r.getRenderTarget(); if (t.go) { t.q ||= this.free.pop() || gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, t.q); } }; b.onAfterRender = () => { if (t.go) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); t.go = false; t.wait = true; t.n = 0; } }; this.scene.add(b); this.T.set(key, t); }
  drop(key) { const t = this.T.get(key); if (!t) return; this.scene.remove(t.b); if (t.q) { if (t.wait) this.gl.deleteQuery(t.q); else this.free.push(t.q); } this.T.delete(key); }
  show(t) { t.no = 0; if (t.hid) { t.hid = false; t.set(true); } }
  all() { for (const t of this.T.values()) this.show(t); }
  lift(v) { for (const t of this.T.values()) if (t.hid) t.set(v); } // everything back for one picture: the wide shadow map wants all of it
  // once before the picture is drawn. cut: the view jumped, start over
  step(cam, cut) {
    if (!this.on) return; const gl = this.gl, f = ++this.f; this.cam = cam; cam.layers.enable(7); this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let asked = 0; const P = cam.position; this.hid = 0;
    for (const t of this.T.values()) { t.b.visible = false; if (t.wait && ++t.n > 1) { if (gl.getQueryParameter(t.q, gl.QUERY_RESULT_AVAILABLE)) { t.wait = false; if (gl.getQueryParameter(t.q, gl.QUERY_RESULT)) this.show(t); else if (++t.no > 1 && !t.hid && t.in) { t.hid = true; t.set(false); } } else if (t.n > 40) { gl.deleteQuery(t.q); t.q = null; t.wait = false; this.show(t); } }
      if (cut || t.box.containsPoint(P)) { this.show(t); continue; } this.sph.center.copy(t.c); this.sph.radius = t.r; t.in = this.fr.intersectsSphere(this.sph); if (!t.in) { this.show(t); continue; } if (t.hid) this.hid++;
      if (!t.wait && asked < 34 && (f + t.at) % (t.hid ? 3 : t.no ? 2 : 9) === 0) { t.b.visible = true; asked++; } } }
}
