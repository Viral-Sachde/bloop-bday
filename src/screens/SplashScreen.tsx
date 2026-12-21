import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Art } from '../components/Art';
import { LogoTile, Wordmark } from '../components/Logo';
import { Sky } from '../components/Sky';
import { splashReady } from '../services/native';
import { colors, fillAbs, type } from '../theme';

const ICON_FG = require('../assets/art/icon-fg.png');

/** Android 12+ system splash: a 160dp round icon (the 108dp adaptive canvas drawn at 240dp), centred. */
const SYS = 160;
const SYS_CANVAS = 240;
const TILE = 120;
/** The tile sits this far above centre once the wordmark is under it. */
const LIFT = 62;
/** Shortest time on screen, so the entrance always finishes before it leaves. */
const MIN_MS = 1250;

/**
 * Launch. Its first frame is a copy of the system splash (flat sky blue, the round icon in the
 * middle), and Android holds its own splash until this one is laid out, so the hand-over is
 * invisible. From there the round icon eases into the square tile as it rises, the painted sky
 * fades in under the flat blue, the wordmark follows and mikan peeks up. It leaves only once the
 * app underneath is ready, zooming gently through. Everything runs on the native driver.
 */
export function SplashScreen({ onDone, ready = true }: { onDone: () => void; ready?: boolean }) {
  const morph = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const peek = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;
  const [laidOut, setLaidOut] = useState(false);
  const [minDone, setMinDone] = useState(false);
  const leaving = useRef(false);

  const onLayout = useCallback((_: LayoutChangeEvent) => setLaidOut(true), []);

  useEffect(() => {
    if (!laidOut) return;
    splashReady();
    const ease = Easing.bezier(0.3, 0, 0.1, 1);
    // A beat on the matching frame, then the morph.
    Animated.sequence([
      Animated.delay(90),
      Animated.parallel([
        Animated.timing(morph, { toValue: 1, duration: 700, easing: ease, useNativeDriver: true }),
        Animated.timing(word, { toValue: 1, duration: 520, delay: 300, easing: ease, useNativeDriver: true }),
        Animated.timing(peek, { toValue: 1, duration: 700, delay: 420, easing: ease, useNativeDriver: true }),
      ]),
    ]).start();
    const t = setTimeout(() => setMinDone(true), MIN_MS);
    return () => clearTimeout(t);
  }, [laidOut, morph, word, peek]);

  useEffect(() => {
    if (!minDone || !ready || leaving.current) return;
    leaving.current = true;
    requestAnimationFrame(() =>
      Animated.timing(out, { toValue: 1, duration: 460, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }).start(() => onDone()),
    );
  }, [minDone, ready, out, onDone]);

  // Round system icon -> square tile: both share one centre, cross-fade while the size meets.
  const rise = morph.interpolate({ inputRange: [0, 1], outputRange: [0, -LIFT] });
  const roundScale = morph.interpolate({ inputRange: [0, 1], outputRange: [1, TILE / SYS] });
  const roundFade = morph.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 0, 0] });
  const tileScale = morph.interpolate({ inputRange: [0, 1], outputRange: [SYS / TILE, 1] });
  const tileFade = morph.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] });
  const flat = morph.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const wordY = word.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  const peekY = peek.interpolate({ inputRange: [0, 1], outputRange: [90, 0] });
  const fade = out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const zoom = out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Animated.View style={[fillAbs, { opacity: fade, transform: [{ scale: zoom }] }]} pointerEvents={minDone && ready ? 'none' : 'auto'} testID="splash" onLayout={onLayout}>
      <StatusBar barStyle="light-content" />
      <Sky kind="day" clouds={[{ top: 120, left: -60, width: 190 }, { top: 520, right: -50, width: 170 }]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.flat, { opacity: flat }]} />

      <View style={styles.center} pointerEvents="none">
        <Animated.View style={{ transform: [{ translateY: rise }] }}>
          <Animated.View style={[styles.round, { opacity: roundFade, transform: [{ scale: roundScale }] }]}>
            <Image source={ICON_FG} style={styles.fg} />
          </Animated.View>
          <Animated.View style={[styles.tile, { opacity: tileFade, transform: [{ scale: tileScale }] }]}>
            <LogoTile size={TILE} still />
          </Animated.View>
        </Animated.View>
      </View>

      <View style={styles.under} pointerEvents="none">
        <Animated.View style={{ alignItems: 'center', opacity: word, transform: [{ translateY: wordY }] }}>
          <Wordmark height={58} tone="cream" />
          <Text style={styles.tag}>never miss a midnight</Text>
        </Animated.View>
      </View>

      <Animated.View style={[styles.peek, { transform: [{ translateY: peekY }] }]} pointerEvents="none">
        <Art name="mikan" width={120} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flat: { backgroundColor: colors.sky },
  center: { ...fillAbs, alignItems: 'center', justifyContent: 'center' },
  round: { width: SYS, height: SYS, borderRadius: SYS / 2, overflow: 'hidden', backgroundColor: colors.go, alignItems: 'center', justifyContent: 'center' },
  fg: { width: SYS_CANVAS, height: SYS_CANVAS },
  tile: { position: 'absolute', left: (SYS - TILE) / 2, top: (SYS - TILE) / 2 },
  under: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: -LIFT + TILE / 2 + 22 },
  tag: { ...type.h3, color: colors.paper, marginTop: 10 },
  peek: { position: 'absolute', bottom: -18, alignSelf: 'center' },
});
