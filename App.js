import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as api from './src/api';
import { t } from './src/i18n';
import { C, TintCtx, forceDark, initTheme, lazyStyles, loadAccountTheme, onTheme, rgba, tokens, useColor, useRerenderOn, useTint } from './src/theme';
import { initLocale, onLocale, setLocale } from './src/i18n';
import { PlayerProvider, usePlayer } from './src/player';
import { Backdrop, Cover, Glass, Heart, Icon, Logo, NavCtx, Toast } from './src/ui';
import { Bounce, EASE, FadeIn, Pulse, useAnimated } from './src/anim';
import Login from './src/screens/Login';
import Home from './src/screens/Home';
import Search from './src/screens/Search';
import Library from './src/screens/Library';
import Settings from './src/screens/Settings';
import Collection from './src/screens/Collection';
import Artist from './src/screens/Artist';
import NowPlaying from './src/screens/NowPlaying';

const TABS = [['home', 'home', 'home-outline'], ['search', 'search', 'search-outline'], ['library', 'library', 'library-outline'], ['settings', 'settings', 'settings-outline']];

// Mini lejátszó = az asztali alsó lejátszósáv: üveg kapszula, a háttere maga a haladásjelző (a borító színével)
function MiniPlayer({ open }) {
  const P = usePlayer(); const x = P.cur; const pc = useColor(x ? 'a:' + x.albumId : null);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (x) Animated.spring(a, { toValue: 1, useNativeDriver: true, bounciness: 8, speed: 12 }).start(); }, [!!x]);
  if (!x) return null;
  const p = P.dur ? Math.min(1, P.time / P.dur) : 0;
  return (<Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}><Bounce onPress={open} scale={0.985} style={{ marginHorizontal: 10, marginBottom: 8 }}>
    <Glass radius={22} style={{ height: 62 }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 22, overflow: 'hidden' }]} pointerEvents="none">
        <LinearGradient colors={[rgba(pc, 0.22), rgba(pc, 0.42)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${p * 100}%`, height: '100%' }} />
        <View style={{ position: 'absolute', left: `${p * 100}%`, top: 0, bottom: 0, width: 2, marginLeft: -2, backgroundColor: rgba(pc, 0.9), shadowColor: rgba(pc, 1), shadowOpacity: 1, shadowRadius: 8 }} />
      </View>
      <View style={s.miniIn}>
        <Cover id={x.albumId} size={44} radius={12} />
        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={{ color: C.tx, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>{x.title}</Text>
          {P.remote ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon n={P.remote.type === 'phone' ? 'phone-portrait' : 'desktop'} s={12} c={C.mut} /><Text style={{ color: C.mut, fontSize: 12.5 }} numberOfLines={1}>{P.remote.name}</Text></View>
          : <Text style={{ color: C.mut, fontSize: 12.5 }} numberOfLines={1}>{x.artist}</Text>}
        </View>
        <Heart tr={x} size={22} />
        <Bounce hitSlop={10} onPress={P.toggle} scale={0.82} style={{ marginHorizontal: 6 }}><Icon n={P.playing ? 'pause' : 'play'} s={28} /></Bounce>
        <Bounce hitSlop={10} onPress={P.next} scale={0.78} style={{ padding: 4 }}><Icon n="play-skip-forward" s={22} /></Bounce>
      </View>
    </Glass>
  </Bounce></Animated.View>);
}

function TabItem({ k, on, off, active, T, onPress }) {
  const v = useAnimated(active); const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (active) Animated.sequence([Animated.timing(sc, { toValue: 0.86, duration: 90, useNativeDriver: true }), Animated.spring(sc, { toValue: 1, useNativeDriver: true, bounciness: 14 })]).start(); }, [active]);
  return (<Bounce style={s.tab} scale={0.92} onPress={onPress}>
    <View style={s.tabPill}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 22, backgroundColor: T.cFill, borderTopColor: C.ctlTop, borderTopWidth: 1, opacity: v }]} />
      <Animated.View style={{ transform: [{ scale: sc }], alignItems: 'center' }}>
        <Icon n={active ? on : off} s={22} c={active ? C.tx : C.mut} />
        <Text style={{ color: active ? C.tx : C.mut, fontSize: 10.5, fontWeight: active ? '700' : '500', marginTop: 2 }}>{t(k)}</Text>
      </Animated.View>
    </View>
  </Bounce>);
}

// Lebegő üveg navigációs sáv (az asztali oldalsáv megfelelője)
function TabBar({ tab, top, goTab, bottom }) {
  const { T } = useTint();
  return (<Glass radius={28} style={{ marginHorizontal: 10, marginBottom: Math.max(bottom, 10), height: 64 }}>
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
      {TABS.map(([k, on, off]) => <TabItem key={k} k={k} on={on} off={off} active={tab === k && !top} T={T} onPress={() => goTab(k)} />)}
    </View>
  </Glass>);
}

function Shell({ user, onLogout }) {
  const ins = useSafeAreaInsets(); const P = usePlayer();
  const [tab, setTab] = useState('home'); const [stack, setStack] = useState([]); const [full, setFullRaw] = useState(false);
  const setFull = useCallback((v) => { forceDark(!!v); setFullRaw(!!v); }, []);
  const [toast, setToast] = useState(''); const [ver, setVer] = useState(0); const [bg, setBg] = useState(null);
  const push = useCallback((v) => setStack((st) => [...st, v]), []);
  const back = useCallback(() => setStack((st) => st.slice(0, -1)), []);
  const say = useCallback((m) => setToast(m + '​'.repeat(1 + Math.floor(Math.random() * 3))), []);
  const nav = useMemo(() => ({ push, back, toast: say, bump: () => setVer((v) => v + 1), ver, user, logout: onLogout }), [push, back, say, ver, user, onLogout]);
  // a felület színe: album oldalon a borító, előadó-oldalon az előadókép, máshol az épp szóló szám borítója
  const nowKey = P.cur ? 'a:' + P.cur.albumId : null;
  const bgKey = bg ?? nowKey;
  const tint = useColor(bgKey);
  const T = useMemo(() => tokens(tint), [tint?.join(), C.v]);
  const tintCtx = useMemo(() => ({ T, setBg }), [T]);
  // Android vissza gomb: teljes képernyős lejátszó → oldalverem → főoldal
  const st = useRef(); st.current = { full, stack, tab };
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      const c = st.current; if (c.full) { setFull(false); return true; }
      if (c.stack.length) { back(); return true; } if (c.tab !== 'home') { setTab('home'); return true; } return false;
    });
    return () => h.remove();
  }, []);
  const top = stack[stack.length - 1];
  const page = top
    ? (top.t === 'artist' ? <Artist key={'r' + top.id + stack.length} id={top.id} /> : <Collection key={top.t + top.id + stack.length} v={top} />)
    : tab === 'home' ? <Home /> : tab === 'search' ? <Search /> : tab === 'library' ? <Library /> : <Settings />;
  const goTab = (k) => { setStack([]); setTab(k); };
  return (<TintCtx.Provider value={tintCtx}><NavCtx.Provider value={nav}>
    <View style={{ flex: 1, backgroundColor: C.bg0 }}>
      <Backdrop imgKey={bgKey} />
      {/* oldalváltás: új oldal (verem) jobbról csúszik be, fül váltás áttűnéssel */}
      <FadeIn key={top ? top.t + (top.id ?? '') + stack.length : tab} x={top ? 36 : 0} y={top ? 0 : 10} duration={top ? 300 : 260} style={{ flex: 1, paddingTop: ins.top }}>{page}</FadeIn>
      <MiniPlayer open={() => setFull(true)} />
      <TabBar tab={tab} top={top} goTab={goTab} bottom={ins.bottom} />
      <Toast msg={toast} bottom={Math.max(ins.bottom, 10) + (P.cur ? 150 : 84)} />
    </View>
    <NowPlaying visible={full} onClose={() => setFull(false)} go={(v) => { setFull(false); push(v); }} />
  </NavCtx.Provider></TintCtx.Provider>);
}

function Splash({ offline }) {
  return (<View style={s.splash}><Backdrop />
    <Pulse><Logo s={96} /></Pulse><ActivityIndicator color={C.mut} style={{ marginTop: 22 }} />
    {offline && <Text style={{ color: C.mut, marginTop: 14 }}>{t('connecting')}</Text>}
    {offline && <View style={{ marginTop: 18, paddingHorizontal: 24, gap: 6 }}>
      {api.diag.servers.map((x) => <Text key={x} style={{ color: C.dim, fontSize: 11.5, textAlign: 'center', lineHeight: 16 }}>{x}</Text>)}
      {!!api.diag.error && <Text style={{ color: C.dim, fontSize: 11.5, textAlign: 'center' }}>{api.diag.error}</Text>}
    </View>}</View>);
}

function Root() {
  // undefined = töltés, 'offline' = a szerver nem érhető el (a munkamenet megmarad), null = nincs belépve
  const [sess, setSess] = useState(undefined); const [, setTick] = useState(0); // a tick minden próbálkozás után újrarajzolja a képernyőt (a próbák eredménye látszik)
  useEffect(() => {
    let stop = false, h;
    const attempt = async () => { const r = await api.restore(); if (stop) return; setTick((x) => x + 1); setSess(r); if (r === 'offline') h = setTimeout(attempt, 3000); };
    attempt();
    const off = api.onSession((x) => setSess(x));
    return () => { stop = true; clearTimeout(h); off(); };
  }, []);
  // a fiók nyelve és témája (az asztali appal közös) bejelentkezés után érvényes
  const uid = sess && sess !== 'offline' ? sess.user?.id : null, ulocale = sess && sess !== 'offline' ? sess.user?.locale : null;
  useEffect(() => { if (ulocale) setLocale(ulocale, { persist: true }); }, [ulocale]);
  useEffect(() => { if (uid) loadAccountTheme(); }, [uid]);
  if (sess === undefined || sess === 'offline') return <Splash offline={sess === 'offline'} />;
  if (!sess) return <Login />;
  return (<PlayerProvider user={sess.user}><Shell key={sess.user.id} user={sess.user} onLogout={() => api.logout()} /></PlayerProvider>);
}

export default function App() {
  const [ready, setReady] = useState(false);
  useRerenderOn(onTheme, onLocale); // téma- / nyelvváltáskor a teljes app újrarenderelődik
  useEffect(() => { Promise.all([initTheme(), initLocale()]).finally(() => setReady(true)); }, []);
  return (<SafeAreaProvider><StatusBar style={C.mode === 'light' ? 'dark' : 'light'} /><View style={{ flex: 1, backgroundColor: C.bg0 }}>{ready && <Root />}</View></SafeAreaProvider>);
}

const s = lazyStyles(() => ({
  splash: { flex: 1, backgroundColor: C.bg0, alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1, alignItems: 'center' }, tabPill: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, height: 52, minWidth: 64, borderRadius: 22 },
  miniIn: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 9, paddingRight: 16 },
}));
