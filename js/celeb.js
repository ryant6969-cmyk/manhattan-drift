// On foot you are the famous one. People photograph you and the car, and every so often somebody walks up and asks for a picture: take it or leave it.
import { zone } from './bldg.js';
const H = Math.hypot, rn = (a, b) => a + Math.random() * (b - a), pickR = l => l[Math.random() * l.length | 0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ASK = [['f1', 'Yo, can I get a picture with you?'], ['f2', 'Can we take a selfie?'], ['f1', 'Yo, can I get a picture with you?']], OPEN = [['f0', 'Oh my god, it’s you!'], ['f3', 'That car is insane!'], ['f7', 'No way. No way! It’s really them!']], THX = [['f4', 'Thank you so much!'], ['f6', 'You’re the best!'], ['f8', 'My friends are never gonna believe this.']], NO = [['f5', 'Aw, come on, man.']];
const HOOD = { mid: 'Midtown', fidi: 'Financial District', soho: 'SoHo', les: 'Lower East Side', vil: 'The Village', chel: 'Chelsea', ues: 'Upper East Side', uws: 'Upper West Side', har: 'Harlem', hts: 'Washington Heights' };
export class Celeb {
  constructor(W, A) { // A: me, car, life, talk(key, o, D), bubble(o, text, secs), hot, flash, ui
    this.W = W; this.A = A; this.st = 'idle'; this.cd = 2.5; this.n = 0; this.t = 0; this.on = false; this.out = 0; this.mates = [];
    const $ = this.el = document.createElement('div'); $.id = 'fan'; $.innerHTML = '<p></p><div><button data-f="y">Take a pic</button><button data-f="n">Ignore</button></div>'; document.body.appendChild($); $.addEventListener('click', e => { const f = e.target.dataset?.f; if (f) this.answer(f === 'y'); });
    const p = this.card = document.createElement('div'); p.id = 'snap'; p.innerHTML = '<canvas width="640" height="400"></canvas><p></p>'; document.body.appendChild(p); const fl = this.fl = document.createElement('div'); fl.id = 'flash'; document.body.appendChild(fl);
    addEventListener('keydown', e => { if (this.st !== 'ask' || e.code !== 'KeyY' && e.code !== 'KeyN') return; e.stopImmediatePropagation(); if (!e.repeat) this.answer(e.code === 'KeyY'); }, true);
  }
  get P() { return this.W.people; }
  twin(q) { const a = this.P.B.av[q.ai]; return a && a.n === this.P.meN; } // nobody asks for a picture wearing your face
  get lock() { return this.st === 'line' || this.st === 'snap'; }
  clear(x, z) { return !this.W.inside(x, z) && this.W.s(x, z) < 110 || !this.W.inside(x, z) && !this.W.dyn.some(o => (o.v || H(o.vx || 0, o.vz || 0)) > 1 && H(o.x - x, o.z - z) < 13); }
  path(o, x, z) { const D = H(x - o.x, z - o.z), n = Math.ceil(D / 1.1), c = this.A.car(); for (let i = 1; i <= n; i++) { const X = o.x + (x - o.x) * i / n, Z = o.z + (z - o.z) * i / n; if (!this.clear(X, Z)) return false; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = X - c.x, dz = Z - c.z; if (Math.abs(dx * k - dz * s) < 1.15 && Math.abs(dx * s + dz * k) < 2.6) return false; } return true; }
  say(o, L) { const [k, t] = pickR(L), me = this.A.me(); this.A.bubble(o, t, 2.8); this.A.talk(k + (o.f ? 'f' : 'm'), o, H(o.x - me.x, o.z - me.z)); }
  take(o) { o.cel = 1; o.st = 1; o.hx = o.x; o.hz = o.z; o.px = o.pz = 0; o.a0 = o.a; o.to = null; o.fw = 0; o.cross = null; o.wait = 0; o.hang = 1; o.flee = 0; o.off0 = undefined; }
  let(o, far = 1) { if (!o || o.xx || !this.P.l.includes(o)) return; o.cel = 2; o.hang = 0; o.re = 0; this.A.life().free(o); if (far) o.wait = 0; }
  walk(o, x, z) { if (o.to?.length) { o.to[0][0] = x; o.to[0][1] = z; } else { o.hx = o.x - o.px; o.hz = o.z - o.pz; o.to = [[x, z]]; } }
  ui(on, q) { this.el.classList.toggle('on', on); if (q) this.el.firstChild.textContent = q; }
  answer(y) {
    if (this.st !== 'ask') return; this.ui(false); const o = this.fan, me = this.A.me(); if (!o || o.kd !== undefined) { this.reset(); return; }
    if (!y) { this.say(o, NO); o.re = 1.6; o.how = o.nerve > .7 ? 6 : 5; this.st = 'no'; this.t = 0; return; }
    // which way to face: your car behind you if it is close, open space in front for the camera
    const c = this.A.car(), D = H(c.x - me.x, c.z - me.z), a0 = D < 9 && D > .5 ? Math.atan2(me.x - c.x, me.z - c.z) : me.yaw; let A = a0; for (const k of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { A = a0 + k; let ok = 1; for (const d of [.8, 1.5, 2.3]) if (this.W.inside(me.x + Math.sin(A) * d, me.z + Math.cos(A) * d)) ok = 0; if (ok) break; }
    this.face = A; const s = Math.sin(A), k = Math.cos(A), sl = ((o.x - me.x) * k - (o.z - me.z) * s) >= 0 ? 1 : -1; this.sl = sl; this.spot = [me.x + k * .66 * sl + s * .04, me.z - s * .66 * sl + k * .04]; this.walk(o, ...this.spot); this.st = 'line'; this.t = 0; this.mates = [];
    for (const q of this.P.l) { if (this.mates.length > 1 || q === o || q.uni || q.job || q.cross || q.kd !== undefined || q.cel || q.fan > .75 || this.twin(q) || H(q.x - me.x, q.z - me.z) > 8) continue; const m = this.mates.length, u = m ? sl * 1.28 : -sl * .74, f = m ? -.30 : -.05, x = me.x + k * u + s * f, z = me.z - s * u + k * f; if (!this.path(q, x, z)) continue; this.take(q); q.sp = [x, z]; this.walk(q, x, z); this.mates.push(q); }
  }
  reset() { this.ui(false); for (const o of [this.fan, ...this.mates]) if (o) this.let(o); this.fan = null; this.mates = []; this.st = 'idle'; this.cd = rn(9, 17); this.t = 0; }
  step(dt, on) {
    if (!on) { if (this.on) { this.on = false; this.reset(); this.cd = 2.5; } return; } if (!this.on) { this.on = true; this.out = 0; this.cd = 2.2; this.A.hot(5); } this.out += dt; this.t += dt; const me = this.A.me(), o = this.fan, P = this.P;
    if (this.st === 'idle') { if ((this.cd -= dt) > 0 || me.speed > 2.6) return; this.cd = .8; let b = null, bd = 1e9; for (const q of P.l) { if (q.uni || q.job || q.cel || q.cross || q.flee || q.kd !== undefined || q.re > 0 || q.to || q.dog) continue; const d = H(q.x - me.x, q.z - me.z); if (d < 2 || d > 24) continue; const w = d + q.taste * 8 + (this.twin(q) ? 60 : 0); if (w < bd && this.path(q, me.x + (q.x - me.x) / d * 1.2, me.z + (q.z - me.z) / d * 1.2)) { bd = w; b = q; } } if (!b) return; this.fan = b; this.take(b); b.hur = 1.75; this.st = 'come'; this.t = 0; this.said = 0; return; }
    if (!o || o.xx || o.kd !== undefined || !P.l.includes(o)) { this.fan = null; this.reset(); return; } const dx = me.x - o.x, dz = me.z - o.z, D = H(dx, dz);
    if (this.st === 'come') { if (D < 11 && !this.said) { this.said = 1; if (Math.random() < .7) this.say(o, OPEN); } if (D < 1.75) { o.to = null; o.a0 = Math.atan2(dx, dz); this.st = 'ask'; this.t = 0; const q = pickR(ASK); this.A.talk(q[0] + (o.f ? 'f' : 'm'), o, D); this.ui(true, '“' + q[1] + '”'); } else if (this.t > 16 || D > 32) this.reset(); else if ((this.pt = (this.pt || 0) - dt) < 0) { this.pt = .3; const x = me.x - dx / D * 1.25, z = me.z - dz / D * 1.25; if (this.path(o, x, z)) this.walk(o, x, z); else if (this.t > 5) this.reset(); } return; }
    if (this.st === 'ask') { o.re = .5; o.how = this.t < 2 ? 3 : 5 - 5; if (this.t > 2) o.re = 0; o.a0 = Math.atan2(dx, dz); if (D > 2.4 && me.speed > .4) { const x = me.x - dx / D * 1.3, z = me.z - dz / D * 1.3; if (this.path(o, x, z)) this.walk(o, x, z); } else if (D < 1.9) o.to = null; if (this.t > 11 || D > 9) this.answer(false); return; }
    if (this.st === 'no') { if (this.t > 1.7) this.reset(); return; }
    if (this.st === 'line') { const d = H(this.spot[0] - o.x, this.spot[1] - o.z); const L = [o, ...this.mates]; for (const q of L) if (!q.to) { q.a0 = this.face; } if (d < .35 && !o.to && this.t > .8 || this.t > 4) { this.st = 'snap'; this.t = 0; this.shot = 0; for (const q of L) { q.to = null; q.a0 = this.face; q.cheer = q === o ? 3 : pickR([3, 4]); } } return; }
    if (this.st === 'snap') { for (const q of [o, ...this.mates]) { q.a0 = this.face; q.pz0 = 1; } if (!this.shot && this.t > 1.35) { this.shot = 1; this.n++; this.A.flash(); this.fl.classList.remove('go'); void this.fl.offsetWidth; this.fl.classList.add('go'); this.A.grab(c => { const x = this.card.firstChild.getContext('2d'), w = c.width, h = c.height, r = 1.6, W = Math.min(w, h * r), Hh = W / r; x.drawImage(c, (w - W) / 2, (h - Hh) / 2, W, Hh, 0, 0, 640, 400); this.card.lastChild.textContent = (HOOD[zone(me.x, me.z)] || 'New York') + ', New York  ·  fan pic ' + this.n; this.card.classList.add('on'); this.ct = 3.6; }); } if (this.t > 2.1) { for (const q of [o, ...this.mates]) q.pz0 = 0; this.say(o, THX); o.re = 1.2; o.how = 4; this.st = 'bye'; this.t = 0; } return; }
    if (this.st === 'bye' && this.t > 1.5) this.reset();
  }
  tick(dt) { if (this.ct > 0 && (this.ct -= dt) <= 0) this.card.classList.remove('on'); }
  // the phone's own view: held out at arm's length, everyone in the frame, the car behind
  cam(c, V) { if (this.st !== 'snap' && !(this.st === 'line' && this.t > .9)) return false; const me = this.A.me(), s = Math.sin(this.face), k = Math.cos(this.face), n = this.mates.length, d = 1.75 + n * .28, u = this.sl * (n > 1 ? .28 : n ? 0 : .30), y = me.y; c.position.set(me.x + s * d + k * u, y + 1.62, me.z + k * d - s * u); c.lookAt(me.x + k * u, y + 1.47, me.z - s * u); return true; }
  pose(B, V) { // your free arm goes up while the picture is taken
    if (this.st !== 'snap') return; const me = this.A.me(), s = Math.sin(this.face), k = Math.cos(this.face), u = -this.sl * .34, up = Math.min(1, this.t * 3), side = this.sl > 0 ? 'R' : 'L'; V[0].set(me.x + k * u + s * .24, me.y + 1.02 + .50 * up, me.z - s * u + k * .24); V[1].set(me.x + k * u * 2.6, me.y + .7, me.z - s * u * 2.6); B.reach(side + '_UpperArm', side + '_Forearm', side + '_Hand', V[0], V[1]); }
}
