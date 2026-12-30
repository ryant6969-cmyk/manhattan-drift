// A camera you fly yourself. Loose, it goes where you push it. Locked on to a car, it travels with that car and keeps it in frame while you swing around it.
import * as THREE from 'three';
const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
export class FreeCam {
  constructor(api) { this.A = api; this.on = false; this.tr = ''; this.follow = true; this.drive = false; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.yaw = 0; this.pit = 0; this.fov = 52; this.fv = 52; this.L = null; this.C = null; this.o = null; this.lx = this.ly = 0; this.jx = this.jy = this.up = 0; this.a = 0; this.d = 7; this.h = 2; this.av = this.dv = this.hv = 0; }
  // what a track button means right now: your own car, a drifter you called, or failing that whoever is spinning nearest
  pick(k, next) {
    const { crew, me } = this.A; if (k !== 'bud') return null; const B = crew.buds.filter(o => o.live), L = B.length ? B : crew.l.filter(o => o.live && !o.cop && Math.hypot(o.x - me.x, o.z - me.z) < 160).sort((p, q) => (Math.hypot(p.x - me.x, p.z - me.z) - (p.mode === 'donut' ? 200 : 0)) - (Math.hypot(q.x - me.x, q.z - me.z) - (q.mode === 'donut' ? 200 : 0))); if (!L.length) return null; const i = L.indexOf(this.o); return i < 0 ? L[0] : next ? L[(i + 1) % L.length] : this.o;
  }
  tgt() {
    const { me, W, crew } = this.A, P = crew.piv && W.mine && crew.t - crew.piv.t < .5 ? crew.piv : null; if (this.tr === 'me') { const y = me.y - (me.s?.h || 0), c = W.mine; return { x: me.x, y, z: me.z, s: me.speed || 0, c: P ? [P.x, P.z] : c ? [c.x, c.z] : null, e: me.s ? .62 : 1.05 }; }
    const o = this.o; if (!o || !o.live) return null; return { x: o.x + (o.ox || 0), y: o.y, z: o.z + (o.oz || 0), s: o.v, c: o.op && P ? [P.x, P.z] : o.mode === 'donut' ? [o.cx, o.cz] : null, e: .62 };
  }
  start(cam) { this.on = true; this.drive = false; const f = new THREE.Vector3(); cam.getWorldDirection(f); this.p = [cam.position.x, cam.position.y, cam.position.z]; this.v = [0, 0, 0]; this.yaw = Math.atan2(f.x, f.z); this.pit = Math.asin(clamp(f.y, -1, 1)); this.fov = this.fv = clamp(cam.fov, 40, 60); this.lx = this.ly = 0; this.track('me'); }
  stop() { this.on = false; this.tr = ''; this.o = null; }
  // returns false when there is nobody to look at
  track(k) {
    if (k === this.tr && k === 'bud') this.o = this.pick('bud', true); else if (k === 'bud') { const o = this.pick('bud', false); if (!o) return false; this.o = o; } this.tr = k; if (!k) { this.L = null; return true; } this.C = null; this.L = null; const T = this.tgt(); if (!T) { this.tr = ''; return false; } this.orbit(T); return true;
  }
  orbit(T) { const b = T.c && this.follow ? T.c : [T.x, T.z], dx = this.p[0] - b[0], dz = this.p[2] - b[1]; let d = Math.hypot(dx, dz); this.a = d > .5 ? Math.atan2(dx, dz) : this.yaw + PI; this.d = clamp(d, T.c ? 8.5 : 4.2, 32); this.h = clamp(this.p[1] - T.y, .5, 26); this.av = this.dv = this.hv = 0; }
  step(dt, cam) {
    const { W, me } = this.A, ez = (v, g, k) => v + (g - v) * (1 - Math.exp(-dt * k)), jm = Math.hypot(this.jx, this.jy), q = this.lx, r = this.ly; this.lx = this.ly = 0; const T = this.tr ? this.tgt() : null; if (this.tr && !T) { this.tr = 'me'; this.o = null; this.A.lost?.(); return this.step(dt, cam); }
    this.fv = ez(this.fv, this.fov, 10); const zoom = this.fv / 52;
    if (!T || !this.follow) { // flying: forward is where you look
      if (!T) { this.yaw = wrap(this.yaw - q * .0046 * zoom); this.pit = clamp(this.pit - r * .0040 * zoom, -1.45, 1.35); } const sp = 5 + 19 * Math.pow(clamp((jm - .45) / .55, 0, 1), 1.6), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = T ? 1 : Math.cos(this.pit), tv = [(sy * cp * this.jy - cy * this.jx) * sp, ((T ? 0 : Math.sin(this.pit) * this.jy) + this.up * .7) * (T ? 7 : sp * .5 + 5), (cy * cp * this.jy + sy * this.jx) * sp]; for (let i = 0; i < 3; i++) this.v[i] = ez(this.v[i], tv[i], 6);
      const x0 = this.p[0], z0 = this.p[2], x = x0 + this.v[0] * dt, z = z0 + this.v[2] * dt, low = this.p[1] - W.ground(x, z, 4).h < 45, wall = (a, b) => low && W.inside(a, b) && !W.inside(x0, z0); if (!wall(x, z)) { this.p[0] = x; this.p[2] = z; } else if (!wall(x, z0)) this.p[0] = x; else if (!wall(x0, z)) this.p[2] = z; this.p[1] += this.v[1] * dt;
      if (T && (q || r)) { this.p[1] = this.p[1] + r * .03; } if (T) { this.yaw = Math.atan2(T.x - this.p[0], T.z - this.p[2]); }
    } else { // travelling with a car: hold a place around it. When it is spinning, hold a place around the circle instead, so the picture stays calm
      this.av = ez(this.av, -this.jx * 1.7, 7); this.dv = ez(this.dv, -this.jy * (3 + this.d * .8), 7); this.hv = ez(this.hv, this.up * (2.2 + this.h * .5), 7); this.a = wrap(this.a + this.av * dt - q * .0052); this.d = clamp(this.d + this.dv * dt, 2.6, 60); this.h = clamp(this.h + this.hv * dt + r * .012 * (1 + this.d * .06), .28, 45);
      const b = T.c || [T.x, T.z], C = this.C; if (!C) this.C = [b[0], T.y, b[1]]; else { if (Math.hypot(b[0] - C[0], b[1] - C[2]) > 60) { C[0] = b[0]; C[2] = b[1]; } const k = T.c ? 2.2 : 3 + clamp(T.s, 0, 30) * .5; if (T.c) { C[0] = ez(C[0], b[0], k); C[2] = ez(C[2], b[1], k); } else { const u = this.bv ??= [0, 0], ox = (b[0] - (this.lb?.[0] ?? b[0])) / Math.max(dt, .001), oz = (b[1] - (this.lb?.[1] ?? b[1])) / Math.max(dt, .001); if (Math.hypot(ox, oz) < 90) { u[0] = ez(u[0], ox, 6); u[1] = ez(u[1], oz, 6); } C[0] += u[0] * dt; C[2] += u[1] * dt; C[0] = ez(C[0], b[0], k); C[2] = ez(C[2], b[1], k); } C[1] = ez(C[1], T.y, 6); } this.lb = [b[0], b[1]];
      let d = this.d; const sx = Math.sin(this.a), sz = Math.cos(this.a), low = this.h < 40; if (low) for (let s = 1.5; s <= this.d + .8; s += .7) if (W.inside(this.C[0] + sx * s, this.C[2] + sz * s)) { d = Math.max(1.6, s - 1.3); break; } this.dd = this.dd === undefined || d < this.dd ? d : ez(this.dd, d, 3); d = Math.min(this.d, this.dd); this.p = [this.C[0] + sx * d, this.C[1] + this.h, this.C[2] + sz * d];
    }
    // stay on the map, off the ground and near enough that the city is there
    const g = W.ground(this.p[0], this.p[2], 4).h + .28; if (this.p[1] < g) this.p[1] = g; { const dx = this.p[0] - me.x, dz = this.p[2] - me.z, l = Math.hypot(dx, dz); if (l > 170) { this.p[0] = me.x + dx / l * 170; this.p[2] = me.z + dz / l * 170; } } this.p[1] = Math.min(this.p[1], g + 110);
    cam.position.set(...this.p); if (T) { const t = [T.x, T.y + T.e, T.z], L = this.L ??= { p: t.slice(), v: [0, 0, 0] }; if (Math.hypot(t[0] - L.p[0], t[2] - L.p[2]) > 40) { L.p = t.slice(); L.v = [0, 0, 0]; } const n = Math.max(1, Math.ceil(dt / .008)), e = dt / n; for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) { L.v[i] += (340 * (t[i] - L.p[i]) - 34 * L.v[i]) * e; L.p[i] += L.v[i] * e; } cam.lookAt(...L.p); this.yaw = Math.atan2(L.p[0] - this.p[0], L.p[2] - this.p[2]); this.pit = Math.atan2(L.p[1] - this.p[1], Math.hypot(L.p[0] - this.p[0], L.p[2] - this.p[2])); }
    else cam.rotation.set(this.pit, this.yaw + PI, 0, 'YXZ');
    if (cam.near !== .12 || Math.abs(cam.fov - this.fv) > .02) { cam.near = .12; cam.fov = this.fv * (cam.aspect < 1 ? 1.25 : 1); cam.updateProjectionMatrix(); }
  }
}
// the pad, the up and down buttons, and one or two fingers on the picture
export function bindFree(F, root, canvas, act) {
  const b = root.querySelector('#fStick'), k = b.firstElementChild, R = 50; let id = null; const mv = e => { const r = b.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, l = Math.hypot(x, y), m = Math.min(1, l / R), q = l > R ? R / l : 1; F.jx = l ? x / l * m : 0; F.jy = l ? -y / l * m : 0; k.style.transform = `translate(${x * q}px,${y * q}px)`; }, end = e => { if (e.pointerId !== id) return; id = null; F.jx = F.jy = 0; k.style.transform = ''; b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; b.setPointerCapture?.(id); b.classList.add('on'); mv(e); }); b.addEventListener('pointermove', e => { if (e.pointerId === id) { e.preventDefault(); mv(e); } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, end);
  for (const [i, v] of [['#fUp', 1], ['#fDn', -1]]) { const e = root.querySelector(i), s = o => x => { x.preventDefault(); F.up = o; e.classList.toggle('on', !!o); if (o) e.setPointerCapture?.(x.pointerId); }; e.addEventListener('pointerdown', s(v)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, s(0)); }
  const P = new Map(); let pd = 0; canvas.addEventListener('pointerdown', e => { if (F.on) { P.set(e.pointerId, [e.clientX, e.clientY]); pd = 0; } }); addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p || !F.on) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (P.size === 1) { F.lx += dx; F.ly += dy; } else { const [u, v] = [...P.values()], d = Math.hypot(u[0] - v[0], u[1] - v[1]); if (pd) F.fov = clamp(F.fov * pd / Math.max(d, 20), 14, 80); pd = d; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { P.delete(e.pointerId); pd = 0; });
  canvas.addEventListener('wheel', e => { if (!F.on) return; e.preventDefault(); F.fov = clamp(F.fov * (1 + e.deltaY * .0011), 14, 80); }, { passive: false });
  root.addEventListener('contextmenu', e => e.preventDefault()); root.addEventListener('click', e => { const t = e.target.closest('[data-f]'); if (t) { t.blur(); act(t.dataset.f); } });
}
