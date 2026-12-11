import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import { Art, ArtName } from './Art';
import { Icon, IconName } from './Icon';

export { Avatar } from './Art';

/** Pressable with a quick press-in, so every tap feels physical. */
export function Tap({
  children,
  style,
  onPress,
  onLongPress,
  delayLongPress,
  disabled,
  accessibilityLabel,
  testID,
  hitSlop,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  delayLongPress?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  hitSlop?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 50, bounciness: 4 }).start();
  // Sizing in a row (flex, alignSelf) has to live on the Pressable, which is the real child of the row.
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, ...inner } = StyleSheet.flatten(style) ?? {};
  const outer = { flex, flexGrow, flexShrink, flexBasis, alignSelf };
  const grows = flex !== undefined || flexGrow !== undefined;
  return (
    <Pressable
      style={outer}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress}
      disabled={disabled}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      hitSlop={hitSlop}>
      <Animated.View style={[inner, grows && { flexGrow: 1 }, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

type ButtonKind = 'primary' | 'ink' | 'cream' | 'go' | 'ghost' | 'danger' | 'outline' | 'outlineLight';

const BUTTONS: Record<ButtonKind, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.pink, fg: colors.paper },
  ink: { bg: colors.ink, fg: colors.cream },
  cream: { bg: colors.paper, fg: colors.ink },
  go: { bg: colors.go, fg: colors.ink },
  ghost: { bg: 'transparent', fg: colors.ink },
  danger: { bg: colors.alarm, fg: colors.paper },
  outline: { bg: 'transparent', fg: colors.ink, border: colors.ink },
  outlineLight: { bg: 'transparent', fg: colors.paper, border: colors.paper },
};

/** Lowercase label, near-square corners. One pink button per screen or card. */
export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  style,
  small,
  iconOnly,
  testID,
}: {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  /** Square button showing just the icon; `label` is still read out by screen readers. */
  iconOnly?: boolean;
  testID?: string;
}) {
  const c = disabled ? { bg: colors.sand, fg: colors.muteL } : BUTTONS[kind];
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={label}
      style={[
        styles.button,
        small && styles.buttonSmall,
        iconOnly && { paddingHorizontal: 0, width: small ? 44 : 54 },
        { backgroundColor: c.bg, borderColor: 'border' in c && c.border ? c.border : 'transparent', borderWidth: 'border' in c && c.border ? 2 : 0 },
        style,
      ]}>
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={small ? 16 : 18} color={c.fg} strokeWidth={2.4} /> : null}
        {iconOnly ? null : (
          <Text
            style={[type.button, small && { fontSize: 15 }, { color: c.fg, flexShrink: 1 }, icon ? { marginLeft: small ? 6 : 8 } : null]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}>
            {label}
          </Text>
        )}
      </View>
    </Tap>
  );
}

/**
 * Toggle pill. Unselected: ink outline. Selected: ink fill.
 * `art` puts a small character in front (occasions), `swatch` a colour square (relations).
 */
export function Chip({
  label,
  selected,
  onPress,
  onRemove,
  art,
  swatch,
  icon,
  style,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
  art?: ArtName;
  swatch?: string;
  icon?: IconName;
  /** @deprecated emojis are not part of the brand; ignored. */
  emoji?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const fg = selected ? colors.cream : colors.ink;
  return (
    <Tap
      onPress={onPress ?? onRemove}
      testID={testID}
      accessibilityLabel={label}
      style={[styles.chip, selected && styles.chipOn, style]}>
      <View style={styles.row}>
        {art ? <Art name={art} width={20} style={{ marginRight: 6, marginVertical: -4 }} /> : null}
        {swatch ? <View style={[styles.swatch, { backgroundColor: swatch }]} /> : null}
        {icon ? <View style={{ marginRight: 6 }}><Icon name={icon} size={15} color={fg} strokeWidth={2.4} /></View> : null}
        <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
        {onRemove ? (
          <View style={{ marginLeft: 8 }}>
            <Icon name="x" size={14} color={fg} strokeWidth={2.6} />
          </View>
        ) : null}
      </View>
    </Tap>
  );
}

export function SectionLabel({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.section, style]}>{children}</Text>;
}

export function Divider({ dark, space = 0 }: { dark?: boolean; space?: number }) {
  return <View style={{ height: StyleSheet.hairlineWidth, marginVertical: space, backgroundColor: dark ? 'rgba(244,238,227,0.16)' : colors.line }} />;
}

export function IconButton({
  name,
  onPress,
  color = colors.ink,
  bg = colors.paper,
  size = 44,
  label,
  testID,
}: {
  name: IconName;
  onPress?: () => void;
  color?: string;
  bg?: string;
  size?: number;
  label: string;
  testID?: string;
}) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={label}
      testID={testID}
      hitSlop={4}
      style={{ width: size, height: size, borderRadius: radius.sm, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.46} color={color} strokeWidth={2.4} />
    </Tap>
  );
}

type PillTone = 'go' | 'butter' | 'pink' | 'alarm' | 'ink' | 'plain' | 'lilac';
const PILLS: Record<PillTone, { bg: string; fg: string }> = {
  go: { bg: colors.go, fg: colors.ink },
  butter: { bg: colors.butter, fg: colors.ink },
  pink: { bg: colors.pink, fg: colors.paper },
  alarm: { bg: colors.alarm, fg: colors.paper },
  ink: { bg: colors.ink, fg: colors.cream },
  plain: { bg: colors.sand, fg: colors.ink },
  lilac: { bg: colors.lilac, fg: colors.ink },
};

/** Small square status tag, like "tonight" or "3 days". */
export function Pill({ label, tone = 'plain', style }: { label: string; tone?: PillTone; style?: StyleProp<ViewStyle> }) {
  const c = PILLS[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }, style]}>
      <Text style={[styles.pillText, { color: c.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** "● midnight check": the live status line on cards. */
export function Status({ label, tone = 'go', light }: { label: string; tone?: 'go' | 'alarm' | 'butter'; light?: boolean }) {
  const dot = tone === 'go' ? colors.go : tone === 'alarm' ? colors.alarm : colors.butter;
  return (
    <View style={styles.status}>
      <View style={[styles.statusDot, { backgroundColor: dot }]} />
      <Text style={[type.label, { color: light ? colors.muteD : colors.muteL }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  button: {
    minHeight: 54,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: spacing.md },
  chip: {
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.ink,
    paddingHorizontal: 15,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.ink },
  chipText: { fontFamily: type.h3.fontFamily, fontSize: 15, letterSpacing: -0.2 },
  swatch: { width: 12, height: 12, borderRadius: 2, marginRight: 7, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: 'rgba(35,27,27,0.35)' },
  section: { ...type.h3, fontSize: 15, color: colors.ink, marginBottom: spacing.sm },
  pill: { borderRadius: radius.xs, paddingHorizontal: 10, minHeight: 28, justifyContent: 'center' },
  pillText: { fontFamily: type.button.fontFamily, fontSize: 13, letterSpacing: -0.2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
});
