import { Linking, Platform } from 'react-native';

// iOS widget híd: a lejátszó állapotát a widgetnek küldi, a widgeten megnyomott gombokat a lejátszónak adja át.
// Expo Go-ban / Androidon (nincs natív modul) minden hívás csendben kihagyódik.
let W = null, FS = null, tried = false;
function mods() {
  if (tried) return W;
  tried = true;
  if (Platform.OS !== 'ios') return null;
  // Expo Go-ban / régi buildben nincs ExpoWidgets natív modul: ilyenkor ne is töltsük be a csomagot (különben hibát naplóz)
  try { if (!require('expo').requireOptionalNativeModule('ExpoWidgets')) return null; } catch { return null; }
  try { W = { ...require('expo-widgets'), widget: require('./widgets/NowPlayingWidget').default }; FS = require('expo-file-system'); } catch { W = null; }
  return W;
}

let lastCover = null; // a legutóbb letöltött borító (albumId), hogy ne töltsük le újra
async function coverFile(url, key) {
  const m = mods(); if (!m?.widgetsDirectory || !FS) return '';
  if (lastCover === key) return m.widgetsDirectory.replace(/\/?$/, '/') + 'cover.jpg';
  try {
    const f = await FS.File.downloadFileAsync(url, new FS.File(m.widgetsDirectory, 'cover.jpg'), { idempotent: true });
    lastCover = key; return f.uri;
  } catch { return ''; }
}

let seq = 0;
export async function updateWidget(track, playing, coverUrl) {
  const m = mods(); if (!m) return;
  const id = ++seq;
  try {
    const cover = track ? await coverFile(coverUrl, track.albumId) : '';
    if (id !== seq) return;
    m.widget.updateSnapshot({ title: track?.title || '', artist: track?.artist || '', playing: !!playing, cover });
  } catch { /* */ }
}

// a widgeten megnyomott gomb → luno://widget/<toggle|next|prev> link nyitja meg az appot (hidegindításkor is)
export function onWidgetAction(fn) {
  const run = (url) => { const m = /^luno:\/\/widget\/(\w+)/.exec(url || ''); if (m) fn(m[1]); };
  Linking.getInitialURL().then(run).catch(() => {});
  const sub = Linking.addEventListener('url', (e) => run(e.url));
  return () => sub.remove();
}
