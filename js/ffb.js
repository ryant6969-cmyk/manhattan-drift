// The motor in the wheel. The game works out how hard the front tyres twist the steering, and this hands it to a Logitech wheel's own motor over USB.
// Two families: the older report used by G25, G27, DFGT, G29 and the PlayStation G923, and the newer one in the G920 and the Xbox G923.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, VID = 0x046d, OLD = [0xc24f, 0xc266, 0xc299, 0xc29a, 0xc29b, 0xc298, 0xc294], NEW = [0xc262, 0xc26d, 0xc26e], PS = 0xc267, wait = ms => new Promise(r => setTimeout(r, ms));
export const can = () => { try { if (!navigator.hid) return false; const p = document.permissionsPolicy || document.featurePolicy; return p?.allowsFeature ? p.allowsFeature('hid') : true; } catch { return false; } };
export class Motor {
  constructor() { this.d = null; this.k = ''; this.f = 0; this.last = 9; this.sign = 1; this.busy = false; this.n = 0; this.err = ''; }
  get on() { return !!this.d?.opened; }
  // ask: the browser shows its own list and you pick the wheel. Without asking it only takes one you allowed before
  async connect(ask, range) {
    this.err = ''; if (!can()) { this.err = 'no'; return false; } try {
      let L = await navigator.hid.getDevices(); L = L.filter(d => d.vendorId === VID && [...OLD, ...NEW, PS].includes(d.productId)); if (!L.length && ask) L = await navigator.hid.requestDevice({ filters: [...OLD, ...NEW, PS].map(productId => ({ vendorId: VID, productId })) }); if (!L.length) { this.err = ask ? 'none' : ''; return false; }
      const out = (d, id) => { const w = c => c.outputReports?.some(r => r.reportId === id) || c.children?.some(w); return d.collections.some(w); }, fresh = L.find(d => NEW.includes(d.productId) && out(d, 0x11)), old = L.find(d => OLD.includes(d.productId) && out(d, 0)); const d = fresh || old || L[0]; if (!d.opened) await d.open(); if (d.productId === PS) { await d.sendReport(0x30, new Uint8Array([0xf8, 0x09, 0x07, 0x01, 0x01, 0, 0])); this.err = 'again'; return false; } /* a PlayStation G923 starts up as a console wheel: tell it that this is a computer, and it comes back as another device */ this.d = d; this.k = NEW.includes(d.productId) ? 'pp' : 'lg'; this.name = d.productName;
      if (this.k === 'pp') { if (!await this.hello()) { this.err = 'talk'; await this.close(); return false; } } else { await this.raw([0xf3, 0, 0, 0, 0, 0, 0]); await this.raw([0xf5, 0, 0, 0, 0, 0, 0]); }
      await this.range(range || 900); navigator.hid.addEventListener('disconnect', e => { if (e.device === this.d) { this.d = null; } }); return true; } catch (e) { this.err = e?.name === 'NotAllowedError' ? 'busy' : 'fail'; console.warn('wheel motor', e); return false; } }
  raw(b) { return this.d.sendReport(0, new Uint8Array(b)); }
  // the newer wheels: ask where the force feature lives, clear it, open it up, and load one steady push that is then changed all the time
  pp(ix, fn, p = [], back) { const b = new Uint8Array(19); b[0] = 0xff; b[1] = ix; b[2] = fn << 4 | 1; b.set(p, 3); const d = this.d; if (!back) return d.sendReport(0x11, b); return new Promise(ok => { const t = setTimeout(() => { d.removeEventListener('inputreport', h); ok(null); }, 700), h = e => { const v = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength); if (e.reportId !== 0x11 && e.reportId !== 0x12 || v[1] !== ix || v[2] !== b[2]) return; clearTimeout(t); d.removeEventListener('inputreport', h); ok(v.slice(3)); }; d.addEventListener('inputreport', h); d.sendReport(0x11, b).catch(() => { clearTimeout(t); d.removeEventListener('inputreport', h); ok(null); }); }); }
  async hello() { const r = await this.pp(0, 0, [0x81, 0x23], 1); if (!r || !r[0]) return false; this.ix = r[0]; await this.pp(this.ix, 1, [], 1); await this.pp(this.ix, 8, [0xff, 0xff, 0, 0], 1); const e = await this.pp(this.ix, 2, [0, 0x80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1); this.slot = e?.[0] || 1; await this.pp(this.ix, 3, [this.slot, 2], 1); return true; }
  async range(deg) { if (!this.on) return; deg = clamp(Math.round(deg), 40, 900); this.rg = deg; try { if (this.k === 'pp') { deg = Math.max(180, deg); await this.pp(this.ix, 6, [deg >> 8, deg & 255], 1); } else await this.raw([0xf8, 0x81, deg & 255, deg >> 8, 0, 0, 0]); } catch { } }
  // f from -1 to 1, positive pushes the way that this.sign says. Only sent when it changed and the last one has gone out
  push(f) { if (!this.on) return; f = clamp(f, -1, 1); this.f = f; if (this.busy || Math.abs(f - this.last) < .004 && (f !== 0 || this.last === 0)) return; this.last = f; this.busy = true; const v = f * this.sign; let p; if (this.k === 'pp') { const l = Math.round(v * 32767) & 65535; p = this.pp(this.ix, 2, [this.slot, 0x80, 0, 0, 0, 0, l >> 8, l & 255, 0, 0, 0, 0, 0, 0]); } else { const x = clamp(Math.round(128 - v * 127), 0, 255); p = x === 128 ? this.raw([0x13, 0, 0, 0, 0, 0, 0]) : this.raw([0x11, 0x08, x, 0x80, 0, 0, 0]); } p.then(() => { this.n++; }).catch(() => { }).finally(() => { this.busy = false; }); }
  // a short nudge tells which way this wheel calls plus: look where the wheel went
  async feel(read) { if (!this.on) return 0; this.sign = 1; for (const f of [.35, .6]) { const a = read(); this.push(f); await wait(260); const b = read(); this.push(0); await wait(160); if (Math.abs(b - a) > .003) { this.sign = b > a ? 1 : -1; return this.sign; } } return 0; }
  async close() { try { if (this.on) { this.last = 9; this.push(0); await wait(30); await this.d.close(); } } catch { } this.d = null; }
}
const sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// what the hands should feel. deg: where the wheel really is, left positive; vel: how fast it turns; lock: where this car's steering stops. Result: positive pushes left
export function force(car, W, deg, vel, lock, dt, M) {
  const sp = car.speed, nose = car.satN || 0, sl = Math.abs(Math.atan2(car.vl || 0, Math.max(1, Math.abs(car.vf || 0)))), k = 1 + W.slide * 1.1 * sst(.10, .45, sl) * (car.vf > 2 ? 1 : 0);
  let f = nose * k * (.55 + .45 * sst(1, 9, sp)); // the tyres pull the wheel straight, and in a slide they pull it towards where the car is going
  f -= W.cent * clamp(deg / 90, -1, 1) * (.10 + .20 * sst(3, 40, sp)); // the plain spring to the middle, a little firmer with speed
  f -= W.damp * clamp(vel / 1100, -1, 1) * (.75 - .35 * sst(2, 20, sp)); f -= (.05 + .10 * (1 - sst(0, 3, sp))) * clamp(vel / 60, -1, 1); // oil and rubber: heavy when parked
  const u = car.uv; if (u && W.road > 0) { const j = clamp((u[0] - u[1]) * .32, -.5, .5), b = (u[0] + u[1]) * .5; M.rb = (M.rb || 0) + (b - (M.rb || 0)) * Math.min(1, dt * 40); f += W.road * (j + clamp((b - M.rb) * .5, -.3, .3)) * sst(.6, 4, sp); } // each front wheel climbing over a seam, a hole or a curb tugs on its own side
  f *= W.ffb; const over = Math.abs(deg) - lock; if (over > 0) f -= Math.sign(deg) * clamp(over / 14, 0, 1) * .9 + clamp(vel / 900, -1, 1) * .3; // the end of the rack
  return clamp(f, -1, 1); }
