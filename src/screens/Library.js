import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as api from '../api';
import { t } from '../i18n';
import { C, useTint } from '../theme';
import { Bounce, Item } from '../anim';
import { Chip, Cover, Empty, PageTitle, Spinner, Tile, useLoad, useNav } from '../ui';

function Row({ cover, kind, title, sub, onPress, icon }) {
  const { T } = useTint();
  return (<Bounce onPress={onPress} scale={0.98} pressedStyle={{ backgroundColor: T.rowOn }} style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 }}>
    {icon ? <Tile icon={icon} /> : <Cover id={cover} kind={kind} size={56} radius={14} />}
    <View style={{ flex: 1, marginLeft: 14 }}><Text style={{ color: C.tx, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
      {!!sub && <Text style={{ color: C.mut, fontSize: 13, marginTop: 2 }} numberOfLines={1}>{sub}</Text>}</View>
  </Bounce>);
}

export default function Library() {
  const nav = useNav(); const [tab, setTab] = useState('playlists');
  const [d, err, retry] = useLoad(() => Promise.all([api.get('/api/library'), api.get('/api/counts')]).then(([a, b]) => ({ ...a, ...b })), []);
  return (<ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
    <PageTitle>{t('library')}</PageTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
      <Chip on={tab === 'playlists'} onPress={() => setTab('playlists')}>{t('playlists')}</Chip>
      <Chip on={tab === 'albums'} onPress={() => setTab('albums')}>{t('albums')}</Chip>
      <Chip on={tab === 'artists'} onPress={() => setTab('artists')}>{t('artists')}</Chip>
    </ScrollView>
    {err ? <Empty text={`${t('couldNotLoad')} · ${t('retry')}`} onPress={retry} /> : !d ? <Spinner /> : <>
      {tab === 'playlists' && <Item key="pl">
        <Row icon="heart" title={t('liked')} sub={`${t('playlist')} · ${t('tracks', { n: d.liked })}`} onPress={() => nav.push({ t: 'liked' })} />
        <Row icon="musical-notes" title={t('allSongs')} sub={t('tracks', { n: d.songs })} onPress={() => nav.push({ t: 'songs' })} />
        <Row icon="time" title={t('recent')} sub={t('tracks', { n: d.recent })} onPress={() => nav.push({ t: 'recent' })} />
        {d.playlists.map((p) => <Row key={p.id} cover={p.covers?.[0]} title={p.title} sub={`${t('playlist')} · ${t('tracks', { n: p.count })}`} onPress={() => nav.push({ t: 'playlist', id: p.id })} />)}
      </Item>}
      {tab === 'albums' && (d.albums.length ? d.albums.map((a, i) => <Item key={a.id} i={i}><Row cover={a.id} title={a.title} sub={`${t('album')} · ${a.artist}`} onPress={() => nav.push({ t: 'album', id: a.id })} /></Item>) : <Empty text={t('emptyLib')} />)}
      {tab === 'artists' && (d.artists.length ? d.artists.map((a, i) => <Item key={a.id} i={i}><Row cover={a.id} kind="r" title={a.title} sub={a.followed ? t('following') : t('artist')} onPress={() => nav.push({ t: 'artist', id: a.id })} /></Item>) : <Empty text={t('emptyLib')} />)}
    </>}
  </ScrollView>);
}
