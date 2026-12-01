// iOS kezdőképernyő-widget: az épp szóló szám + lejátszásvezérlők (előző / lejátszás-szünet / következő).
// FIGYELEM: a 'widget' függvény külön futtatókörnyezetben fut – nem használhat hookot, külső változót vagy importot a függvényen belül.
import { HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

const NowPlayingWidget = (props, env) => {
  'widget';
  const small = env.widgetFamily === 'systemSmall';
  // a widget gombjai az appot nyitják meg luno://widget/<parancs> címmel: az Expo widget gombjai nem érik el az app lejátszóját
  const ctl = (target, icon, size) => (
    <Link destination={'luno://widget/' + target}>
      <Image systemName={icon} size={size} color="white" />
    </Link>
  );
  const buttons = (
    <HStack spacing={small ? 14 : 26}>
      {ctl('prev', 'backward.fill', small ? 18 : 22)}
      {ctl('toggle', props.playing ? 'pause.fill' : 'play.fill', small ? 26 : 32)}
      {ctl('next', 'forward.fill', small ? 18 : 22)}
    </HStack>
  );
  const info = (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: small ? 14 : 16, weight: 'bold' }), foregroundStyle('white'), lineLimit(1)]}>{props.title || 'Luno'}</Text>
      <Text modifiers={[font({ size: small ? 12 : 13 }), foregroundStyle('#b8bcc8'), lineLimit(1)]}>{props.artist || ''}</Text>
    </VStack>
  );
  const cover = props.cover ? <Image uiImage={props.cover} modifiers={[frame({ width: small ? 44 : 76, height: small ? 44 : 76 })]} /> : <Image systemName="music.note" size={small ? 32 : 48} color="#b8bcc8" />;
  return (
    <ZStack modifiers={[containerBackground('#0b0e17', 'widget')]}>
      {small ? (
        <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 2 })]}>
          {cover}
          {info}
          <Spacer />
          {buttons}
        </VStack>
      ) : (
        <HStack spacing={14} modifiers={[padding({ all: 2 })]}>
          {cover}
          <VStack alignment="leading" spacing={12}>
            {info}
            {buttons}
          </VStack>
          <Spacer />
        </HStack>
      )}
    </ZStack>
  );
};

export default createWidget('NowPlayingWidget', NowPlayingWidget, { title: '', artist: '', playing: false, cover: '' });
