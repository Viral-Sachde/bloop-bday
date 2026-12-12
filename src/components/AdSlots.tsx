import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { AD_UNITS } from '../services/ads';
import { useAdsLive } from '../services/adGate';
import { colors, radius, spacing, type } from '../theme';

/**
 * Both slots mount the ad immediately (it has to be mounted to load) but stay
 * collapsed until Google actually fills it, so users never see an empty box.
 */

/**
 * Adaptive banner pinned to the very bottom of the screen, under the tab bar.
 * `bottomInset` keeps it clear of the gesture bar; `onShown` tells the tab bar
 * whether it is there. Renders nothing while ads are off.
 */
export function BannerSlot({ bottomInset = 0, onShown }: { bottomInset?: number; onShown?: (shown: boolean) => void }) {
  return useAdsLive() ? <Banner bottomInset={bottomInset} onShown={onShown} /> : null;
}

function Banner({ bottomInset, onShown }: { bottomInset: number; onShown?: (shown: boolean) => void }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  useEffect(() => {
    if (state !== 'failed') return;
    const t = setTimeout(() => setState('loading'), 60_000); // offline at launch: try again later
    return () => clearTimeout(t);
  }, [state]);
  if (state === 'failed') return null;
  return (
    <View style={[styles.banner, { paddingBottom: bottomInset }, state === 'loading' && styles.collapsed]} testID="ad-banner">
      <BannerAd
        unitId={AD_UNITS.banner}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdLoaded={() => {
          setState('loaded');
          onShown?.(true);
        }}
        onAdFailedToLoad={() => {
          setState('failed');
          onShown?.(false);
        }}
      />
    </View>
  );
}

/** Inline ad dropped into long lists, styled like a quiet card and clearly labelled. */
export function InlineAdCard() {
  return useAdsLive() ? <InlineAd /> : null;
}

function InlineAd() {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <View style={[styles.card, state === 'loading' && styles.collapsed]} testID="ad-inline">
      <Text style={[type.label, { marginBottom: spacing.sm }]}>sponsored</Text>
      <View style={{ alignItems: 'center' }}>
        <BannerAd
          unitId={AD_UNITS.rectangle}
          size={BannerAdSize.MEDIUM_RECTANGLE}
          onAdLoaded={() => setState('loaded')}
          onAdFailedToLoad={() => setState('failed')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { alignItems: 'center', backgroundColor: colors.cream, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  card: {
    backgroundColor: colors.paper,
    borderRadius: radius.sm,
    padding: spacing.lg,
    marginVertical: spacing.sm,
  },
  collapsed: { height: 0, padding: 0, paddingTop: 0, paddingBottom: 0, marginVertical: 0, borderTopWidth: 0, overflow: 'hidden', opacity: 0 },
});
