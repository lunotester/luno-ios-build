import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as api from './api';
import { createSync } from './sync';
import { onWidgetAction, updateWidget } from './widget';

// A hangmód (háttérlejátszás) még a lejátszó létrehozása és az első lejátszás ELŐTT érvényes legyen, különben kilépéskor az iOS leállítja a zenét.
const audioMode = () => setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
let modeReady = audioMode();

const Ctx = createContext(null);
export const usePlayer = () => useContext(Ctx);

const shuffled = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// Az egész app egyetlen lejátszót használ. Háttérben és zárolt képernyőn is szól (expo-audio + zárolási képernyő vezérlők).
export function PlayerProvider({ children, user }) {
  const pl = useRef(null);
  const [queue, setQueue] = useState([]); const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false); const [time, setTime] = useState(0); const [dur, setDur] = useState(0);
  const [shuffle, setShuffle] = useState(false); const [repeat, setRepeat] = useState('off');
  const [likes, setLikes] = useState({}); // id → kedvelt-e (felülírja a listában kapott értéket)
  const S = useRef({}); S.current = { queue, index, repeat, shuffle, playing };
  const orig = useRef(null);       // keverés előtti sorrend
  const pendingSeek = useRef(0);   // betöltés után erre a pozícióra ugrik (visszaállított sor)
  const finished = useRef(null);
  const loadId = useRef(0);

  const player = () => {
    if (!pl.current) {
      pl.current = createAudioPlayer(null, { updateInterval: 250 });
      pl.current.addListener('playbackStatusUpdate', (s) => {
        setTime(s.currentTime || 0); if (s.duration) setDur(s.duration); setPlaying(!!s.playing);
        if (pendingSeek.current && s.isLoaded && s.duration > 0) { const p = pendingSeek.current; pendingSeek.current = 0; pl.current.seekTo(Math.min(p, s.duration - 1)); }
        if (s.didJustFinish && finished.current !== loadId.current) { finished.current = loadId.current; onEnd.current(); }
      });
    }
    return pl.current;
  };

  // egy szám betöltése; autoplay=false → csak betölti (pl. visszaállított sor)
  const load = useCallback(async (tr, autoplay = true, pos = 0) => {
    const id = ++loadId.current; const p = player();
    setTime(pos); setDur(0); pendingSeek.current = pos;
    await Promise.all([api.fresh(), modeReady]);
    if (id !== loadId.current) return;
    p.replace({ uri: api.stream(tr.id) });
    // zárolási képernyő + értesítési sáv vezérlők (Androidon ez tartja életben a háttérlejátszást is)
    try { p.setActiveForLockScreen(true, { title: tr.title, artist: tr.artist, albumTitle: tr.album, artworkUrl: api.cover(tr.albumId, 'large') }, { showSeekBackward: true, showSeekForward: true, seekBackwardTime: 10, seekForwardTime: 10 }); } catch { /* */ }
    if (autoplay) { audioMode(); p.play(); api.post(`/api/tracks/${tr.id}/played`).catch(() => {}); }
  }, []);

  const go = useCallback((q, i, autoplay = true, pos = 0) => { setQueue(q); setIndex(i); load(q[i], autoplay, pos); }, [load]);

  const playList = useCallback((tracks, start = 0, opts = {}) => {
    if (!tracks?.length) return;
    orig.current = null;
    if (opts.shuffle) { const cur = tracks[start]; orig.current = tracks; setShuffle(true); go([cur, ...shuffled(tracks.filter((_, i) => i !== start))], 0); }
    else { setShuffle(false); go(tracks, start); }
  }, [go]);

  const next = useCallback(async (auto = false) => {
    const { queue: q, index: i, repeat: r } = S.current; if (!q.length) return;
    if (i + 1 < q.length) return go(q, i + 1);
    if (r === 'all') return go(q, 0);
    // a sor végén automatikus folytatás hasonló számokkal (mint az asztali appban)
    try {
      const { tracks } = await api.get(`/api/tracks/${q[i].id}/similar?exclude=${q.map((x) => x.id).join(',')}`);
      if (tracks?.length) { const nq = [...q, ...tracks]; return go(nq, i + 1); }
    } catch { /* */ }
    if (auto) { const p = player(); p.pause(); p.seekTo(0); return; }
    go(q, 0); // kézi "következő" a sor végén: körbeér az elejére (nem marad hatástalan a gomb)
  }, [go]);
  const onEnd = useRef(); onEnd.current = () => { if (S.current.repeat === 'one') { const p = player(); p.seekTo(0); p.play(); } else next(true); };

  const prev = useCallback(() => {
    const { queue: q, index: i } = S.current; const p = player();
    if (!q.length) return;
    if ((p.currentTime || 0) > 3 || i === 0) { p.seekTo(0); return; }
    go(q, i - 1);
  }, [go]);

  const toggle = useCallback(() => { const p = player(); if (!S.current.queue.length) return; if (p.playing) p.pause(); else p.play(); }, []);
  const seek = useCallback((s) => { player().seekTo(Math.max(0, s)); setTime(Math.max(0, s)); setTimeout(() => rep.current?.(), 250); }, []); // tekerés után a többi eszköz is megkapja az új pozíciót
  const now = useCallback(() => (pl.current?.currentTime || 0), []);
  const jump = useCallback((i) => { const { queue: q } = S.current; if (q[i]) go(q, i); }, [go]);
  const enqueue = useCallback((tracks) => {
    const { queue: q } = S.current; if (!q.length) { playList(tracks); return; }
    setQueue([...q, ...tracks]); if (orig.current) orig.current = [...orig.current, ...tracks];
  }, [playList]);
  const removeAt = useCallback((i) => {
    const { queue: q, index: cur } = S.current; if (i === cur) return;
    setQueue(q.filter((_, k) => k !== i)); if (i < cur) setIndex(cur - 1);
  }, []);

  const toggleShuffle = useCallback(() => {
    const { queue: q, index: i, shuffle: sh } = S.current; const cur = q[i];
    if (!sh) { orig.current = q; setQueue(cur ? [cur, ...shuffled(q.filter((_, k) => k !== i))] : q); setIndex(0); setShuffle(true); }
    else { const o = orig.current || q; setQueue(o); setIndex(Math.max(0, o.findIndex((x) => x.id === cur?.id))); orig.current = null; setShuffle(false); }
  }, []);
  const cycleRepeat = useCallback(() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')), []);

  const isLiked = useCallback((tr) => (tr ? (likes[tr.id] ?? !!tr.liked) : false), [likes]);
  const like = useCallback(async (tr) => {
    const want = !isLiked(tr); setLikes((l) => ({ ...l, [tr.id]: want }));
    try { const r = await api.post(`/api/tracks/${tr.id}/like`); setLikes((l) => ({ ...l, [tr.id]: r.liked })); } catch { setLikes((l) => ({ ...l, [tr.id]: !want })); }
  }, [isLiked]);

  // a lejátszási sor mentése / visszaállítása a fiókhoz (az asztali appal közös)
  const save = useRef();
  save.current = () => { const { queue: q, index: i } = S.current; if (q.length) api.put('/api/me/queue', { ids: q.map((x) => x.id), index: i, position: pl.current?.currentTime || 0 }).catch(() => {}); };
  useEffect(() => { if (!playing) { save.current(); return; } const h = setInterval(() => save.current(), 20000); return () => clearInterval(h); }, [playing]);
  useEffect(() => { const h = setTimeout(() => save.current(), 1500); return () => clearTimeout(h); }, [queue, index]);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const q = await api.get('/api/me/queue'); if (dead || !q.ids?.length) return;
        const { tracks } = await api.get('/api/tracks?ids=' + q.ids.join(',')); if (dead || !tracks.length) return;
        const i = Math.min(q.index || 0, tracks.length - 1); go(tracks, i, false, q.position || 0);
      } catch { /* */ }
    })();
    return () => { dead = true; };
  }, [user?.id]);
  useEffect(() => () => { try { pl.current?.clearLockScreenControls?.(); pl.current?.pause(); pl.current?.remove(); } catch { /* */ } pl.current = null; }, []);

  /* ---------- sync with devices: eszközök közti lejátszás-vezérlés (backend WebSocket) ---------- */
  const [myId, setMyId] = useState(null);
  const [devices, setDevices] = useState([]); const [activeId, setActiveId] = useState(null); const [rs, setRs] = useState(null);
  const [rcur, setRcur] = useState(null); const [rtime, setRtime] = useState(0);
  const sy = useRef(null), qVer = useRef(0), sentVer = useRef(-1), ACT = useRef({}), tcache = useRef(new Map());
  useEffect(() => { qVer.current++; }, [queue]);
  const report = () => {
    const c = sy.current, { queue: qq, index: ii } = S.current, p = pl.current;
    if (!c || !qq[ii] || !p) return;
    const s = { trackId: qq[ii].id, index: ii, position: p.currentTime || 0, duration: p.duration || 0, playing: !!p.playing };
    if (sentVer.current !== qVer.current) s.ids = qq.map((x) => x.id);
    if (c.send({ t: 'state', s }) && s.ids) sentVer.current = qVer.current;
  };
  const rep = useRef(); rep.current = report;
  const runCmd = (m) => {
    const p = player(), P = ACT.current;
    if (m.cmd === 'pause') p.pause(); else if (m.cmd === 'play') p.play(); else if (m.cmd === 'toggle') P.toggle();
    else if (m.cmd === 'next') P.next(); else if (m.cmd === 'prev') P.prev(); else if (m.cmd === 'seek') P.seek(+m.value || 0);
  };
  // a másik eszköz átadta a lejátszást: sor + pozíció betöltése és indítás
  const loadPlay = async (m) => {
    try {
      const { tracks } = await api.get('/api/tracks?ids=' + m.ids.join(','));
      const want = m.ids[m.index]; const idx = Math.max(0, tracks.findIndex((x) => x.id === want)); if (!tracks.length) return;
      orig.current = null; setShuffle(false); go(tracks, idx, m.playing !== false, m.position || 0);
    } catch { /* */ }
  };
  const cmdRef = useRef(); cmdRef.current = { runCmd, loadPlay };
  useEffect(() => {
    let c = null, dead = false;
    (async () => {
      let id = null; try { id = await AsyncStorage.getItem('luno_device'); } catch { /* */ }
      if (!id) { id = 'p' + Math.random().toString(36).slice(2) + Date.now().toString(36); try { await AsyncStorage.setItem('luno_device', id); } catch { /* */ } }
      if (dead) return; setMyId(id);
      c = createSync({ url: () => api.API, getToken: api.fresh, deviceId: id, name: Platform.OS === 'ios' ? 'iPhone' : 'Telefon', type: 'phone', on: {
        status: (ok) => { if (ok) { sentVer.current = -1; setTimeout(() => rep.current(), 80); } },
        devices: (m) => { setDevices(m.list); setActiveId(m.active); if (!m.active || m.active === id) setRs(null); },
        state: (m) => { if (m.from !== id) setRs({ s: m.s, at: Date.now(), from: m.from }); },
        cmd: (m) => cmdRef.current.runCmd(m), load: (m) => cmdRef.current.loadPlay(m),
      } });
      sy.current = c;
    })();
    return () => { dead = true; c?.close(); sy.current = null; };
  }, [user?.id]);
  useEffect(() => { const h = setTimeout(() => rep.current(), 400); return () => clearTimeout(h); }, [queue, index]);
  useEffect(() => { rep.current(); }, [playing]);
  useEffect(() => { if (!playing) return; const h = setInterval(() => rep.current(), 5000); return () => clearInterval(h); }, [playing]);
  // a távoli (aktív) eszköz száma + ideje
  useEffect(() => {
    const id = rs?.s?.trackId; if (!id) { setRcur(null); return; }
    const c = tcache.current; if (c.has(id)) { setRcur(c.get(id)); return; }
    let ok = true; api.get('/api/tracks?ids=' + id).then((r) => { const x = r.tracks[0]; if (x) { c.set(id, x); if (ok) setRcur(x); } }).catch(() => {});
    return () => { ok = false; };
  }, [rs?.s?.trackId]);
  const rnow = () => (rs ? Math.min(rs.s.duration || 1e9, rs.s.position + (rs.s.playing ? (Date.now() - rs.at) / 1000 : 0)) : 0);
  useEffect(() => { if (!rs) return; setRtime(rnow()); if (!rs.s.playing) return; const h = setInterval(() => setRtime(rnow()), 250); return () => clearInterval(h); }, [rs]);
  const remote = activeId && myId && activeId !== myId && rs && rcur ? devices.find((d) => d.id === activeId) || { id: activeId, name: '?', type: 'desktop' } : null;
  const rcmd = (cmd, value) => sy.current?.send({ t: 'cmd', to: activeId, cmd, value });
  const rpatch = (s) => setRs((r) => r && { ...r, s: { ...r.s, position: rnow(), ...s }, at: Date.now() });
  const transfer = useCallback((id) => { if (id !== myId) report(); sy.current?.send({ t: 'transfer', to: id }); }, [myId]);

  const cur = queue[index] || null;
  // iOS widget: szám + állapot kiküldése, a widget gombjai a lejátszót vezérlik
  useEffect(() => { updateWidget(cur, playing, cur ? api.cover(cur.albumId, 'medium') : ''); }, [cur?.id, playing]);
  useEffect(() => onWidgetAction((a) => {
    // hidegindításnál a sor visszatöltése után hajtjuk végre (max. ~10 mp)
    let n = 0; const run = () => {
      if (!S.current.queue.length && n++ < 40) { setTimeout(run, 250); return; }
      const P = ACT.current; if (a === 'toggle') P.toggle(); else if (a === 'next') P.next(); else if (a === 'prev') P.prev();
    }; run();
  }), []);
  const local = {
    queue, index, cur, playing, time, dur, shuffle, repeat, playList, next: () => next(false), prev, toggle, seek, now, jump, enqueue, removeAt,
    toggleShuffle, cycleRepeat, isLiked, like, devices, deviceId: myId, activeId, transfer, remote: null,
  };
  ACT.current = local;
  // másik eszközön szól a zene: az itteni vezérlők annak az eszköznek küldenek parancsot, a kijelzés az ő állapotát mutatja
  const rd = remote ? rs.s.duration || (rcur.dur || 0) / 1000 : 0;
  const value = remote ? {
    ...local, remote, cur: rcur, queue: [rcur], index: 0, playing: rs.s.playing, time: rtime, dur: rd, now: rnow, jump: () => {}, enqueue: () => {}, removeAt: () => {},
    toggle: () => { rcmd('toggle'); rpatch({ playing: !rs.s.playing }); }, next: () => rcmd('next'), prev: () => rcmd('prev'),
    seek: (s) => { rcmd('seek', s); rpatch({ position: s }); },
  } : local;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
