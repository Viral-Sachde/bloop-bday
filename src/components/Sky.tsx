import React from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { skies } from '../theme';
import { Art } from './Art';

type Cloud = { top: number; left?: number; right?: number; width: number };

/** A painted sky band with optional fuzzy clouds. Children sit on top. */
export function Sky({
  kind = 'day',
  clouds = [],
  style,
  children,
  onLayout,
}: {
  kind?: keyof typeof skies;
  clouds?: Cloud[];
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const s = skies[kind];
  return (
    <View style={[{ overflow: 'hidden' }, style]} onLayout={onLayout}>
      <LinearGradient colors={[...s.colors]} locations={[...s.locations]} style={StyleSheet.absoluteFill} />
      {clouds.map((c, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', top: c.top, left: c.left, right: c.right }}>
          <Art name="cloud" width={c.width} />
        </View>
      ))}
      {children}
    </View>
  );
}
