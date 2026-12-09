import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Image, PixelRatio, StyleSheet, View } from 'react-native';

const TILE_PX = 384;
const TILE = require('../assets/grain/film-tame.png');
/** Strength and boil rate, the same as the website (site/bloop.css). */
const OPACITY = 0.32;
const FPS = 12;

/**
 * Film grain over the whole app: "film, quiet whites". Film noise where the dark
 * specks carry the texture and the white ones barely show, so colours stay clear
 * instead of going milky.
 *
 * The tile is drawn one tile pixel to one screen pixel so the specks stay crisp at
 * any density (a tile sized in dp gets stretched into soft blobs on 3x screens),
 * laid out as a small grid of exact-size images. It jumps to a new offset 12 times
 * a second, like film, and holds still when the system asks for reduced motion.
 * Never blocks touches.
 */
export function Grain() {
  const pr = PixelRatio.get();
  const tile = TILE_PX / pr;
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(false);
  const { width, height } = Dimensions.get('screen');

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (still) return;
    // Whole screen pixels only, so the tile never gets resampled into mush.
    const id = setInterval(() => {
      x.setValue(-Math.floor(Math.random() * TILE_PX) / pr);
      y.setValue(-Math.floor(Math.random() * TILE_PX) / pr);
    }, 1000 / FPS);
    return () => clearInterval(id);
  }, [still, pr, x, y]);

  const cols = Math.ceil(width / tile) + 1;
  const rows = Math.ceil(height / tile) + 1;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.layer, { width: cols * tile, height: rows * tile, opacity: OPACITY, transform: [{ translateX: x }, { translateY: y }] }]}
      testID="grain">
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={styles.row}>
          {Array.from({ length: cols }, (__, c) => (
            <Image key={c} source={TILE} fadeDuration={0} style={{ width: tile, height: tile }} />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, zIndex: 999, elevation: 999 },
  row: { flexDirection: 'row' },
});
