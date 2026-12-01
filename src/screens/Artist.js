import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import * as api from '../api';
import { t } from '../i18n';
import { C, rgba, useTint } from '../theme';
import { usePlayer } from '../player';
import { Bounce, FadeIn, Item } from '../anim';
import { Btn, Cover, Empty, Header, Icon, SectionTitle, Spinner, TrackRow, useLoad, useNav } from '../ui';

const Albums = ({ data, nav }) => (
  <FlatList horizontal data={data} keyExtractor={(a) => String(a.id)} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}
    renderItem={({ item: a }) => (<Bounce style={{ width: 132 }} scale={0.95} onPress={() => nav.push({ t: 'album', id: a.id })}>
      <Cover id={a.id} size={132} radius={16} quality="medium" /><Text style={{ color: C.tx, fontWeight: '600', marginTop: 8 }} numberOfLines={1}>{a.title}</Text>
      <Text style={{ color: C.mut, fontSize: 12.5 }}>{[a.year, t('album')].filter(Boolean).join(' · ')}</Text></Bounce>)} />
);

export default function Artist({ id }) {
  const P = usePlayer(); const nav = useNav(); const { T, setBg } = useTint(); const [fol, setFol] = useState(null);
  const [d, err, retry] = useLoad(() => api.get(`/api/artists/${id}`), [id]);
  // előadó-oldalon az előadókép színezi az üveget
  useEffect(() => { setBg(d ? 'r:' + d.imageId : null); return () => setBg(null); }, [d?.imageId]);
  const following = fol ?? d?.following;
  const toggle = async () => { try { const r = await api.post(`/api/artists/${id}/follow`); setFol(r.following); } catch (e) { nav.toast(e.message); } };
  return (<View style={{ flex: 1 }}>
    <Header title={d?.name || ''} onBack={nav.back} />
    {err ? <Empty text={`${t('couldNotLoad')} · ${t('retry')}`} onPress={retry} /> : !d ? <Spinner /> :
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <FadeIn y={18}><View style={{ alignItems: 'center', paddingHorizontal: 24 }}>
          <View style={{ borderRadius: 100, borderWidth: 1, borderColor: C.edge, shadowColor: rgba(T.tint, 1), shadowOpacity: 0.6, shadowRadius: 30, shadowOffset: { width: 0, height: 16 }, elevation: 18 }}>
            <Cover id={d.imageId} kind="r" size={190} quality="large" />
          </View>
          {d.verified && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18 }}><Icon n="checkmark-circle" s={18} c={T.now} /><Text style={{ color: C.mut, fontSize: 13, fontWeight: '600' }}>{t('verified')}</Text></View>}
          <Text style={{ color: C.tx, fontSize: 32, fontWeight: '800', letterSpacing: -1, marginTop: d.verified ? 4 : 18, textAlign: 'center' }}>{d.name}</Text>
          <Text style={{ color: C.mut, marginTop: 4 }}>{t('monthly', { n: d.monthly || 0 })}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' }}>
            <Btn style={{ flex: 1 }} icon="play" onPress={() => P.playList(d.popular, 0)} disabled={!d.popular.length}>{t('play')}</Btn>
            <Btn kind="sec" style={{ flex: 1 }} icon={following ? 'checkmark' : 'add'} onPress={toggle}>{following ? t('following') : t('follow')}</Btn>
          </View>
        </View></FadeIn>
        {d.popular.length > 0 && <><SectionTitle>{t('popular')}</SectionTitle>
          {d.popular.slice(0, 5).map((tr, i) => <Item key={tr.id} i={i}><TrackRow tr={tr} onPress={() => P.playList(d.popular, i)} /></Item>)}</>}
        {d.albums.length > 0 && <><SectionTitle>{t('albums')}</SectionTitle><Albums data={d.albums} nav={nav} /></>}
        {d.appearsOn.length > 0 && <><SectionTitle>{t('appearsOn')}</SectionTitle><Albums data={d.appearsOn} nav={nav} /></>}
      </ScrollView>}
  </View>);
}
