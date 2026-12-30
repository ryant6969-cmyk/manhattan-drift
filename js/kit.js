// Street furniture modelled in Blender: one mesh of each kind, drawn wherever the city has put one. Full detail close by, a light copy of the same thing farther out, so nothing changes shape as you drive up to it
import * as THREE from 'three';
import { W, NOISE, wire } from './gfx.js';
import { U } from './mats.js';
export const hang = (t, k, x, y, z, a, c = 0xffffff, s = 1, sy = 0) => { (t.pr ??= []).push([k, x, y, z, a, c, s, sy]); }; // the builders of the city call this
const FAR = { tank: 520, hvac: 420, portal: 210, door: 210, crown: 190, umbrella: 230, paper: 200, coach: 90, wbox: 120, table: 110, chair: 110, news: 130 };
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }, lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
// what each thing is made of: roughness, metalness
const MAT = { 0: [.48, 0], 1: [.72, 0], 2: [.86, 0], 16: [.92, 0], 18: [.66, 0], 19: [.36, .82] };
function geo(q) {
  const n = q.n, P = b64(q.p, Int16Array), N = b64(q.d, Int8Array), C = b64(q.c, Uint8Array), M = b64(q.m, Uint8Array), I = b64(q.i, Uint16Array), p = new Float32Array(n * 3), nn = new Int8Array(n * 4), c = new Float32Array(n * 3), m = new Float32Array(n * 4), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[i * 3 + k] / 2000; nn[i * 4 + k] = N[i * 3 + k]; c[i * 3 + k] = lin(C[i * 4 + k]); } const L = MAT[M[i * 2]] || MAT[0], f = M[i * 2 + 1]; m[i * 4] = L[0]; m[i * 4 + 1] = L[1]; m[i * 4 + 2] = (f & 1) + (f & 2 ? 2 : 0) + ({ 1: 4, 2: 8, 16: 12, 18: 16 }[M[i * 2]] || 0); m[i * 4 + 3] = C[i * 4 + 3] / 255; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('pm', new THREE.BufferAttribute(m, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
function material() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide }); m.onBeforeCompile = s => {
    s.uniforms.uNight = U.night; s.uniforms.uWet = U.wet; s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pm;varying vec4 vM;varying vec3 vQ;uniform float uTime;').replace('#include <color_vertex>', `vM=pm;vColor=color;
#ifdef USE_INSTANCING_COLOR
vColor.rgb*=mix(vec3(1.),instanceColor.rgb,mod(pm.z,2.));
#endif
`).replace('#include <begin_vertex>', `#include <begin_vertex>
vQ=position;
#ifdef USE_INSTANCING
{float cl=floor(pm.z/4.+.01);if(cl>.5&&cl<1.5){float w=uTime*1.7+instanceMatrix[3].x*.7+instanceMatrix[3].z*.9;transformed.xz+=vec2(sin(w+position.y*5.),cos(w*.8+position.x*7.))*.010*clamp(position.y*1.6,0.,1.6);}}
#endif
`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM;varying vec3 vQ;uniform float uNight,uWet;float kAO=1.;' + NOISE).replace('#include <map_fragment>', '').replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb;kAO=vM.w;float kc=floor(vM.z/4.+.01);{float D=length(vViewPosition),nr=1.-smoothstep(9.,26.,D);
if(kc>3.5){float g=vn(vec2(vQ.x*3.+vQ.z*17.,vQ.y*70.+vQ.z*55.))*.6+vn(vec2(vQ.x*9.,vQ.y*190.+vQ.z*160.))*.4;diffuseColor.rgb*=mix(1.,.62+.76*g,nr);}
else if(kc>2.5){float g=fbm(vQ.xz*7.+vQ.y*5.),h=vn(vQ.xy*140.+vQ.z*90.);diffuseColor.rgb*=mix(1.,.74+.42*g+.14*(h-.5),nr);}
else if(kc>1.5){diffuseColor.rgb*=mix(1.,.80+.36*fbm(vec2(vQ.x+vQ.z,vQ.y)*11.),nr);}
else if(kc<.5&&vM.y<.5){float g=fbm(vec2(vQ.x*3.+vQ.z*2.,vQ.y*3.2));diffuseColor.rgb*=mix(1.,.88+.20*g,nr);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.048,.040),smoothstep(.22,.0,vQ.y)*.35*smoothstep(.35,.75,g)*step(vQ.y,.3));}}
diffuseColor.rgb*=mix(1.,.72,uWet*step(1.5,kc)*step(kc,4.5));`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vM.x,min(vM.x,.30),uWet*.6);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
      .replace('#include <emissivemap_fragment>', 'if(mod(floor(vM.z/2.+.01),2.)>.5)totalEmissiveRadiance+=vColor.rgb*mix(.05,2.4,uNight);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=kAO;reflectedLight.indirectSpecular*=kAO*kAO;reflectedLight.directDiffuse*=mix(.55,1.,kAO);');
    if (!s.fragmentShader.includes('kAO*kAO')) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=mix(.5,1.,kAO);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'kit'; return wire(m);
}
export class Kit {
  constructor(scene) { this.s = scene; this.on = false; this.K = {}; this.m = null; this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.v = 0; }
  async load(low) { const g = async n => { const r = await fetch('data/' + n); if (!r.ok) throw new Error('Could not load ' + n); return r.json(); }; const lo = await g('propsS.json'), hi = low ? null : await g('props.json'); this.m = material();
    for (const k in lo) { const mk = (q, cap, cast) => { const M = new THREE.InstancedMesh(geo(q), this.m, cap); M.count = 0; M.frustumCulled = false; M.castShadow = cast; M.receiveShadow = true; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.setColorAt(0, this.c.set(0xffffff)); M.visible = false; this.s.add(M); return M; }; this.K[k] = [hi ? mk(hi[k], 150, true) : null, mk(lo[k], 700, !!(k === 'tank' || k === 'umbrella' || k === 'crown'))]; } this.on = true; }
  // near things first; whatever does not fit in the detailed list goes into the light one
  refresh(tiles, x, z, q) {
    if (!this.on) return; const L = {}, near = q.low ? 0 : q.half ? 16 : q.tf ? 20 : q.det > 240 ? 62 : q.det > 150 ? 46 : 32, k0 = q.low ? .42 : q.half ? .6 : q.tf ? .66 : Math.min(1.5, q.view / 380); for (const t of tiles) if (t.obj && t.pr) for (const p of t.pr) { const d = Math.hypot(p[1] - x, p[3] - z); if (d < (FAR[p[0]] || 170) * k0) (L[p[0]] ??= []).push([d, p]); }
    const o = this.o; for (const k in this.K) { const l = L[k] || [], [A, B] = this.K[k]; let a = 0, b = 0; if (l.length > 100) l.sort((p, q) => p[0] - q[0]); for (const [d, p] of l) { const hi = A && d < near && a < 150; if (!hi && b >= 700) break; o.position.set(p[1], p[2], p[3]); o.rotation.y = p[4]; const s = p[6]; o.scale.set(s, p[7] || s, s); o.updateMatrix(); this.c.set(p[5]); if (hi) { A.setMatrixAt(a, o.matrix); A.setColorAt(a++, this.c); } else { B.setMatrixAt(b, o.matrix); B.setColorAt(b++, this.c); } }
      for (const [M, n] of [[A, a], [B, b]]) if (M) { M.count = n; M.visible = n > 0; if (n) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; } } } }
}
