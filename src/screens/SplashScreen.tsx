import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Art } from '../components/Art';
import { LogoTile, Wordmark } from '../components/Logo';
import { Sky } from '../components/Sky';
import { colors, fillAbs, type } from '../theme';

/** Launch: painted day sky, the balloon-clock tile pops in, then the wordmark. */
export function SplashScreen({ onDone }: { onDone: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.timing(word, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(650),
      Animated.timing(out, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => onDone());
  }, [pop, word, out, onDone]);

  const spin = pop.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '0deg'] });
  const rise = word.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  return (
    <Animated.View style={[fillAbs, { opacity: out }]} testID="splash">
      <StatusBar barStyle="light-content" />
      <Sky kind="day" clouds={[{ top: 120, left: -60, width: 190 }, { top: 520, right: -50, width: 170 }]} style={styles.root}>
        <Animated.View style={{ transform: [{ scale: pop }, { rotate: spin }] }}>
          <LogoTile size={120} still />
        </Animated.View>
        <Animated.View style={{ opacity: word, transform: [{ translateY: rise }], marginTop: 22, alignItems: 'center' }}>
          <Wordmark height={58} tone="cream" />
          <Text style={styles.tag}>never miss a midnight</Text>
        </Animated.View>
        <View style={styles.peek} pointerEvents="none">
          <Art name="mikan" width={120} />
        </View>
      </Sky>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tag: { ...type.h3, color: colors.paper, marginTop: 10 },
  peek: { position: 'absolute', bottom: -18, alignSelf: 'center' },
});
