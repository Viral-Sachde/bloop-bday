import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

/**
 * The app draws edge to edge, so scrolled content would run under the clock.
 * This strip sits behind the status bar in the colour of the top of the screen
 * (the sky's first stop, or cream), so it is invisible at rest and keeps the
 * status icons readable while scrolling.
 */
export function StatusScrim({ color = colors.cream }: { color?: string }) {
  const insets = useSafeAreaInsets();
  return <View pointerEvents="none" style={[styles.strip, { height: insets.top, backgroundColor: color }]} />;
}

const styles = StyleSheet.create({ strip: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 50, elevation: 50 } });
