// Geometry clipmaps for the land across the rivers: nested rings of one small grid, each twice as coarse as the last,
// that slide along with the viewer and read an eroded height map. Rings blend into each other so nothing pops.
import * as THREE from 'three';
import { W } from './gfx.js';
export const LAND = { t: { value: null }, h: null, X0: -16800, Z0: -20600, C: 41, W: 768, H: 880, cam: { value: new THREE.Vector2() }, lv: { value: 7 }, box: { value: new THREE.Vector4(-16800, -20600, 1 / (768 * 41), 1 / (880 * 41)) } };
const LV = 7, N = 64, S0 = 26;
export async function loadLand(img) { // 16-bit heights, distance to the shore and water flow, packed side by side
  const w = LAND.W, h = LAND.H, c = document.createElement('canvas'); c.width = w * 2; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const a = x.getImageData(0, 0, w, h).data, b = x.getImageData(w, 0, w, h).data, H = LAND.h = new Float32Array(w * h), o = new Uint16Array(w * h * 4), F = THREE.DataUtils.toHalfFloat; const lut = new Uint16Array(256), lf = new Uint16Array(256); for (let i = 0; i < 256; i++) { lut[i] = F((i - 128) * 3.2); lf[i] = F(i / 255); }
  for (let i = 0; i < w * h; i++) { const v = H[i] = (a[i * 4] * 256 + a[i * 4 + 1]) / 160; o[i * 4] = F(v); o[i * 4 + 1] = lf[b[i * 4]]; o[i * 4 + 2] = lut[a[i * 4 + 2]]; } const t = LAND.t.value = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
}
export function landY(x, z) { const L = LAND; if (!L.h) return 1.7; const u = Math.min(L.W - 2, Math.max(0, (x - L.X0) / L.C - .5)), v = Math.min(L.H - 2, Math.max(0, (z - L.Z0) / L.C - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * L.W + i, h = L.h; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + L.W] * (1 - a) + h[k + L.W + 1] * a) * b; }
const VS = `attribute float lev;uniform sampler2D uLand;uniform vec4 uLB;uniform vec2 uCam;uniform float uLv;varying float vLev;`;
const VB = `{float s=${S0}.*exp2(lev);vec2 o=floor(uCam/(2.*s))*2.*s,g=position.xz,w=o+g*s;vec2 e=abs(w-uCam)/(${N / 2}.*s);float a=clamp((max(e.x,e.y)-.68)/.26,0.,1.);w-=mod(g+${N}.,2.)*s*a;vLev=lev;vec4 q=textureLod(uLand,(w-uLB.xy)*uLB.zw,0.);transformed=vec3(w.x,q.x,w.y);}`;
export const CLIP = { vs: [VS, VB], pars: `uniform sampler2D uLand;uniform vec4 uLB;uniform vec2 uCam;uniform float uLv,uFall;uniform sampler2D uEro;varying float vLev;float gSt;vec3 gLn;
vec4 land(vec2 w){return texture2D(uLand,(w-uLB.xy)*uLB.zw);}`,
  map: `vec2 q=vW.xz;float s=${S0}.*exp2(vLev);if(vLev>.5&&uLv>1.5){float f=s*.5;vec2 o=floor(q*0.+uCam/(2.*f))*2.*f;vec2 e=abs(q-o);if(max(e.x,e.y)<${N / 2}.*f-.01)discard;}
vec4 L=land(q);if(L.z<0.)discard;float D=length(vViewPosition),E=41.;float gx=(land(q+vec2(E,0.)).x-land(q-vec2(E,0.)).x)/(2.*E),gz=(land(q+vec2(0.,E)).x-land(q-vec2(0.,E)).x)/(2.*E);vec4 e1=texture2D(uEro,q/520.),e2=texture2D(uEro,q/133.+.37);vec2 en=(e1.rg+e2.rg-1.)*gFx2.x;gLn=normalize(vec3(-gx*1.6+en.x*.9*(.3+smoothstep(.05,.4,length(vec2(gx,gz)))),1.,-gz*1.6+en.y*.9*(.3+smoothstep(.05,.4,length(vec2(gx,gz))))));
float sl=1.-gLn.y,fl=max(L.y,e1.a*.8),n1=vn(q*.006),n2=vn(q*.031),n3=vn(q*.11);
// four grounds, each with its own height; the tallest at any point shows through
vec3 wood=mix(vec3(.085,.105,.035),mix(vec3(.30,.13,.03),vec3(.30,.23,.05),n3),uFall*smoothstep(.25,.75,n2*.6+n3*.5))*(.65+.7*vn(q*.16)),rock=vec3(.235,.20,.17)*(.62+.6*vn(vec2(dot(q,vec2(.12,.09)),L.x*.03)))*(.8+.4*n3),marsh=vec3(.26,.21,.09)*(.8+.4*n3);
vec2 gd=mat2(.93,.36,-.36,.93)*q,bl=gd/vec2(82.,215.),bf=abs(fract(bl)-.5);float st=smoothstep(.40,.44,bf.x)+smoothstep(.465,.48,bf.y),lot=hh(floor(gd/vec2(20.,17.)));vec3 town=mix(mix(vec3(.24,.17,.14),vec3(.33,.31,.28),lot),vec3(.15),clamp(st,0.,1.))*(.75+.5*hh(floor(gd/vec2(10.,17.))+3.));town=mix(town,wood*1.2,smoothstep(.55,.75,vn(gd*.045))*.75);town=mix(vec3(.22,.20,.175),town,smoothstep(6500.,1800.,D));
float w0=smoothstep(.02,.14,sl)*.7+smoothstep(.52,.68,n1)*.9,w1=smoothstep(.16,.36,sl)*1.6+smoothstep(.55,.9,fl)*smoothstep(.06,.2,sl)*.8,w2=smoothstep(5.,2.,L.x)*smoothstep(.45,.7,fl+n2*.3)*1.2,w3=.62*(1.-smoothstep(.03,.12,sl));vec4 wv=vec4(w0+n3*.25,w1+e2.b*.3,w2+n2*.2,w3+lot*.12);float mx=max(max(wv.x,wv.y),max(wv.z,wv.w))-.16;wv=max(wv-mx,0.);wv/=max(dot(wv,vec4(1.)),1e-4);if(gFx2.x<.5)wv=vec4(0.,0.,0.,1.);
diffuseColor.rgb=(wood*wv.x+rock*wv.y+marsh*wv.z+town*wv.w)*mix(.82,1.06,e1.b);diffuseColor.rgb=mix(vec3(.20,.18,.15),diffuseColor.rgb,smoothstep(4.,26.,L.z));`,
  normal: 'normal=upV(gLn);', rough: 'roughnessFactor=.95;', after: 'reflectedLight.directDiffuse*=1.;' };
export class Clipmap {
  constructor(sc, M) {
    const mk = hole => { const p = [], ix = [], id = new Map(), v = (i, j) => { const k = i * 100 + j; let q = id.get(k); if (q === undefined) { id.set(k, q = p.length / 3); p.push(i - N / 2, 0, j - N / 2); } return q; }; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (hole && Math.max(Math.abs(i - N / 2 + .5), Math.abs(j - N / 2 + .5)) < N / 4 - 2) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); (i + j) & 1 ? ix.push(a, c, b, b, c, d) : ix.push(a, c, d, a, d, b); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
    const one = (hole, l) => { const g = mk(hole); g.setAttribute('lev', new THREE.InstancedBufferAttribute(new Float32Array(l), 1)); g.instanceCount = l.length; const m = new THREE.Mesh(g, M); m.frustumCulled = false; m.layers.set(1); m.renderOrder = -1; sc.add(m); return m; };
    this.in = one(false, [0]); this.out = one(true, Array.from({ length: LV - 1 }, (_, i) => i + 1)); this.base = one(false, [LV - 2]); this.base.visible = false;
  }
  update(x, z) { LAND.cam.value.set(x, z); }
  mode(on) { this.in.visible = this.out.visible = on; this.base.visible = !on; LAND.lv.value = on ? LV : 1; }
}
