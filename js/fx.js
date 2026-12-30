// Extra passes: a water ripple simulation, smoke drawn as real volumes, a velocity buffer for everything that moves, and heat in the air.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { W } from './gfx.js';
const v = x => ({ value: x }), V4 = () => new THREE.Vector4(), HF = THREE.HalfFloatType;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', HEAD = 'precision highp float;varying vec2 u;\n#define T0(s,p) textureLod(s,p,0.)\n';
export const IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';

// ------------------------------------------------------------------ ripples: the wave equation on a 256 x 256 sheet of water that travels with you
export class Ripples {
  constructor() {
    this.N = 256; this.S = 14; const mk = () => new THREE.WebGLRenderTarget(this.N, this.N, { type: HF, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.a = mk(); this.b = mk(); this.x = this.z = 0; this.t = 0; this.live = 0; this.src = [];
    const m = this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, uniforms: { t: v(null), off: v(new THREE.Vector2()), d: v(Array.from({ length: 20 }, V4)), n: v(0) }, fragmentShader: HEAD + `uniform sampler2D t;uniform vec2 off;uniform vec4 d[20];uniform int n;
void main(){const float e=1./256.;vec2 p=u+off;vec2 c=T0(t,p).rg;float s=T0(t,p+vec2(e,0.)).r+T0(t,p-vec2(e,0.)).r+T0(t,p+vec2(0.,e)).r+T0(t,p-vec2(0.,e)).r;float h=(s*.5-c.g)*.982;
for(int i=0;i<20;i++){if(i>=n)break;vec2 q=u-d[i].xy;h-=d[i].w*exp(-dot(q,q)/(d[i].z*d[i].z));}
vec2 k=min(u,1.-u);h*=smoothstep(0.,.05,min(k.x,k.y));if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)h=0.;gl_FragColor=vec4(clamp(h,-1.5,1.5),p.x<0.||p.y<0.||p.x>1.||p.y>1.?0.:c.r,0.,1.);}` }); this.q = new FullScreenQuad(m);
  }
  // something breaks the surface: a wheel, a shoe, a drop
  hit(x, z, r, a) { if (this.src.length < 12) this.src.push([x, z, r, a]); }
  step(r, x, z, dt, rain, on) {
    if (!on) { W.gRipB.value.w = 0; this.live = 0; this.src.length = 0; return; } this.t = Math.min(this.t + dt, .07); const H = 1 / 34, tx = this.S / this.N, u = this.m.uniforms, L = u.d.value; if (!this.live) { this.live = 1; this.x = Math.round(x / tx) * tx; this.z = Math.round(z / tx) * tx; for (const t of [this.a, this.b]) { r.setRenderTarget(t); r.clear(); } }
    while (this.t >= H) { this.t -= H; const nx = Math.round(x / tx) * tx, nz = Math.round(z / tx) * tx; u.off.value.set((nx - this.x) / this.S, (nz - this.z) / this.S); this.x = nx; this.z = nz; let n = 0; for (const s of this.src) if (n < 12) L[n++].set((s[0] - nx) / this.S + .5, (s[1] - nz) / this.S + .5, s[2] / this.S, s[3]); this.src.length = 0; for (let k = rain * 4 + Math.random(); k >= 1 && n < 20; k--) L[n++].set(Math.random(), Math.random(), (.05 + Math.random() * .05) / this.S, .35 + Math.random() * .5); u.n.value = n; u.t.value = this.a.texture; r.setRenderTarget(this.b); this.q.render(r); [this.a, this.b] = [this.b, this.a]; }
    W.gRip.value = this.a.texture; W.gRipB.value.set(this.x, this.z, 1 / this.S, 1);
  }
}

// ------------------------------------------------------------------ smoke as volumes: each puff is a ball of thin density with holes eaten into it, marched through and lit by the sun
function noise3(n = 32) { const r = (s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296))(77), oct = [4, 8, 16].map(k => { const a = new Float32Array(k * k * k); for (let i = 0; i < a.length; i++) a[i] = r(); return [k, a]; }), d = new Uint8Array(n * n * n), sm = t => t * t * (3 - 2 * t);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, w = .55; for (const [k, a] of oct) { const X = x / n * k, Y = y / n * k, Z = z / n * k, i = X | 0, j = Y | 0, l = Z | 0, fx = sm(X - i), fy = sm(Y - j), fz = sm(Z - l), g = (p, q, o) => a[(p % k) + (q % k) * k + (o % k) * k * k], m = (p, q, t) => p + (q - p) * t; s += w * m(m(m(g(i, j, l), g(i + 1, j, l), fx), m(g(i, j + 1, l), g(i + 1, j + 1, l), fx), fy), m(m(g(i, j, l + 1), g(i + 1, j, l + 1), fx), m(g(i, j + 1, l + 1), g(i + 1, j + 1, l + 1), fx), fy), fz); w *= .55; } d[x + y * n + z * n * n] = Math.max(0, Math.min(255, s / 1.02 * 255)); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
export class VolSmoke {
  constructor(puffs, un, steps) { this.p = puffs; this.scene = new THREE.Scene(); this.M = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, defines: { NS: steps }, uniforms: { ...un, n3: v(noise3()), tD: v(null), iP: v(new THREE.Matrix4()), iV: v(new THREE.Matrix4()), ipx: v(new THREE.Vector2()), fr: v(0), gSun: W.gSun, gSunC: W.gSunC, gT: W.gT },
      vertexShader: 'attribute vec4 iA,iB;varying vec3 vP;flat varying vec4 vC;varying vec4 c;flat varying float sd;void main(){c=iB;sd=fract(sin(float(gl_InstanceID)*12.9898)*43758.5453);vec4 p=viewMatrix*vec4(iA.xyz,1.);float R=iA.w*.95,d=length(p.xyz),k=d>R*1.05?d/sqrt(d*d-R*R):3.;vP=p.xyz+vec3(position.xy*R*min(k,3.),0.);vC=vec4(p.xyz,R);gl_Position=projectionMatrix*vec4(vP,1.);if(iB.a<.003||p.z>-.2)gl_Position=vec4(3.,3.,3.,1.);}',
      fragmentShader: 'precision highp float;precision highp sampler3D;' + IGN + `uniform sampler3D n3;uniform sampler2D tD;uniform mat4 iP,iV;uniform vec2 ipx;uniform float fr,uSu,gT;uniform vec3 amb,gSun,gSunC;varying vec3 vP;flat varying vec4 vC;varying vec4 c;flat varying float sd;
void main(){vec3 d=normalize(vP);float R=vC.w,b=dot(d,vC.xyz),h=b*b-dot(vC.xyz,vC.xyz)+R*R;if(h<=0.)discard;h=sqrt(h);float t0=max(b-h,.25),t1=b+h;vec4 q=iP*vec4(vec3(gl_FragCoord.xy*ipx,textureLod(tD,gl_FragCoord.xy*ipx,0.).x)*2.-1.,1.);float sc=length(q.xyz/q.w);t1=min(t1,sc);if(t1<=t0)discard;
float em=step(1.,max(c.r,c.g)),dt=(t1-t0)/float(NS),j=ign(gl_FragCoord.xy+fr*5.588238),T=1.;vec3 L=normalize((viewMatrix*vec4(gSun,0.)).xyz),C=vec3(0.);mat3 rv=mat3(iV);float mu=dot(d,L),ph=.42+.34*pow(max(mu,0.),5.)+.12*mu*mu,k=-log(1.-min(c.a*1.5,.90))*1.25;vec3 su=gSunC*uSu*.3183*1.9*ph;
for(int i=0;i<NS;i++){float t=t0+(float(i)+j)*dt;vec3 p=(d*t-vC.xyz)/R;float g=1.-dot(p,p);if(g<=0.)continue;vec3 w=rv*p,pw=(iV*vec4(d*t,1.)).xyz-vec3(0.,gT*.55,0.);vec3 nq=pw*.17+w*.05*vec3(1.,1.,1.)+sd*.03;float n1=textureLod(n3,nq,0.).r;float n=n1*.56+textureLod(n3,nq*2.6+.31,0.).r*.29+textureLod(n3,nq*6.1+.67,0.).r*.15;float s=smoothstep(.02,.42,g*1.12-(n-.36)*3.6)*smoothstep(0.,.30*R+.05,sc-t);if(s<.004)continue;vec3 pl=p+L*.55;float o=max(0.,1.-dot(pl,pl)),sh=exp(-o*(1.2+k*2.2));float da=1.-exp(-s*k*dt/R);
#if NS<5
float re=clamp(1.+(textureLod(n3,nq+gSun*.055,0.).r-n1)*3.8,.15,1.9);
#else
float re=clamp(1.+(textureLod(n3,nq+gSun*.055,0.).r*.6+textureLod(n3,nq*2.6+.31+gSun*.10,0.).r*.4-textureLod(n3,nq,0.).r*.6-textureLod(n3,nq*2.6+.31,0.).r*.4)*4.6,.15,1.9);
#endif
vec3 li=em>.5?c.rgb:c.rgb*(su*sh*re+amb*(.62+.38*w.y)*(.55+.25*sh+.20*re));C+=T*da*li;T*=1.-da;}
float nf=mix(smoothstep(.6,6.5,-vC.z),1.,em);gl_FragColor=vec4(C,1.-T)*nf;}` }); this.mesh = new THREE.Mesh(puffs.g, this.M); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.k = 0; }
  render(r, cam, rt, D, w, h) { const u = this.M.uniforms; if (!this.p.g.instanceCount) return false; u.tD.value = D; u.iP.value.copy(cam.projectionMatrixInverse); u.iV.value.copy(cam.matrixWorld); u.ipx.value.set(1 / rt.width, 1 / rt.height); u.fr.value = this.k = (this.k + 1) % 16; const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(this.scene, cam); r.setClearColor(c, a); return true; }
}

// ------------------------------------------------------------------ how far every moving vehicle travelled on screen since the last frame, written into the pixels it covers
export class ObjVel {
  constructor(n = 48) { this.n = n; const g = this.g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(2, 2, 2); g.index = b.index; g.setAttribute('position', b.attributes.position); this.A = ['a0', 'a1', 'a2'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; const u = this.u = { tD: v(null), iP: v(new THREE.Matrix4()), iV: v(new THREE.Matrix4()), pv: v(new THREE.Matrix4()), ipx: v(new THREE.Vector2()) };
    const mk = near => new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, defines: near ? { NEAR: 1 } : {}, uniforms: u, vertexShader: 'attribute vec4 a0,a1,a2;flat varying vec4 c0,c1,c2;void main(){c0=a0;c1=a1;c2=a2;vec2 m=abs(a0.xz-a1.xz);float e=.2+max(m.x,m.y)*.6;vec3 l=position*(a2.xyz+vec3(e,.1,e));float s=sin(a0.w),c=cos(a0.w);vec3 w=vec3(a0.x+l.x*c+l.z*s,a0.y+a2.y+l.y,a0.z-l.x*s+l.z*c);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `precision highp float;uniform sampler2D tD;uniform mat4 iP,iV,pv;uniform vec2 ipx;flat varying vec4 c0,c1,c2;void main(){vec2 u=gl_FragCoord.xy*ipx;vec4 q=iP*vec4(vec3(u,textureLod(tD,u,0.).x)*2.-1.,1.);q.xyz/=q.w;vec3 w=(iV*vec4(q.xyz,1.)).xyz,d=w-c0.xyz;float s=sin(c0.w),c=cos(c0.w);vec3 l=vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);
#ifdef NEAR
vec4 vc=viewMatrix*vec4(c0.xyz,1.);if(-q.z<-vc.z-c2.z)discard;l=vec3(0.,c2.y,0.);vec4 cc=projectionMatrix*viewMatrix*vec4(c0.x,c0.y+c2.y,c0.z,1.);u=cc.xy/cc.w*.5+.5;
#else
if(abs(l.x)>c2.x+.12||abs(l.z)>c2.z+.12||l.y<.05||l.y>c2.y*2.+.25)discard;
#endif
s=sin(c1.w);c=cos(c1.w);vec4 p=pv*vec4(c1.x+l.x*c+l.z*s,c1.y+l.y,c1.z-l.x*s+l.z*c,1.);if(p.w<=0.)discard;vec2 vel=u-(p.xy/p.w*.5+.5);
#ifdef NEAR
gl_FragColor=vec4(vel,.5,1.);
#else
gl_FragColor=vec4(vel,1.,1.);
#endif
}`.replace('uniform mat4 iP,iV,pv;', 'uniform mat4 iP,iV,pv,projectionMatrix;') }); this.s0 = new THREE.Scene(); this.s1 = new THREE.Scene(); for (const [s, k] of [[this.s0, 1], [this.s1, 0]]) { const m = new THREE.Mesh(g, mk(k)); m.frustumCulled = false; s.add(m); } }
  // the vehicles near the camera that have moved since they were last drawn
  gather(list, C, f, far = 85) { let n = 0; const [a, b, c] = this.A; for (const o of list) { const y = (o.y || 0) + (o.air ? o.air[0] : 0), m = o._m || (o._m = [o.x, y, o.z, o.a, 0]), dx = o.x - m[0], dz = o.z - m[2], dy = y - m[1], da = o.a - m[3], D = Math.hypot(o.x - C.x, o.z - C.z), mv = Math.hypot(dx, dz); if (m[4] === this.fr - 1 && n < this.n && D < far && mv < 4 && (mv > .006 || Math.abs(da) > .001 || Math.abs(dy) > .002) && ((o.x - C.x) * f.x + (o.z - C.z) * f.z > -4)) { const i = n * 4, h = (o.ty > 3 ? 3.2 : o.ty === 3 ? 2.4 : 1.6) / 2; a.array.set([o.x, y, o.z, o.a], i); b.array.set([m[0], m[1], m[2], m[3]], i); c.array.set([o.hw, h, o.hl, 0], i); n++; } m[0] = o.x; m[1] = y; m[2] = o.z; m[3] = o.a; m[4] = this.fr; } this.fr = (this.fr || 0) + 1; this.g.instanceCount = n; if (n) for (const q of this.A) q.needsUpdate = true; return n; }
  render(r, cam, rt, D, prev) { const u = this.u; u.tD.value = D; u.iP.value.copy(cam.projectionMatrixInverse); u.iV.value.copy(cam.matrixWorld); u.pv.value.copy(prev); u.ipx.value.set(1 / rt.width, 1 / rt.height); const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), ac = r.autoClear; r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.autoClear = false; r.render(this.s0, cam); r.render(this.s1, cam); r.autoClear = ac; r.setClearColor(c, a); }
}
