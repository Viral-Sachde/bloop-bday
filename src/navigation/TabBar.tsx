import type { MaterialTopTabBarProps } from '@react-navigation/material-top-tabs';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BannerSlot } from '../components/AdSlots';
import { Icon, IconName } from '../components/Icon';
import { Tap } from '../components/ui';
import { colors, radius, shadow, spacing, type } from '../theme';

const ICONS: Record<string, { icon: IconName; label: string }> = {
  Home: { icon: 'gift', label: 'coming up' },
  Circle: { icon: 'users', label: 'circle' },
  Settings: { icon: 'sliders', label: 'settings' },
};

/**
 * Ink bar with near-square corners in its own strip under the pages, so it never sits
 * on top of a card. The ad banner goes under it, at the very bottom. The add page
 * (swipe right from home) has no tab of its own.
 */
export function TabBar({ state, navigation }: Pick<MaterialTopTabBarProps, 'state' | 'navigation'>) {
  const insets = useSafeAreaInsets();
  const [banner, setBanner] = useState(false);
  return (
    <View style={styles.wrap}>
      <View style={[styles.bar, shadow, { marginBottom: banner ? spacing.sm : Math.max(insets.bottom, spacing.sm) }]}>
        {state.routes.map((route, index) => {
          const meta = ICONS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Tap
              key={route.key}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              accessibilityLabel={meta.label}
              testID={`tab-${route.name}`}
              style={[styles.item, focused && styles.itemOn]}>
              <View style={styles.itemInner}>
                <Icon name={meta.icon} size={20} color={focused ? colors.ink : colors.cream} strokeWidth={2.3} />
                {focused ? <Text style={styles.label}>{meta.label}</Text> : null}
              </View>
            </Tap>
          );
        })}
      </View>
      <BannerSlot bottomInset={insets.bottom} onShown={setBanner} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.cream, paddingTop: spacing.sm },
  bar: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    padding: 5,
    gap: 4,
  },
  item: { height: 44, minWidth: 54, borderRadius: radius.sm, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: colors.paper },
  itemInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { ...type.h3, fontSize: 15, color: colors.ink },
});
