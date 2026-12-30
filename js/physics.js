// Vehicle dynamics: 4-wheel tyre model with combined slip, relaxation length, load transfer,
// sprung body (heave/pitch/roll), turbo engine, clutch, gearbox, LSD, transfer clutch, ABS/TC/DSC.
// Car frame: +x left, +y up, +z forward. Yaw positive = nose turns left.
const G = 9.81, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const interp = (tab, x) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) {
    const a = tab[i - 1], b = tab[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return tab[tab.length - 1][1];
};

export const CARS = {
  s4: {
    id: 's4', name: 'Vanta S4', blurb: '543 hp twin-turbo six, sport sedan, AWD with a pure RWD mode, 8-speed',
    mass: 1780, Izz: 2850, wb: 2.958, tf: 1.658, tr: 1.658, frontW: .53, h: .5,
    rf: .362, rr: .362, muF: 1.17, muR: 1.19, kf: 40000, kr: 43000, cf: 6000, cr: 6200, arbF: 36000, arbR: 25500,
    torque: [[800, 330], [1500, 470], [2100, 590], [2750, 650], [5950, 650], [6250, 619], [6800, 560], [7200, 505], [7600, 420]],
    redline: 7200, limiter: 7350, idle: 820, Ie: .19, gears: [5.0, 3.2, 2.143, 1.72, 1.313, 1.0, .823, .64], final: 3.35, rev: 3.48, shift: .085,
    awd: true, cda: .72, cl: .16, vmax: 84.2, brake: 7000, bbias: .63, turbo: .22, steerMax: .80, sound: 1
  },
  gt: {
    id: 'gt', name: 'Vanta GT', blurb: '620 hp mid-engine coupe, AWD with a pure RWD mode, 7-speed. Full cockpit view',
    mass: 1590, Izz: 2450, wb: 2.8, tf: 1.815, tr: 1.828, frontW: .46, h: .43,
    rf: .384, rr: .384, muF: 1.24, muR: 1.27, kf: 41000, kr: 47000, cf: 6000, cr: 6700, arbF: 36000, arbR: 25000,
    torque: [[800, 300], [1500, 430], [2300, 610], [3000, 700], [6200, 700], [7000, 640], [7700, 560], [8200, 440]],
    redline: 7800, limiter: 7950, idle: 900, Ie: .15, gears: [3.13, 2.19, 1.63, 1.29, 1.03, .84, .69], final: 4.9, rev: 2.9, shift: .06,
    awd: true, cda: .68, cl: .32, vmax: 92, brake: 7400, bbias: .58, turbo: .20, steerMax: .74, sound: 1.12
  },
  v12: {
    id: 'v12', name: 'Vanta V12', blurb: '770 hp naturally aspirated 6.5-liter V12, mid-engine, AWD with a pure RWD mode, 7-speed. Revs to 8,700',
    mass: 1640, Izz: 2560, wb: 2.8, tf: 1.815, tr: 1.828, frontW: .43, h: .42,
    rf: .384, rr: .384, muF: 1.27, muR: 1.32, kf: 45000, kr: 52000, cf: 6400, cr: 7200, arbF: 38000, arbR: 26000,
    torque: [[900, 380], [2000, 500], [3500, 590], [5000, 670], [6000, 705], [6750, 720], [7600, 690], [8500, 645], [8800, 560]],
    redline: 8500, limiter: 8700, idle: 950, Ie: .13, gears: [3.91, 2.44, 1.81, 1.46, 1.185, .97, .84], final: 3.75, rev: 2.93, shift: .05,
    awd: true, cda: .74, cl: .62, vmax: 97, brake: 7800, bbias: .57, turbo: 0, steerMax: .74, sound: 1, v12: true
  },
  v8: {
    id: 'v8', name: 'Gourami V8', blurb: '510 hp twin-turbo V8 saloon, rear-wheel drive, 7-speed. Loud, heavy, loves to slide',
    mass: 1840, Izz: 3150, wb: 3.095, tf: 1.612, tr: 1.612, frontW: .54, h: .52,
    rf: .359, rr: .359, muF: 1.13, muR: 1.14, kf: 38000, kr: 40000, cf: 5900, cr: 6000, arbF: 34000, arbR: 23000,
    torque: [[600, 380], [1200, 560], [1750, 700], [4500, 700], [5500, 640], [6250, 580], [6800, 500], [7200, 400]],
    redline: 6900, limiter: 7050, idle: 680, Ie: .22, gears: [4.38, 2.86, 1.92, 1.37, 1.0, .82, .73], final: 3.06, rev: 3.42, shift: .10,
    awd: false, cda: .76, cl: .08, vmax: 80.5, brake: 6800, bbias: .62, turbo: .20, steerMax: .82, sound: .74, v8: true
  },
  k6: {
    id: 'k6', name: 'Kairo V6', blurb: '330 hp naturally aspirated 3.7-liter V6 coupe, rear-wheel drive, 7-speed. Short, light on its feet, easy to hang sideways',
    mass: 1665, Izz: 2380, wb: 2.89, tf: 1.646, tr: 1.662, frontW: .54, h: .49,
    rf: .352, rr: .352, muF: 1.14, muR: 1.12, kf: 38000, kr: 39000, cf: 5700, cr: 5800, arbF: 34000, arbR: 24000,
    torque: [[700, 230], [1500, 290], [2400, 322], [3600, 345], [5200, 365], [6200, 354], [7000, 337], [7600, 290]],
    redline: 7500, limiter: 7650, idle: 720, Ie: .14, gears: [4.92, 3.19, 2.04, 1.41, 1.0, .86, .77], final: 3.70, rev: 3.97, shift: .10,
    awd: false, cda: .64, cl: .08, vmax: 71, brake: 6300, bbias: .61, turbo: 0, steerMax: .84, sound: .98, tune: { diff: .72, coast: .35, roll: .54 }
  },
  c63: {
    id: 'c63', name: 'Brandt 63', blurb: '487 hp naturally aspirated 6.2-liter V8 coupe, rear-wheel drive, 7-speed. Sharp throttle, big noise, wide back end',
    mass: 1695, Izz: 2520, wb: 2.889, tf: 1.590, tr: 1.600, frontW: .54, h: .49,
    rf: .345, rr: .348, muF: 1.17, muR: 1.14, kf: 40000, kr: 41500, cf: 6000, cr: 6200, arbF: 36000, arbR: 25500,
    torque: [[700, 400], [1500, 480], [2500, 540], [3600, 580], [5000, 600], [6000, 565], [6800, 510], [7200, 465], [7500, 400]],
    redline: 7200, limiter: 7350, idle: 700, Ie: .17, gears: [4.38, 2.86, 1.92, 1.37, 1.0, .82, .73], final: 2.90, rev: 3.42, shift: .08,
    awd: false, cda: .70, cl: .14, vmax: 80, brake: 7000, bbias: .62, turbo: 0, steerMax: .84, sound: .92, v8: true, tune: { diff: .68, coast: .32, roll: .53 }
  },
  rz: {
    id: 'rz', name: 'Kairo RZ', blurb: '460 hp turbo twin-rotor drift car, rear-wheel drive, 6-speed. 2,600 lb, welded-tight diff and a huge steering angle',
    mass: 1190, Izz: 1720, wb: 2.889, tf: 1.630, tr: 1.650, frontW: .53, h: .45,
    rf: .335, rr: .343, muF: 1.16, muR: 1.13, kf: 33000, kr: 31000, cf: 4700, cr: 4600, arbF: 30000, arbR: 17000,
    torque: [[900, 170], [2000, 235], [3000, 345], [4000, 430], [5200, 470], [6500, 468], [7200, 455], [8000, 395], [8600, 320]],
    redline: 8500, limiter: 8700, idle: 950, Ie: .11, gears: [3.48, 2.10, 1.46, 1.08, .84, .68], final: 4.10, rev: 3.4, shift: .09,
    awd: false, cda: .74, cl: .42, vmax: 72, brake: 5200, bbias: .60, turbo: .30, steerMax: .98, sound: 1.05, tune: { tyre: 'drift', diff: .92, coast: .60, roll: .60, camF: -3.4, cast: 7.5 }
  },
  zu: {
    id: 'zu', name: 'Zenith V10', blurb: '650 hp naturally aspirated 5.2-liter V10, mid-engine, rear-wheel drive, 7-speed. Screams to 8,900 and turns on a dime',
    mass: 1420, Izz: 1960, wb: 2.618, tf: 1.630, tr: 1.600, frontW: .42, h: .42,
    rf: .342, rr: .354, muF: 1.25, muR: 1.29, kf: 38000, kr: 45000, cf: 5700, cr: 6500, arbF: 36000, arbR: 24000,
    torque: [[900, 330], [2000, 430], [3500, 510], [5000, 565], [6500, 600], [7500, 592], [8250, 561], [8700, 505], [9000, 420]],
    redline: 8700, limiter: 8900, idle: 960, Ie: .11, gears: [3.13, 2.17, 1.62, 1.27, 1.03, .86, .72], final: 4.35, rev: 3.0, shift: .05,
    awd: false, cda: .70, cl: .55, vmax: 92, brake: 7300, bbias: .57, turbo: 0, steerMax: .80, sound: 1.05, tune: { diff: .62, coast: .34, roll: .54 }
  },
  hot: {
    id: 'hot', name: 'Vanta R', blurb: '320 hp front-wheel-drive hot hatch, 6-speed. Light and pointy: lift off mid-corner and the tail comes round',
    mass: 1410, Izz: 2020, wb: 2.68, tf: 1.64, tr: 1.62, frontW: .61, h: .49, lay: 'fwd',
    rf: .342, rr: .342, muF: 1.12, muR: 1.12, kf: 36000, kr: 33000, cf: 5000, cr: 4500, arbF: 32000, arbR: 23000,
    torque: [[800, 220], [1500, 330], [2200, 410], [2600, 425], [4800, 425], [5600, 400], [6500, 350], [7000, 290]],
    redline: 6800, limiter: 7000, idle: 850, Ie: .16, gears: [3.63, 2.12, 1.53, 1.13, .91, .74], final: 3.9, rev: 3.6, shift: .12,
    awd: false, cda: .70, cl: .10, vmax: 75.5, brake: 5600, bbias: .68, turbo: .20, steerMax: .66, sound: 1.18, tune: { diff: .45, coast: .10, roll: .66 }
  },
  lux: {
    id: 'lux', name: 'Grand SUV', blurb: '550 hp luxury SUV on air springs. Bounce mode: hop, sway or rock. Stability stays on, so no drifting',
    mass: 2760, Izz: 5200, wb: 3.095, tf: 1.692, tr: 1.692, frontW: .52, h: .74,
    rf: .43, rr: .43, muF: 1.05, muR: 1.07, kf: 47000, kr: 48000, cf: 7200, cr: 7400, arbF: 46000, arbR: 34000,
    torque: [[600, 420], [1300, 640], [2300, 730], [4500, 730], [5500, 680], [6000, 620], [6500, 480]],
    redline: 6300, limiter: 6450, idle: 600, Ie: .26, gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, .86, .72], final: 3.27, rev: 4.8, shift: .13,
    awd: true, cda: 1.02, cl: 0, vmax: 69, brake: 9200, bbias: .60, turbo: .30, steerMax: .66, sound: .70, v8: true, lock: true, trv: [.14, .34]
  }
};
export const BOUNCE = ['Off', 'Hop', 'Sway', 'Rock'];
// where each strut wants to be. A hop pushes up quickly, hangs, drops under its own weight and squats a little; sway and rock are one long smooth swing
export const AIRHZ = [0, 1.32, .92, .98];
export const airLift = (m, t, i) => { let u = t + (m === 2 ? (i & 1) * .5 : m === 3 ? (i > 1 ? .5 : 0) : 0); u -= Math.floor(u); if (m > 1) return .20 * (.5 - .5 * Math.cos(u * 2 * Math.PI)) - .056; return .175 * (u < .44 ? Math.sin(u / .44 * Math.PI / 2) ** 1.15 : u < .80 ? 1 - ((u - .44) / .36) ** 1.8 : -.10 * Math.sin((u - .80) / .20 * Math.PI)) - .046; };

const C = 1.31, Bt = 1.9, Et = .0;            // normalised force curve: a rounded peak, then a gentle fall to ~88 %
const peakX = (() => { let b = 0, m = 0; for (let x = .1; x < 4; x += .002) { const v = Math.sin(C * Math.atan(Bt * x - Et * (Bt * x - Math.atan(Bt * x)))); if (v > m) { m = v; b = x; } } return b; })();
const curve = r => { const x = r * peakX; return Math.sin(C * Math.atan(Bt * x - Et * (Bt * x - Math.atan(Bt * x)))); };

// Rubber: how hard it grips, how wide and gentle the edge is, how much it gives away once it slides, how fast it heats and how much it smokes
export const TYRES = {
  sport: { n: 'Sport', f: 1, r: 1, soft: 1, fall: .13, heat: 1, smoke: 1 }, street: { n: 'Street', f: .92, r: .92, soft: 1.12, fall: .10, heat: .9, smoke: .9 },
  drift: { n: 'Drift', f: 1.03, r: .90, soft: 1.10, fall: .07, heat: 1.15, smoke: 1.35 }, slick: { n: 'Semi-slick', f: 1.13, r: 1.14, soft: .88, fall: .17, heat: 1.1, smoke: 1 } };
// What the tuning menu can change, from lowest to highest, with the car's own setting in the middle of its range
export const TUNE = { tyre: 'sport', psi: 32, stiff: 1, roll: .5, diff: .60, coast: .30, lock: 0, final: 1, bias: 0, front: .36, ride: 0, camF: -1.8, camR: -1.4, toeF: 0, toeR: .1, cast: 6.5, gripF: 1, gripR: 1, damp: 1, gset: 0, bp: 1 };
export const KIN = { a: .06, v0: 3, v1: 20 }; // sliding friction keeps falling a little the faster the rubber is dragged
export const HANDS = { bs: .02, ca: 4, c0: 1.25, c1: 1.6, y0: 1.5, y1: 2.1, e0: 1.75, e1: 2.05, snap: 1.4, wR: 4.7, w0: .04, wb: .55, wB: .62, wr: .30, wV: 5.6, wroom: 5.6, tV: 4.6, tR: 2.7, troom: 5.5, a0: .50, a1: .84, ag: 2.4, out: .78, in: 1.05, ak: 7, al: 8, set: .40, bite: .162, fade: .80, f0: .56, f1: .90, rest: .02, lead: .22, wn: 60, room0: 15, room1: 7, dbite: .08, droom: 5, dv0: .7, dv1: 2.4, db: .78, dr: 1.8, dsl: .13, kb: .2, kr: .05, cb: .68, cp: 2.6, ck: 7, sa: .10, sk: .22, sy: .36, sb: .17, sg: .42, m0: .13, md: 1.0, mb: .13, mA: .55, mN: .44, mK: 2.9, mV: 1.2, mR: 14, mT: 7 };
// how much harder than life the tyres hold while you simply steer, slow and fast, and the speeds (m/s) it fades between
export const GRIPUP = { lo: .46, hi: .05, v0: 9, v1: 22 };
export const BRK = { k: 1.24, b: .03 };
export const BODY = { q0: 4.5, p0: 1.2 }; // how much the lean and the dive are calmed beyond what the dampers do, gripping the road
export const DSC = ['On', 'Dynamic', 'Off'];
export const DRIVE = ['4WD', '4WD Sport', '2WD'];

// Set the bodies free to move: soft roll bars and springs so the car leans, dives and squats where you can see it
// How each body is hung: dive and squat the links let through, how far it leans, unsprung weight per corner, how easily the driven wheels start to hop, how hard the engine holds back
// off the gas, whether the engine sits lengthways (its torque twists the body on the springs), how the toe moves with travel front and rear, and how quick the steering box is
const HUNG = { s4: { pf: 1.18, rf: .94, un: 44, hop: .55, eb: 1.0, tw: .8, bf: -.10, br: .22, sr: 1 }, gt: { pf: .98, rf: .86, un: 40, hop: .25, eb: 1.0, tw: 0, bf: -.05, br: .30, sr: 1.10 }, v12: { pf: .96, rf: .85, un: 41, hop: .25, eb: 1.45, tw: 0, bf: -.05, br: .30, sr: 1.12 },
  v8: { pf: 1.52, rf: 1.08, un: 50, hop: 1.0, eb: 1.0, tw: 1.25, bf: -.14, br: .12, sr: .86 }, k6: { pf: 1.28, rf: .98, un: 42, hop: .95, eb: 1.1, tw: .8, bf: -.10, br: .16, sr: .98 }, c63: { pf: 1.32, rf: .96, un: 45, hop: .85, eb: 1.35, tw: 1.3, bf: -.10, br: .18, sr: 1 },
  rz: { pf: 1.0, rf: .90, un: 34, hop: .30, eb: .8, tw: .6, bf: 0, br: .10, sr: 1.14 }, zu: { pf: 1.0, rf: .84, un: 38, hop: .30, eb: 1.35, tw: 0, bf: -.05, br: .26, sr: 1.15 }, hot: { pf: 1.22, rf: 1.02, un: 38, hop: 1.1, eb: 1.0, tw: 0, bf: -.12, br: .04, sr: 1.05 }, lux: { pf: 1.42, rf: 1.10, un: 66, hop: 0, eb: 1.0, tw: 1.0, bf: -.12, br: .20, sr: .72 } };
// the two bodies you brought drive exactly like cars that were already here: same engine, same steering, same grip. Only the look is new
CARS.obr = { ...CARS.gt, id: 'obr', like: 'gt', name: 'Obsidian R', blurb: 'Track coupe with a fixed wing. Drives exactly like the Vanta GT' }; CARS.emb = { ...CARS.zu, id: 'emb', like: 'zu', name: 'Ember GT', blurb: 'Low mid-engine coupe. Drives exactly like the Zenith V10' };
for (const c of Object.values(CARS)) { c.hung = HUNG[c.like || c.id] || HUNG.s4; const t = ['gt', 'v12', 'zu'].includes(c.like || c.id) ? .38 : c.lock ? .45 : .16; c.arbF *= t; c.arbR *= t; if (!c.lock) { c.kf *= .84; c.kr *= .84; c.cf *= .84; c.cr *= .84; } c.muF *= 1.10; c.muR *= 1.09;
  // a full pedal can stop the wheels on dry road, as it can in any real car: what limits a stop is the tyre, and the anti-lock has work to do. The share between the ends follows the weight as it goes forward, the front always first to lock. brk0 is only for holding the car against a burnout
  { const m = (c.muF + c.muR) / 2, w = c.frontW + m * c.h / c.wb, F = w * c.muF * c.rf, B = (1 - w) * c.muR * c.rr; c.brk0 = c.brake; c.brake = c.mass * G * (F + B) * BRK.k; c.bbias = F / (F + B) + BRK.b; } }
export class Vehicle {
  constructor(spec, world) {
    this.world = world; this.stv = this.mg = this.ml = this.mh = this.mk = 0; this.set = { dsc: 0, tc: 5, drive: 0, abs: true, auto: true, assist: .85, analog: false, wet: false };
    this._cl = [0, 0, 0, 0]; this._f = [0, 0, 0, 0]; this._T = [0, 0, 0, 0]; this.tune = { ...TUNE }; this.setSpec(spec);
  }
  setTune(t) { // turn the menu's numbers into springs, bars, slip and gearing
    const s0 = this.sp0, T = this.tune = { ...TUNE, ...(s0.tune || {}), ...(t || {}) }, gn = s0.gears.length - 1, s = this.s = Math.abs(T.gset) > .001 ? { ...s0, gears: s0.gears.map((g, i) => g * (1 + clamp(T.gset, -.3, .3) * (1 - i / gn))) } : s0, st = clamp(T.stiff, .5, 1.8), bal = clamp(T.roll, 0, 1), d = (T.psi - 32) / 10; this.cp = TYRES[T.tyre] || TYRES.sport;
    this.k = [s.kf, s.kf, s.kr, s.kr].map(v => v * st); this.c = [s.cf, s.cf, s.cr, s.cr].map(v => v * Math.sqrt(st) * clamp(T.damp, .4, 2)); this.arbF = s.arbF * st * Math.pow(7, 1 - 2 * bal); this.arbR = s.arbR * st * Math.pow(7, 2 * bal - 1);
    this.muF0 = s.muF * this.cp.f * clamp(T.gripF, .7, 1.25); this.muR0 = s.muR * this.cp.r * clamp(T.gripR, .7, 1.25); void d; const cg = (c, o, d) => (1 - .014 * (c - o) ** 2) / (1 - .014 * (d - o) ** 2), cl = (c, d) => (1 - .014 * Math.abs(c)) / (1 - .014 * Math.abs(d)); // leaning the wheels in buys grip in corners and costs some in a straight line
     this.tn = { da: clamp((clamp(s.steerMax + T.lock * .01745, .4, 1.15) / .80) ** .8, .88, 1.16), sw: clamp((2700 / s.Izz) ** .4, .80, 1.18), psi: T.psi, diff: clamp(T.diff, 0, 1), coast: clamp(T.coast, 0, 1), camF: T.camF, camR: T.camR, lock: clamp(s.steerMax + T.lock * .01745, .4, 1.15), final: clamp(T.final, .7, 1.4), bias: clamp(s.bbias + T.bias, .3, .85), front: clamp(T.front, 0, .6), hk: 1 + clamp(T.ride || 0, -.05, .06) / s.h, ky: [cg(T.camF, -2.8, -1.8), cg(T.camR, -2.2, -1.4)], kx: [cl(T.camF, -1.8), cl(T.camR, -1.4)], toe: [T.toeF * .01745, (T.toeR - .1) * .01745], cast: clamp(T.cast, 2, 10) / 6.5, bp: clamp(T.bp, .5, 1.4) };
  }
  // what each tyre is blown up to right now. You set it cold; the air inside slowly warms with the rubber and the pressure climbs by a few pounds, more when you cook it. About 36 psi warm is where the tread sits flat: below that the tyre is lazy, drags and runs hot at its shoulders, above it rides on its middle, answers sharper and holds less
  air_(dt) {
    const P0 = this.tn.psi + 14.7, q = this.gas ??= [24, 24, 24, 24], p = this.psi ??= [32, 32, 32, 32], g = this.pg ??= [1, 1, 1, 1], k = this.pk ??= [1, 1, 1, 1], a = Math.min(1, dt / 38);
    for (let i = 0; i < 4; i++) { q[i] += (24 + .36 * (this.temp[i] - 24) - q[i]) * a; p[i] = P0 * (q[i] + 273) / 297 - 14.7; const d = clamp((p[i] - 36) / 10, -1.6, 1.6); g[i] = 1 - .062 * d * d - .008 * d; k[i] = 1 - .13 * d; }
  }
  setSpec(s) {
    this.s = s; this.sp0 = s; this.a = s.wb * (1 - s.frontW); this.b = s.wb * s.frontW;
    this.wx = [s.tf / 2, -s.tf / 2, s.tr / 2, -s.tr / 2]; this.wz = [this.a, this.a, -this.b, -this.b];
    this.R = [s.rf, s.rf, s.rr, s.rr]; this.Iw = [1.35, 1.35, 1.6, 1.6];
    this.F0 = [0, 1, 2, 3].map(i => s.mass * G * (i < 2 ? s.frontW : 1 - s.frontW) / 2);
    this.k = [s.kf, s.kf, s.kr, s.kr]; this.c = [s.cf, s.cf, s.cr, s.cr];
    this.Ip = s.mass * .178 * s.wb * s.wb; this.Ir = s.mass * .157 * s.tf * s.tr; this.tpk = Math.max(...s.torque.map(t => t[1]));
    if (!s.awd) this.set.drive = 2; else if (s.lock) this.set.drive = 0; this.trv = s.trv || [.060, .115]; this.bounce = 0; this.bk = 0; this.bt = 0; this.lift = [0, 0, 0, 0];
    this.setTune(this.tune && this.tid === s.id ? this.tune : null); this.tid = s.id; this.reset(this.x || 0, this.z || 0, this.yaw || 0);
  }
  reset(x, z, yaw) {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.r = 0;
    this.w = [0, 0, 0, 0]; this.sk = [0, 0, 0, 0]; this.sa = [0, 0, 0, 0]; this.Fz = this.F0.slice(); this.rho = [0, 0, 0, 0]; this.slipV = [0, 0, 0, 0];
    this.fx = [0, 0, 0, 0]; this.fy = [0, 0, 0, 0]; this.comp = [0, 0, 0, 0]; this.gh = [0, 0, 0, 0]; this.gx = [0, 0, 0, 0]; this.gz = [0, 0, 0, 0]; this.gv = [0, 0, 0, 0];
    this.u = [0, 0, 0, 0]; this.uv = [0, 0, 0, 0]; this.cb = [0, 0, 0, 0]; this.lat = [0, 0, 0, 0]; this.hopA = 0; this.bpr = 0; this.tqn = 0; this.surf = [null, null, null, null]; this.absP = [1, 1, 1, 1];
    this.gas = (this.temp ??= [40, 40, 40, 40]).map(t => 24 + .36 * (t - 24)); this.air_(0); this.sampleGround(0); for (let i = 0; i < 4; i++) this.u[i] = this.gh[i]; this.stv = this.mg = this.ml = this.mh = this.mk = 0; this.shF = 0; this.shK = 1; this.y = (this.gh[0] + this.gh[1] + this.gh[2] + this.gh[3]) / 4 + this.s.h;
    this.pitch = ((this.gh[0] + this.gh[1]) - (this.gh[2] + this.gh[3])) / 2 / this.s.wb; this.roll = ((this.gh[0] + this.gh[2]) - (this.gh[1] + this.gh[3])) / 2 / this.s.tf;
    this.vy = this.vp = this.vq = 0;
    this.we = this.s.idle * PI / 30; this.gear = 1; this.boost = 0; this.steer = 0; this.shiftT = 0; this.nextGear = 1; this.tcf = 1; this.dscf = 1;
    this.lim = false; this.limT = 0; this.holdT = 0; this.clutchE = 0; this.ax = this.ay = 0; this.revHold = 0; this.launch = false; this.thrA = 0; this.air = 0; this.tcOn = 0; this.absOn = 0; this.dscOn = 0;
    this.yb = [0, 0, 0, 0]; this.temp ??= [40, 40, 40, 40]; this.wear ??= [0, 0, 0, 0]; this.dnt = this.di = this.dit = this.lc = this.lcT = 0; this.sl = this.bfs = this.burn = this.ct = this.chi0 = this.yk = this.fl = this.wd = this.rb = this.wt = 0; this.wm = 1; this.wv_ = HANDS.wV; this.wdir = 1; this.ft = 1;
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get vf() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  get vl() { return this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw); }
  get rpm() { return this.we * 30 / PI; }
  get beta() { const f = this.vf, l = this.vl; return Math.hypot(f, l) < 1.2 ? 0 : Math.atan2(l, Math.abs(f)); }
  sampleGround(dt) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    for (let i = 0; i < 4; i++) {
      const X = this.x + this.wx[i] * c + this.wz[i] * s, Z = this.z - this.wx[i] * s + this.wz[i] * c;
      const q = this.world.ground(X, Z, i);
      this.surf[i] = q; let h = q.h, o = this.gh[i];
      if (dt > 0) { const v0 = this.gv[i], big = sstep(.05, .13, Math.abs(h - o)), w = lerp(92, 34, big), a = w * w * (h - o) - 2 * w * v0; let v = clamp(v0 + a * dt, lerp(-4.2, -2.6, big), lerp(3.8, 2.2, big)); /* a tyre rolls a kerb smooth, but a seam, a plate or a pothole goes straight into it */ this.gv[i] = v; h = o + v * dt; }
      this.gh[i] = h; this.gx[i] = q.gx; this.gz[i] = q.gz;
    }
  }
  // ---------------------------------------------------------------- gearbox
  shiftTo(g) {
    if (g === this.gear || this.shiftT > 0) return false;
    if (g > this.s.gears.length || g < -1) return false;
    const ratio = g > 0 ? this.s.gears[g - 1] : g < 0 ? this.s.rev : 0;
    if (g > 0 && g < this.gear) { const w = this.driveW() * ratio * this.s.final * this.tn.final * 30 / PI; if (w > this.s.limiter + 250) return false; }
    if (g < 0 && this.vf > 3) return false;
    this.nextGear = g; this.shiftT = this.s.shift; this.shiftDir = g > this.gear ? 1 : -1; this.shifted = this.shiftDir; return true;
  }
  driveW() { return this.s.lay === 'fwd' ? (this.w[0] + this.w[1]) / 2 : (this.w[2] + this.w[3]) / 2; }
  autoBox(dt, thr, brk) {
    const s = this.s; if (this.shiftT > 0) return;
    this.holdT -= dt; const v = this.vf; this.offT = thr < .1 ? (this.offT || 0) + dt : 0; // off the gas it keeps the gear for a moment and lets the engine do some of the braking
    if (this.gear < 1) return;
    const rpm = this.rpm, sl = Math.abs(this.beta) > .22 && this.speed > 5;
    const up = lerp(2300, s.redline - 60, sstep(.12, .92, thr)), top = rpm > s.redline - 80;
    this.limT = top ? this.limT + dt : 0;
    const roadW = Math.abs(v) / s.rr, R = g => roadW * s.gears[g - 1] * s.final * this.tn.final * 30 / PI;
    if (this.gear === 1 && this.holdT < 0 && this.limT > .35 && Math.abs(this.r) > .8 && this.speed < 7 && s.lay !== 'fwd') { this.shiftTo(2); this.holdT = 1.2; return; } // second gear for donuts: more wheel speed, less sideways bite
    if (this.gear === 2 && this.speed < 7 && Math.abs(this.r) > .8 && rpm > 3200) return;
    if (this.gear < s.gears.length && this.holdT < 0 && rpm > (this.offT > 0 && (this.offT < 1.9 || brk > .1) ? s.redline - 60 : up) && (!sl || this.limT > .5) && R(this.gear + 1) > 1150 && (R(this.gear) > up * .72 || this.gear > 1 && !sl && this.limT > .3)) { this.shiftTo(this.gear + 1); this.holdT = .45; return; }
    if (this.gear > 1 && this.holdT < 0) {
      const dn = lerp(1150, 3900, sstep(.35, 1, thr)) + brk * 1500;
      const lo = sl ? 2 : 1; let g = this.gear; if (sl) { const wr = Math.abs(this.driveW()) * s.gears[g - 1] * s.final * this.tn.final * 30 / PI; if (g > 2 && wr < 3600) { this.shiftTo(g - 1); this.holdT = .4; } return; } while (g > lo && R(g) < dn && R(g - 1) < s.redline - 900) g--;
      if (g !== this.gear) { this.shiftTo(g); this.holdT = .35; }
    }
  }
  // ---------------------------------------------------------------- one frame, internally sub-stepped
  update(dt, inp) {
    const n = Math.max(1, Math.ceil(dt / .0026)), h = dt / n;
    this.shifted = 0; this.air_(dt);
    if (inp.up) { this.shiftTo(this.gear + 1); if (this.set.auto) this.holdT = 2.5; }
    if (inp.down) { this.shiftTo(this.gear - 1); if (this.set.auto) this.holdT = 2.5; }
    if (inp.gr !== undefined && !this.set.auto && inp.gr !== this.gear) this.shiftTo(Math.min(inp.gr, this.s.gears.length)); // a stick shifter: the gear is where the stick is
    for (let i = 0; i < n; i++) { if (i % 3 === 0) this.sampleGround(h * Math.min(3, n - i)); this.sub(h, inp); }
  }
  // air springs: pump the four struts up and drop them again, all together or in pairs
  airRide(dt, sp) {
    const on = this.bounce && sp < 9 ? 1 : 0; this.bk += clamp(on - this.bk, -dt * 2.2, dt * 3); if (this.bk <= 0) { this.bt = 0; this.lift[0] = this.lift[1] = this.lift[2] = this.lift[3] = 0; return; }
    if (this.bounce) this.bm = this.bounce; this.bt += dt * AIRHZ[this.bm || 1];
    for (let i = 0; i < 4; i++) this.lift[i] = this.bk * airLift(this.bm || 1, this.bt, i);
  }
  // ---------------------------------------------------------------- one sub-step. Every slide here comes out of the tyres: nothing turns the car but the forces at its four contact patches
  sub(dt, inp) {
    const s = this.s, S = this.set, u_ = this.tn, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    const vf = this.vx * sn + this.vz * cs, vl = this.vx * cs - this.vz * sn, sp = Math.hypot(vf, vl), fwd = s.lay === 'fwd', awd = s.awd && S.drive < 2 && !fwd;
    let thr = inp.thr, brk = inp.brk, hb = s.lock ? 0 : inp.hb; if (s.trv) this.airRide(dt, sp); const dsc = s.lock ? 0 : this.di ? 2 : S.dsc, tcl = s.lock ? 8 : this.di ? 0 : S.tc, help = inp.whl ? 0 : clamp(S.assist, 0, 1);
    // automatic direction selection: brake at rest = reverse
    if (S.auto) {
      if (this.gear >= 0 && brk > .1 && vf < .6 && thr < .05 && this.shiftT <= 0) { this.revHold += dt; if (this.revHold > .34) { this.gear = -1; this.revHold = 0; } }
      else if (this.gear < 0 && thr > .1 && vf > -.6) { this.gear = 1; } else this.revHold = 0;
      if (this.gear === 0) this.gear = 1;
      if (this.gear < 0) { const t = thr; thr = brk; brk = t; }
      this.autoBox(dt, thr, brk);
    }
    if (this.bk > 0 && inp.thr < .05 && sp < 3) { brk = Math.max(brk, .6); if (inp.clutch < 1) inp = { ...inp, clutch: 1 }; } // bouncing on the spot: brakes on and out of gear, automatic or manual, so the wheels stay still
    this.bpr += (brk - this.bpr) * Math.min(1, dt * (brk > this.bpr ? 22 : 34)); if (brk > .01 || this.bpr > .02) brk = Math.min(1, this.bpr); // the pedal builds pressure, it is not a switch
    this.thrIn = thr; this.brkIn = brk; { const b = this.bT ??= 40; this.bT = b + (brk * sp * 2.3 - (b - 30) * (.012 + sp * .0011)) * dt; this.fade = 1 - .32 * sstep(440, 780, this.bT); } // hot brakes give less, and take a while to come back
    // full gas and full lock from walking pace means you want it to spin: the aids stand back until you straighten up. In Street setup it takes a tap of the handbrake as well
    { const lv = S.dsc, ask = sp < (lv === 2 ? 6.5 : 4) && thr > .85 && brk < .1 && Math.abs(inp.steer) > .8 && this.gear > 0 && !s.lock && (lv > 0 || hb > .5 || this.di), keep = this.di && thr > .15 && (sp < 13 && Math.abs(inp.steer) > .25 || sp < 16 && this.wd > .1); this.dit = ask || keep ? Math.min(1.1, this.dit + dt) : this.dit - dt; if (ask && this.dit > (lv === 2 ? .2 : hb > .5 ? .05 : .7)) this.di = 1; else if (this.dit < 0) { this.dit = 0; this.di = 0; } if (this.di && !keep && !ask && this.dit > .5) this.dit = .5; }
    const lcs = S.lc && brk > .3 && thr > .5 && sp < 1 && this.gear > 0 && hb < .3; if (lcs) { this.lc = 1; this.lcT = 3.5; } else if (this.lc) { this.lcT -= dt; if (this.lcT < 0 || thr < .4 || brk > .2 || hb > .3 || sp > 24) this.lc = 0; }
    // gas against the brake (or the handbrake) at a standstill: the undriven end is held, the driven end burns
    { const q = hb > .3 && thr > .5 && this.gear > 0 && sp < 9.5 && inp.steer * this.r > 0 ? Math.max(sstep(.2, .55, this.dnt), this.burn > .5 && Math.abs(inp.steer) > .6 || this.hn > .4 ? sstep(.25, .5, Math.abs(this.r)) : 0) : 0; this.hn = clamp((this.hn || 0) + clamp(q - (this.hn || 0), -dt * 6, dt * 9), 0, 1); hb *= 1 - this.hn; } // once it is going round, holding the drift button no longer drags the back wheels: it stays a clean donut
    this.burn += clamp((!lcs && thr > .5 && (brk > .3 || hb > .5) && sp < 3.2 && this.gear > 0 && !s.lock ? 1 : 0) - this.burn, -dt * 7, dt * 9); const burn = this.burn > .5;
    // the same two pedals on the move: the front brakes hold the speed down to a jog while the back tyres keep spinning. Let go of the brake and it launches
    { const go = !lcs && !burn && thr > .5 && brk > .3 && hb < .3 && this.gear > 0 && !s.lock && sp > 2.6 && sp < (this.rb > .1 ? 30 : 24) && Math.abs(vl) < Math.max(1.5, vf * .5) && this.dnt < .3 ? 1 : 0; this.rb = clamp(this.rb + (go ? 7 : -9) * dt, 0, 1); if (this.rb > .5) { this.rbv = this.rbv === undefined ? sp : Math.max(5.2, this.rbv - 3.4 * dt); } else this.rbv = undefined; } const roll_ = this.rb > .5;
    // everyday turning: at street-corner speeds, while you simply steer, the tyres hold on harder than real ones would, so a button can still take a street corner. It is gone by about 50 mph, where the car has nothing but its own rubber, and it eases away as the tail moves, so grip turns into sliding step by step instead of all at once
    { const a0 = sp > 3 ? Math.abs(Math.atan2(vl, Math.max(.1, vf))) : 0, on = help > .05 && inp.hb < .3 && this.dnt < .25 && this.wd < .05 && !this.di && this.gear > 0 && !(this.swg > .05) ? (1 - sstep(.05, .24, a0)) * sstep(.45, 1.1, this.slT ?? 9) * Math.min(1, Math.abs(inp.steer) * 1.3) * sstep(4, 9, sp) * (S.dsc === 2 ? 1 - .75 * sstep(.62, .92, inp.thr) : 1) : 0; this.gp = (this.gp || 0) + (on - (this.gp || 0)) * Math.min(1, dt * (on > (this.gp || 0) ? 9 : 4)); } const gb = 1 + lerp(GRIPUP.lo, GRIPUP.hi, sstep(GRIPUP.v0, GRIPUP.v1, sp)) * this.gp * Math.min(1, help * 1.25);
    // ---- steering: the wheel turns as far as the front tyres can use; in a slide the castor swings it towards where the car is going, and your hands work from there
    const u = inp.steer, au = Math.abs(u), be = sp > 1.5 ? Math.atan2(vl, vf) : 0, mx = Math.min(this.muF0, this.muR0) * gb * G * .96, sm = u_.lock;
    const rev = this.gear < 0 || vf < -.8 && sp < 4.5 || Math.abs(be) > 2.75, bk_ = !rev && sp > 4.5, bf = bk_ ? Math.atan2(vl + this.r * this.a, vf) : vf > .8 ? Math.atan2(vl + this.r * this.a, Math.max(vf, 1.6)) : 0, br = bk_ ? Math.atan2(vl - this.r * this.b, vf) : vf > .8 ? Math.atan2(vl - this.r * this.b, Math.max(vf, 1.6)) : 0; this.bfs += (bf - this.bfs) * Math.min(1, dt * 60);
    const loose = sstep(fwd ? .12 : .10, .26, Math.abs(br)) * sstep(2.2, 5.5, sp); this.sl += (loose - this.sl) * Math.min(1, dt * (loose > this.sl ? 16 : 7));
    const gripR = Math.min(sm, Math.atan(s.wb * mx / Math.max(sp * sp, 12)) + .135), hq = clamp(help * 1.25, 0, 1), hp = 1 - (1 - hq) ** 3, k = this.sl, fast = sstep(3.5, 9, sp), ab = Math.abs(be);
    // your hands in a slide: follow the road with the front wheels, ask them for a bit more or less bite with the arrow, and catch the swing before it runs away
    const chi = clamp((this.ay * Math.cos(be) - this.ax * Math.sin(be)) / Math.max(sp, 4), -2.4, 2.4), bite = u * lerp(sm, HANDS.bite * (S.analog ? 1.35 : 1) * (1 - HANDS.fade * hp * sstep(HANDS.f0, HANDS.f1, ab) * (u * be < 0 ? 1 : 0)), fast), rest = clamp(this.bfs * .14, -HANDS.rest, HANDS.rest), lead = HANDS.lead * hp * clamp(this.r - chi, -2, 2) * fast, cast = clamp(this.bfs * (.55 + .45 * u_.cast), -1.15, 1.15) * fast;
    // going in backwards: if the swing would carry the car past about 115 degrees, off the handbrake, off the gas and full opposite lock until the back tyres have caught it. With no gas asked for it is a plain handbrake turn and goes all the way round
    { const bd = (this.r - this.chi0) * (be > 0 ? -1 : 1), pred = ab + Math.max(0, bd) ** 2 / HANDS.ca, on = help > .05 && inp.thr > .3 && sp > 6.5 && !rev && ab > .3 && !fwd ? sstep(HANDS.c0, HANDS.c1, pred) : 0; this.ct += (on - this.ct) * Math.min(1, dt * (on > this.ct ? 26 : 5)); if (on >= 0 && help > .05 && inp.thr > .3 && sp > 8 && !fwd) hb *= 1 - sstep(HANDS.y0, HANDS.y1, Math.abs(this.r - this.chi0)); if (this.ct > .02) { hb *= 1 - this.ct; thr *= 1 - .97 * this.ct; } }
    // the drift button at speed: while it is held your hands turn in instead of catching the slide, so a long pull goes round past ninety for a reverse entry
    const yank = inp.hb > .3 && sp > 6 && !rev ? au * (1 - this.ct) * (1 - sstep(HANDS.y0, HANDS.y1, Math.abs(this.r - this.chi0))) * (1 - sstep(HANDS.e0, HANDS.e1, ab)) * (u * be <= .02 || ab < .1 ? 1 : 0) : 0; this.yk += (yank - this.yk) * Math.min(1, dt * (yank > this.yk ? 30 : 9));
    // left, right, left, right: while the back is out and your foot is in it, the arrow says which way the nose should point and how far. It answers at once, swings through the middle at one steady speed and settles at the angle instead of running past it. Keep holding one side and after a second it becomes a donut
    { const B = -be, key = au > .3 ? Math.sign(u) : 0, ok = help > .05 && !s.lock && !fwd && !rev && !inp.whl && this.gear > 0 && inp.hb < .3 && brk < .3 && this.burn < .3 && this.rb < .1 && this.air !== 1 && sp > 4 && vf > .8; if (key && key !== this.mk) { this.mk = key; this.mh = 0; } this.mh = key ? (this.mh || 0) + dt : Math.max(0, (this.mh || 0) - dt * .5);
      if (ok && Math.abs(B) > HANDS.m0 && inp.thr > .25 && k > .3) this.ml = .9; else this.ml = Math.max(0, (this.ml || 0) - dt * (ok && inp.thr > .12 ? 1 : 4)); this.mw = key ? .35 : Math.max(0, (this.mw || 0) - dt); /* hands off: the slide is left as it is */ const on = ok && this.ml > 0 && this.mw > 0 ? 1 - this.dnt : 0; this.mg = clamp((this.mg || 0) + clamp(on - (this.mg || 0), -7 * dt, 14 * dt), 0, 1); }
    // from one side straight over to the other: steer hard the other way in a slide and stay on the gas, and the car swings through the middle and slides on the far side. The front bites the whole way; the tail hangs on for the first half, which throws it, and lets go for the second
    { const D = this.swd || 0, y = -be * D, set = k > .35 && u * be > .05 && au > .86 && inp.thr > .25 && help > .05 && !fwd && !s.lock && !rev && sp > 5.5 && ab < 1.25 && this.dnt < .6; this.swt = set ? (this.swt || 0) + dt : Math.max(0, (this.swt || 0) - dt * 3); if (!D && this.swt > (S.analog ? HANDS.sa : HANDS.sk)) { this.swd = Math.sign(u); this.sw0 = 0; } if (D) { this.sw0 += dt; if (u * D < .45 || inp.thr < .12 || y > HANDS.sy || this.sw0 > 1.9 || sp < 4) { this.swd = 0; this.swt = 0; } } const g = this.swd && !(this.mg > .1) ? 1 : 0; this.swg = clamp((this.swg || 0) + (g ? 9 : -5) * dt, 0, 1); this.swl = this.swd || this.swl || 0; this.sww = this.swg * sstep(-.16, .04, -be * (this.swl || 0)); }
    // flicking the wheel the other way in the middle of a slide: full bite until the car has swung through
    this.csT = u * be > .06 && au > .8 ? (this.csT || 0) + dt : 0; const flip = u * this.r < -.02 && u * be > .06 ? au * k * fast * sstep(.55, .9, this.csT) * .5 : 0; this.fl += (flip - this.fl) * Math.min(1, dt * (flip > this.fl ? 24 : 7));
    this.chi0 = chi; let tgt = lerp(u * (S.analog ? Math.min(sm, gripR * 1.18) : gripR) - clamp(this.r - chi, -1.5, 1.5) * (fwd ? .16 : .085) * fast * hq, lerp(cast * .92, lerp(u * sm, cast - (rest + lead * (1 - .8 * this.fl)) * fast + bite * (1 + HANDS.snap * this.fl), hp), Math.max(au, hp)), k * (1 - .92 * this.yk)); // no help: hands off lets the castor swing the wheel, a turned wheel goes exactly where you put it
    // round and round: once the tail is out and the car turns on its nose, the front wheels come back to where they still bite instead of scrubbing along at full lock
    { const vfa = Math.hypot(vf, vl + this.r * this.a), g = Math.max(1 - sstep(4, 5.5, sp), sstep(HANDS.md, HANDS.md + .4, this.mh || 0)) * sstep(.45, 1.0, Math.abs(this.r)) * sstep(.12, .4, Math.abs(br)) * (1 - (this.di ? sstep(9, 12.5, sp) : sstep(7.5, 10, sp))) * (vf > -.3 && !fwd && !s.lock ? 1 : 0); this.dnt += (g - this.dnt) * Math.min(1, dt * 10); const w = this.dnt * au * sstep(HANDS.dv0, HANDS.dv1, vfa) * (u * this.r > 0 ? 1 : 0) * hp; if (w > .001 && this.wd < .5) tgt = lerp(tgt, clamp(this.bfs, -1, 1) + u * clamp(HANDS.dbite + HANDS.kb * (HANDS.db - ab) - HANDS.kr * (Math.abs(this.r) - HANDS.dr) + .55 * sstep(4.7, 7.5, sp) * (1 - sstep(.72, 1.0, ab)), -.3, .8), w); }
    // let go of the wheel in the middle of a donut and it opens up into a wide one: same angle, bigger circle, for as long as you stay on the gas
    { const go = !fwd && !s.lock && !rev && thr > .35 && brk < .1 && inp.hb < .3 && (au < .3 || u * this.r > 0) && help > .05 && (this.wd > .02 ? this.r * this.wdir > .02 && ab > .16 && sp < 16 : this.dnt > .35 && sp < 11 || this.wt > 0 && Math.abs(this.r) > .25 && ab > .18 && sp < 16 && this.r * be < 0) ? 1 - sstep(.62, .80, au) : 0; this.wt = this.wd > .5 ? 2.6 : this.wt - dt; if (this.wt > .1 && this.wd < .3 && au > .55 && u * be > -.35 && u * this.r > 0 && thr > .3 && !rev) tgt = lerp(tgt, clamp(this.bfs, -.9, .9) + u * clamp(.40 - .30 * (Math.abs(this.r) - 1.2), 0, .5), Math.min(1, (2.6 - this.wt) * 4)); if (go && (this.wd < .02 || this.r * this.wdir < -.5)) this.wdir = Math.sign(this.r) || 1; this.wd += clamp(go - this.wd, -5 * dt, 5 * dt); this.wm += clamp(1 - sstep(.15, .75, au) - this.wm, -2 * dt, 2 * dt); const wV = lerp(HANDS.tV, HANDS.wV, this.wm); this.wv_ = wV; if (this.wd > .001) { const D = this.wdir, rt = clamp(sp / lerp(HANDS.tR, HANDS.wR, this.wm), .75, lerp(1.75, 1.2, this.wm)), q = clamp(this.bfs, -1.15, 1.15) + D * clamp(HANDS.w0 + HANDS.wb * (HANDS.wB + .05 * (sp - wV) - ab) - HANDS.wr * (this.r * D - rt), -.45, .45) + (u * D < 0 ? u * .25 : 0); tgt = lerp(tgt, q, this.wd); } }
    if (this.swg > .01) tgt = lerp(tgt, clamp(this.bfs, -1, 1) + this.swl * HANDS.sb, this.swg);
    if (inp.whl) tgt = u * sm; else if (help < .05) tgt = lerp(k * cast * .92, u * sm, au); if (rev && !inp.whl) tgt = u * sm * .8; tgt = clamp(tgt, -sm, sm);
    if (help > .05 && au < .25 && !rev && k < .98 && !fwd) tgt += (1 - sstep(.04, .25, au)) * (1 - k) * (1 - this.wd) * sstep(1.5, 5, sp) * help * clamp(this.bfs * .85 - (this.r - chi) * .16, -.35, .35); // hands resting on the wheel: the castor follows the road, so a launch with the tyres spinning stays pointed ahead
    if (this.rb > .02 && help > .05) tgt = lerp(tgt, clamp(u * .55 + be * 1.25 - this.r * .42, -sm, sm), this.rb); // a rolling burnout balances on the front wheels: small corrections all the time
    if (fwd && this.shaft) tgt = clamp(tgt + clamp((this.w[1] - this.w[0]) * .004, -.03, .03) * help - clamp(this.shaft / 3200, -.3, 1) * .012 * Math.sin(this.x * .7 + this.z * .9), -sm, sm); // front-drive cars tug at the wheel under power
    if (this.mg > .01) tgt = lerp(tgt, clamp(clamp(this.bfs, -1.05, 1.05) + u * HANDS.mb, -sm, sm), this.mg);
    const wn = inp.whl ? 70 : 24 * s.hung.sr + (HANDS.wn - 24) * this.sl; this.stv += (wn * wn * (tgt - this.steer) - 2 * wn * this.stv) * dt; this.stv = clamp(this.stv, -12, 12); this.steer = clamp(this.steer + this.stv * dt, -sm, sm);
    // ---- suspension: the body rides on its springs, each wheel is a weight of its own bouncing between the spring and the tyre
    let sumF = 0, mp = 0, mq = 0; const cL = this._cl, _f = this._f, H = s.hung, U = this.u, UV = this.uv, tv = this.trv, KT = s.lock ? 260000 : 235000;
    for (let i = 0; i < 4; i++) {
      const top = this.y - s.h + this.wz[i] * this.pitch + this.wx[i] * this.roll, len = top - U[i];
      cL[i] = -len; this.comp[i] = this.gh[i] - top;
      const vlen = this.vy + this.wz[i] * this.vp + this.wx[i] * this.vq - UV[i];
      const va = Math.abs(vlen), dv = Math.sign(vlen) * (va < .30 ? va : .30 + (va - .30) * .34); // digressive dampers: firm in slow roll and pitch, soft over sharp bumps
      let f = this.F0[i] - this.k[i] * (len - this.lift[i]) - this.c[i] * (vlen > 0 ? 1.18 : .88) * dv; // rebound firmer than bump
      if (-len > tv[0]) { const o = -len - tv[0]; f += o * 60000 + o * o * 2.2e6; } if (len > tv[1]) f = Math.max(-9000, -(len - tv[1]) * 90000 - vlen * 900); else if (f < 0) f = 0;
      _f[i] = f;
    }
    const ak = 1 - .9 * this.bk, af = this.arbF * ak * (cL[0] - cL[1]), ar = this.arbR * ak * (cL[2] - cL[3]);
    _f[0] += af; _f[1] -= af; _f[2] += ar; _f[3] -= ar;
    const down = .61 * s.cl * vf * vf, gaX = this.ax * s.mass * s.h / s.wb * (1 - H.pf), gaY = this.ay * s.mass * s.h / s.tf * .5 * (1 - H.rf);
    // axle hop: hard on the gas with the driven tyres right on the edge, they grab and let go in time with the wheel bouncing on its tyre. Spin them up or ease off and it stops
    const q0 = fwd ? 0 : 2, rh = Math.max(this.rho[q0], this.rho[q0 + 1]), hopOn = H.hop > 0 && thr > .55 && sp > .3 && sp < 15 && !this.dnt && this.burn < .5 && this.rb < .5 && this.gear > 0 && this.gear < 3 ? sstep(.95, 1.5, rh) * (1 - sstep(2.6, 5, rh)) : 0; this.hopA += (hopOn * H.hop - this.hopA) * Math.min(1, dt * (hopOn > this.hopA ? 9 : 5));
    let on = 0;
    for (let i = 0; i < 4; i++) {
      const f = _f[i]; sumF += f; mp += f * this.wz[i]; mq += f * this.wx[i];
      const df = this.gh[i] - U[i]; let ft = df < -.03 ? 0 : Math.max(0, this.F0[i] + KT * df + 420 * (this.gv[i] - UV[i]));
      let ex = 0; if (this.hopA > .02 && (i > 1) === (q0 > 1)) { const am = .010 * this.hopA; ex = this.hopA * (UV[i] * (11500 * (1 - (df / am) ** 2 * .25)) + (i & 1 ? 90 : -90)); ex = clamp(ex, -4200, 4200); }
      UV[i] += clamp((ft - f + ex) / H.un, -2600, 2600) * dt; UV[i] = clamp(UV[i], -4.5, 4.5); U[i] += UV[i] * dt; if (U[i] < this.gh[i] - .055) { U[i] = this.gh[i] - .055; if (UV[i] < 0) UV[i] = 0; }
      if (ft > 0) { on++; ft += down / 4 + (i < 2 ? -gaX : gaX) / 2 + (i & 1 ? gaY : -gaY); }
      this.Fz[i] = ft > 0 ? ft : 0;
    }
    this.air = on ? 0 : this.air + dt;
    // ---- drivetrain
    const fin = s.final * u_.final, gr = this.gear > 0 ? s.gears[this.gear - 1] * fin : this.gear < 0 ? -s.rev * fin : 0;
    const wr = (this.w[2] + this.w[3]) / 2, wfr = (this.w[0] + this.w[1]) / 2, wd = fwd ? wfr : wr, Rd = fwd ? s.rf : s.rr;
    let rpm = this.we * 30 / PI;
    // assists read the same slip the tyres feel and lean in bit by bit
    const vs = wd * Rd * Math.sign(gr || 1) - Math.abs(vf), slip = Math.max(0, vs) / Math.max(Math.abs(vf), 3), yb = this.yb; yb[0] = yb[1] = yb[2] = yb[3] = 0;
    let want = 1; if (tcl > 0 && !burn && !roll_ && thr > .05) { const lim = lerp(.95, .09, (tcl - 1) / 9) * (1 + .8 * this.sl); want = clamp(1 - (slip - lim) / (lim * 1.6 + .22), .10, 1); }
    this.tcf += clamp(want - this.tcf, -dt * 7, dt * 3.5); this.tcOn = Math.max(0, this.tcOn - dt * 3); if (this.tcf < .86 && thr > .1) this.tcOn = 1; if (tcl === 0) this.tcf = 1; if (this.lc) { const rt = awd ? 4300 : fwd ? 3000 : 3500; this.tcf = lcs ? clamp((rt - rpm) / 500, 0, 1) : clamp(1 - (slip - (awd ? .16 : .11)) / .16, .16, 1); }
    // an on/off button is a crude pedal: once the tyres are well past the road, ease it the way a foot would. More speed, less spare spin
    let foot = 1; if (!S.analog && !burn && !roll_ && !this.lc && tcl < 6 && help > .05) { let room = lerp(HANDS.room0, HANDS.room1, sstep(3, 15, sp)) * (1 - .4 * sstep(.6, 1, ab) * fast) + 12 * sstep(.7, 1.4, Math.abs(this.r)) * (1 - fast); room = lerp(room, HANDS.droom - 3.5 * sstep(4.7, 7.5, sp), this.dnt); room = lerp(room, lerp(HANDS.troom, HANDS.wroom, this.wm) * (1 - sstep(this.wv_ + .5, this.wv_ + 3, sp) * .9), this.wd); if (this.wt > 0 && this.wd < .5) room = lerp(room, -2, sstep(7.5, 9.5, sp) * sstep(0, .5, this.wt)); foot = clamp(1 - (vs - room) / 7.5, .34 - .26 * this.dnt, 1); foot = lerp(1, foot, help); } this.ft += (foot - this.ft) * Math.min(1, dt * 9);
    this.dscf = 1; this.dscOn = Math.max(0, this.dscOn - dt * 3);
    if (dsc < 2 && sp > 4 && vf > 0 && hb < .3) { // stability control brakes one front wheel, and only as much as the slide calls for
      const bl = dsc ? .42 : .075, rt = clamp(sp * Math.tan(this.steer) / s.wb, -mx / sp, mx / sp), ex = Math.max(0, Math.abs(be) - bl) * (dsc ? 1.5 : 5), ey = dsc ? 0 : Math.max(0, Math.abs(this.r) - Math.abs(rt) - .10) * .7, q = clamp(ex + ey, 0, 1) * sstep(4, 9, sp);
      if (q > .02) { const side = (ex > .02 ? -Math.sign(be) : Math.sign(this.r)) > 0 ? 1 : 0; yb[side] = q * (dsc ? 1500 : 2900) * Math.max(1, s.mass / 1500); this.dscf = 1 - q * (dsc ? .35 : .8); if (q > .15) this.dscOn = 1; } }
    // clutch engagement
    let eng = 1;
    if (this.shiftT > 0) {
      this.shiftT -= dt; const p = 1 - this.shiftT / s.shift; eng = p < .5 ? .25 : .6;
      if (p > .4 && this.gear !== this.nextGear) this.gear = this.nextGear;
      if (this.shiftT <= 0) this.shiftT = 0;
    }
    const roadRpm = Math.abs(wd * gr) * 30 / PI;
    if (gr === 0) eng = 0; else { const roll = sstep(850, 1900, roadRpm); if (roll < 1) eng = Math.min(eng, Math.max(roll, clamp((rpm - lerp(Math.max(850, s.idle + 210 + (this.idu || 0)), 1250, thr)) / lerp(900, 1400, thr), thr > .02 ? .11 : 0, 1))); }
    if (hb > .3 && !burn && !fwd && (S.auto || roadRpm < 1100)) eng *= awd ? .3 : 0;
    if (lcs) eng = 0; else if (this.lc && this.lcT > 3.2) eng = Math.max(eng, .55); eng *= 1 - inp.clutch; this.clutchE += clamp(eng - this.clutchE, -dt * 40, dt * (inp.clutch > .5 ? 40 : 13));
    // engine
    const boostT = thr > .15 ? clamp((rpm - 1100) / 1700, 0, 1) * thr : 0;
    this.boost += (boostT - this.boost) * dt / (boostT > this.boost ? s.turbo * lerp(2, .7, clamp(rpm / 5000, 0, 1)) : .09);
    if (!s.turbo) this.boost = 1; // nothing to spool
    this.shK += ((this.shiftT > 0 && this.shiftDir > 0 ? .30 : 1) - this.shK) * (1 - Math.exp(-dt * (this.shiftT > 0 ? 45 : 14))); thr *= this.shK; if (this.shiftT > 0 && this.shiftDir > 0) ; else if (this.shiftT > 0 && this.shiftDir < 0) thr = Math.max(thr, .65);
    if (this.ign === 0) { eng = 0; this.clutchE = 0; thr = 0; }
    let te = 0; const full = interp(s.torque, rpm) * (.56 + .44 * this.boost), drag = 18 + rpm * .0085, hold_ = (14 + rpm * .0125) * H.eb * (.55 + this.tpk / 1300);
    if (rpm > s.limiter) this.lim = true; else if (rpm < s.limiter - (s.limh || 170)) this.lim = false;
    const cut = this.lim || (vf > s.vmax && this.gear > 0) ? 0 : 1, th = Math.pow(thr, 1.25) * this.tcf * this.dscf * this.ft;
    this.thrA = th * cut; te = full * th * cut - lerp(hold_, drag * .4, Math.min(1, th * 1.6));
    { const id = s.idle + 60 + (this.idu || 0); if (rpm < id) te += (id - rpm) * 1.1; } if (this.hold > 0) { this.hold -= dt; te = Math.max(te, 0); } if (this.we < 40) this.we = 40;
    // clutch torque (sync with capacity)
    const Iax = fwd ? this.Iw[0] + this.Iw[1] : this.Iw[2] + this.Iw[3] + (awd ? this.Iw[0] + this.Iw[1] : 0), ieq = gr ? Iax / (gr * gr) : 1e-6;
    let tc = 0; if (gr) { const cap = 980 * this.clutchE; tc = clamp((this.we - wd * gr) / dt * (s.Ie * ieq / (s.Ie + ieq)) * .9 + te * ieq / (s.Ie + ieq), -cap, cap); }
    this.we += (te - tc) / s.Ie * dt; if (this.ign === 0) this.we = this.igw || 0;
    this.shF += (tc * gr * .93 - this.shF) * (1 - Math.exp(-dt * 30)); const shaft = this.shF; // drive shafts wind up a little, so shifts arrive as a push and not a knock
    // centre clutch: sends a share forward and drags the two axles towards one speed. In 4WD Sport it opens up when the front wheels are turned hard at low speed or into a slide, so the back end is free to come round
    let tfr = fwd ? shaft : 0; if (awd && !burn && !roll_ && !(hb > .3)) { const m1 = this.di && S.drive ? 1 : S.drive, free = this.di && m1 ? 0 : m1 ? 1 - .88 * sstep(.22, .50, Math.abs(this.steer)) * (1 - sstep(8, 17, sp)) : 1, share = clamp(u_.front * (m1 ? .5 : 1), 0, .6) * free, cap = (m1 ? 1100 : 2600) * (.4 + 1.6 * u_.front / .36); tfr = clamp(shaft * share + (m1 ? 13 * free : 70) * (wr * s.rr / s.rf - wfr), -cap, cap); }
    // plate-type limited slip across the driven axle: a preload, ramps that clamp harder the more torque goes through them (their own angle on and off the gas), and solid when wound right up.
    // Wide open it splits torque evenly, so the lightly loaded inside wheel spins the drive away; locked, both wheels turn as one and the axle has to scrub round
    const trr = shaft - tfr, pw = shaft * Math.sign(gr || 1) > 0, ramp = pw ? u_.diff : u_.coast, solid = u_.diff > .97, pre = 20 + 130 * Math.max(u_.diff, u_.coast), diff = (a, b, t) => { const c = solid ? 9000 : pre + Math.abs(t) * (.04 + .92 * ramp) * .5; return clamp((a - b) * 130, -c, c); };
    const lf = fwd ? diff(this.w[0], this.w[1], tfr) : awd ? clamp((this.w[0] - this.w[1]) * 40, -70, 70) : 0, lr = fwd ? 0 : diff(this.w[2], this.w[3], trr), T = this._T; T[0] = tfr / 2 - lf; T[1] = tfr / 2 + lf; T[2] = trr / 2 - lr; T[3] = trr / 2 + lr;
    this.shaft = shaft; this.tqn += (clamp(tc / this.tpk, -.4, 1.2) - this.tqn) * Math.min(1, dt * 24);
    // ---- tyres
    let FX = 0, FZ = 0, MY = 0, Flat = 0, Flong = 0; const wet = S.grip ?? (S.wet ? .7 : 1), cp = this.cp;
    this.rg = ((this.gh[0] + this.gh[2]) - (this.gh[1] + this.gh[3])) / 2 / s.tf; this.absOn = Math.max(0, this.absOn - dt * 4); this.abT = ((this.abT || 0) + dt) % 100; const ts = Math.tan(clamp(this.steer, -1.05, 1.05)), ackA = this._ak ??= [0, 0]; for (let i = 0; i < 2; i++) ackA[i] = this.steer + .8 * (Math.atan(s.wb * ts / Math.max(s.wb + (i ? 1 : -1) * s.tf / 2 * ts, .6)) - this.steer) * (1 - sstep(8, 18, sp)); // the inside wheel turns in further, as the steering arms make it
    for (let i = 0; i < 4; i++) {
      const R = this.R[i], fr = i < 2, q = this.surf[i], Fz = this.Fz[i];
      const pvl = vl + this.r * this.wz[i], pvf = vf - this.r * this.wx[i];
      const jn = clamp(this.comp[i], -.06, .06), side = i & 1 ? 1 : -1, a = (fr ? ackA[i] : 0) + side * (u_.toe[fr ? 0 : 1] + jn * (fr ? H.bf : H.br)), sa = Math.sin(a), ca = Math.cos(a), kx = u_.kx[fr ? 0 : 1], ky = u_.ky[fr ? 0 : 1] * (fr ? 1 + .05 * (u_.cast - 1) * Math.min(1, Math.abs(a) * 2) : 1) * (1 - .011 * Math.max(0, (this.cb[i] = (fr ? u_.camF : u_.camR) - jn * 26 + side * (this.roll - this.rg) * 50) * (this.sa[i] * side > 0 ? 1 : 0) + .6) ** 2);
      const wf = pvl * sa + pvf * ca, wl = pvl * ca - pvf * sa, aw = Math.abs(wf);
      // grip: load, surface, water, how warm the rubber is and how hard it is blown up
      const fzn = clamp(Fz / 4600, .05, 2.6), tt = this.temp[i], pk_ = this.pk[i], dp = this.psi[i] - 36, heat = 1 - .10 * sstep(70, 8, tt) - .10 * sstep(135, 230, tt), mu = (fr ? this.muF0 : this.muR0 * (1 + .34 * (this.cg || 0)) * (1 - HANDS.sg * (this.sww || 0))) * gb * q.mu * wet * heat * this.pg[i] * (1 - .15 * this.wear[i]) * (1.045 - .085 * (fzn - .55)), ls = q.loose || 0;
      const kp = .105 * cp.soft * pk_ * (1 + .25 * (fzn - 1)) * (1 + ls), ap = (fr ? .150 : .158) * cp.soft * pk_ * (1 + .18 * (fzn - 1)) * (1 + ls);
      // relaxation (implicit)
      const Lx = .21, Ly = .50, vsl = this.w[i] * R - wf, d = Math.max(aw, .6);
      this.sk[i] = (this.sk[i] + vsl * dt / Lx) / (1 + d * dt / Lx); this.sa[i] = (this.sa[i] - wl * dt / Ly) / (1 + Math.max(aw, Math.abs(vsl) * .6, .6) * dt / Ly);
      this.sk[i] = clamp(this.sk[i], -3, 9); this.sa[i] = clamp(this.sa[i], -4, 4);
      // near the limit the two slips are weighed by stiffness; once the patch is sliding, friction simply opposes the way the rubber moves over the road
      const X0 = this.sk[i] / kp, Y = (this.sa[i] - wl * .05 * (1 - sstep(2, 6, aw))) / ap, r0 = Math.hypot(X0, Y), gs = sstep(1.1, 3.2, r0), rr = r0 || 1e-6;
      const sv = Math.hypot(vsl, wl), fall = (1 - cp.fall * sstep(1.3, 6, r0) - KIN.a * sstep(KIN.v0, KIN.v1, sv)) * ((burn || roll_) && (fwd ? fr : !fr) ? burn ? .58 : .66 * (Math.min(.54, fwd ? 1 - s.frontW : s.frontW) / .54) ** 2 : 1), F = mu * Fz * curve(Math.min(r0, 1.6)) * fall;
      const sq = Math.max(sv, .05), dx = lerp(X0 / rr, vsl / sq, gs), dy = lerp(Y / rr, -wl / sq, gs), dn = Math.hypot(dx, dy) || 1; let Fx = F * dx / dn * kx, Fy = F * dy / dn * ky; if (fr) { if (!i) this.st_ = 0; this.st_ -= Fy * (.040 * Math.max(-.05, 1 - Math.min(r0, 3) / 1.5) + .026 * u_.cast); }
      this.lat[i] += (Math.abs(wl) / sq - this.lat[i]) * Math.min(1, dt * 30); this.rho[i] = r0; this.fx[i] = Fx; this.fy[i] = Fy; this.slipV[i] = sv * sstep(.85, 1.9, r0) * (Fz > 200 ? 1 : 0);
      // rubber heats with the power it scrubs away and cools in the air
      this.temp[i] += (F * sv * sstep(.6, 1.4, r0) * .00082 * cp.heat * (1 - dp * .012) - (tt - 24 - 30 * Math.min(1, sp / 22) * (1 - dp * .02)) * (.020 + .0016 * sp)) * dt; if (this.temp[i] > 290) this.temp[i] = 290; if (S.worn) this.wear[i] = Math.min(1, this.wear[i] + F * sv * sstep(.8, 2, r0) * 1.6e-8 * cp.heat * dt);
      // wheel spin
      let w = this.w[i] + (T[i] - Fx * R - this.w[i] * (.05 + q.drag * 1.2)) / this.Iw[i] * dt;
      let tb = (lcs ? 1.3 : brk) * s.brake * this.fade * u_.bp * (fr ? u_.bias : 1 - u_.bias) / 2 + yb[i]; const drv = fwd ? fr : awd ? true : !fr; if (burn) tb = (fwd ? !fr : fr) ? s.brk0 * (fwd ? .5 : lerp(.5, HANDS.bs, sstep(.25, .9, au)) + .3 * sstep(2.1, 3.0, sp) * (hb > .5 ? 1 - sstep(.4, .85, au) : 1)) : 0; else if (roll_) tb = (fwd ? !fr : fr) ? s.brk0 * clamp(.10 + (sp - this.rbv) * .22, 0, .5) : 0;
      if (S.abs && brk > .05 && sp > 2.2 && !burn) {
        // the computer holds each wheel right at the edge: turning just slower than the road, less so when the same tyre is also busy cornering, and it lets the pedal pulse while it does
        const yq = Math.min(1, Math.abs(this.sa[i] / ap)), tg = kp * (fr ? 1 : .86 * (1 - .80 * yq)) * Math.sqrt(Math.max(.10, 1 - yq * yq)), room = Math.max(tg * aw, fr ? .35 : .15) / R, e = clamp(((wf - w * R) * Math.sign(wf) / R - room) / room, -1, 2.5), hold = Math.abs(this.fx[i]) * R * (1 - .30 * e) + (e < 0 ? -260 * e : 0); let p = 1;
        if (hold < tb) { p = Math.max(.06, hold / tb); this.absOn = 1; p *= 1 - .13 * Math.max(0, Math.sin(this.abT * 88 + i * 1.7)); } this.absP[i] = p; tb *= p;
      } else this.absP[i] = 1;
      if (!fr && !(burn && drv)) tb += hb * 4200;
      if (brk > .02 && sp < .4 && thr < .05) tb += 1500;
      const dw = tb / this.Iw[i] * dt; w = Math.abs(w) <= dw ? 0 : w - Math.sign(w) * dw;
      this.w[i] = w;
      // to car frame
      Fx -= Math.sign(wf) * Fz * (.012 * (1 - clamp(dp, -12, 8) * .025) + q.drag * .16) * sstep(0, 1.2, aw);
      const fl = Fx * sa + Fy * ca, ff = Fx * ca - Fy * sa;
      Flat += fl; Flong += ff; MY += this.wz[i] * fl - this.wx[i] * ff;
      FX += -Fz * this.gx[i]; FZ += -Fz * this.gz[i];
    }
    const w_ = this.wind, sy_ = Math.sin(this.yaw), cy_ = Math.cos(this.yaw), avf = vf - (w_ ? w_.x * sy_ + w_.z * cy_ : 0), avl = vl - (w_ ? w_.x * cy_ - w_.z * sy_ : 0), dg = .61 * s.cda * Math.hypot(avf, avl) * (1 - .34 * (this.draft || 0)); if (sp > 1) { Flong -= dg * avf; Flat -= dg * avl * 1.6; }
    this.satN = (this.satN || 0) + (this.st_ / (s.mass * G * s.frontW * .046) * clamp(s.mass / 1650, .8, 1.25) - (this.satN || 0)) * Math.min(1, dt * 60); // how hard the front tyres twist the steering: trail times side force. It fades as they start to slide
    const axc = Flong / s.mass, ayc = Flat / s.mass; this.ax += (axc - this.ax) * Math.min(1, dt * 60); this.ay += (ayc - this.ay) * Math.min(1, dt * 60);
    FX += Flong * sn + Flat * cs; FZ += Flong * cs - Flat * sn;
    { const k = 1 - HANDS.dsl * (S.analog ? .5 : 1) * (this.cd || 0) * (1 - sstep(9, 13, sp)); FX *= k; FZ *= k; } // the same donut, turned a touch slower
    this.vx += FX / s.mass * dt; this.vz += FZ / s.mass * dt;
    // holding a drift: the stick, the arrows or the wheel ask for an angle. Into the corner is more, let go is steady, against it is less, all the way back to straight. The tail moves there at a speed you can follow instead of whipping from side to side
    { const a = Math.abs(be), d = be > 0 ? -1 : 1, on = help > .05 && !s.lock && !fwd && !rev && sp > 5.5 && inp.hb < .3 && this.wd < .02 && !this.di && this.burn < .3 && this.rb < .1 && this.air !== 1 ? (1 - Math.min(1, this.dnt * 2.4)) * Math.min(1, help * 1.25) * (1 - (this.mg || 0)) : 0; this.slT = a > .24 && sp > 5 ? 0 : (this.slT ?? 9) + dt;
      if (on > 0) { const uu = u * d, act = sstep(.09, .26, a) * (1 - sstep(1.4, 1.7, a)); if (act > 0) { const gas = sstep(.12, .45, inp.thr), top = u_.da * lerp(.82, 1.04, sstep(.35, 1, inp.thr)), at = gas * (uu >= 0 ? lerp(HANDS.a0, HANDS.a1, uu) * top : lerp(HANDS.a0 * top, -.04, Math.min(1, -uu * 1.12))), want = chi + d * clamp((at - a) * HANDS.ag, -HANDS.out * u_.sw, HANDS.in * u_.sw), al = HANDS.al * u_.sw * dt; this.r += clamp((want - this.r) * Math.min(1, dt * HANDS.ak), -al, al) * act * on; } /* how far out depends on the steering lock and on your foot, how fast on how much car there is to swing */
        if (this.slT < .7 && a < .26) { const q = (1 - sstep(.3, .7, this.slT)) * (1 - act), e = this.r - chi, l = HANDS.set; if (Math.abs(e) > l) this.r -= clamp((e - Math.sign(e) * l) * Math.min(1, dt * 10), -HANDS.al * dt, HANDS.al * dt) * q * on; } } if (a > .24 && u * be > .06 && au > .25) this.caught = .9; else if (a < .24 || u * be <= 0) this.caught = Math.max(0, (this.caught || 0) - dt); this.cg = (this.cg || 0) + ((on > 0 && this.caught > 0 && a < .30 && sp > 5 ? Math.min(1, this.caught / .35) : 0) - (this.cg || 0)) * Math.min(1, dt * 9); }
    // a handbrake turn goes round the corner instead of sailing across the junction: while the back is out the car is drawn towards where its nose points, and scrubs off speed doing it. On the gas it holds back, so a pull to start a drift still gives you the drift
    { const h = inp.hb > .3 && sp > 5 && !s.lock && this.gear > 0; this.hbq = h ? .55 : Math.max(0, (this.hbq || 0) - dt); this.hbt = h ? (this.hbt || 0) + dt : this.hbq ? this.hbt : 0; const a = Math.abs(be); if (h && help > .05 && this.dnt < .4 && a < 1.1) { const q = au * sstep(5, 9, sp) * (1 - .6 * sstep(.45, .9, inp.thr)); this.r += Math.sign(u) * q * 6.5 * dt * Math.max(0, 1 - this.r * Math.sign(u) / 2.35); const z = 1 - .30 * q * dt; this.vx *= z; this.vz *= z; } if (this.hbq > 0 && help > .05 && this.dnt < .5 && a > .08 && a < 1.6 && vf > 0) { const w = (1 - .95 * sstep(.35, .6, this.hbt) * sstep(.8, .95, inp.thr)) * Math.min(1, this.hbq / .3) * lerp(1, .5, sstep(.45, .9, inp.thr)) * sstep(.08, .40, a) * (1 - sstep(1.15, 1.55, a)), d = Math.min(a, Math.min(3.4, 2.3 * G / Math.max(sp, 4)) * w * dt) * (be > 0 ? -1 : 1), c = Math.cos(d), n = Math.sin(d), k = 1 - .55 * w * dt, X = this.vx; this.vx = (X * c + this.vz * n) * k; this.vz = (this.vz * c - X * n) * k; } }
     this.r += (MY / s.Izz - this.r * (.06 + .004 * sp)) * dt;
    if (this.mg > .01) { const B = -be, A = HANDS.mA * Math.sqrt(u_.da) * lerp(1, .62, sstep(17, 34, sp)) * sstep(.1, .5, inp.thr), t = au > .06 ? u * A : clamp(B, -HANDS.mN, HANDS.mN) * sstep(.1, .4, inp.thr), want = chi + clamp((t - B) * HANDS.mK, -HANDS.mV * u_.sw, HANDS.mV * u_.sw); this.r += clamp((want - this.r) * (1 - Math.exp(-dt * HANDS.mR)), -HANDS.mT * dt, HANDS.mT * dt) * this.mg; }
    // a donut goes in once and stays in: the first swing is caught at the angle it should hold, and after that the angle no longer rocks back and forth. How fast and how wide is still up to the tyres and your foot
    { const on = help > .05 && !fwd && !s.lock && this.gear > 0 && inp.thr > .3 && brk < .3 && hb < .5 ? Math.max(this.wd, this.dnt * (u * this.r > 0 ? au : 0)) : 0; this.cd = (this.cd || 0) + (on - (this.cd || 0)) * Math.min(1, dt * (on > (this.cd || 0) ? 9 : 4)); const v2 = this.vx * this.vx + this.vz * this.vz, q = (FX * this.vz - FZ * this.vx) / s.mass / Math.max(v2, 1); this.cq = (this.cq || 0) + (clamp(q, -3, 3) - (this.cq || 0)) * Math.min(1, dt * 22);
      if (this.cd > .02 && v2 > .6) { let B = this.yaw - Math.atan2(this.vx, this.vz); B -= Math.round(B / (2 * PI)) * 2 * PI; const D = Math.sign(this.r) || 1, bt = D * lerp(HANDS.cb, HANDS.wB, this.wd), rt = this.cq + clamp((bt - B) * HANDS.cp, -1.5, 1.5); this.r += (rt - this.r) * (1 - Math.exp(-dt * HANDS.ck * this.cd * hp * sstep(.6, 6, v2))); } }
    if (sp < .25 && thr < .02 && Math.abs(this.vx) + Math.abs(this.vz) < .3) { const k = Math.exp(-dt * 9); this.vx *= k; this.vz *= k; this.r *= k; }
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.r * dt;
    // ---- body motion
    this.vy += (sumF / s.mass - G) * dt; this.vp += (mp + Flong * s.h * u_.hk * H.pf) / this.Ip * dt; this.flr = (this.flr || 0) + (Flat - (this.flr || 0)) * Math.min(1, dt * lerp(60, 8, sstep(1.5, 4, sp + Math.abs(this.r) * 2.5))); this.vq += (mq + this.flr * s.h * u_.hk * H.rf + (H.tw ? H.tw * (this.twl = (this.twl || 0) + (clamp(te - tc, -260, 700) - (this.twl || 0)) * Math.min(1, dt * 16)) * 1.7 * (1 - sstep(.8, 3, sp)) * (1 - sstep(.25, .6, Math.abs(this.r))) : 0)) / this.Ir * dt; // a lengthways engine rocks the body when it is blipped: the crank speeding up pushes back on its mounts
    if (!on) { this.vp *= 1 - dt * .3; this.vq *= 1 - dt * .3; }
    else { const calm = (1 - this.bk) * sstep(1.2, 4, sp + Math.abs(this.r) * 2.5); this.vq -= this.vq * Math.min(.5, dt * lerp(BODY.q0, 13, this.sl) * calm); this.vp -= this.vp * Math.min(.5, dt * lerp(BODY.p0, 4.5, this.sl) * calm); } // it leans into a slide and stays there: one smooth roll, no swaying back and forth
    this.y += this.vy * dt; this.pitch += this.vp * dt; this.roll += this.vq * dt;
    this.pitch = clamp(this.pitch, -.7, .7); this.roll = clamp(this.roll, -.7, .7);
    if (!Number.isFinite(this.x + this.z + this.yaw + this.we)) this.reset(this.sx || 0, this.sz || 0, 0);
  }
  // impulse at a world point with normal (nx,nz) pointing out of the obstacle
  hit(px, pz, nx, nz, depth, e = .22, fr = .3, m2 = 0, v2x = 0, v2z = 0) {
    this.x += nx * depth; this.z += nz * depth;
    // a shallow hit scrapes: less bounce, little drag, and the body lines up with what it is rubbing along
    const Vx = this.vx - v2x, Vz = this.vz - v2z, V = Math.hypot(Vx, Vz), inc = V > 1 ? Math.abs(Vx * nx + Vz * nz) / V : 1, gl = clamp((.72 - inc) / .34, 0, 1); e *= 1 - .8 * gl; fr *= 1 - .82 * gl; const r0 = this.r;
    const rx = px - this.x, rz = pz - this.z, vx = this.vx + this.r * rz - v2x, vz = this.vz - this.r * rx - v2z, vn = vx * nx + vz * nz;
    if (vn >= 0) return 0;
    const im = 1 / this.s.mass, ii = 1 / this.s.Izz, cn = rz * nx - rx * nz, k = im + cn * cn * ii + (m2 ? 1 / m2 : 0), j = -(1 + e) * vn / k;
    const tx = -nz, tz = nx, vt = vx * tx + vz * tz, ct = rz * tx - rx * tz, jt = clamp(-vt / (im + ct * ct * ii), -fr * j, fr * j);
    this.vx += (nx * j + tx * jt) * im; this.vz += (nz * j + tz * jt) * im; this.r += (cn * j + ct * jt) * ii * (1 - .9 * gl); this.r = clamp(this.r, -3.6, 3.6);
    if (gl > 0) { const ta = Math.atan2(-nz, nx), t2 = Math.cos(ta - this.yaw) < 0 ? ta + PI : ta; let da = t2 - this.yaw; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; if (Math.abs(da) < .9) { this.r += gl * (clamp(da * 5, -1.6, 1.6) - this.r) * .35; } } void r0;
    return j / this.s.mass;
  }
}
