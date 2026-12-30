// Bringing the engine to life: fuel pump, starter, the first cough, the flare, a fast cold idle that comes down as it warms, and switching it off again. Every car does it its own way.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rn = (a, b) => a + Math.random() * (b - a);
// pump: seconds of priming. crank: seconds on the starter, warm and cold. n: cylinders, for how the starter labours. flare: where the revs jump to. hold: how long they hang. up: extra idle when cold.
// lope: how far and how fast the idle wanders. vib: how much it shakes the car. cough: chance of a false start when cold. pop: crackle as it catches. limh: how far it falls off the limiter. fan: seconds the fan runs on
export const PERS = {
  s4: { pump: .30, crank: [.38, .72], n: 6, flare: 1650, hold: .20, up: 420, lope: [8, .5], vib: .5, cough: 0, pop: .15, limh: 170, fan: 9 },
  gt: { pump: .34, crank: [.40, .80], n: 6, flare: 2350, hold: .25, up: 480, lope: [12, .7], vib: .8, cough: 0, pop: .45, limh: 150, fan: 14 },
  v12: { pump: .55, crank: [.62, 1.10], n: 12, flare: 3300, hold: .34, up: 650, lope: [10, .9], vib: .35, cough: .05, pop: .8, limh: 110, fan: 16 },
  zu: { pump: .45, crank: [.50, .92], n: 10, flare: 3150, hold: .30, up: 620, lope: [22, 1.1], vib: .7, cough: .04, pop: .7, limh: 120, fan: 14 },
  v8: { pump: .30, crank: [.42, .85], n: 8, flare: 1900, hold: .25, up: 380, lope: [16, .8], vib: 1, cough: .04, pop: .35, limh: 200, fan: 11 },
  c63: { pump: .35, crank: [.55, 1.05], n: 8, flare: 2650, hold: .32, up: 460, lope: [38, 1.5], vib: 1.7, cough: .10, pop: .75, limh: 240, fan: 10 },
  k6: { pump: .28, crank: [.48, .88], n: 6, flare: 2150, hold: .22, up: 520, lope: [18, .9], vib: .9, cough: .05, pop: .30, limh: 180, fan: 8 },
  rz: { pump: .60, crank: [.95, 1.75], n: 3, flare: 2900, hold: .45, up: 750, lope: [95, 2.3], vib: 1.5, cough: .28, pop: .9, limh: 380, fan: 18 },
  hot: { pump: .26, crank: [.36, .74], n: 4, flare: 1700, hold: .18, up: 450, lope: [14, .8], vib: 1.1, cough: .03, pop: .30, limh: 210, fan: 7 },
  lux: { pump: .25, crank: [.40, .70], n: 8, flare: 1250, hold: .12, up: 260, lope: [6, .4], vib: .3, cough: 0, pop: 0, limh: 200, fan: 12 }
};
export class Ignition {
  constructor(snd, A) { this.snd = snd; this.A = A; this.st = 'run'; this.t = 0; this.T = {}; this.tk = 1; this.id = 's4'; this.heat = 0; this.kick = 0; this.kv = 0; this.kx = 0; }
  temp(id = this.id) { return this.T[id] ??= 16; } // water temperature. Every car keeps its own while you drive another
  get p() { return PERS[this.id] || PERS[{ obr: 'gt', emb: 'zu' }[this.id]] || PERS.s4; }
  get cold() { return 1 - sst(28, 72, this.temp()); }
  begin(car, id) { this.id = id; this.car = car; car.ign = 0; car.igw = 0; this.st = 'pump'; this.t = 0; this.c0 = this.cold; const p = this.p; this.len = p.crank[0] + (p.crank[1] - p.crank[0]) * this.c0 + rn(-.05, .08); this.miss = Math.random() < p.cough * this.c0 ? rn(.35, .7) : 0; this.snd.pump?.(p.pump); }
  running(car, id) { this.id = id; this.car = car; this.st = 'run'; car.ign = 1; this.T[id] = 86; this.snd.starter?.(0); }
  off() { this.snd.starter?.(0); if (this.car) this.car.ign = 0; this.st = 'off'; this.t = 0; this.fan = this.temp() > 78 ? this.p.fan : 0; this.kick += .5 * this.p.vib; }
  step(dt, car, inCar) {
    const p = this.p, S = this.snd; this.t += dt; for (const k in this.T) if (k !== this.id || !inCar) this.T[k] += (16 - this.T[k]) * dt / 240;
    // the shell rocks on its mounts: when it catches, when it dies, when you blip it
    if (inCar && this.st === 'run') { const a = car.thrA * (car.gear === 0 || car.speed < 1.5 ? 1 : .15); this.kx += ((a * p.vib * .007) - this.kx) * Math.min(1, dt * 9); } else this.kx *= Math.max(0, 1 - dt * 6); { const n = Math.max(1, Math.ceil(dt / .01)), e = dt / n; for (let i = 0; i < n; i++) { this.kv += (-this.kick * 420 - this.kv * 9) * e; this.kick += this.kv * e; } if (!(Math.abs(this.kick) < 4)) this.kick = this.kv = 0; } /* small steps however slow the pictures come: one big step made this spring throw the body off the wheels */ car.twist = this.kx + this.kick * .012 + (inCar && this.st === 'run' && car.speed < 6 ? Math.sin(this.t * (car.rpm / 60) * 3.1) * .00042 * p.vib * sst(1700, 750, car.rpm) : 0);
    if (!inCar) { if (this.st !== 'off') this.off(); if (this.fan > 0) { this.fan -= dt; S.fan?.(Math.min(1, this.fan / 2) * this.A.near()); if (this.fan <= 0) S.fan?.(0); } if ((this.tk -= dt) < 0) { const h = sst(45, 95, this.temp()); this.tk = rn(.5, 1.4) / Math.max(.12, h); if (h > .05) S.tick?.(h * this.A.near()); } return; }
    if (S.fanOn) S.fan?.(0);
    if (this.st === 'off') { this.begin(car, this.id); return; }
    if (this.st === 'pump') { car.ign = 0; car.igw = 0; if (this.t > p.pump) { this.st = 'crank'; this.t = 0; S.starter?.(1, p.n, this.c0); } return; }
    if (this.st === 'crank') { const w = 2 * Math.PI, lab = Math.sin(this.t * (215 / 60) * p.n / 2 * w); car.ign = 0; car.igw = (this.t < .08 ? this.t / .08 : 1) * (22 + lab * 3 * Math.min(1, 4 / p.n)) * (1 - .18 * this.c0); this.kick += lab * dt * .5 * p.vib; if (this.miss && this.t > this.miss) { this.miss = 0; car.igw = 52; S.cough?.(); this.kick += .5 * p.vib; this.t = Math.max(0, this.len - .75); return; } if (this.t > this.len) { S.starter?.(0); this.st = 'run'; this.t = 0; car.ign = 1; car.we = (p.flare * (.86 + .14 * this.c0) * rn(.96, 1.04)) * Math.PI / 30; car.hold = p.hold; this.kick += .9 * p.vib; S.caught?.(p, this.c0); this.A.puff(.5 + this.c0); } return; }
    // running: it warms with work, and the fast idle comes down with it
    const T = this.temp(), work = (car.rpm / 6000) * (.35 + car.thrA); this.T[this.id] = T + ((T < 88 ? 1.2 + work * 5 : work * 2.4 - (car.speed * .04 + .8)) * (T > 104 && work < .9 ? .2 : 1)) * dt; if (this.T[this.id] > 112) this.T[this.id] = 112; const c = this.cold; car.idu = p.up * c * (1 - .25 * sst(0, 14, this.t)) + p.lope[0] * Math.sin(this.t * p.lope[1] * 6.283 + Math.sin(this.t * .77) * 1.3) * (1 + c * .9) + (c > .3 && Math.random() < dt * .5 ? -90 : 0); car.warm = 1 - c; if (c > .25 && car.speed < 4) { this.pf = (this.pf || 0) - dt; if (this.pf < 0) { this.pf = .09; this.A.puff(.12 * c); } }
  }
}
