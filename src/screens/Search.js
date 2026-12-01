import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, ScrollView, Text, View } from 'react-native';
import * as api from '../api';
import { t } from '../i18n';
import { C } from '../theme';
import { usePlayer } from '../player';
import { Bounce, FadeIn, Item } from '../anim';
import { Cover, Empty, Field, Icon, PageTitle, SectionTitle, TrackRow, useNav } from '../ui';

// Keresés: gépelés közben (250 ms késleltetéssel) kér a backendtől; a régi, lassabb válasz nem írhatja felül az újabbat.
export default function Search() {
  const P = usePlayer(); const nav = useNav();
  const [q, setQ] = useState(''); const [r, setR] = useState(null); const [state, setState] = useState('idle'); // idle | busy | error
  const seq = useRef(0);
  const run = (text) => {
    const term = text.trim(); const id = ++seq.current;
    if (!term) { setR(null); setState('idle'); return; }
    setState('busy');
    api.get('/api/search?q=' + encodeURIComponent(term))
      .then((x) => { if (id === seq.current) { setR(x); setState('idle'); } })
      .catch(() => { if (id === seq.current) setState('error'); });
  };
  useEffect(() => { const h = setTimeout(() => run(q), 250); return () => clearTimeout(h); }, [q]);
  const none = r && state !== 'error' && !r.artists.length && !r.albums.length && !r.tracks.length;
  return (<View style={{ flex: 1 }}>
    <PageTitle>{t('search')}</PageTitle>
    <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 }}>
      <Field value={q} onChangeText={setQ} placeholder={t('searchHint')} autoCorrect={false} autoCapitalize="none" returnKeyType="search" icon="search" wrapStyle={{ borderRadius: 999 }}
        onSubmitEditing={() => { Keyboard.dismiss(); run(q); }}
        right={state === 'busy' ? <ActivityIndicator size="small" color={C.mut} /> : q ? <Pressable hitSlop={12} onPress={() => setQ('')}><Icon n="close-circle" s={20} c={C.mut} /></Pressable> : null} />
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 24 }}>
      {!q.trim() && <FadeIn><View style={{ alignItems: 'center', marginTop: 70 }}><Icon n="search" s={46} c={C.dim} /><Text style={{ color: C.mut, marginTop: 12 }}>{t('searchHint')}</Text></View></FadeIn>}
      {state === 'error' && <Empty text={`${t('searchFailed')} · ${t('retry')}`} onPress={() => run(q)} />}
      {none && <FadeIn><Empty text={t('noResults')} /></FadeIn>}
      {state !== 'error' && r?.artists.length > 0 && <FadeIn>
        <SectionTitle>{t('artists')}</SectionTitle>
        <FlatList horizontal data={r.artists} keyExtractor={(a) => String(a.id)} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 18 }}
          renderItem={({ item: a }) => (<Bounce style={{ width: 100, alignItems: 'center' }} scale={0.94} onPress={() => nav.push({ t: 'artist', id: a.id })}>
            <Cover id={a.id} kind="r" size={96} quality="medium" /><Text style={{ color: C.tx, marginTop: 8, fontWeight: '600' }} numberOfLines={1}>{a.name}</Text>
            <Text style={{ color: C.mut, fontSize: 12 }}>{t('artist')}</Text></Bounce>)} />
      </FadeIn>}
      {state !== 'error' && r?.albums.length > 0 && <FadeIn delay={60}>
        <SectionTitle>{t('albums')}</SectionTitle>
        <FlatList horizontal data={r.albums} keyExtractor={(a) => String(a.id)} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}
          renderItem={({ item: a }) => (<Bounce style={{ width: 132 }} scale={0.95} onPress={() => nav.push({ t: 'album', id: a.id })}>
            <Cover id={a.id} size={132} radius={16} quality="medium" /><Text style={{ color: C.tx, fontWeight: '600', marginTop: 8 }} numberOfLines={1}>{a.title}</Text>
            <Text style={{ color: C.mut, fontSize: 12.5 }} numberOfLines={1}>{a.artist}</Text></Bounce>)} />
      </FadeIn>}
      {state !== 'error' && r?.tracks.length > 0 && <>
        <SectionTitle>{t('songs')}</SectionTitle>
        {r.tracks.map((tr, i) => <Item key={tr.id} i={i}><TrackRow tr={tr} onPress={() => P.playList(r.tracks, i)} /></Item>)}
      </>}
    </ScrollView>
  </View>);
}
