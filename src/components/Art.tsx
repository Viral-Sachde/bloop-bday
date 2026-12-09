import React from 'react';
import { Image, ImageStyle, StyleProp, View, ViewStyle } from 'react-native';
import { colors, radius, relationTile } from '../theme';
import { EventKind, Relation } from '../types';

/**
 * The Bloop cast, rendered from site/art.js (scripts: see design/README in the brand kit),
 * so the airbrushed, speckled edges match the website exactly.
 *
 * Meaning is fixed:
 *   calm candle = a birthday, pair = an anniversary, star = a day you name yourself.
 *   mikan = the host (brand moments), gang = celebration, mumble = empty or broken states,
 *   panicking wick = late.
 */
const SOURCES = {
  mikan: require('../assets/art/mikan.png'),
  'mikan-hat': require('../assets/art/mikan-hat.png'),
  wick: require('../assets/art/wick.png'),
  'wick-calm': require('../assets/art/wick-calm.png'),
  pair: require('../assets/art/pair.png'),
  star: require('../assets/art/star.png'),
  gang: require('../assets/art/gang.png'),
  mumble: require('../assets/art/mumble.png'),
  cloud: require('../assets/art/cloud.png'),
  sparkle: require('../assets/art/sparkle.png'),
  flower: require('../assets/art/flower.png'),
  mark: require('../assets/art/mark.png'),
} as const;

export type ArtName = keyof typeof SOURCES;

/** Width / height of each image, so callers only pass a width. */
const RATIO: Partial<Record<ArtName, number>> = { 'mikan-hat': 360 / 408, wick: 360 / 510, 'wick-calm': 360 / 510, cloud: 600 / 260 };

export function Art({ name, width, style }: { name: ArtName; width: number; style?: StyleProp<ImageStyle> }) {
  const h = width / (RATIO[name] ?? 1);
  return <Image source={SOURCES[name]} style={[{ width, height: h }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}

export const OCCASION_ART: Record<EventKind, ArtName> = { birthday: 'wick-calm', anniversary: 'pair', custom: 'star' };

/** Square avatar tile: the character says the occasion, the colour says who they are to you. */
export function Avatar({
  kind,
  relation,
  size = 48,
  style,
}: {
  kind: EventKind;
  relation: Relation;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const art = OCCASION_ART[kind];
  const tall = art === 'wick-calm';
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius.xs,
          backgroundColor: relationTile[relation] ?? colors.sand,
          alignItems: 'center',
          justifyContent: tall ? 'flex-end' : 'center',
          overflow: 'hidden',
        },
        style,
      ]}
      testID={`avatar-${kind}-${relation}`}>
      <Art name={art} width={size * (tall ? 0.7 : 0.9)} style={tall ? { marginBottom: -size * 0.08 } : undefined} />
    </View>
  );
}
