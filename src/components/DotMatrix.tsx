import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export type DotKind = 'off' | 'on' | 'go' | 'red';

/**
 * The brand's dot chart: columns of small, sharp dots filled from the bottom.
 * About a fifth of the lit dots twinkle quickly on their own timing.
 * `cols` is one array per column, listed bottom-up.
 */
export function DotMatrix({ cols, rows, dot = 7, gap = 4 }: { cols: DotKind[][]; rows: number; dot?: number; gap?: number }) {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {cols.map((col, c) => (
        <View key={c} style={[styles.col, { gap }]}>
          {Array.from({ length: rows }, (_, r) => {
            const k = col[rows - 1 - r] ?? 'off';
            return <Dot key={r} kind={k} size={dot} />;
          })}
        </View>
      ))}
    </View>
  );
}

function Dot({ kind, size }: { kind: DotKind; size: number }) {
  const o = useRef(new Animated.Value(1)).current;
  const twinkles = useMemo(() => kind !== 'off' && Math.random() < 0.22, [kind]);
  useEffect(() => {
    if (!twinkles) return;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(still => {
        if (still || cancelled) return;
        const period = 500 + Math.random() * 900;
        loop = Animated.loop(
          Animated.sequence([
            Animated.delay(period * 0.4),
            Animated.timing(o, { toValue: 0.25, duration: period * 0.08, useNativeDriver: true }),
            Animated.timing(o, { toValue: 1, duration: period * 0.08, useNativeDriver: true }),
            Animated.delay(period * 0.44),
          ]),
        );
        setTimeout(() => !cancelled && loop?.start(), Math.random() * 1400);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [twinkles, o]);
  const bg = kind === 'go' ? colors.go : kind === 'red' ? colors.alarm : kind === 'on' ? colors.cream : 'rgba(244,238,227,0.11)';
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, opacity: o }} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  col: { flexDirection: 'column' },
});
