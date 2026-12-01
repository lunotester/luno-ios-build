import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import * as api from '../api';
import { t } from '../i18n';
import { C } from '../theme';
import { usePlayer } from '../player';
import { Bounce, FadeIn, Item } from '../anim';
import { Cover, Empty, Logo, SectionTitle, Spinner, TrackRow, useLoad, useNav } from '../ui';

export default function Home() {
  const P = usePlayer(); const nav = useNav();
  const [d, err, retry] = useLoad(() => api.get('/api/home'), []);
  const h = new Date().getHours();
  return (<ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, gap: 12 }}>
      <FadeIn x={-10} y={0}><Logo s={36} /></FadeIn>
      <Text style={{ color: C.tx, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 }}>{t(h < 12 ? 'goodMorning' : h < 18 ? 'goodAfternoon' : 'goodEvening')}</Text>
    </View>
    {err ? <Empty text={`${t('couldNotLoad')} · ${t('retry')}`} onPress={retry} /> : !d ? <Spinner /> : <FadeIn y={8}>
      {d.mixes.length > 0 && <>
        <SectionTitle>{t('madeForYou')}</SectionTitle>
        <FlatList horizontal data={d.mixes} keyExtractor={(m) => String(m.n)} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}
          renderItem={({ item: m, index }) => (<Bounce style={{ width: 150 }} scale={0.95} onPress={() => nav.push({ t: 'mix', id: m.n })}>
            <Cover id={m.coverId} size={150} radius={18} quality="medium" shadow />
            <Text style={{ color: C.tx, fontWeight: '700', marginTop: 10, fontSize: 15 }} numberOfLines={1}>{t('mix', { n: m.n })}</Text>
            <Text style={{ color: C.mut, fontSize: 12.5, marginTop: 2 }} numberOfLines={2}>{m.artists}</Text>
          </Bounce>)} />
      </>}
      <SectionTitle>{t('recent')}</SectionTitle>
      {d.recent.length === 0 ? <Empty text={t('emptyLib')} /> : d.recent.map((tr, i) => <Item key={tr.id} i={i}><TrackRow tr={tr} onPress={() => P.playList(d.recent, i)} /></Item>)}
    </FadeIn>}
  </ScrollView>);
}
