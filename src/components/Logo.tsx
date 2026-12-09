import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { colors } from '../theme';
import { Art } from './Art';

/**
 * The Bloop logo: a pink birthday balloon whose face is a clock stuck at 12:00, on a
 * green square tile with softly rounded corners (18% of the side). The wordmark's last "o" carries a small pink hand at 12.
 */
export function LogoTile({ size = 56, still }: { size?: number; still?: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(t, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, still]);
  const bg = t.interpolate({ inputRange: [0, 1], outputRange: [colors.go, colors.goHi] });
  return (
    <Animated.View
      style={{ width: size, height: size, borderRadius: size * 0.18, overflow: 'hidden', backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}
      accessibilityLabel="Bloop">
      <Art name="mark" width={size * 0.86} />
    </Animated.View>
  );
}

const WORD = { ink: require('../assets/art/wordmark-ink.png'), cream: require('../assets/art/wordmark-cream.png') };
const WORD_RATIO = 390 / 130;

export function Wordmark({ height = 32, tone = 'ink' }: { height?: number; tone?: 'ink' | 'cream' }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="bloop">
      <Image source={WORD[tone]} style={{ height, width: height * WORD_RATIO }} resizeMode="contain" />
    </View>
  );
}
