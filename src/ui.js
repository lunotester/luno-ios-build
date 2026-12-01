import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as api from './api';
import { usePlayer } from './player';
import { Bounce, Item, Pop } from './anim';
import { t } from './i18n';
import { C, lazyStyles, rgba, useTint } from './theme';

/* ---------- navigáció + üzenet kontextus ---------- */
export const NavCtx = createContext(null);
export const useNav = () => useContext(NavCtx);

const IOS = Platform.OS === 'ios';
export const LOGO = require('../assets/logo.png');
export const Logo = ({ s = 34, style }) => <Image source={LOGO} style={[{ width: s, height: s }, style]} />;
export const Icon = ({ n, s = 22, c = C.tx, style }) => <Ionicons name={n} size={s} color={c} style={style} />;

/* ---------- Liquid Glass ---------- */
// üveg receptje (mint az asztali CSS-ben): színezett kitöltés + elmosás + fényes "sheen" + világos perem + felső csúcsfény
// (a fényes sheen színei a témától függnek: C.sheen)
export function Glass({ style, radius = 26, children, shadow = true, intensity = 40, pointerEvents }) {
  const { T } = useTint();
  return (<View pointerEvents={pointerEvents} style={[{ borderRadius: radius }, shadow && S.drop, style]}>
    <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: IOS ? T.gFill : T.gFillSolid, borderWidth: 1, borderColor: C.edge }]}>
      {IOS && <BlurView intensity={intensity} tint={C.mode === 'light' ? 'light' : 'dark'} style={StyleSheet.absoluteFill} />}
      <LinearGradient colors={C.sheen} locations={[0, 0.34, 0.58, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.75, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={S.hiLine} />
    </View>
    {children}
  </View>);
}
// tartalom-blokk (beállítás kártya, fejléc csempe): finomabb üveg
export function Card({ style, children, radius = 22 }) {
  const { T } = useTint();
  return (<View style={[{ borderRadius: radius, backgroundColor: T.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }, style]}>
    <LinearGradient colors={C.sheen} locations={[0, 0.34, 0.58, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.75, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
    {children}
  </View>);
}

// Háttér: a tartalom borítója erősen elmosva + sötét átmenet + bal felső színes derengés (mint az asztali .bg)
export function Backdrop({ imgKey }) {
  const { T } = useTint(); const op = useRef(new Animated.Value(0)).current; const [shown, setShown] = useState(imgKey);
  useEffect(() => { op.setValue(0); setShown(imgKey); }, [imgKey]);
  const uri = shown ? api.img(shown, 'medium') : null;
  return (<View style={StyleSheet.absoluteFill} pointerEvents="none">
    <LinearGradient colors={[C.bg1, C.bg0]} locations={[0, 0.7]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
    {uri && <Animated.Image source={{ uri }} blurRadius={IOS ? 60 : 25} resizeMode="cover" onLoad={() => Animated.timing(op, { toValue: C.bgImg, duration: 700, useNativeDriver: true }).start()}
      style={[S.bgImg, { opacity: op }]} />}
    <LinearGradient colors={[T.wash, 'transparent']} start={{ x: 0.1, y: 0 }} end={{ x: 0.7, y: 0.6 }} style={StyleSheet.absoluteFill} />
    <LinearGradient colors={C.veil} start={{ x: 0, y: 0.35 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
  </View>);
}

/* ---------- vezérlők: üveg kapszulák ---------- */
export function Btn({ children, onPress, kind = 'pri', style, disabled, icon, h = 50 }) {
  const { T } = useTint(); const pri = kind === 'pri';
  return (<Bounce disabled={disabled} onPress={onPress} scale={0.96} pressedStyle={pri ? { opacity: 0.88 } : { backgroundColor: T.cHover }} style={[S.btn, { height: h },
    pri ? { backgroundColor: C.inv, shadowColor: rgba(T.tint, 1), shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 }
      : { backgroundColor: T.cFill, borderWidth: 1, borderColor: C.ctlBorder, borderTopColor: C.ctlTop },
    disabled && { opacity: 0.45 }, style]}>
    {pri && <LinearGradient colors={C.priSheen} locations={[0, 0.6]} style={[StyleSheet.absoluteFill, { borderRadius: 999 }]} pointerEvents="none" />}
    {icon && <Icon n={icon} s={19} c={pri ? C.invTx : C.tx} />}
    {typeof children === 'string' ? <Text style={[S.btnTx, { color: pri ? C.invTx : C.tx }]} numberOfLines={1}>{children}</Text> : children}
  </Bounce>);
}
export function IconBtn({ n, onPress, s = 22, size = 44, glass, style, c }) {
  const { T } = useTint();
  const inner = <Icon n={n} s={s} c={c || C.tx} />;
  if (glass) return <Bounce hitSlop={6} onPress={onPress} scale={0.9} style={style}><Glass radius={size / 2} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} shadow={false}>{inner}</Glass></Bounce>;
  return (<Bounce hitSlop={8} onPress={onPress} scale={0.88} pressedStyle={{ backgroundColor: T.cHover }} style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, style]}>{inner}</Bounce>);
}
export function Chip({ on, children, onPress }) {
  const { T } = useTint();
  return (<Bounce onPress={onPress} scale={0.94} style={[S.chip, on ? { backgroundColor: C.inv } : { backgroundColor: T.cFill, borderTopColor: C.ctlTop, borderTopWidth: 1 }]}>
    <Text style={{ color: on ? C.invTx : C.tx, fontWeight: '600', fontSize: 14 }}>{children}</Text></Bounce>);
}
// Szövegmező üveg kapszulában. FIGYELEM: az icon / right / wrapStyle sajátok, a TextInputnak NEM adjuk tovább
// (egy React-elem – pl. a "right" – a natív rétegbe kerülve körkörös hivatkozás miatt "Maximum call stack size exceeded" hibát okoz iOS-en).
export function Field({ icon, right, wrapStyle, style, ...rest }) {
  const { T } = useTint(); const [f, setF] = useState(false);
  return (<View style={[S.fld, { backgroundColor: f ? T.cHover : T.cFill, borderColor: f ? rgba(T.tint, 0.45) : C.ctlBorder }, wrapStyle]}>
    {icon && <Icon n={icon} s={19} c={C.mut} style={{ marginRight: 10 }} />}
    <TextInput placeholderTextColor={C.dim} {...rest} onFocus={() => setF(true)} onBlur={() => setF(false)} style={[{ flex: 1, color: C.tx, fontSize: 16, height: '100%' }, style]} />
    {right}
  </View>);
}
export const Spinner = () => <View style={{ padding: 40 }}><ActivityIndicator color={C.mut} /></View>;
export const Empty = ({ text, onPress }) => <Pressable disabled={!onPress} onPress={onPress}><Text style={{ color: C.mut, textAlign: 'center', padding: 32, fontSize: 14 }}>{text}</Text></Pressable>;

// borító: album / előadókép ('r' → kerek); kép nélkül üveg négyzet
export function Cover({ id, kind = 'a', size = 52, radius = 12, quality = 'thumb', style, shadow }) {
  const { T } = useTint();
  const uri = id == null ? null : kind === 'r' ? api.artistImg(id, quality) : api.cover(id, quality);
  const r = kind === 'r' ? size / 2 : radius;
  return (<View style={[{ width: size, height: size, borderRadius: r }, shadow && { shadowColor: rgba(T.tint, 1), shadowOpacity: 0.45, shadowRadius: 26, shadowOffset: { width: 0, height: 14 }, elevation: 16 }, style]}>
    <View style={{ flex: 1, borderRadius: r, overflow: 'hidden', backgroundColor: T.cFill }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon n="musical-note" s={size * 0.4} c={C.dim} /></View>}
    </View>
  </View>);
}
// különleges lista csempe (Kedvelt / Dalaid / Előzmények) – mint az asztali .sp.heart
export function Tile({ icon, size = 56 }) {
  const { T } = useTint();
  return (<View style={{ width: size, height: size, borderRadius: 14, overflow: 'hidden', backgroundColor: T.cFill, alignItems: 'center', justifyContent: 'center' }}>
    <LinearGradient colors={['transparent', rgba(T.tint, 0.45)]} start={{ x: 0.1, y: 0.1 }} end={{ x: 0.9, y: 0.95 }} style={StyleSheet.absoluteFill} />
    <LinearGradient colors={C.sheen} locations={[0, 0.34, 0.58, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.75, y: 1 }} style={StyleSheet.absoluteFill} />
    <Icon n={icon} s={size * 0.44} />
  </View>);
}

export function Header({ title, onBack, right }) {
  return (<View style={S.hdr}>
    {onBack ? <IconBtn glass n="chevron-back" s={22} onPress={onBack} /> : <View style={{ width: 44 }} />}
    <Text style={S.hdrT} numberOfLines={1}>{title}</Text>
    <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
  </View>);
}
export const PageTitle = ({ children, right }) => (<View style={S.pt}><Text style={S.ptT} numberOfLines={1}>{children}</Text>{right}</View>);
export const SectionTitle = ({ children }) => <Text style={S.sec}>{children}</Text>;

/* ---------- alsó lap (menü) ---------- */
export function Sheet({ visible, onClose, title, children }) {
  return (<Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim }]} onPress={onClose} />
    <View style={{ flex: 1 }} pointerEvents="box-none" />
    <Glass radius={30} style={S.sheet} intensity={60}>
      <View style={S.grab} />
      {title ? <Text style={S.sheetT} numberOfLines={1}>{title}</Text> : null}
      <ScrollView style={{ maxHeight: 470 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </Glass>
  </Modal>);
}
export function SheetItem({ icon, label, onPress, danger }) {
  const { T } = useTint();
  return (<Bounce onPress={onPress} scale={0.98} pressedStyle={{ backgroundColor: T.cHover }} style={S.sItem}>
    {icon ? <Icon n={icon} s={20} c={danger ? C.danger : C.tx} /> : null}<Text style={[S.sItemT, danger && { color: C.danger }]} numberOfLines={1}>{label}</Text>
  </Bounce>);
}

/* ---------- eszközök (sync with devices) ---------- */
export function DevicesSheet({ visible, onClose }) {
  const P = usePlayer(); const { T } = useTint(); const ds = P.devices || [];
  return (<Sheet visible={visible} onClose={onClose} title={t('connectDevice')}>
    {ds.map((d) => (<SheetItem key={d.id} icon={d.type === 'phone' ? 'phone-portrait-outline' : 'desktop-outline'} label={`${d.name}${d.id === P.deviceId ? ` (${t('thisDevice')})` : ''}${d.active ? ' · ' + t('playingNow') : ''}`}
      onPress={() => { onClose(); if (!d.active) P.transfer(d.id); }} />))}
    {ds.length < 2 && <Text style={{ color: C.mut, textAlign: 'center', paddingHorizontal: 24, paddingVertical: 14, fontSize: 13.5, lineHeight: 19 }}>{t('noOtherDevices')}</Text>}
  </Sheet>);
}

/* ---------- számsor + menü ---------- */
const artistsOf = (tr) => (tr.artists?.length ? tr.artists.map((a) => a.name).join(', ') : tr.artist);
export const E = () => <View style={S.E}><Text style={{ color: C.mut, fontSize: 9, fontWeight: '800' }}>E</Text></View>;

// kis "equalizer" az épp szóló számnál (mint az asztali .eq)
function Eq({ color, on }) {
  const a = [useRef(new Animated.Value(0.4)).current, useRef(new Animated.Value(0.8)).current, useRef(new Animated.Value(0.5)).current];
  useEffect(() => {
    if (!on) { a.forEach((v) => v.setValue(0.35)); return; }
    const loops = a.map((v, i) => Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 450, delay: i * 120, useNativeDriver: true }), Animated.timing(v, { toValue: 0.25, duration: 450, useNativeDriver: true })])));
    loops.forEach((l) => l.start()); return () => loops.forEach((l) => l.stop());
  }, [on]);
  return (<View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 14, gap: 2, marginRight: 10 }}>
    {a.map((v, i) => <Animated.View key={i} style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: color, transform: [{ scaleY: v }], transformOrigin: 'bottom' }} />)}
  </View>);
}

export function TrackRow({ tr, onPress, index, showCover = true }) {
  const P = usePlayer(); const { T } = useTint(); const [menu, setMenu] = useState(false);
  const on = P.cur?.id === tr.id;
  return (<>
    <Bounce onPress={onPress} onLongPress={() => setMenu(true)} scale={0.985} pressedStyle={{ backgroundColor: T.rowOn }} style={[S.row, on && { backgroundColor: T.cFill }]}>
      {showCover ? <Cover id={tr.albumId} size={48} radius={10} /> : <Text style={[S.idx, on && { color: T.now }]}>{index}</Text>}
      <View style={{ flex: 1, marginHorizontal: 12 }}>
        <Text style={[S.rt, on && { color: T.now }]} numberOfLines={1}>{tr.title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>{tr.explicit ? <E /> : null}<Text style={S.rs} numberOfLines={1}>{artistsOf(tr)}</Text></View>
      </View>
      {on && <Eq color={T.now} on={P.playing} />}
      <Bounce hitSlop={10} onPress={() => setMenu(true)} scale={0.8}><Icon n="ellipsis-horizontal" s={20} c={C.mut} /></Bounce>
    </Bounce>
    {menu && <TrackMenu tr={tr} onClose={() => setMenu(false)} />}
  </>);
}

export function TrackMenu({ tr, onClose }) {
  const P = usePlayer(); const nav = useNav(); const [step, setStep] = useState('main'); const [pls, setPls] = useState(null);
  const [name, setName] = useState(''); const [saved, setSaved] = useState(!!tr.saved);
  const done = (msg) => { onClose(); if (msg) nav.toast(msg); };
  useEffect(() => { if (step === 'pl' && !pls) api.get('/api/library').then((d) => setPls(d.playlists)).catch(() => setPls([])); }, [step]);
  const liked = P.isLiked(tr);
  const artists = tr.artists?.filter((a) => a.img) || [];
  const addTo = async (id, title) => { try { await api.post(`/api/playlists/${id}/tracks`, { trackId: tr.id }); done(`${t('added')}: ${title}`); } catch (e) { done(e.message); } };
  const create = async () => {
    if (!name.trim()) return;
    try { const p = await api.post('/api/playlists', { title: name.trim() }); await addTo(p.id, p.title); } catch (e) { done(e.message); }
  };
  return (<Sheet visible onClose={onClose}>
    <View style={S.mHead}><Cover id={tr.albumId} size={48} radius={10} /><View style={{ flex: 1, marginLeft: 12 }}>
      <Text style={S.rt} numberOfLines={1}>{tr.title}</Text><Text style={S.rs} numberOfLines={1}>{artistsOf(tr)}</Text></View></View>
    {step === 'main' ? <>
      <SheetItem icon="list" label={t('addQueue')} onPress={() => { P.enqueue([tr]); done(t('addedQueue')); }} />
      <SheetItem icon={liked ? 'heart' : 'heart-outline'} label={liked ? t('unlike') : t('like')} onPress={() => { P.like(tr); done(); }} />
      <SheetItem icon={saved ? 'checkmark-circle' : 'add-circle-outline'} label={saved ? t('removeLib') : t('saveLib')}
        onPress={async () => { try { const r = await api.post(`/api/tracks/${tr.id}/save`); tr.saved = r.saved; setSaved(r.saved); done(t(r.saved ? 'savedLib' : 'removedLib')); nav.bump(); } catch (e) { done(e.message); } }} />
      <SheetItem icon="albums-outline" label={t('addPlaylist')} onPress={() => setStep('pl')} />
      <SheetItem icon="disc-outline" label={t('goAlbum')} onPress={() => { onClose(); nav.push({ t: 'album', id: tr.albumId }); }} />
      {artists.map((a) => <SheetItem key={a.id} icon="person-outline" label={`${t('goArtist')}: ${a.name}`} onPress={() => { onClose(); nav.push({ t: 'artist', id: a.id }); }} />)}
    </> : <>
      <View style={S.newPl}>
        <Field value={name} onChangeText={setName} placeholder={t('newPlaylist') + '…'} onSubmitEditing={create} wrapStyle={{ flex: 1, height: 46 }} />
        <Btn onPress={create} h={46} style={{ paddingHorizontal: 18 }}>{t('create')}</Btn>
      </View>
      {pls === null ? <Spinner /> : pls.map((p) => <SheetItem key={p.id} icon="musical-notes-outline" label={p.title} onPress={() => addTo(p.id, p.title)} />)}
    </>}
  </Sheet>);
}

// szív gomb: kedvelésnél "pattan"
export function Heart({ tr, size = 22, glass }) {
  const P = usePlayer(); const on = P.isLiked(tr);
  return (<Pop trigger={on}><IconBtn glass={glass} n={on ? 'heart' : 'heart-outline'} s={size} c={on ? '#ff5d7a' : C.tx} onPress={() => P.like(tr)} size={glass ? 44 : 36} /></Pop>);
}

/* ---------- üzenet (toast): üveg kapszula ---------- */
export function Toast({ msg, bottom = 170 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (!msg) return; a.setValue(0); Animated.sequence([Animated.spring(a, { toValue: 1, useNativeDriver: true, friction: 7 }), Animated.delay(1800), Animated.timing(a, { toValue: 0, duration: 250, useNativeDriver: true })]).start(); }, [msg]);
  if (!msg) return null;
  return (<Animated.View pointerEvents="none" style={[S.toast, { bottom, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
    <Glass radius={999} style={{ paddingHorizontal: 20, paddingVertical: 11 }}><Text style={{ color: C.tx, fontWeight: '600', fontSize: 14 }}>{msg.replace(/​/g, '')}</Text></Glass>
  </Animated.View>);
}

// az oldal adatának betöltése + hibakezelés
export function useLoad(fn, deps) {
  const [d, setD] = useState(null); const [err, setErr] = useState(false); const nav = useNav();
  const run = useCallback(() => { setErr(false); fn().then(setD).catch(() => setErr(true)); }, deps);
  useEffect(() => { setD(null); run(); }, [...deps, nav?.ver]);
  return [d, err, run];
}

export const S = lazyStyles(() => ({
  drop: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  hiLine: { position: 'absolute', top: 0, left: 14, right: 14, height: 1, backgroundColor: C.hiLine },
  bgImg: { position: 'absolute', top: '-12%', left: '-12%', width: '124%', height: '124%' },
  btn: { borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, flexDirection: 'row', gap: 8 },
  btnTx: { fontSize: 15.5, fontWeight: '700' },
  chip: { paddingHorizontal: 16, height: 36, borderRadius: 999, justifyContent: 'center' },
  fld: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 18, paddingHorizontal: 16, borderWidth: 1 },
  hdr: { flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 12 }, hdrT: { flex: 1, color: C.tx, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  pt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 },
  ptT: { color: C.tx, fontSize: 32, fontWeight: '800', letterSpacing: -0.8, flex: 1 },
  sec: { color: C.tx, fontSize: 20, fontWeight: '700', letterSpacing: -0.3, paddingHorizontal: 20, marginTop: 26, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  idx: { width: 28, color: C.mut, textAlign: 'center', fontSize: 14, fontVariant: ['tabular-nums'] },
  rt: { color: C.tx, fontSize: 15.5, fontWeight: '600' }, rs: { color: C.mut, fontSize: 13, flexShrink: 1 },
  E: { width: 15, height: 15, borderRadius: 4, backgroundColor: C.ebg, alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  sheet: { marginHorizontal: 8, marginBottom: 8, paddingBottom: 14, paddingTop: 8 }, grab: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: C.grab, marginBottom: 6 },
  sheetT: { color: C.mut, fontSize: 14, fontWeight: '600', textAlign: 'center', paddingHorizontal: 20, marginBottom: 6 },
  mHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10, marginBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  sItem: { flexDirection: 'row', alignItems: 'center', gap: 16, marginHorizontal: 8, paddingHorizontal: 14, paddingVertical: 14, borderRadius: 14 }, sItemT: { color: C.tx, fontSize: 15.5, flex: 1 },
  newPl: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: '88%' },
}));
