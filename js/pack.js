// Reads the packed model files: gzip, base64 and typed-array views.
const A = { s: Int16Array, S: Uint16Array, b: Int8Array, B: Uint8Array, f: Float32Array, I: Uint32Array };
export async function gunzip(s) { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
export async function loadPack(n) { const r = await fetch('data/' + n); if (!r.ok) throw new Error('Could not load ' + n); const b = await gunzip((await r.json()).d), h = new Uint32Array(b, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), o = 4 + h; return { head, arr: q => new A[q[0]](b, o + q[1], q[2]) }; }
export const image = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + n)); i.src = 'data/' + n; });
// A phone has a hard ceiling on memory, and going over it closes the page. So nothing is kept twice: once a picture has been cut up or sent to the graphics chip, our copy goes.
export const MEM = { lost: 0 }; const gone = i => { if (i && i.removeAttribute) { i.onload = i.onerror = null; i.removeAttribute('src'); } else i?.close?.(); };
export const spent = (...l) => l.forEach(gone);
export const once = t => { t.onUpdate = () => { t.onUpdate = null; const i = t.image; if (!i) return; if (i.data) i.data = null; else if (i.tagName === 'IMG') { t.source.data = { width: i.width, height: i.height }; gone(i); } else if (i.tagName === 'CANVAS') { const w = i.width, h = i.height; t.source.data = { width: w, height: h }; i.width = i.height = 0; } }; return t; };
export const lean = g => { if (!g.boundingSphere) g.computeBoundingSphere(); const f = function () { this.array = NIL[this.array.constructor.name] ?? this.array; }; for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute) continue; a.onUpload(f); } if (g.index) g.index.onUpload(f); return g; };
const NIL = Object.fromEntries([Float32Array, Uint32Array, Uint16Array, Int8Array, Uint8Array, Int16Array].map(T => [T.name, new T(0)]));
export function depths(THREE, img, nx, ny, N, W, H) { // one 8-bit channel per layer, read exactly
  const sw = img.width / nx, sh = img.height / ny, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(W * H * N); x.imageSmoothingEnabled = false;
  for (let k = 0; k < N; k++) { x.drawImage(img, k % nx * sw, (k / nx | 0) * sh, sw, sh, 0, 0, W, H); const s = x.getImageData(0, 0, W, H).data, o = k * W * H; for (let i = 0; i < W * H; i++) d[o + i] = s[i * 4]; }
  const t = new THREE.DataArrayTexture(d, W, H, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; c.width = c.height = 0; return once(t);
}
export function slices(THREE, img, nx, ny, N, W, H, srgb) { // cut a sheet into the layers of an array texture
  const sw = img.width / nx, sh = img.height / ny, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(W * H * 4 * N); x.imageSmoothingQuality = 'high'; x.globalCompositeOperation = 'copy';
  for (let k = 0; k < N; k++) { x.drawImage(img, k % nx * sw, (k / nx | 0) * sh, sw, sh, 0, 0, W, H); d.set(x.getImageData(0, 0, W, H).data, k * W * H * 4); }
  const t = new THREE.DataArrayTexture(d, W, H, N); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; c.width = c.height = 0; return once(t);
}
