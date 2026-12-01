// Nyelvek: magyar és angol. A nyelv a fiókhoz kötött (users.locale), a Beállításokban váltható; helyben is megjegyzi.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const LANGS = [
  { code: 'hu', name: 'Magyar', en: 'Hungarian', flag: '🇭🇺' },
  { code: 'en', name: 'English', en: 'English', flag: '🇬🇧' },
];

const hu = {
  home: 'Főoldal', search: 'Keresés', library: 'Könyvtár', settings: 'Beállítások',
  signIn: 'Belépés', register: 'Regisztráció', email: 'E-mail', username: 'Felhasználónév', password: 'Jelszó', createAccount: 'Fiók létrehozása',
  welcome: 'Üdv újra', createYourAccount: 'Fiók létrehozása', registerSub: 'Csak egy perc az egész', loginSub: 'Jelentkezz be a Lunóba',
  haveAccount: 'Van már fiókod?', noAccount: 'Még nincs fiókod?', connecting: 'Kapcsolódás a szerverhez…', retry: 'Újra', offline: 'A szerver nem érhető el',
  goodMorning: 'Jó reggelt', goodAfternoon: 'Szép napot', goodEvening: 'Jó estét',
  madeForYou: 'Neked készült', recent: 'Nemrég játszott', mix: 'Napi mix {n}', liked: 'Kedvelt dalok', allSongs: 'Dalaid',
  playlists: 'Lejátszási listák', albums: 'Albumok', artists: 'Előadók', songs: 'Dalok', album: 'Album', playlist: 'Lista', artist: 'Előadó',
  searchHint: 'Dalok, albumok, előadók', noResults: 'Nincs találat', searching: 'Keresés…', searchFailed: 'A keresés nem sikerült', emptyLib: 'Még üres. Importálj zenét az asztali appból.',
  play: 'Lejátszás', shuffle: 'Keverés', tracks: '{n} szám', noTracks: 'Nincsenek számok', popular: 'Népszerű', appearsOn: 'Közreműködik',
  follow: 'Követés', following: 'Követed', verified: 'Hitelesített előadó', monthly: '{n} havi hallgató',
  nowPlaying: 'Most szól', lyrics: 'Dalszöveg', noLyrics: 'Ehhez a számhoz nincs dalszöveg', queue: 'Lejátszási sor',
  addQueue: 'Sorhoz adás', addedQueue: 'Sorhoz adva', like: 'Kedvelés', unlike: 'Kedvelés törlése',
  saveLib: 'Mentés a könyvtárba', removeLib: 'Eltávolítás a könyvtárból', savedLib: 'Elmentve a könyvtárba', removedLib: 'Eltávolítva a könyvtárból',
  addPlaylist: 'Hozzáadás listához', newPlaylist: 'Új lista', create: 'Létrehozás', added: 'Hozzáadva', goArtist: 'Ugrás az előadóhoz', goAlbum: 'Ugrás az albumhoz',
  devices: 'Eszközök', connectDevice: 'Csatlakozás eszközhöz', thisDevice: 'ez az eszköz', playingNow: 'most szól', listeningOn: 'Hallgatás: {name}',
  noOtherDevices: 'Nyisd meg a Lunót egy másik eszközön (pl. a számítógépeden), hogy vezérelhesd közöttük a lejátszást.',
  account: 'Fiók', signOut: 'Kijelentkezés', cancel: 'Mégse', couldNotLoad: 'Az oldal nem tölthető be', tracksMenu: 'Műveletek',
  language: 'Nyelv', languageD: 'Az app nyelve. A fiókodhoz mentődik, így az asztali appban is ez lesz.', appearance: 'Megjelenés',
  theme: 'Téma', themeD: 'Válaszd ki az app megjelenését. A rendszer beállítást követheti is.', system: 'Rendszer', light: 'Világos', dark: 'Sötét',
};
const en = {
  home: 'Home', search: 'Search', library: 'Library', settings: 'Settings',
  signIn: 'Sign in', register: 'Register', email: 'E-mail', username: 'Username', password: 'Password', createAccount: 'Create account',
  welcome: 'Welcome back', createYourAccount: 'Create your account', registerSub: 'It only takes a minute', loginSub: 'Sign in to continue to Luno',
  haveAccount: 'Already have an account?', noAccount: 'No account yet?', connecting: 'Connecting to the server…', retry: 'Retry', offline: 'The server is not reachable',
  goodMorning: 'Good morning', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening',
  madeForYou: 'Made for you', recent: 'Recently played', mix: 'Daily Mix {n}', liked: 'Liked Songs', allSongs: 'Your songs',
  playlists: 'Playlists', albums: 'Albums', artists: 'Artists', songs: 'Songs', album: 'Album', playlist: 'Playlist', artist: 'Artist',
  searchHint: 'Songs, albums, artists', noResults: 'No results', searching: 'Searching…', searchFailed: 'The search failed', emptyLib: 'Nothing here yet. Import music from the desktop app.',
  play: 'Play', shuffle: 'Shuffle', tracks: '{n} tracks', noTracks: 'No tracks', popular: 'Popular', appearsOn: 'Appears on',
  follow: 'Follow', following: 'Following', verified: 'Verified artist', monthly: '{n} monthly listeners',
  nowPlaying: 'Now playing', lyrics: 'Lyrics', noLyrics: 'No lyrics for this track', queue: 'Queue',
  addQueue: 'Add to queue', addedQueue: 'Added to queue', like: 'Like', unlike: 'Unlike',
  saveLib: 'Save to library', removeLib: 'Remove from library', savedLib: 'Saved to your library', removedLib: 'Removed from your library',
  addPlaylist: 'Add to playlist', newPlaylist: 'New playlist', create: 'Create', added: 'Added', goArtist: 'Go to artist', goAlbum: 'Go to album',
  devices: 'Devices', connectDevice: 'Connect to a device', thisDevice: 'this device', playingNow: 'playing now', listeningOn: 'Listening on {name}',
  noOtherDevices: 'Open Luno on another device (e.g. your computer) to control playback between them.',
  account: 'Account', signOut: 'Sign out', cancel: 'Cancel', couldNotLoad: 'Could not load this page', tracksMenu: 'Actions',
  language: 'Language', languageD: 'The language of the app. It is saved to your account, so the desktop app uses it too.', appearance: 'Appearance',
  theme: 'Theme', themeD: 'Choose how the app looks. It can also follow your system setting.', system: 'System', light: 'Light', dark: 'Dark',
};
const D = { hu, en };
let cur = 'hu';
const subs = new Set();
export const onLocale = (fn) => (subs.add(fn), () => subs.delete(fn));
export const getLocale = () => cur;
export function setLocale(l, { persist = true } = {}) {
  if (!D[l] || l === cur) return;
  cur = l; subs.forEach((f) => f());
  if (persist) AsyncStorage.setItem('luno_locale', l).catch(() => {});
}
export async function initLocale() { try { const l = await AsyncStorage.getItem('luno_locale'); if (D[l]) cur = l; } catch { /* */ } }
export const t = (k, v) => { let s = D[cur][k] ?? D.hu[k] ?? k; if (v) for (const x in v) s = s.replace(`{${x}}`, v[x]); return s; };
export const fm = (s) => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
