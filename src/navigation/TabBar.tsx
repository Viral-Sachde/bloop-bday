import type { MaterialTopTabBarProps } from '@react-navigation/material-top-tabs';
import React, { useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BannerSlot } from '../components/AdSlots';
import { Icon, IconName } from '../components/Icon';
import { colors, radius, shadow, spacing, type } from '../theme';

const ICONS: Record<string, { icon: IconName; label: string }> = {
  Home: { icon: 'gift', label: 'coming up' },
  Circle: { icon: 'users', label: 'circle' },
  Settings: { icon: 'sliders', label: 'settings' },
};

const ICON = 20;
const PAD_L = 17; // centres the icon in a closed tab
const PAD_R = 18;
const GAP = 8; // icon to label
const SPACE = 4; // between tabs
const PAD = 5; // inside the bar
const CLOSED = PAD_L * 2 + ICON;
const H = 44;
/** Until the labels are measured: close enough that the first frame does not jump. */
const GUESS = 76;

/**
 * Ink bar with near-square corners in its own strip under the pages, so it never sits
 * on top of a card. The ad banner goes under it, at the very bottom. The add page
 * (swipe right from home) has no tab of its own.
 *
 * It moves with the finger. The bar keeps one width; the open tab is one cream pill that slides
 * under the icons as a page is dragged, the icons shift to make room, and labels and icon colours
 * cross-fade, all straight from the pager's live position. Only transforms and opacity are
 * animated, so it all runs on the native driver, frame for frame with the swipe.
 */
export function TabBar({ state, navigation, position }: Pick<MaterialTopTabBarProps, 'state' | 'navigation'> & Partial<Pick<MaterialTopTabBarProps, 'position'>>) {
  const insets = useSafeAreaInsets();
  const [banner, setBanner] = useState(false);
  const [labelW, setLabelW] = useState<Record<string, number>>({});
  const labelMax = Math.max(0, ...Object.values(labelW)) || GUESS;
  const fallback = useRef(new Animated.Value(state.index)).current;
  if (!position) fallback.setValue(state.index);
  const pos: Animated.AnimatedInterpolation<number> = (position ?? fallback) as Animated.AnimatedInterpolation<number>;

  const tabs = useMemo(
    () => state.routes.map((r, index) => ({ route: r, index, meta: ICONS[r.name] })).filter(t => t.meta),
    [state.routes],
  );
  const open = PAD_L + ICON + GAP + labelMax + PAD_R;
  const width = PAD * 2 + open + CLOSED * (tabs.length - 1) + SPACE * (tabs.length - 1);

  /** Left edge of tab k when tab `openK` is the open one. */
  const leftOf = (k: number, openK: number) => {
    let x = PAD;
    for (let j = 0; j < k; j++) x += (j === openK ? open : CLOSED) + SPACE;
    return x;
  };
  // Pager index for each visible tab; pages before the first tab (the add page) count as the first.
  const input = tabs.map(t => t.index);
  const clampIn = input.length > 1 ? input : [input[0], input[0] + 1];
  const series = (f: (openK: number) => number) => {
    const out = tabs.map((_, openK) => f(openK));
    return out.length > 1 ? out : [out[0], out[0]];
  };

  const pillX = pos.interpolate({ inputRange: clampIn, outputRange: series(o => leftOf(o, o)), extrapolate: 'clamp' });
  const current = tabs.findIndex(t => t.index === state.index);
  const openNow = current < 0 ? 0 : current;

  return (
    <View style={styles.wrap}>
      {/* Invisible copies of the labels, measured for the open width. */}
      <View style={styles.measure} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {tabs.map(t => (
          <Text
            key={t.route.key}
            style={styles.label}
            onLayout={e => {
              const w = Math.ceil(e.nativeEvent.layout.width);
              setLabelW(prev => (prev[t.route.key] === w ? prev : { ...prev, [t.route.key]: w }));
            }}>
            {t.meta.label}
          </Text>
        ))}
      </View>

      <View style={[styles.bar, shadow, { width, marginBottom: banner ? spacing.sm : Math.max(insets.bottom, spacing.sm) }]}>
        <Animated.View pointerEvents="none" style={[styles.pill, { width: open, transform: [{ translateX: pillX }] }]} />
        {tabs.map((t, k) => {
          const x = pos.interpolate({ inputRange: clampIn, outputRange: series(o => leftOf(k, o)), extrapolate: 'clamp' });
          const on = pos.interpolate({ inputRange: [t.index - 1, t.index, t.index + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' });
          const off = pos.interpolate({ inputRange: [t.index - 1, t.index, t.index + 1], outputRange: [1, 0, 1], extrapolate: 'clamp' });
          const labelOn = pos.interpolate({ inputRange: [t.index - 1, t.index - 0.4, t.index, t.index + 0.4, t.index + 1], outputRange: [0, 0, 1, 0, 0], extrapolate: 'clamp' });
          return (
            <Animated.View key={t.route.key} pointerEvents="none" style={[styles.item, { transform: [{ translateX: x }] }]}>
              <View style={styles.icon}>
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: off }]}>
                  <Icon name={t.meta.icon} size={ICON} color={colors.cream} strokeWidth={2.3} />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: on }]}>
                  <Icon name={t.meta.icon} size={ICON} color={colors.ink} strokeWidth={2.3} />
                </Animated.View>
              </View>
              <Animated.Text numberOfLines={1} style={[styles.label, { marginLeft: GAP, opacity: labelOn }]}>
                {t.meta.label}
              </Animated.Text>
            </Animated.View>
          );
        })}
        {/* Touch targets sit where the tabs are now. */}
        {tabs.map((t, k) => {
          const focused = state.index === t.index;
          return (
            <Pressable
              key={`hit-${t.route.key}`}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: t.route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(t.route.name);
              }}
              accessibilityRole="tab"
              accessibilityLabel={t.meta.label}
              accessibilityState={{ selected: focused }}
              testID={`tab-${t.route.name}`}
              style={[styles.hit, { left: leftOf(k, openNow), width: k === openNow ? open : CLOSED }]}
            />
          );
        })}
      </View>
      <BannerSlot bottomInset={insets.bottom} onShown={setBanner} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.cream, paddingTop: spacing.sm },
  measure: { position: 'absolute', opacity: 0, flexDirection: 'row', left: -1000 },
  bar: { alignSelf: 'center', height: H + PAD * 2, backgroundColor: colors.ink, borderRadius: radius.md },
  pill: { position: 'absolute', top: PAD, left: 0, height: H, borderRadius: radius.sm, backgroundColor: colors.paper },
  item: { position: 'absolute', top: PAD, left: 0, height: H, paddingLeft: PAD_L, flexDirection: 'row', alignItems: 'center' },
  icon: { width: ICON, height: ICON },
  label: { ...type.h3, fontSize: 15, color: colors.ink },
  hit: { position: 'absolute', top: PAD, height: H },
});
