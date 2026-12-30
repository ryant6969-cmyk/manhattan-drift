// What you earned stays earned. The browser's own storage is quick but a phone may empty it whenever it likes, so the same things are also kept with your Claude account:
// they are there again after closing the app, and on your other devices. Without an account that may save here (someone else's copy, signed out) it is this device only.
import { mix } from './stats.js';
const KEY = ['mhd4', 'mhd-rare', 'mhd-social'], phone = matchMedia('(pointer:coarse)').matches, H = phone ? 'phone' : 'pc';
// these belong to the machine you play on, everything else follows you around
const OWN = ['headM', 'lens', 'seat', 'wipe', 'keys', 'pads', 'dz', 'wheel', 'wh', 'whm', 'whs', 'rs', 'gs', 'gr', 'gl', 'gp', 'gv', 'gf', 'fpsN', 'quality', 'qSet', 'btn', 'hud', 'vol', 'sens', 'loc', 'expo', 'auto', 'assist', 'fx', 'tone', 'rec', 'snaps', 'cam', 'bcam', 'go', 'ver', 'wx', 'wx0', 'wxa', 'wet', 'time', 'cycle'], PRIV = ['pt', 'cid'];
try { localStorage.setItem('mhd-t', '1'); localStorage.removeItem('mhd-t'); } catch { const m = new Map(), s = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; try { Object.defineProperty(window, 'localStorage', { value: s, configurable: true }); } catch { } } // storage shut off altogether: at least remember until the page closes
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const part = (S, own) => { const o = {}; for (const k in S || {}) if (!PRIV.includes(k) && OWN.includes(k) === own) o[k] = S[k]; return o; };
const wait = ms => new Promise(r => setTimeout(r, ms));
let db = null, doc = null, own = null, cloud = null, mine = null, ok = false, busy = false, off = '', at = 0, lastS = '', lastR = '', lastO = '', soc = 0, began = false, flush = null, late = null, base = null, sig = '', sent = 0;

// two versions of you: nothing you earned is lost, and the choices come from whichever is newer
export function blend(a, b) { // a: here, b: the account
  if (!b) return a; if (!a) return b; const n = (b.t || 0) > (a.t || 0) || !a.cid ? b : a, o = n === a ? b : a, s = { ...o.s, ...n.s }, R = a.s.rep, Q = b.s?.rep; if (R || Q) { const day = { ...(R?.day || {}) }; for (const k in Q?.day || {}) day[k] = Math.max(day[k] || 0, Q.day[k]); s.rep = { p: Math.max(R?.p || 0, Q?.p || 0), day }; } s.best = Math.max(a.s.best || 0, b.s?.best || 0); s.st = mix(a.s.st, b.s?.st); s.hid = { ...(a.s.hid || {}), ...(b.s?.hid || {}) };
  const rare = { ...(o.rare || {}), ...(n.rare || {}) }; let social = a.social || b.social; if (a.social && b.social) { const A = a.social, B = b.social, w = (B.me?.f || 0) > (A.me?.f || 0) ? B : A, ids = new Set(), P = []; for (const p of [...(w.posts || []), ...((w === A ? B : A).posts || [])]) if (!ids.has(p.id)) { ids.add(p.id); P.push(p); } P.sort((x, y) => y.t - x.t); social = { ...w, posts: P.slice(0, 60) }; } return { t: Math.max(a.t || 0, b.t || 0), s, rare, social }; }
const here = () => { const S = read('mhd4'); return S ? { t: S.pt || 0, cid: S.cid || 0, s: part(S, false), rare: read('mhd-rare') || {}, social: read('mhd-social') } : null; };
function lay(m, dev, cid) { const S = { ...(dev || {}), ...part(read('mhd4'), true), ...m.s, pt: m.t || Date.now(), cid }; write('mhd4', S); if (m.rare) write('mhd-rare', m.rare); if (m.social) write('mhd-social', m.social); }

async function link() {
  const C = window.claude; if (!C?.use) { off = 'device'; return false; } const [d, u] = await Promise.all([C.use('db'), C.use('user')]); const id = d && u ? await u.id() : null; if (!d || !id) { off = 'device'; return false; }
  const get = async p => { for (let k = 0; k < 4; k++) { try { const s = await d.doc(p).get(); if (!s.metadata?.fromCache) return s.exists ? s.data() : null; } catch (e) { if (e?.code !== 'unavailable') throw e; } await wait(900 + Math.random() * 900 * k); } throw 0; };
  const r = 'data/users/' + id + '/'; [cloud, mine] = await Promise.all([get(r + 'save'), get(r + H)]); doc = d.doc(r + 'save'); own = d.doc(r + H); db = d; cloud = cloud ? JSON.parse(JSON.stringify(cloud)) : null; sent = cloud?.t || 0; ok = true; return true; }

// before the game starts: put back what the account has. Waits a moment for it, but never holds the game up for long
export async function open() {
  base = here(); const L = link().catch(() => { off = off || 'device'; return false; }), got = await Promise.race([L, wait(base?.cid ? 2600 : 6500).then(() => null)]); began = true;
  if (got) { const m = blend(here(), cloud); if (m) lay(m, mine?.s, 1); else write('mhd4', { ...(mine?.s || {}), cid: 1, pt: 0 }); } else L.then(v => { if (v && cloud) late?.(cloud, base?.s?.rep?.p || 0, true); });
  setInterval(tick, 5000); setInterval(tell, 1500); const bye = () => { flush?.(true); push(true); }; document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); }); addEventListener('pagehide', bye); }
// the game says how to write down where it stands (true: everything, the page may be about to close), and what to do when the account answers after it has started
export const hook = (f, l) => { flush = f; late = l; };

const trim = s => { if (!s) return s; let n = 40, o; do { o = { ...s, posts: (s.posts || []).slice(0, n).map(p => p.c?.length > 8 ? { ...p, c: p.c.slice(-8) } : p), notes: (s.notes || []).slice(0, 30) }; n -= 8; } while (n > 0 && JSON.stringify(o).length > 150000); return o; };
async function push(now) {
  if (!ok || busy || off) return; const a = here(); if (!a) return; const full = read('mhd4'), s = a.cid || !cloud ? a.s : { ...cloud.s, rep: a.s.rep, best: a.s.best }, S1 = JSON.stringify([s, a.rare]), S2 = JSON.stringify([a.social?.me, a.social?.posts?.length, a.social?.fol]), O = JSON.stringify(part(full, true)); if (S1 === lastS && O === lastO && (S2 === lastR || !now && Date.now() - soc < 60000)) return;
  busy = true; try { if (S1 !== lastS || S2 !== lastR) { let m = { t: Date.now(), cid: 1, s, rare: a.rare, social: a.social }; if (!now) { const q = await doc.get(), c = q.exists ? JSON.parse(JSON.stringify(q.data())) : null; if (c && (c.t || 0) > sent) { m = blend(m, c); late?.(c, 0, false); } } const t = Date.now(); await doc.set(JSON.parse(JSON.stringify({ v: 1, t, s: m.s, rare: m.rare || {}, social: trim(m.social) || null }))); sent = t; lastS = S1; lastR = S2; soc = Date.now(); } if (O !== lastO) { await own.set({ v: 1, t: Date.now(), s: JSON.parse(O) }); lastO = O; } at = Date.now(); } catch (e) { if (e?.code && !['unavailable', 'resource_exhausted'].includes(e.code)) off = 'device'; } busy = false; }
let n = 0; function tick() { flush?.(); const S = read('mhd4'); if (S) { const k = JSON.stringify([part(S, false), read('mhd-rare')]); if (sig && k !== sig) { S.pt = Date.now(); write('mhd4', S); pt(S.pt); } sig = k; } if (++n % 3 === 0) push(); }
let pt = () => { }; export const stamp = f => { pt = f; };
export const status = () => ok && !off ? at ? 'Your progress is saved to your Claude account. Last saved ' + new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Your progress is saved to your Claude account' : off ? 'Your progress is saved on this device only' : 'Connecting to your saved progress';
function tell() { for (const e of document.querySelectorAll('.keepS')) { const t = status(); if (e.textContent !== t) e.textContent = t; } }
