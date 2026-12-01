import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';

// Közös animációk: az asztali app "spring" / "ease" görbéihez hasonló mozgás.
export const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);

// Belépő animáció: áttűnés + kis csúszás (x/y), késleltetéssel (listák lépcsőzetes megjelenéséhez)
export function FadeIn({ children, delay = 0, y = 14, x = 0, duration = 380, style }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration, delay, easing: EASE, useNativeDriver: true }).start(); }, []);
  return (<Animated.View style={[{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }, { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) }] }, style]}>{children}</Animated.View>);
}
// lista elem: a sorszám szerint késleltetve (max ~8 elemig, hogy hosszú listánál ne várjon sokat)
export const Item = ({ i = 0, children, style }) => <FadeIn delay={Math.min(i, 8) * 40} y={10} duration={320} style={style}>{children}</FadeIn>;

// Nyomásra picit összehúzódó (rugós) Pressable – minden gombhoz, kártyához (a style változatlanul érvényes: flex, méret, stb.)
const AP = Animated.createAnimatedComponent(Pressable);
export function Bounce({ children, style, onPress, onLongPress, scale = 0.96, disabled, hitSlop, pressedStyle, ...rest }) {
  const a = useRef(new Animated.Value(1)).current; const [down, setDown] = useState(false);
  const to = (v) => Animated.spring(a, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v === 1 ? 10 : 0 }).start();
  return (<AP {...rest} disabled={disabled} hitSlop={hitSlop} onPress={onPress} onLongPress={onLongPress}
    onPressIn={() => { to(scale); setDown(true); }} onPressOut={() => { to(1); setDown(false); }}
    style={[style, down && pressedStyle, { transform: [{ scale: a }] }]}>{children}</AP>);
}

// érték-változáskor "pattan" (szív, mint az asztali .pop)
export function Pop({ trigger, children, style }) {
  const a = useRef(new Animated.Value(1)).current; const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    Animated.sequence([Animated.timing(a, { toValue: 1.4, duration: 130, useNativeDriver: true }), Animated.spring(a, { toValue: 1, useNativeDriver: true, bounciness: 14 })]).start();
  }, [trigger]);
  return <Animated.View style={[{ transform: [{ scale: a }] }, style]}>{children}</Animated.View>;
}

// lüktető elem (betöltő logó)
export function Pulse({ children }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 1100, useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 1100, useNativeDriver: true })])); l.start(); return () => l.stop(); }, []);
  return <Animated.View style={{ opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.04] }) }] }}>{children}</Animated.View>;
}

// animált érték egy állapothoz (pl. aktív fül háttere)
export function useAnimated(value, duration = 220) {
  const a = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.timing(a, { toValue: value ? 1 : 0, duration, easing: EASE, useNativeDriver: false }).start(); }, [value]);
  return a;
}
