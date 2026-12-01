import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as api from '../api';
import { t } from '../i18n';
import { C, lazyStyles } from '../theme';
import { Backdrop, Btn, Field, Glass, Icon, Logo } from '../ui';
import { FadeIn, Pulse } from '../anim';

// Belépő kártya: üveg panel az elmosott háttér előtt (mint az asztali .acard)
export default function Login() {
  const [reg, setReg] = useState(false);
  const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [pw, setPw] = useState(''); const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      if (reg) await api.register({ email: email.trim(), username: name.trim(), password: pw }); else await api.login({ email: email.trim(), password: pw });
    } catch (e) { setErr(api.netErr(e) ? [t('offline'), ...api.diag.servers].join('\n') : e.message); } // hálózati hibánál a két cím állapota is látszik
    setBusy(false);
  };
  return (<View style={{ flex: 1, backgroundColor: C.bg0 }}>
    <Backdrop />
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <FadeIn y={24} duration={500}><Glass radius={32} style={{ padding: 22, paddingTop: 28 }}>
          <View style={{ alignItems: 'center' }}><Pulse><Logo s={64} /></Pulse></View>
          <Text style={s.h}>{reg ? t('createYourAccount') : t('welcome')}</Text>
          <Text style={s.sub}>{reg ? t('registerSub') : t('loginSub')}</Text>
          {reg && <Field value={name} onChangeText={setName} placeholder={t('username')} autoCapitalize="none" icon="person-outline" wrapStyle={s.f} />}
          <Field value={email} onChangeText={setEmail} placeholder={t('email')} autoCapitalize="none" keyboardType="email-address" icon="mail-outline" wrapStyle={s.f} />
          <Field value={pw} onChangeText={setPw} placeholder={t('password')} secureTextEntry={!show} onSubmitEditing={submit} icon="lock-closed-outline" wrapStyle={s.f}
            right={<Pressable hitSlop={10} onPress={() => setShow(!show)}><Icon n={show ? 'eye-off-outline' : 'eye-outline'} s={20} c={C.mut} /></Pressable>} />
          {!!err && <Text style={s.err}>{err}</Text>}
          <Btn onPress={submit} disabled={busy} style={{ marginTop: 16 }}>{busy ? '…' : reg ? t('createAccount') : t('signIn')}</Btn>
        </Glass></FadeIn>
        <Pressable onPress={() => { setReg(!reg); setErr(''); }} style={{ marginTop: 20 }}>
          <Text style={s.link}>{reg ? t('haveAccount') : t('noAccount')} <Text style={{ color: C.tx, fontWeight: '700' }}>{reg ? t('signIn') : t('register')}</Text></Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </View>);
}
const s = lazyStyles(() => ({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  h: { color: C.tx, fontSize: 26, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6, marginTop: 16 },
  sub: { color: C.mut, textAlign: 'center', marginTop: 4, marginBottom: 22, fontSize: 14.5 },
  f: { marginBottom: 10 }, lbl: { color: C.mut, fontSize: 13, fontWeight: '600', marginTop: 8, marginBottom: 8, marginLeft: 4 },
  hint: { color: C.dim, fontSize: 12, marginLeft: 4 }, err: { color: C.danger, marginTop: 12, textAlign: 'center' },
  link: { color: C.mut, textAlign: 'center', fontSize: 14.5 },
}));
