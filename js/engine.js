// Engine sound from first principles: every cylinder's blow-down pulse is fired at its real crank angle,
// sent down its bank's exhaust pipe (a waveguide with reflections), and mixed with the intake roar and gas noise.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const ENG = {
  // 60 degree V12: the banks fire alternately every 60 degrees, so each bank howls like a straight six. Short open pipes, no turbos to muffle it
  v12: { rise: .00005, bal: .46, banks: [[0, 120, 240, 360, 480, 600], [60, 180, 300, 420, 540, 660]], hdr: [.62, .665], pipe: [1.02, 1.12], refl: .60, damp: .30, tail: .48, sat: 3.6, rasp: .34, intake: .34, inF: [430, 980, 1850, 3150], dull: 0, base: [950, 1700, 2600, 3600, 4700, 5900, 7100, 8300], jit: .06 },
  // straight six with two turbines in the way: rounder and quieter up top
  i6: { rise: .00012, bal: 1, banks: [[0, 120, 240, 360, 480, 600]], hdr: [.55], pipe: [2.1], refl: .55, damp: .52, tail: .40, sat: 2.8, rasp: .20, intake: .14, inF: [320, 760, 1500, 2600], dull: .42, base: [900, 1800, 3000, 4600, 6400], jit: .08 },
  // cross-plane V8: each bank's pulses come unevenly, which is where the burble comes from
  v8: { rise: .00010, bal: .85, banks: [[0, 270, 450, 540], [90, 180, 360, 630]], hdr: [.75, .82], pipe: [1.95, 2.15], refl: .64, damp: .50, tail: .42, sat: 3.4, rasp: .24, intake: .18, inF: [240, 620, 1250, 2300], dull: .36, base: [750, 1500, 2600, 4000, 5800], jit: .10 }
};
export function engineLoop(sp, rpm, load, sr, seed) { // one seamless loop of steady running
  const cyc = Math.max(1, Math.round(sr * 120 / rpm)), nC = Math.max(2, Math.round(.46 * sr / cyc)), N = cyc * nC, out = new Float32Array(N), warm = Math.ceil(sr * .16 / cyc) * cyc; let s = seed * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const T = N, ex = new Float32Array(T), env = new Float32Array(T), noise = new Float32Array(T); for (let i = 0; i < T; i++) noise[i] = rnd() * 2 - 1;
  const deg = cyc / 720, tr = sr * sp.rise, t1 = sr * lerp(.00085, .00042, clamp(rpm / 8000, 0, 1)), blow = Math.min(150 * deg, t1 * 7), push = 170 * deg, mix = new Float32Array(T), inn = new Float32Array(T);
  sp.banks.forEach((B, b) => {
    ex.fill(0); const cylA = B.map(() => 1 + (rnd() - .5) * sp.jit * 2.2), cylT = B.map(() => (rnd() - .5) * 2.2 * deg); for (let c = 0; c < nC; c++) B.forEach((a, k) => {
      const o = c * cyc + a * deg + cylT[k], A = cylA[k] * (1 + (rnd() - .5) * sp.jit), i0 = Math.ceil(o); // sharp blow-down as the valve cracks open, then the piston pushing the rest out
      for (let i = i0; i < o + push; i++) { const t = i - o, j = ((i % T) + T) % T, p = t < blow ? (1 - Math.exp(-t / tr)) * Math.exp(-t / t1) * 1.5 : 0, q = Math.sin(Math.PI * t / push); ex[j] += A * (p * (load ? 1 : .42) + q * q * (load ? .26 : .20)); env[j] += A * (p + q * .22); }
      const oi = o + 95 * deg; for (let i = Math.ceil(oi); i < oi + 190 * deg; i++) { const t = (i - oi) / (190 * deg), j = ((i % T) + T) % T; inn[j] -= (b ? sp.bal * .9 : 1) * A * Math.pow(Math.sin(Math.PI * t), 1.6) * (.7 + .3 * Math.sin(Math.PI * 5 * t)); } // valve overlap: the intake side breathing
    });
    // header into collector and tail pipe: two delay lines with inverted, damped reflections
    const cs = lerp(500, 610, clamp(rpm / 8000, 0, 1)) * (load ? 1 : .93), d1 = 2 * sp.hdr[b] / cs * sr, d2 = 2 * sp.pipe[b] / cs * sr, L1 = Math.ceil(d1) + 2, L2 = Math.ceil(d2) + 2, q1 = new Float32Array(L1), q2 = new Float32Array(L2); let i1 = 0, i2 = 0, f1 = 0, f2 = 0, last = 0, lp = 0; const rd = (q, L, i, d) => { let k = i - d; while (k < 0) k += L; const a = k | 0, f = k - a; return q[a % L] * (1 - f) + q[(a + 1) % L] * f; }, fr = noise, turb = (load ? .030 : .018) * (1 + rpm / 9000);
    for (let i = -warm; i < T; i++) { const j = ((i % T) + T) % T, x = ex[j] * (1 + fr[j] * turb); f1 += (rd(q1, L1, i1, d1) - f1) * (1 - sp.damp); const a = x - sp.refl * f1; q1[i1] = a; i1 = (i1 + 1) % L1; f2 += (rd(q2, L2, i2, d2) - f2) * (1 - sp.damp * 1.15); const c = a * .9 - sp.refl * .86 * f2; q2[i2] = c; i2 = (i2 + 1) % L2; const r = c - last * .90; last = c; lp += (r - lp) * (1 - sp.dull * .8); if (i >= 0) mix[j] += lp * (b ? sp.bal : 1); }
  });
  // intake honk through the airbox resonances, and turbulence riding on each pulse
  const bq = (f, Q) => { const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al; return { b: al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }, run = (F, x) => { const y = F.b * (x - F.x2) - F.a1 * F.y1 - F.a2 * F.y2; F.x2 = F.x1; F.x1 = x; F.y2 = F.y1; F.y1 = y; return y; };
  let rm = 0; for (let i = 0; i < T; i++) rm = Math.max(rm, Math.abs(mix[i])); for (let i = 0; i < T; i++) mix[i] /= rm; const R = sp.inF.map((f, k) => [bq(f, 2.6 + k * .5), [1, .9, .75, .5][k]]), hs = [bq(2600, .8), bq(5600, .9)], ig = sp.intake * (load ? 1 : .22) * lerp(.35, 1.15, clamp(rpm / 7500, 0, 1)), ng = sp.rasp * (load ? .20 : .07), sat = sp.sat * (load ? 1 : .55) * lerp(.75, 1.15, clamp(rpm / 7500, 0, 1)); let em = 0; for (let i = 0; i < T; i++) em = Math.max(em, env[i]); let dc = 0, pk = 0;
  for (let i = -warm; i < T; i++) { const j = ((i % T) + T) % T; let v = mix[j] * 1.25, h = 0; for (const [F, g] of R) h += run(F, inn[j]) * g; v += h * ig * 1.2; const nz = noise[(j * 7 + 31) % T] * env[j] / em; v += (run(hs[0], nz) * 1.3 + run(hs[1], nz)) * ng; v = Math.tanh(v * sat + .12) - .119; const e = Math.abs(v) > .62 ? Math.sign(v) * (.62 + (Math.abs(v) - .62) * .72) : v; dc += (e - dc) * .004; if (i >= 0) { out[j] = e - dc; pk = Math.max(pk, Math.abs(out[j])); } }
  for (let i = 0; i < N; i++) out[i] /= pk; return out;
}
export function engineSet(sp, sr) { // loops at a ladder of speeds, turned to line up in crank angle so neighbours cross-fade without cancelling
  let ref = null; const M = 720; return sp.base.map((rpm, i) => [1, 0].map(load => { const d = engineLoop(sp, rpm, load, sr, 11 + i * 2 + load), cyc = Math.max(1, Math.round(sr * 120 / rpm)), nC = d.length / cyc, a = new Float32Array(M); for (let k = 0; k < M; k++) { const x = k / M * cyc; for (let c = 0; c < nC; c++) { const q = c * cyc + x, u = q | 0; a[k] += d[u] + (d[(u + 1) % d.length] - d[u]) * (q - u); } } // the average cycle, by crank degree
    if (!ref) { ref = a; return d; } let best = -1e9, sh = 0; for (let o = 0; o < M; o++) { let c = 0; for (let k = 0; k < M; k += 2) c += ref[k] * a[(k + o) % M]; if (c > best) { best = c; sh = o; } } const r = new Float32Array(d.length), off = Math.round(sh / M * cyc); for (let k = 0; k < d.length; k++) r[k] = d[(k + off) % d.length]; const na = new Float32Array(M); for (let k = 0; k < M; k++) na[k] = a[(k + sh) % M]; if (load) ref = na; return r; }));
}
