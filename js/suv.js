// The SUV you call over. It never improvises: every move is a drawn path of straight lines and real turning circles from where it stands to its spot next to you,
// checked against curbs, parked cars and you before it sets off, and followed at a speed a driver would pick.
import { hit, around } from './road.js';
import { route, pathLen } from './nav.js';
const PI = Math.PI, TAU = 2 * PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; }, mod = a => { a %= TAU; return a < 0 ? a + TAU : a; };
// the shortest ways from one pose to another for something that can only drive forwards and turn so tightly
function dubins(x0, z0, h0, x1, z1, h1, R) {
  const dx = z1 - z0, dy = x1 - x0, D = Math.hypot(dx, dy) / R, th = Math.atan2(dy, dx), a = mod(h0 - th), b = mod(h1 - th), sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b), out = [];
  const add = (w, t, p, q) => { if (t === t && p === p && q === q) out.push({ w, s: [t, p, q], L: (t + p + q) * R, R }); };
  { const p2 = 2 + D * D - 2 * cab + 2 * D * (sa - sb); if (p2 >= 0) { const t = Math.atan2(cb - ca, D + sa - sb); add('LSL', mod(-a + t), Math.sqrt(p2), mod(b - t)); } }
  { const p2 = 2 + D * D - 2 * cab + 2 * D * (sb - sa); if (p2 >= 0) { const t = Math.atan2(ca - cb, D - sa + sb); add('RSR', mod(a - t), Math.sqrt(p2), mod(-b + t)); } }
  { const p2 = -2 + D * D + 2 * cab + 2 * D * (sa + sb); if (p2 >= 0) { const p = Math.sqrt(p2), t = Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, p); add('LSR', mod(-a + t), p, mod(-mod(b) + t)); } }
  { const p2 = D * D - 2 + 2 * cab - 2 * D * (sa + sb); if (p2 >= 0) { const p = Math.sqrt(p2), t = Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, p); add('RSL', mod(a - t), p, mod(b - t)); } }
  return out.sort((p, q) => p.L - q.L);
}
const DS = .4;
function trace(x, z, h, d, rev, P) { // [length, curvature] pieces into points; rev: driven backwards
  for (const [L, k] of d) { const n = Math.max(1, Math.ceil(L / DS)), e = L / n * (rev ? -1 : 1); if (L < .01) continue; for (let i = 0; i < n; i++) { const m = h + k * e / 2; x += Math.sin(m) * e; z += Math.cos(m) * e; h = wrap(h + k * e); P.push([x, z, h, rev ? -1 : 1, k]); } } return [x, z, h];
}
// can the body stand here? 0 yes, otherwise how bad. Parked cars, walls and you never; the curb a little
function bad(W, o, x, z, h, Q, me, pad) {
  const s = Math.sin(h), c = Math.cos(h), b = { x, z, a: h, hw: o.hw, hl: o.hl }; let n = 0; for (const f of [-1, 1]) for (const l of [-1, 1]) { const X = x + s * f * o.hl * .92 + c * l * o.hw * .92, Z = z + c * f * o.hl * .92 - s * l * o.hw * .92, q = W.s(X, Z); if (q < 60 && !W.flush?.(X, Z)) return 99; if (q < 112 && !W.flush?.(X, Z)) n += .25; } if (me && hit(b, me, pad) > 0) return 99; for (const q of Q) if (hit(b, q, .02) > 0) return 99; return n;
}
const solidNear = (W, o, x, z, crew) => { const Q = []; for (const q of o.obs || []) if (q.t !== undefined && !q.kill && (q.v || 0) < .5 && Math.hypot(q.x - x, q.z - z) < 40) Q.push(q); for (const t of W.near(x, z, 34)) for (const q of t.cars || []) if (!q.gone && Math.hypot(q.x - x, q.z - z) < 30) Q.push(q); for (const q of crew.buds) if (q !== o && q.live && q.pk > .3) Q.push(q); return Q; };
export function planTo(crew, o, me, G, back) { // G: goal pose {x, z, h}, back: metres of straight driven backwards into it (tail to tail), else it rolls in forwards
  const W = crew.W, mb = crew.meB, Q = solidNear(W, o, G.x, G.z, crew), s1 = Math.sin(G.h), c1 = Math.cos(G.h); let best = null, bc = 1e9; if (bad(W, o, G.x, G.z, G.h, Q, mb, .04) > .8) return null;
  for (const lead of back ? [3.6, 2.4, 5.2] : [5, 3, 7.5, 1.6]) for (const R of [6.2, 5.2]) for (const rv of [0, 3, 6, 9]) {
    if (best && rv * 2.2 + 3 > bc) continue; const sg = back ? 1 : -1, px = G.x + s1 * lead * sg, pz = G.z + c1 * lead * sg, s0 = Math.sin(o.h), c0 = Math.cos(o.h), x0 = o.x - s0 * rv, z0 = o.z - c0 * rv;
    for (const D of dubins(x0, z0, o.h, px, pz, G.h, R)) { const cost = D.L + rv * 2.2 + (D.s[0] + (D.w[1] === 'S' ? 0 : D.s[1]) + D.s[2]) * 1.6 + (R < 6 ? 1 : 0); if (cost >= bc || D.L > 80) continue; const P = []; if (rv) trace(o.x, o.z, o.h, [[rv, 0]], true, P); const k = i => D.w[i] === 'L' ? 1 / R : D.w[i] === 'R' ? -1 / R : 0, E = trace(x0, z0, o.h, [0, 1, 2].map(i => [D.s[i] * R, k(i)]), false, P); trace(px, pz, G.h, [[lead, 0]], !!back, P);
      let n = 0, ok = true; for (let i = 1; i < P.length; i += 2) { const p = P[i], q = bad(W, o, p[0], p[1], p[2], Q, mb, i > P.length - 4 ? .04 : .0); if (q > 90) { ok = false; break; } n += q; } if (!ok || cost + n * 2 >= bc) continue; bc = cost + n * 2; best = P; } }
  return best;
}
// everything standing in the way: the ones out of sight go, the ones you can see pull away
function shoo(crew, o, q, t) { if (q.t === 4 && !q.cr) { if (!crew.vis(q)) q.kill = 1; else { q.hey = 3; q.yv = 1; if (t > 3.5) q.st = 99; } } else if (q.cr && !q.mt && !q.cop && !q.tg && !crew.vis(q)) { const T = q.train; if (T) for (const w of [...T.f, T.lead]) crew.gone(w); else crew.gone(q); } }
export function follow(crew, o, dt, vmax) { // drive the path; true when it is done
  const T = o.plan, P = T.P, n = P.length - 1; if (T.i >= n) return true; const W = crew.W, rev = P[Math.min(n, (T.i | 0) + 1)][3]; let left = 0, k = T.i; { let i = Math.ceil(T.i + 1e-6); left = (i - T.i) * DS; while (i < n && P[i + 1][3] === rev) { left += DS; i++; } k = i; }
  const cv = Math.abs(P[Math.min(n, Math.round(T.i + 3))][4]), want = Math.min(vmax, cv > .05 ? 4.4 : 9, Math.sqrt(2 * 2.0 * Math.max(.02, left)) + .12) * (rev < 0 ? .42 : 1); let v = want, block = null;
  { const L = around(W, null, o.x, o.z, 14, o), far = Math.min(n, T.i + (1.6 + T.v * T.v * .14 + T.v * .45) / DS); for (let i = T.i + 1; i <= far && !block; i += 1.5) { const p = P[Math.min(n, Math.round(i))], b = { x: p[0], z: p[1], a: p[2], hw: o.hw, hl: o.hl }; for (const q of L) { if (q.suv && q.pk > .3) continue; const d = hit(b, q, .0); if (d > 0 && d > hit(o, q, .0) + .01) { block = q; break; } } } }
  if (block) { v = 0; T.w += dt; if (T.w > .5) shoo(crew, o, block, T.w); if (T.w > 2.5 && (block.v || 0) < .5) { T.obs = block; return null; } if (T.w > 6) return null; } else T.w = Math.max(0, T.w - dt * .5);
  T.v += clamp(v - T.v, -(block ? 7 : 3.2) * dt, 2.4 * dt); T.i = Math.min(n, T.i + T.v * dt / DS); const i = T.i | 0, f = T.i - i, a = P[i], b = P[Math.min(n, i + 1)]; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.h = o.a = wrap(a[2] + wrap(b[2] - a[2]) * f); o.b = 0; o.bv = 0; o.rvl = rev < 0 ? 1 : 0; o.v = T.v * rev < 0 ? T.v : T.v; o.bk = T.v > want + .3 || block ? 1 : 0; o.yr = b[4] * T.v; const sw = clamp(Math.atan(b[4] * 3.1), -.6, .6); o.sw += (sw - o.sw) * Math.min(1, dt * 7); o.spin = 1; return T.i >= n - .01;
}
// steer at a point ahead the way a person does, without weaving
function pursue(o, tx, tz, vt, dt) { const dx = tx - o.x, dz = tz - o.z, L = Math.max(3.5, Math.hypot(dx, dz)), er = wrap(Math.atan2(dx, dz) - o.h), k = clamp(2 * Math.sin(clamp(er, -1.5, 1.5)) / L, -.2, .2); o.v += clamp(vt * (Math.abs(er) > .8 ? .5 : 1) - o.v, -7 * dt, 4.6 * dt); if (o.v < 0) o.v = 0; o.yr = (o.yr || 0) + (k * o.v - (o.yr || 0)) * Math.min(1, dt * 6); o.h = wrap(o.h + o.yr * dt); o.a = o.h; o.x += Math.sin(o.h) * o.v * dt; o.z += Math.cos(o.h) * o.v * dt; o.b = 0; o.bv = 0; o.sw += (clamp(Math.atan2(o.yr * 3.1, Math.max(1, o.v)), -.6, .6) - o.sw) * Math.min(1, dt * 7); o.spin = 1; o.rvl = 0; }
// you have stopped to wait for him: keep his spot, and the way to it, from filling up with traffic queuing behind you
function room(crew, o, me, dt) { o.wq = (o.wq || 0) + dt; if ((o.clr = (o.clr || 0) - dt) > 0) return; o.clr = .35; const W = crew.W, S = crew.suvSlot(o, me), fx = Math.sin(S[2]), fz = Math.cos(S[2]), deep = o.wq > 2; for (const q of W.dyn) { if (q === o || q.t !== 4 && !q.cr || q.suv && q.mt === 2) continue; const x = q.x - me.x, z = q.z - me.z, f = x * fx + z * fz, l = x * fz - z * fx; if (f > 4 || f < (deep ? -44 : -26) || Math.abs(l - (deep ? 0 : S[3])) > (deep ? 6.5 : 2.6)) continue; if ((q.v || 0) > 6 && Math.abs(l) > 2.6) continue; shoo(crew, o, q, o.wq); } }
export function suvMove(crew, o, dt, me, D, sp) {
  const W = crew.W, stop = () => { o.v = Math.max(0, o.v - 8 * dt); o.bk = 1; if (o.v > 0) { o.x += Math.sin(o.h) * o.v * dt; o.z += Math.cos(o.h) * o.v * dt; } o.yr = 0; o.spin = 1; };
  if (sp > 1.4) { o.pk = 0; o.plan = null; o.here = 0; o.tries = 0; if (o.turned) { o.turned = 0; o.turn = null; } }
  if (sp < 1.4 && !(o.pk > .5) && D < 90) room(crew, o, me, dt); else o.wq = 0;
  if (!o.near && !o.pk && crew.t - (o.since || crew.t) > 20 && (D > 45 || !crew.vis(o))) { o.since = crew.t; crew.gone(o); o.mt = 0; o.ex = 1; crew.line(); crew.ask ??= { cmd: 'bounce', n: crew.buds.length + 1, k: 0, w: 0, suv: true }; return; }
  // ---- on its way: down the street in lane, slowing for whoever is ahead
  if (!o.near) {
    if (D < 34 && crew.see(o.x, o.z, me.x, me.z) || D < 14) { o.near = 1; o.path = null; o.plan = null; return; }
    o.pt = (o.pt || 0) - dt; if (!o.path || Math.hypot(o.tgx - me.x, o.tgz - me.z) > 25 && o.pt < 0) { if (o.pt < 0) { o.pt = 1; const s = Math.sin(me.yaw || 0), c = Math.cos(me.yaw || 0), P = route(W, o.x, o.z, me.x - s * 8, me.z - c * 8, D < 80) || route(W, o.x, o.z, me.x, me.z, true); if (P && pathLen(P) < D * 3 + 200) { o.path = P; o.pi = 0; o.tgx = me.x; o.tgz = me.z; } } }
    const J = crew.nearNode(o.x, o.z, 42); if (J && o.v > 2) J.don = Math.max(J.don || 0, crew.t + 1.4); const P = o.path; if (!P) { stop(); return; }
    while (o.pi < P.length - 1 && (Math.hypot(P[o.pi][0] - o.x, P[o.pi][1] - o.z) < 5 + o.v * .5 || (P[o.pi][0] - o.x) * Math.sin(o.h) + (P[o.pi][1] - o.z) * Math.cos(o.h) < 0 && Math.hypot(P[o.pi][0] - o.x, P[o.pi][1] - o.z) < 14)) o.pi++;
    const t = P[o.pi], j = P[Math.min(P.length - 1, o.pi + 1)], turn = Math.abs(wrap(Math.atan2(j[0] - t[0], j[1] - t[1]) - o.h)); let v = j === t ? 9 : turn > .5 ? 7 : 17, b = null; const s = Math.sin(o.h), c = Math.cos(o.h); for (const q of around(W, crew.meB, o.x, o.z, 24, o)) { const dx = q.x - o.x, dz = q.z - o.z, f = dx * s + dz * c, l = Math.abs(dx * c - dz * s), w = Math.abs(Math.sin(q.a - o.h)) > .7; if (f < 1 || l > o.hw + (w ? q.hl : q.hw) + .25) continue; const g = f - o.hl - (w ? q.hw : q.hl), u = Math.max(0, (q.vx || 0) * s + (q.vz || 0) * c) + Math.sqrt(Math.max(0, g - 1.6) * 5); if (u < v) { v = u; b = q; } }
    if (b && v < 2) { o.hold = (o.hold || 0) + dt; if (o.hold > .6) shoo(crew, o, b, o.hold); } else o.hold = Math.max(0, (o.hold || 0) - dt); if (o.hold > (D > 55 ? 3 : 7) && (D > 55 || !crew.vis(o))) { o.hold = 0; crew.gone(o); o.mt = 0; o.ex = 1; crew.line(); crew.ask ??= { cmd: 'bounce', n: crew.buds.length + 1, k: 0, w: 0, suv: true }; return; } if (o.hold > 5 && b && D < 60) { o.hold = 0; o.obs = [b]; o.near = 1; o.path = null; o.plan = null; return; } o.bk = v < o.v - .6 ? 1 : 0; pursue(o, t[0], t[1], v, dt); return;
  }
  if (D > 75) { o.near = 0; o.path = null; return; }
  // ---- you are rolling: behind you in your own tracks
  if (sp > 1.4) { const Q = crew.Q || [], gap = (crew.meB.hl + o.hl + 2.2 + sp * .42) * 1 + (o.gi || 0) * (o.hl * 2 + 2.5); if (Q.length < 3) { pursue(o, me.x, me.z, clamp((D - gap) * .8, 0, 8), dt); return; } const L = Q[Q.length - 1], td = L.d + Math.hypot(me.x - L.x, me.z - L.z) - gap, at = d => { let i = Q.length - 1; while (i > 0 && Q[i].d > d) i--; const a = Q[i], b = Q[Math.min(i + 1, Q.length - 1)], t = b.d > a.d ? clamp((d - a.d) / (b.d - a.d), 0, 1) : 0; return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.h]; }; const p = at(td), ff = (p[0] - o.x) * Math.sin(p[2]) + (p[1] - o.z) * Math.cos(p[2]), q = at(td - ff + clamp(3 + o.v * .55, 4, 13)); let v = clamp(sp + ff * .75, 0, 34); if (ff < -1 && D < gap) v = Math.min(v, Math.max(0, sp - 2)); pursue(o, q[0], q[1], v, dt); return; }
  // ---- you have stopped
  if (o.turn) return;
  const S = crew.suvSlot(o, me), [tx, tz, th] = S, E = Math.hypot(tx - o.x, tz - o.z), dh = wrap(th + (o.turned ? PI : 0) - o.h);
  if (o.pk > 0 && !o.plan) { o.v = 0; o.bk = 1; o.yr = 0; o.sw *= 1 - Math.min(1, dt * 4); if (o.here) { if (D > 20 || (o.here += dt) > 16 && D > 9) { o.here = 0; o.pk = 0; } else { o.pk = Math.min(1, o.pk + dt * 1.5); return; } } else if (E > 1.8 || Math.abs(dh) > .5) o.pk = 0; else { /* parked is parked: it does not creep after every twitch of yours */ o.pk = Math.min(1, o.pk + dt * 1.5); return; } }
  if (o.turned) o.turned = 0; const g = o.goal, moved = !g || Math.hypot(g.x - tx, g.z - tz) > .8 || Math.abs(wrap(g.h - th)) > .2;
  // a second or third one waits its turn behind
  const first = crew.buds.find(w => w !== o && w.live && w.suv && (w.gi || 0) < (o.gi || 0) && !(w.pk > .4) && Math.hypot(w.x - me.x, w.z - me.z) < 40); if (first && !o.plan) { stop(); return; }
  if (!o.plan || moved && T0(o, dt)) { if (o.v > 1.2 && !o.plan) { const s = Math.sin(o.h), c = Math.cos(o.h); if (!(D < 9 || W.s(o.x + s * 5, o.z + c * 5) < 120)) { pursue(o, o.x + s * 8, o.z + c * 8, 1, dt); return; } stop(); if (o.v > .8) return; }
    if ((o.rp = (o.rp || 0) - dt) > 0) { stop(); return; } o.rp = .5; const P = planTo(crew, o, me, { x: tx, z: tz, h: th }); if (P) { o.plan = { P, i: 0, v: Math.max(.3, Math.min(o.v, 4)), w: 0 }; o.goal = { x: tx, z: tz, h: th }; o.tries = 0; } else { o.plan = null; o.tries = (o.tries || 0) + 1; const bd = o.slt; if (o.tries === 3 && bd !== 'B') o.bdS = { q: bd, t: crew.t + 40 }; if (o.tries > 3) { // no clean way in: straight to the spot if nobody is looking, otherwise it stops where it is and joins in from there
        if (!crew.vis(o)) { for (const d of [0, 6, 10, 15]) { const x = tx - Math.sin(th) * d, z = tz - Math.cos(th) * d; if (bad(W, o, x, z, th, solidNear(W, o, x, z, crew), crew.meB, .04) > 1 || crew.vis({ x, z }) || W.dyn.some(q => q !== o && Math.hypot(q.x - x, q.z - z) < 5.4)) continue; o.x = x; o.z = z; o.h = o.a = th; o.v = d ? 2 : 0; o.tries = 0; o.rp = 0; if (!d) { o.pk = .1; o.plan = null; o.goal = { x: tx, z: tz, h: th }; } return; } } if (o.tries > 7 && D < 17 && W.s(o.x, o.z) > 120) { o.here = .01; o.pk = .1; o.tries = 0; } } stop(); return; } }
  const r = follow(crew, o, dt, 7); if (r === null) { if (o.plan.obs) { o.obs = [o.plan.obs, ...(o.obs || [])].slice(0, 5); } o.plan = null; o.rp = 0; o.blk = (o.blk || 0) + 1; if (o.blk > 1 && D < 19 && W.s(o.x, o.z) > 120) { o.here = .01; o.pk = .1; o.blk = 0; o.obs = null; } return; } if (r) { o.blk = 0; o.obs = null; o.plan = null; o.v = 0; o.rvl = 0; o.pk = .1; }
}
const T0 = (o, dt) => (o.mvT = (o.mvT || 0) + dt) > 1.6 && (o.mvT = 0, true);
