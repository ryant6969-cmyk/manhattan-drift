// What was worth keeping. Watches the driving, decides when something good starts and ends, cuts the clip out of the rolling recording, and keeps score of who you are to this city.
import { Rec, Store } from './rec.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rn = (a, b) => a + Math.random() * (b - a);
export const KIND = { drift: 'Drift', donut: 'Donuts', burn: 'Burnout', close: 'Close call', crash: 'Crash', bounce: 'Bouncing', meet: 'Car meet', escape: 'Lost the cops', roll: 'Rolling shot', clip: 'Clip', exotic: 'Rare car' };
// respect needed for each step, and what the street calls you there
export const RANKS = [[0, 'New in town'], [120, 'Corner kid'], [350, 'Local'], [800, 'Regular'], [1600, 'Known face'], [3000, 'Street name'], [5500, 'City favorite'], [9000, 'Borough legend'], [15000, 'King of Manhattan']];
export class Rep {
  constructor(d) { this.p = d?.p || 0; this.h = 0; this.day = d?.day || {}; }
  get rank() { let i = 0; while (i < RANKS.length - 1 && this.p >= RANKS[i + 1][0]) i++; return i; }
  get k() { return this.rank / (RANKS.length - 1); }
  get next() { const i = this.rank; return i >= RANKS.length - 1 ? 1 : (this.p - RANKS[i][0]) / (RANKS[i + 1][0] - RANKS[i][0]); }
  add(n, why) { if (!n) return 0; const r = this.rank; this.p = Math.max(0, this.p + n); if (why) this.day[why] = (this.day[why] || 0) + 1; return this.rank - r; }
  trouble(v) { this.h = clamp(this.h + v, 0, 1); }
  step(dt) { this.h = Math.max(0, this.h - dt / 150); }
  json() { return { p: Math.round(this.p), day: this.day }; }
}
export class Reel {
  constructor(A) { // A: canvas, snd, small, soft, S, street, car, place, toast, saved(clip), rep(points, why)
    this.A = A; this.rec = new Rec(A); this.store = new Store(); this.clips = []; this.ev = null; this.cd = 0; this.t = 0; this.busy = 0; this.pend = null; try { this.clips = JSON.parse(localStorage.getItem('mhd-clips') || '[]'); } catch { } }
  save() { try { localStorage.setItem('mhd-clips', JSON.stringify(this.clips)); } catch { } }
  get on() { return this.A.S.rec !== false && !this.hold; }
  begin(k, s) { this.ev = { k, t0: this.rec.now(), t: 0, idle: 0, a: 0, v: 0, n: 0, pts: 0, st: s.street, car: s.car, foot: s.foot }; this.rec.mark = this.ev.t0; }
  // s: what is going on this frame
  step(dt, s) {
    this.t += dt; this.cd -= dt; if (this.on && !this.rec.on && !this.rec.busy && !['no', 'slow'].includes(this.rec.st) && this.t > 2.5) this.rec.start(); else if (!this.on && this.rec.on) this.rec.stop();
    if (this.pend) { const p = this.pend; if (this.rec.now() >= p.at) { this.pend = null; this.cut(p.a, p.b, p.k, p.q, p); } }
    const now = s.donut ? 'donut' : s.hop ? 'bounce' : s.burn ? 'burn' : s.drift ? 'drift' : null, E = this.ev;
    if (s.crash > 3.2) { this.flash('crash', clamp(s.crash / 9, .25, 1), 5, 2.6, s); } else if (s.close) this.flash('close', clamp(s.sp / 38, .3, 1), 4, 2, s); else if (s.escape) this.flash('escape', .7, 13, 1, s);
    if (!E) { if (now) this.begin(now, s); return; } E.t += dt; if (now) { E.idle = 0; if (now !== E.k && E.t < 3) E.k = now; if (now === 'donut') E.k = 'donut'; E.a += s.ang * dt; E.v = Math.max(E.v, s.sp); E.n += dt; E.pts = Math.max(E.pts, s.pts || 0); E.crowd = Math.max(E.crowd || 0, s.crowd || 0); } else E.idle += dt;
    if (E.idle > (E.k === 'bounce' ? 1.2 : 1.6) || E.t > 26) { this.ev = null; const need = { donut: 5, bounce: 6, burn: 3.2, drift: 2.6 }[E.k], ang = E.a / Math.max(.1, E.n); let q = E.k === 'drift' ? clamp(E.n / 9, 0, .45) + clamp((ang - 15) / 45, 0, .35) + clamp(E.v / 60, 0, .3) : E.k === 'donut' ? clamp(E.n / 22, .1, .62) + rn(.1, .3) : E.k === 'bounce' ? clamp(E.n / 24, .1, .5) + rn(.1, .3) : clamp(E.n / 12, .1, .5) + rn(0, .2); q = clamp(q + Math.min(.2, (E.crowd || 0) / 200), 0, 1); const b = this.rec.now() - Math.max(0, E.idle - .9) * 1000; if (E.n >= need) { this.A.rep(Math.round((6 + 34 * q) * (E.k === 'drift' ? .8 : 1)), E.k); this.A.moment?.(E.k, q, E); if (this.cd < 0 && q > .34) this.keep(E.k, q, Math.max(E.t0 - 1600, b - 16500), b, E); } if (!this.pend) this.rec.mark = null; } }
  flash(k, q, pre, post, s) { if (this.t < (this['c_' + k] || 0)) return; this['c_' + k] = this.t + (k === 'close' ? 14 : 9); this.A.moment?.(k, q, { st: s.street, car: s.car, foot: s.foot }); if (k === 'escape') this.A.rep(25, k); if (this.cd > 0 && k !== 'escape') return; const n = this.rec.now(); this.keep(k, q, n - pre * 1000, n + post * 1000, { st: s.street, car: s.car, foot: s.foot }); }
  keep(k, q, a, b, E) { if (!this.rec.on || this.pend) return; this.cd = 22; this.pend = { k, q, a, b, at: b + 60, st: E.st, car: E.car, n: E.n, auto: 1 }; this.rec.mark = a; }
  // your own button: the last fifteen seconds
  async grab() { if (!this.rec.on) { this.A.toast(this.rec.st === 'no' ? 'This browser can’t record video, so clips are off' : this.rec.st === 'slow' ? 'Recording was slowing the game down, so it switched itself off' : this.on ? 'The recorder is starting. Try again in a second' : 'Clip recording is off. Turn it on in the phone, under You', 3.6); return null; } const n = this.rec.now(); return this.cut(n - 15000, n, 'clip', .5, { st: this.A.street(), car: this.A.car(), auto: 0 }); }
  async cut(a, b, k, q, E) { if (this.busy) return null; this.busy = 1; try { const th = await this.thumb(), r = await this.rec.clip(a, b); this.rec.mark = null; if (!r) { if (!E.auto) this.A.toast('Nothing recorded yet. Drive for a few seconds first', 2.6); return null; } const id = 'c' + Date.now().toString(36), c = { id, k, q: +q.toFixed(2), st: E.st || '', car: E.car || '', ms: r.ms, kb: Math.round(r.b.size / 1024), t: Date.now(), auto: E.auto ? 1 : 0, w: r.w, h: r.h, time: this.A.S.time }; await this.store.put(id, r.b); if (th) await this.store.put(id + 't', th); this.clips.unshift(c); await this.tidy(); this.save(); this.A.saved(c); return c; } catch (e) { console.warn('clip', e); return null; } finally { this.busy = 0; } }
  thumb() { return new Promise(ok => { try { const c = document.createElement('canvas'), s = this.rec.c; c.width = 320; c.height = Math.round(320 * s.height / s.width); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); c.toBlob(b => ok(b), 'image/jpeg', .72); } catch { ok(null); } }); }
  // automatic clips make room for new ones: the weakest goes first. What you saved or posted stays
  async tidy() { const au = this.clips.filter(c => c.auto && !c.keep), mine = this.clips.filter(c => !c.auto || c.keep); while (au.length > 10) { const w = au.slice(2).reduce((a, c) => c.q < a.q ? c : a, au[au.length - 1]); au.splice(au.indexOf(w), 1); await this.del(w.id, 1); } while (mine.length > 24) { const w = mine.pop(); await this.del(w.id, 1); } }
  async del(id, q) { this.clips = this.clips.filter(c => c.id !== id); await this.store.del(id); await this.store.del(id + 't'); if (!q) this.save(); }
}
