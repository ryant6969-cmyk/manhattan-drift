// If the browser closes the page on you (a phone does that when it runs short of memory), the next start knows about it, says what was going on, and goes easier on memory.
const K = 'mhd-run'; let st = null, prev = null, tm = 0;
const put = () => { try { localStorage.setItem(K, JSON.stringify(st)); } catch { } };
export const crumb = a => { if (!st) return; st.a = a; st.n = (st.n || 0) + 1; st.t = Date.now(); put(); };
// { n: closed on you this many times in a row, a: the last thing that happened, m: minutes played }
export function wake() { let p = null; try { p = JSON.parse(localStorage.getItem(K) || 'null'); } catch { } const bad = p && !p.ok && Date.now() - p.t < 36e5; prev = bad ? { n: (p.c || 0) + 1, a: p.a, m: Math.max(0, (p.t - p.s) / 6e4) } : null; st = { s: Date.now(), t: Date.now(), ok: 0, a: 'loading', c: prev ? prev.n : 0, w: prev || p?.w || null }; put();
  addEventListener('pagehide', () => { st.ok = 1; put(); }); addEventListener('pageshow', () => { if (!document.hidden) { st.ok = 0; put(); } }); document.addEventListener('visibilitychange', () => { st.ok = document.hidden ? 1 : 0; st.t = Date.now(); put(); }); return prev; }
export function beat(dt) { if (!st || (tm += dt) < 5) return; tm = 0; st.t = Date.now(); if (st.c && st.t - st.s > 9e5) st.c = 0; put(); }
export const last = () => st?.w || null;
