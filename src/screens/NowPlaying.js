import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Image, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as api from '../api';
import { fm, t } from '../i18n';
import { parseLrc } from '../lrc';
import { C, TintCtx, lazyStyles, rgba, tokens, useColor } from '../theme';
import { usePlayer } from '../player';
import { Cover, DevicesSheet, E, Glass, Heart, Icon, IconBtn, NavCtx, Spinner, TrackMenu, useNav } from '../ui';
import { Bounce, FadeIn } from '../anim';

// képkockánként frissülő pontos idő (a lejátszó állapota csak negyedmásodpercenként jön → szaggatna)
function useNow(P, active) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return; let raf;
    const tick = () => { setN(P.now()); raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, [active, P.now]);
  return n;
}

// tekerősáv: vékony sáv, ami érintésre megvastagszik (mint az asztali .bar:hover)
function SeekBar({ P, now }) {
  const [w, setW] = useState(1); const [drag, setDrag] = useState(null);
  const ratio = (x) => Math.min(1, Math.max(0, x / w));
  const p = drag ?? (P.dur ? Math.min(1, now / P.dur) : 0);
  const h = drag != null ? 10 : 6;
  return (<View>
    <View style={s.seek} onLayout={(e) => setW(e.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => !!P.dur} onMoveShouldSetResponder={() => !!P.dur}
      onResponderGrant={(e) => setDrag(ratio(e.nativeEvent.locationX))} onResponderMove={(e) => setDrag(ratio(e.nativeEvent.locationX))}
      onResponderRelease={(e) => { P.seek(ratio(e.nativeEvent.locationX) * P.dur); setDrag(null); }} onResponderTerminate={() => setDrag(null)}>
      <View pointerEvents="none" style={[s.track, { height: h, borderRadius: h / 2 }]}><View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: '#fff', borderRadius: h / 2 }} /></View>
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
      <Text style={s.tm}>{fm(drag != null ? drag * P.dur : now)}</Text><Text style={s.tm}>-{fm(Math.max(0, P.dur - (drag != null ? drag * P.dur : now)))}</Text>
    </View>
  </View>);
}

function Lyrics({ tr, P, now }) {
  const [L, setL] = useState(null); const list = useRef(); const manual = useRef(0);
  useEffect(() => { setL(null); let dead = false; api.get(`/api/tracks/${tr.id}/lyrics`).then((r) => !dead && setL(parseLrc(r.lrc))).catch(() => !dead && setL([])); return () => { dead = true; }; }, [tr.id]);
  const synced = L?.length > 0 && L[0].t != null;
  let act = -1; if (synced) for (let i = 0; i < L.length; i++) { if (L[i].t <= now + 0.12) act = i; else break; }
  useEffect(() => {
    if (!synced || act < 0 || Date.now() < manual.current) return;
    try { list.current?.scrollToIndex({ index: act, viewPosition: 0.3, animated: true }); } catch { /* */ }
  }, [act, synced]);
  if (!L) return <Spinner />;
  if (!L.length) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon n="text-outline" s={40} c={C.dim} /><Text style={s.none}>{t('noLyrics')}</Text></View>;
  return (<FlatList ref={list} data={L} keyExtractor={(_, i) => String(i)} showsVerticalScrollIndicator={false}
    contentContainerStyle={{ paddingVertical: 90, paddingHorizontal: 28 }}
    onScrollBeginDrag={() => { manual.current = Date.now() + 3500; }} onScrollToIndexFailed={() => {}}
    renderItem={({ item, index }) => {
      const d = act < 0 ? index + 1 : Math.abs(index - act); // távolság az aktív sortól → halványabb (mint az asztali elmosás)
      return (<Pressable disabled={item.t == null} onPress={() => { manual.current = 0; P.seek(item.t); }}>
        <Text style={[s.ly, synced ? { color: index === act ? '#fff' : index < act ? 'rgba(255,255,255,.42)' : 'rgba(255,255,255,.34)', opacity: index === act ? 1 : Math.max(0.45, 1 - Math.min(d, 5) * 0.09), transform: [{ scale: index === act ? 1 : 0.96 }] } : s.lyPlain]}>{synced && index === act && item.w ? item.w.map((q, k) => <Text key={k} style={{ color: now + 0.12 >= q.t ? '#fff' : 'rgba(255,255,255,.42)' }}>{q.x}</Text>) : item.x}</Text>
      </Pressable>);
    }} />);
}

function Queue({ P, T }) {
  return (<FlatList data={P.queue} keyExtractor={(x, i) => x.id + ':' + i} initialScrollIndex={Math.max(0, P.index - 1)} getItemLayout={(_, i) => ({ length: 62, offset: 62 * i, index: i })}
    contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 10 }}
    renderItem={({ item, index }) => {
      const on = index === P.index;
      return (<Pressable onPress={() => P.jump(index)} style={({ pressed }) => [s.qrow, (on || pressed) && { backgroundColor: on ? T.cFill : T.rowOn }]}>
        <Cover id={item.albumId} size={44} radius={10} />
        <View style={{ flex: 1, marginHorizontal: 12 }}><Text style={{ color: on ? T.now : C.tx, fontWeight: '600', fontSize: 15 }} numberOfLines={1}>{item.title}</Text>
          <Text style={{ color: C.mut, fontSize: 12.5 }} numberOfLines={1}>{item.artist}</Text></View>
        {on ? <Icon n="volume-medium" s={18} c={T.now} /> : <Pressable hitSlop={10} onPress={() => P.removeAt(index)}><Icon n="close" s={20} c={C.mut} /></Pressable>}
      </Pressable>);
    }} />);
}

// a borító lejátszáskor kinő, szünetben összehúzódik (rugós)
function BreathingCover({ x, size, playing }) {
  const a = useRef(new Animated.Value(playing ? 1 : 0.9)).current;
  useEffect(() => { Animated.spring(a, { toValue: playing ? 1 : 0.9, useNativeDriver: true, bounciness: 10, speed: 8 }).start(); }, [playing]);
  return <Animated.View style={{ transform: [{ scale: a }] }}><Cover id={x.albumId} size={size} radius={22} quality="large" shadow /></Animated.View>;
}

export default function NowPlaying({ visible, onClose, go }) {
  const P = usePlayer(); const ins = useSafeAreaInsets(); const { width, height } = useWindowDimensions();
  const [mode, setMode] = useState('cover'); const [menu, setMenu] = useState(false); const [devs, setDevs] = useState(false); const nav = useNav(); const x = P.cur;
  // a lejátszó saját színe: mindig az épp szóló szám borítója
  const pc = useColor(x ? 'a:' + x.albumId : null);
  const T = useMemo(() => tokens(pc), [pc?.join(), C.v]);
  const now = useNow(P, visible && !!x && (P.playing || mode === 'lyrics'));
  useEffect(() => { if (visible) setMode('cover'); }, [visible]);
  if (!x) return null;
  const art = Math.min(width - 56, height * 0.42);
  const pageArtist = x.artists?.find((q) => q.img);
  return (<Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <TintCtx.Provider value={{ T, setBg: () => {} }}>
      <View style={[s.wrap, { paddingTop: ins.top + 6, paddingBottom: ins.bottom + 12 }]}>
        {/* háttér: a borító erősen elmosva + a borító színének derengése (mint az asztali .np) */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image source={{ uri: api.cover(x.albumId, 'medium') }} blurRadius={Platform.OS === 'ios' ? 70 : 28} resizeMode="cover" style={s.bgImg} />
          <LinearGradient colors={[rgba(pc, 0.18), 'rgba(14,14,24,.32)']} start={{ x: 0.7, y: 0.3 }} end={{ x: 0.2, y: 1 }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(7,9,15,.25)', 'rgba(7,9,15,.1)', 'rgba(7,9,15,.7)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
        </View>
        <View style={s.top}>
          <IconBtn glass n="chevron-down" s={22} onPress={onClose} />
          <View style={{ flex: 1, alignItems: 'center' }}><Text style={s.topK}>{t('nowPlaying')}</Text><Text style={s.topT} numberOfLines={1}>{x.album}</Text></View>
          <IconBtn glass n={P.remote ? (P.remote.type === 'phone' ? 'phone-portrait' : 'desktop') : 'tv-outline'} c={P.remote ? T.now : undefined} s={19} onPress={() => setDevs(true)} style={{ marginRight: 8 }} />
          <IconBtn glass n="ellipsis-horizontal" s={20} onPress={() => setMenu(true)} />
        </View>
        <View style={{ flex: 1, marginTop: 10 }}>
          {mode === 'cover' && <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <FadeIn key={x.id} y={16} duration={420}><BreathingCover x={x} size={art} playing={P.playing} /></FadeIn>
          </View>}
          {mode === 'lyrics' && <Lyrics tr={x} P={P} now={now} />}
          {mode === 'queue' && <Queue P={P} T={T} />}
        </View>
        <View style={{ paddingHorizontal: 26 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
            <View style={{ flex: 1 }}>
              <Pressable onPress={() => { onClose(); go({ t: 'album', id: x.albumId }); }}><Text style={s.title} numberOfLines={1}>{x.title}</Text></Pressable>
              {P.remote && <View style={s.lon}><Icon n={P.remote.type === 'phone' ? 'phone-portrait' : 'desktop'} s={14} c={T.now} /><Text style={{ color: T.now, fontWeight: '700', fontSize: 12.5 }}>{t('listeningOn', { name: P.remote.name })}</Text></View>}
              <Pressable disabled={!pageArtist} onPress={() => { onClose(); go({ t: 'artist', id: pageArtist.id }); }} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                {x.explicit ? <E /> : null}<Text style={s.artist} numberOfLines={1}>{x.artist}</Text></Pressable>
            </View>
            <Heart tr={x} size={22} glass />
          </View>
          <View style={{ marginTop: 16 }}><SeekBar P={P} now={now || P.time} /></View>
          <View style={s.ctl}>
            <IconBtn n="shuffle" s={22} c={P.shuffle ? T.now : C.mut} onPress={P.toggleShuffle} style={P.shuffle && { backgroundColor: T.cFill }} />
            <IconBtn n="play-skip-back" s={30} size={56} onPress={P.prev} />
            <Bounce onPress={P.toggle} scale={0.92} style={[s.play, { shadowColor: rgba(pc, 1) }]}>
              <View style={[StyleSheet.absoluteFill, { borderRadius: 40, margin: -6, backgroundColor: T.ring }]} />
              <View style={s.playIn}>
                <LinearGradient colors={['rgba(255,255,255,.35)', 'rgba(255,255,255,0)']} locations={[0, 0.6]} style={[StyleSheet.absoluteFill, { borderRadius: 37 }]} />
                <Icon n={P.playing ? 'pause' : 'play'} s={32} c={C.invTx} style={!P.playing && { marginLeft: 4 }} />
              </View>
            </Bounce>
            <IconBtn n="play-skip-forward" s={30} size={56} onPress={P.next} />
            <View>
              <IconBtn n="repeat" s={22} c={P.repeat === 'off' ? C.mut : T.now} onPress={P.cycleRepeat} style={P.repeat !== 'off' && { backgroundColor: T.cFill }} />
              {P.repeat === 'one' && <Text style={[s.one, { color: T.now }]}>1</Text>}
            </View>
          </View>
          {/* nézetváltó: üveg szegmens (mint az asztali .sg) */}
          <Glass radius={999} shadow={false} style={{ marginTop: 18, alignSelf: 'center' }}>
            <View style={{ flexDirection: 'row', padding: 4 }}>
              {[['cover', 'disc-outline', t('nowPlaying')], ['lyrics', 'text-outline', t('lyrics')], ['queue', 'list-outline', t('queue')]].map(([k, ic, lb]) => (
                <Bounce key={k} onPress={() => setMode(k)} scale={0.94} style={[s.seg, mode === k && { backgroundColor: T.cHover, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.22)' }]}>
                  <Icon n={ic} s={16} c={mode === k ? C.tx : C.mut} /><Text style={{ color: mode === k ? C.tx : C.mut, fontSize: 13, fontWeight: '600' }}>{lb}</Text></Bounce>))}
            </View>
          </Glass>
        </View>
      </View>
      <DevicesSheet visible={devs} onClose={() => setDevs(false)} />
      {menu && <NavCtx.Provider value={{ ...nav, push: (v) => { setMenu(false); onClose(); nav.push(v); } }}><TrackMenu tr={x} onClose={() => setMenu(false)} /></NavCtx.Provider>}
    </TintCtx.Provider>
  </Modal>);
}

const s = lazyStyles(() => ({
  wrap: { flex: 1, backgroundColor: '#121318' }, bgImg: { position: 'absolute', top: '-15%', left: '-15%', width: '130%', height: '130%', opacity: 0.75 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  topK: { color: C.mut, fontWeight: '700', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 }, topT: { color: C.tx, fontWeight: '700', fontSize: 14, marginTop: 1, paddingHorizontal: 10 },
  title: { color: C.tx, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 }, artist: { color: C.mut, fontSize: 16, flexShrink: 1 },
  seek: { height: 30, justifyContent: 'center' }, track: { backgroundColor: 'rgba(255,255,255,.2)', overflow: 'hidden' },
  tm: { color: C.mut, fontSize: 12, fontVariant: ['tabular-nums'] },
  ctl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  play: { width: 74, height: 74, borderRadius: 37, shadowOpacity: 0.7, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  playIn: { flex: 1, borderRadius: 37, backgroundColor: C.inv, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  lon: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  one: { position: 'absolute', right: 6, top: 4, fontSize: 10, fontWeight: '900' },
  seg: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 999 },
  none: { color: C.mut, textAlign: 'center', marginTop: 12 }, qrow: { flexDirection: 'row', alignItems: 'center', height: 62, paddingHorizontal: 12, borderRadius: 16 },
  ly: { fontSize: 28, fontWeight: '800', lineHeight: 38, letterSpacing: -0.4, paddingVertical: 9, transformOrigin: 'left' },
  lyPlain: { color: 'rgba(255,255,255,.85)', fontSize: 20, fontWeight: '600', lineHeight: 30 },
}));
