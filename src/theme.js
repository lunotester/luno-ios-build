import { createContext, useContext, useEffect, useState } from 'react';
import { Appearance, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as api from './api';

// Az asztali app (app/src/styles.css) Liquid Glass tokenjei, sötét és világos változatban. Saját márkaszín nincs:
// a "tint" mindig az aktuális tartalomból jön (album borító, előadókép, épp szóló szám), alapból semleges.
export const DARK = {
  bg0: '#07090f', bg1: '#10131c', tx: '#f2f4f8', mut: 'rgba(242,244,248,.6)', dim: 'rgba(242,244,248,.38)',
  s3: 'rgba(255,255,255,.07)', s4: 'rgba(255,255,255,.11)', s5: 'rgba(255,255,255,.17)',
  line: 'rgba(255,255,255,.1)', edge: 'rgba(255,255,255,.16)', hi: 'rgba(255,255,255,.34)',
  inv: '#f4f6fa', invTx: '#0c0e14', danger: '#ff6b73', scrim: 'rgba(4,6,12,.55)',
  sheen: ['rgba(255,255,255,.17)', 'rgba(255,255,255,.04)', 'rgba(255,255,255,0)', 'rgba(255,255,255,.07)'], priSheen: ['rgba(255,255,255,.35)', 'rgba(255,255,255,0)'],
  ctlBorder: 'rgba(255,255,255,.07)', ctlTop: 'rgba(255,255,255,.22)', hiLine: 'rgba(255,255,255,.34)', ebg: 'rgba(255,255,255,.13)', grab: 'rgba(255,255,255,.25)',
  veil: ['rgba(7,9,15,0)', 'rgba(7,9,15,.55)'], bgImg: 0.6,
};
export const LIGHT = {
  bg0: '#eef0f5', bg1: '#e2e5ee', tx: '#11131a', mut: 'rgba(17,19,26,.6)', dim: 'rgba(17,19,26,.4)',
  s3: 'rgba(12,16,34,.05)', s4: 'rgba(12,16,34,.085)', s5: 'rgba(12,16,34,.13)',
  line: 'rgba(12,16,34,.09)', edge: 'rgba(255,255,255,.8)', hi: '#ffffff',
  inv: '#12141b', invTx: '#ffffff', danger: '#e5484d', scrim: 'rgba(230,233,242,.55)',
  sheen: ['rgba(255,255,255,.85)', 'rgba(255,255,255,.32)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.45)'], priSheen: ['rgba(255,255,255,.18)', 'rgba(255,255,255,0)'],
  ctlBorder: 'rgba(12,16,34,.06)', ctlTop: 'rgba(255,255,255,.9)', hiLine: '#ffffff', ebg: 'rgba(12,16,34,.09)', grab: 'rgba(12,16,34,.2)',
  veil: ['rgba(238,240,245,0)', 'rgba(238,240,245,.6)'], bgImg: 0.4,
};
// A C egy MÓDOSÍTHATÓ objektum: témaváltáskor a mezői felülíródnak, a C.v nő (a stílusok ebből tudják, hogy újra kell számolni)
export const C = { ...DARK, mode: 'dark', v: 0 };
export const NEUTRAL = [154, 161, 178];

/* ---------- téma beállítás: system | light | dark (a fiókhoz kötött, mint az asztali appban) ---------- */
let pref = 'dark', forced = false, sys = Appearance.getColorScheme() !== 'light';
const subs = new Set();
export const onTheme = (fn) => (subs.add(fn), () => subs.delete(fn));
const resolve = () => (forced ? 'dark' : pref === 'system' ? (sys ? 'dark' : 'light') : pref === 'light' ? 'light' : 'dark');
function apply() {
  const m = resolve(); if (m === C.mode) return;
  Object.assign(C, m === 'dark' ? DARK : LIGHT, { mode: m, v: C.v + 1 });
  subs.forEach((f) => f());
}
Appearance.addChangeListener(({ colorScheme }) => { sys = colorScheme !== 'light'; apply(); });
export const getThemePref = () => pref;
export async function initTheme() { try { const v = await AsyncStorage.getItem('luno_theme'); if (['system', 'light', 'dark'].includes(v)) pref = v; } catch { /* */ } apply(); }
// pref állítása; sync=true → a fiókba is menti (az asztali app ugyanazt a beállítást használja)
export function setThemePref(v, { sync = true } = {}) {
  if (!['system', 'light', 'dark'].includes(v)) return;
  pref = v; AsyncStorage.setItem('luno_theme', v).catch(() => {}); apply();
  if (sync) api.put('/api/me/settings', { settings: { theme: v } }).catch(() => {});
}
// a teljes képernyős lejátszó mindig sötét (mint az asztali .np)
export function forceDark(on) { forced = !!on; apply(); }
// bejelentkezés után: a fiók témája érvényes
export async function loadAccountTheme() { try { const r = await api.get('/api/me/settings'); if (r.settings?.theme) setThemePref(r.settings.theme, { sync: false }); } catch { /* */ } }

// StyleSheet, ami témaváltáskor újraszámolódik: lazyStyles(() => ({ ... C.tx ... })) – a mezőit a C aktuális értékeiből építi
export function lazyStyles(factory) {
  let v = -1, cache = null;
  return new Proxy({}, { get: (_, k) => { if (v !== C.v) { cache = StyleSheet.create(factory()); v = C.v; } return cache[k]; } });
}

// CSS color-mix(in srgb, tint P%, rgba(base, a)) megfelelője
const mixA = (t, p, base, a) => {
  const al = p + (1 - p) * a;
  const c = t.map((v, i) => Math.round((v * p + base[i] * (1 - p) * a) / al));
  return `rgba(${c.join(',')},${al.toFixed(3)})`;
};
export const rgba = (c, a) => `rgba(${(c || NEUTRAL).join(',')},${a})`;
const W = [255, 255, 255], D = [20, 22, 30];

// tint → a felületek színei (mint a CSS változók); a pillanatnyi témától függ (C.mode)
export function tokens(tint) {
  const t = tint || NEUTRAL, light = C.mode === 'light';
  return {
    tint: t, light,
    gFill: light ? mixA(t, 0.09, W, 0.5) : mixA(t, 0.12, D, 0.34),            // nagy üvegpanel
    gFillSolid: light ? mixA(t, 0.1, W, 0.82) : mixA(t, 0.14, D, 0.72),       // üveg elmosás nélkül (Android)
    cFill: light ? mixA(t, 0.08, W, 0.5) : mixA(t, 0.10, W, 0.07),            // vezérlő kapszula
    cHover: light ? mixA(t, 0.12, W, 0.75) : mixA(t, 0.14, W, 0.13),          // lenyomott / aktív vezérlő
    card: light ? mixA(t, 0.05, W, 0.45) : mixA(t, 0.06, W, 0.045),           // tartalom-blokk
    rowOn: light ? 'rgba(12,16,34,.06)' : mixA(t, 0.08, W, 0.07),             // lenyomott sor
    now: light ? `rgb(${t.map((v) => Math.round(v * 0.7)).join(',')})` : `rgb(${t.map((v) => Math.round(v * 0.3 + 255 * 0.7)).join(',')})`, // épp szóló szám kiemelése
    glow: rgba(t, 0.7), ring: rgba(t, 0.16), wash: rgba(t, light ? 0.18 : 0.22),
  };
}

export const TintCtx = createContext({ T: tokens(null), setBg: () => {} });
export const useTint = () => useContext(TintCtx);

// egy kép ('a:ID' / 'r:ID') domináns színe a backendtől (ugyanaz az algoritmus, mint az asztali appban)
const cache = new Map();
export function colorOf(key) {
  if (!key) return Promise.resolve(null);
  const [k, id] = String(key).split(':');
  const ck = api.API + '|' + key;
  if (!cache.has(ck)) cache.set(ck, fetch(`${api.API}/media/color/${k}/${id}`).then((r) => r.json()).then((j) => j.rgb || null).catch(() => { cache.delete(ck); return null; }));
  return cache.get(ck);
}
export function useColor(key) {
  const [c, setC] = useState(null);
  useEffect(() => { let ok = true; if (!key) setC(null); else colorOf(key).then((x) => ok && setC(x)); return () => { ok = false; }; }, [key]);
  return c;
}
// témaváltásra / nyelvváltásra a gyökér újrarenderelődik (a komponensek a C-t és a t()-t renderkor olvassák)
export function useRerenderOn(...subscribers) {
  const [, set] = useState(0);
  useEffect(() => { const offs = subscribers.map((s) => s(() => set((x) => x + 1))); return () => offs.forEach((o) => o()); }, []);
}
