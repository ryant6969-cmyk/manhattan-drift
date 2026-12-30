// What people say. Small talk on the corner, half a phone call going past, and what they shout when you give them something to shout about.
const H = Math.hypot, rn = (a, b) => a + Math.random() * (b - a), pickR = l => l[Math.random() * l.length | 0];
const CH = [4, 4, 3, 4, 3, 4, 3, 3, 3, 3, 3, 4], N = { p: 7, m: 7, q: 3, b: 9, o: 6, r: 6, x: 6, w: 5, k: 4 };
export class Chat {
  constructor(W, A) { this.W = W; this.A = A; this.t = 0; this.c = null; this.cd = 3; this.solo = 5; this.sh = 0; this.rv = 0; this.wv = 4; this.used = []; }
  get P() { return this.W.people; }
  free(o) { return !o.uni && !o.job && !o.cel && !o.cross && !o.flee && !o.dog && o.kd === undefined && !(o.re > 0) && o.up === undefined; }
  near(r, f) { const C = this.A.cam(), L = []; for (const o of this.P.l) { const d = H(o.x - C.x, o.z - C.z); if (d < r && d > 1.6 && f(o, d)) L.push(o); } return L; }
  pick(p) { let k; for (let i = 0; i < 6; i++) { k = p + (Math.random() * N[p] | 0); if (!this.used.includes(k)) break; } this.used.push(k); if (this.used.length > 14) this.used.shift(); return k; }
  step(dt, S) { // S: { sp, show, hop, rev, foot, known }
    this.t += dt; if (!this.P || this.W.st) return; this.talk(dt, S); if ((this.sh -= dt) < 0) {
      let k = null, L = null; if (S.hop && this.A.crowd().length > 3) { L = this.A.crowd().filter(o => !o.to); k = 'b'; } else if (S.show) { L = this.near(30, o => o.fw > 0); k = 'o'; } if (L?.length) { const o = pickR(L); this.A.say(o, this.pick(k), 2.2, 34); this.sh = rn(1.8, 4.2); } else this.sh = .5; }
    // stand still and rev it: heads turn, some love it, some don't
    if (S.rev && !S.show && !S.hop) { if ((this.rv -= dt) < 0) { this.rv = rn(1.6, 3.2); const L = this.near(22, o => this.free(o) && !(o.fw > 0)); for (const o of L) if (Math.random() < .55) { o.re = rn(1.4, 3); o.how = o.taste < .6 ? 0 : 1; } if (L.length) { const o = pickR(L); this.A.say(o, o.taste > .85 ? pickR(['r2', 'r3']) : pickR(['r0', 'r1', 'r4', 'r5']), 2.4, 30); } } } else this.rv = Math.min(this.rv, .25);
    // rolling by slowly: somebody waves, or knows the car
    if (!S.foot && S.sp < 9 && !S.show && !S.hop && (this.wv -= dt) < 0) { this.wv = rn(7, 16); const L = this.near(15, o => this.free(o) && !(o.fw > 0) && !o.to); if (L.length) { const o = pickR(L), k = S.known && Math.random() < .55 ? 'k' : 'w'; o.re = 2.2; o.how = 3; this.A.say(o, this.pick(k), 2.4, 26); if (k === 'k') this.A.spotted?.(o); } } }
  talk(dt, S) {
    const c = this.c; if (c) { const me = this.A.me(); if (c.l.some(o => !this.P.l.includes(o) || o.kd !== undefined || o.re > 0 || o.fw > 0 || o.cross || o.gat || o.cel) || H(c.l[0].x - me.x, c.l[0].z - me.z) > 24) { for (const o of c.l) o.cht = 0; this.c = null; this.cd = rn(2, 5); return; } if ((c.t -= dt) > 0) return; if (c.i >= CH[c.n]) { for (const o of c.l) o.cht = 0; this.c = null; this.cd = rn(4, 10); return; } const o = c.l[c.i % 2], q = c.l[1 - c.i % 2]; o.cl = o.f ? 18 : 8; q.cl = q.f ? 16 : 5; const d = this.A.say(o, `ch${c.n}_${c.i++}`, 0, 15); c.t = (d || 1.8) + rn(.25, .7); return; }
    if (S.sp > 7) return; if ((this.cd -= dt) < 0) { this.cd = 1.5; const L = this.near(13, o => this.free(o) && o.st && !o.to && !(o.fw > 0) && !o.hang && !o.fix); for (const a of L) { const b = L.find(q => q !== a && H(q.x - a.x, q.z - a.z) < 1.7); if (!b) continue; let n; do n = Math.random() * CH.length | 0; while (n === this.ln); this.ln = n; a.cht = b.cht = 1; this.c = { l: [a, b], n, i: 0, t: .1 }; break; } }
    if ((this.solo -= dt) < 0) { this.solo = rn(4, 9); const L = this.near(11, o => this.free(o) && !(o.fw > 0) && !o.cht); if (L.length) { const o = pickR(L); this.A.say(o, this.pick(o.st ? Math.random() < .7 ? 'p' : 'q' : Math.random() < .5 ? 'p' : 'm'), 0, 12); } } }
}
