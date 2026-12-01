import { Alert, ScrollView, Text, View } from 'react-native';
import * as api from '../api';
import { LANGS, getLocale, setLocale, t } from '../i18n';
import { C, DARK, LIGHT, getThemePref, rgba, setThemePref, useTint } from '../theme';
import { Btn, Card, Icon, Logo, PageTitle, useNav } from '../ui';
import { Bounce, FadeIn } from '../anim';

const H = ({ children }) => <Text style={{ color: C.mut, fontSize: 13, fontWeight: '700', marginBottom: 12, marginLeft: 2 }}>{children}</Text>;
const Check = () => (<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.inv, alignItems: 'center', justifyContent: 'center' }}><Icon n="checkmark" s={14} c={C.invTx} /></View>);

// Nyelv: a fiókhoz mentődik (az asztali app is ezt használja)
function Language() {
  const { T } = useTint(); const cur = getLocale();
  const pick = (code) => { if (code === cur) return; setLocale(code); api.put('/api/me/locale', { locale: code }).catch(() => {}); };
  return (<Card style={{ padding: 8 }}>
    <View style={{ paddingHorizontal: 10, paddingTop: 8 }}><H>{t('language')}</H></View>
    {LANGS.map((l) => (<Bounce key={l.code} scale={0.98} onPress={() => pick(l.code)} pressedStyle={{ backgroundColor: T.rowOn }}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 16 }, l.code === cur && { backgroundColor: T.cFill }]}>
      <Text style={{ fontSize: 28 }}>{l.flag}</Text>
      <View style={{ flex: 1 }}><Text style={{ color: C.tx, fontSize: 16, fontWeight: '700' }}>{l.name}</Text><Text style={{ color: C.mut, fontSize: 13 }}>{l.en}</Text></View>
      {l.code === cur && <Check />}
    </Bounce>))}
    <Text style={{ color: C.dim, fontSize: 12.5, lineHeight: 18, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10 }}>{t('languageD')}</Text>
  </Card>);
}

// egy kis "képernyő-előnézet" a témához (mint az asztali .thp)
function Preview({ mode }) {
  const P = (p) => (<View style={{ flex: 1, backgroundColor: p.bg0 }}>
    <View style={{ height: 6, width: 22, margin: 6, borderRadius: 3, backgroundColor: p.s5 }} />
    <View style={{ flexDirection: 'row', flex: 1, gap: 4, paddingHorizontal: 6 }}>
      <View style={{ width: 8, borderRadius: 4, backgroundColor: p.s4 }} />
      <View style={{ flex: 1, gap: 4 }}><View style={{ height: 14, borderRadius: 5, backgroundColor: p.s4 }} /><View style={{ height: 8, width: '60%', borderRadius: 4, backgroundColor: p.s3 }} /></View>
    </View>
    <View style={{ height: 9, margin: 6, borderRadius: 5, backgroundColor: p.s5 }} />
  </View>);
  return (<View style={{ height: 78, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: C.line }}>
    {mode === 'system' ? <><View style={{ flex: 1, overflow: 'hidden' }}>{P(DARK)}</View><View style={{ flex: 1, overflow: 'hidden' }}><View style={{ position: 'absolute', right: 0, width: '200%', height: '100%' }}>{P(LIGHT)}</View></View></> : P(mode === 'light' ? LIGHT : DARK)}
  </View>);
}

// Megjelenés: téma (rendszer / világos / sötét) – a fiókhoz mentődik, az asztali appal közös
function Appearance() {
  const { T } = useTint(); const cur = getThemePref();
  return (<Card style={{ padding: 16 }}>
    <H>{t('appearance')}</H>
    <Text style={{ color: C.tx, fontSize: 16, fontWeight: '700' }}>{t('theme')}</Text>
    <Text style={{ color: C.mut, fontSize: 13, marginTop: 2, marginBottom: 14, lineHeight: 18 }}>{t('themeD')}</Text>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {['system', 'light', 'dark'].map((k) => (<Bounce key={k} scale={0.95} onPress={() => setThemePref(k)} style={{ flex: 1 }}>
        <View style={[{ padding: 6, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' }, k === cur && { borderColor: rgba(T.tint, 0.7), backgroundColor: T.cFill }]}>
          <Preview mode={k} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8, marginBottom: 2 }}>
            <Text style={{ color: k === cur ? C.tx : C.mut, fontSize: 13.5, fontWeight: '700' }}>{t(k)}</Text>{k === cur && <Check />}
          </View>
        </View>
      </Bounce>))}
    </View>
  </Card>);
}

export default function Settings() {
  const nav = useNav(); const u = nav.user; const { T } = useTint();
  return (<ScrollView contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
    <View style={{ marginHorizontal: -16 }}><PageTitle>{t('settings')}</PageTitle></View>
    <FadeIn><Card style={{ padding: 16, marginTop: 8 }}>
      <H>{t('account')}</H>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: rgba(T.tint, 0.55), alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.edge }}>
          <Text style={{ color: C.tx, fontSize: 22, fontWeight: '800' }}>{(u?.username || '?')[0].toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.tx, fontSize: 18, fontWeight: '700' }} numberOfLines={1}>{u?.username}</Text>
          <Text style={{ color: C.mut, marginTop: 2 }} numberOfLines={1}>{u?.email}</Text>
        </View>
        <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: u?.premium ? '#f0a83a' : T.cFill }}>
          <Text style={{ color: u?.premium ? '#1a1205' : C.tx, fontWeight: '700', fontSize: 12.5 }}>{u?.premium ? 'Premium' : 'Free'}</Text></View>
      </View>
      <Btn kind="sec" icon="log-out-outline" style={{ marginTop: 16 }} onPress={() => Alert.alert(t('signOut'), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('signOut'), style: 'destructive', onPress: nav.logout }])}>{t('signOut')}</Btn>
    </Card></FadeIn>
    <FadeIn delay={80}><View style={{ marginTop: 14 }}><Appearance /></View></FadeIn>
    <FadeIn delay={140}><View style={{ marginTop: 14 }}><Language /></View></FadeIn>
    <FadeIn delay={200}><View style={{ alignItems: 'center', marginTop: 26, gap: 8 }}><Logo s={40} /><Text style={{ color: C.dim, fontSize: 12 }}>Luno Phone 1.0.0</Text></View></FadeIn>
  </ScrollView>);
}
