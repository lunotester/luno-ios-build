import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import * as api from '../api';
import { t } from '../i18n';
import { C, useTint } from '../theme';
import { usePlayer } from '../player';
import { FadeIn, Item } from '../anim';
import { Btn, Cover, Empty, Header, IconBtn, Spinner, Tile, TrackRow, useLoad, useNav } from '../ui';

const EP = { album: (v) => `/api/albums/${v.id}`, playlist: (v) => `/api/playlists/${v.id}`, liked: () => '/api/liked', mix: (v) => `/api/mixes/${v.id}`, songs: () => '/api/songs', recent: () => '/api/recent' };
const ICON = { liked: 'heart', songs: 'musical-notes', recent: 'time' };

// album / lejátszási lista / kedvelt / mix / saját dalok / előzmények – ugyanaz az oldal
export default function Collection({ v }) {
  const P = usePlayer(); const nav = useNav(); const { setBg } = useTint();
  const [d, err, retry] = useLoad(() => api.get(EP[v.t](v)), [v.t, v.id]);
  const [saved, setSaved] = useState(null);
  // album oldalon a borító színezi az üveget (mint az asztali appban)
  useEffect(() => { setBg(d?.coverId ? 'a:' + d.coverId : null); return () => setBg(null); }, [d?.coverId]);
  const title = v.t === 'mix' ? t('mix', { n: v.id }) : v.t === 'liked' ? t('liked') : v.t === 'songs' ? t('allSongs') : v.t === 'recent' ? t('recent') : d?.title || '';
  const kind = v.t === 'album' ? t('album') : t('playlist');
  const sub = v.t === 'album' ? [d?.subtitle, d?.year].filter(Boolean).join(' · ') : d?.description || '';
  const isSaved = saved ?? d?.saved;
  const saveAlbum = async () => { try { const r = await api.post(`/api/albums/${v.id}/save`); setSaved(r.saved); nav.toast(t(r.saved ? 'savedLib' : 'removedLib')); } catch (e) { nav.toast(e.message); } };
  const n = d?.tracks.length || 0;
  return (<View style={{ flex: 1 }}>
    <Header title={d ? title : ''} onBack={nav.back} />
    {err ? <Empty text={`${t('couldNotLoad')} · ${t('retry')}`} onPress={retry} /> : !d ? <Spinner /> :
      <FlatList data={d.tracks} keyExtractor={(x) => String(x.id)} contentContainerStyle={{ paddingBottom: 24 }}
        ListHeaderComponent={<FadeIn y={18}><View style={{ alignItems: 'center', paddingHorizontal: 24, paddingBottom: 14 }}>
          {ICON[v.t] && !d.coverId ? <Tile icon={ICON[v.t]} size={220} /> : <Cover id={d.coverId} size={220} radius={22} quality="large" shadow />}
          <Text style={{ color: C.mut, fontSize: 12, fontWeight: '700', marginTop: 20, textTransform: 'uppercase', letterSpacing: 1 }}>{kind}</Text>
          <Text style={{ color: C.tx, fontSize: 26, fontWeight: '800', letterSpacing: -0.6, marginTop: 4, textAlign: 'center' }}>{title}</Text>
          {!!sub && <Text style={{ color: C.mut, marginTop: 4, textAlign: 'center', fontSize: 14 }}>{sub}</Text>}
          <Text style={{ color: C.dim, marginTop: 2, fontSize: 13 }}>{t('tracks', { n })}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch', alignItems: 'center' }}>
            <Btn style={{ flex: 1 }} icon="play" onPress={() => P.playList(d.tracks, 0)} disabled={!n}>{t('play')}</Btn>
            <Btn kind="sec" style={{ flex: 1 }} icon="shuffle" onPress={() => P.playList(d.tracks, Math.floor(Math.random() * n), { shuffle: true })} disabled={!n}>{t('shuffle')}</Btn>
            {v.t === 'album' && <IconBtn glass n={isSaved ? 'checkmark' : 'add'} size={50} s={24} onPress={saveAlbum} />}
          </View>
        </View></FadeIn>}
        ListEmptyComponent={<Empty text={t('noTracks')} />}
        renderItem={({ item, index }) => <Item i={index}><TrackRow tr={item} index={index + 1} showCover={v.t !== 'album'} onPress={() => P.playList(d.tracks, index)} /></Item>} />}
  </View>);
}
