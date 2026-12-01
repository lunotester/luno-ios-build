import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocale } from './i18n';

// A backend a Tailscale hálózaton érhető el (a szerver más hálózatból érkező kapcsolatot visszautasít), ezért a telefonon is be kell lépni a
// Tailscale appba, ugyanabba a hálózatba. Két gépen futhat: elsődleges (6defd6 · 100.125.21.88) és másodlagos (desktop-h2vjl6l · 100.65.150.109).
// Felülírható: EXPO_PUBLIC_API=http://a:3001,http://b:3001 npx expo start (egy cím vagy vesszővel elválasztott lista)
export const SERVERS = String(process.env.EXPO_PUBLIC_API || 'http://100.125.21.88:3001,http://100.65.150.109:3001').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
export let API = SERVERS[0];
// A backend elérése: egy vagy több cím (elsődleges, majd másodlagos). Mindegyik gép a Tailscale hálózaton van.
// Induláskor az ELSŐ elérhetőt választjuk (a sorrend a prioritás); ha a használt szerver menet közben nem érhető el, az app újraválaszt.
// diag: az utolsó kapcsolódási próba eredménye – a "Kapcsolódás a szerverhez" képernyőn látszik, így kiderül, miért nem éri el az app a szervert
export const diag = { servers: [], error: '' };
const probe = async (base, ms = 6000) => {                      // a Tailscale első kapcsolata (relay) néhány másodpercig is tarthat
  const ctl = new AbortController(); const h = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(base + '/health', { signal: ctl.signal });
    if (r.ok) return { ok: true, note: 'OK' };
    let from = ''; try { from = (await r.json()).from || ''; } catch { /* */ }
    return { ok: false, note: r.status === 403 ? `HTTP 403 – a szerver nem Tailscale címről látta a kérést${from ? ` (${from})` : ''}` : `HTTP ${r.status}` };
  } catch (e) { return { ok: false, note: e.name === 'AbortError' ? 'időtúllépés (nem válaszol: a backend nem fut, vagy a tűzfal / Tailscale szabály blokkolja)' : `hálózati hiba (${e.message || e})` }; }
  finally { clearTimeout(h); }
};
let picking = null, haveServer = false;
export function pickServer() {
  if (!picking) picking = Promise.all(SERVERS.map((s) => probe(s))).then((res) => {
    diag.servers = SERVERS.map((s, i) => `${s} → ${res[i].note}`);
    const i = res.findIndex((r) => r.ok); if (i >= 0) { API = SERVERS[i]; haveServer = true; } return API;
  }).finally(() => { picking = null; });
  return picking;
}

const SK = 'luno_session';

let sess = null;
const listeners = new Set();
export const session = () => sess;
export const onSession = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = () => listeners.forEach((fn) => fn(sess));

async function persist() { if (sess) await AsyncStorage.setItem(SK, JSON.stringify(sess)); else await AsyncStorage.removeItem(SK); }
async function save(s) { sess = s; await persist(); emit(); }

// hálózati hiba = minden, ami nem szerver-válasz (nincs HTTP státusza). Az Expo / RN fetch többféle hibatípust dob (időtúllépés, megszakítás, "fetch failed"),
// ezért nem a típust nézzük.
export const netErr = (e) => e?.status == null;
// hálózati hiba esetén átvált a következő elérhető szerverre, és egyszer újrapróbálja
async function raw(path, body, token, method, timeout = 15000) {
  if (!haveServer && path !== '/health') await pickServer();   // amíg nincs bizonyítottan működő szerver, előbb próbáljuk ki a címeket
  try { return await rawOnce(path, body, token, method, timeout); }
  catch (e) {
    if (netErr(e) && SERVERS.length > 1 && path !== '/health') { const prev = API; await pickServer(); if (API !== prev) return rawOnce(path, body, token, method, timeout); }
    if (netErr(e)) diag.error = String(e.message || e);
    throw e;
  }
}
async function rawOnce(path, body, token, method, timeout = 15000) {
  const ctl = new AbortController(); const h = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(API + path, {
      method: method || (body ? 'POST' : 'GET'), signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Locale': getLocale(), ...(token && { Authorization: 'Bearer ' + token }) },
      body: body && JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || r.statusText || 'Error'), { status: r.status });
    return j;
  } finally { clearTimeout(h); }
}

// egyszerre csak egy tokenfrissítés fut (a rotáció miatt a párhuzamos kérések kijelentkeztetnének)
let refreshing = null;
function refresh() {
  if (!refreshing) {
    refreshing = (async () => {
      if (!sess?.refreshToken) throw Object.assign(new Error('No session'), { status: 401 });
      const n = await raw('/auth/refresh', { refreshToken: sess.refreshToken, device: 'Luno Phone' });
      await save({ ...n, remember: true });
      return n;
    })().catch(async (e) => { if (e.status === 401) await clear(); throw e; }).finally(() => { refreshing = null; });
  }
  return refreshing;
}
const expMs = (tok) => { try { return JSON.parse(globalThis.atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; } };
// lejátszás előtt: ha a hozzáférési token 10 percen belül lejár, frissítjük (a stream URL a tokent viszi)
export async function fresh() { if (sess && expMs(sess.accessToken) - Date.now() < 10 * 60_000) await refresh().catch(() => {}); return sess?.accessToken; }

async function call(path, body, method, retry = true) {
  try { return await raw(path, body, sess?.accessToken, method); }
  catch (e) {
    if (e.status === 401 && retry && sess?.refreshToken) { await refresh(); return call(path, body, method, false); }
    throw e;
  }
}
export const get = (p) => call(p);
export const post = (p, b = {}) => call(p, b);
export const put = (p, b = {}) => call(p, b, 'PUT');
export const del = (p) => call(p, undefined, 'DELETE');
export const health = () => raw('/health', null, null, null, 6000);

export async function login(b) { const s = await raw('/auth/login', { ...b, remember: true, device: 'Luno Phone' }); await refreshRev(); await save({ ...s, remember: true }); return sess; }
export async function register(b) { const s = await raw('/auth/register', { ...b, remember: true, device: 'Luno Phone', locale: getLocale() }); await refreshRev(); await save({ ...s, remember: true }); return sess; }
export async function clear() { sess = null; await persist(); emit(); }
export async function logout() { const s = sess; await clear(); if (s) await raw('/auth/logout', { refreshToken: s.refreshToken }).catch(() => {}); }

// Indításkor: tárolt cím + munkamenet visszaállítása. Elérhetetlen szervernél nem jelentkeztet ki ('offline').
export async function restore() {
  await pickServer(); // az első elérhető szerver (elsődleges, majd másodlagos)
  try { sess = JSON.parse((await AsyncStorage.getItem(SK)) || 'null'); } catch { sess = null; }
  if (!sess) return null;
  try { const user = await raw('/me', null, sess.accessToken); await refreshRev(); await save({ ...sess, user: { ...sess.user, ...user } }); return sess; }
  catch (e) {
    diag.error = `${e.status ? 'HTTP ' + e.status + ': ' : ''}${e.message || e}`;
    if (netErr(e) || e.status !== 401) return 'offline';
    try { await refresh(); await refreshRev(); return sess; } catch (x) { return netErr(x) ? 'offline' : null; }
  }
}

// képverzió: a backend minden képcsere után emeli (/health → media); az URL-be téve a gyorsítótár sosem ad régi képet
let rev = '';
const refreshRev = () => raw('/health', null, null, null, 6000).then((h) => { rev = String(h.media || ''); }).catch(() => {});
const rq = () => (rev ? `?r=${rev}` : '');
export const cover = (albumId, size = 'medium') => `${API}/media/cover/${albumId}/${size}${rq()}`;
export const artistImg = (id, size = 'medium') => `${API}/media/artist/${id}/${size}${rq()}`;
// kép kulcs: 'a:12' = album borító, 'r:5' = előadókép
export const img = (key, size = 'medium') => { if (!key) return null; const [k, id] = String(key).split(':'); return k === 'r' ? artistImg(id, size) : cover(id, size); };
export const stream = (trackId) => `${API}/media/stream/${trackId}?token=${sess?.accessToken}`;
