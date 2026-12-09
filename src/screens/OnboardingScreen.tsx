import { useNavigation } from '@react-navigation/native';
import React, { useRef, useState } from 'react';
import { Animated, Dimensions, FlatList, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Art, ArtName } from '../components/Art';
import { LogoTile, Wordmark } from '../components/Logo';
import { Sky } from '../components/Sky';
import { Button } from '../components/ui';
import { requestNotificationPermission } from '../services/notifications';
import { useStore } from '../store';
import { colors, radius, skies, spacing, type } from '../theme';

const { width: W } = Dimensions.get('window');

const SLIDES: Array<{ key: string; sky: keyof typeof skies; art: ArtName; artW: number; title: string; body: string }> = [
  {
    key: 'midnight',
    sky: 'day',
    art: 'mikan-hat',
    artW: 190,
    title: 'never miss a midnight.',
    body: 'bloop pings you at 11:55 pm and again at 12:00 am sharp, so your wish lands first.',
  },
  {
    key: 'circle',
    sky: 'dusk',
    art: 'gang',
    artW: 210,
    title: 'bring your circle in.',
    body: 'pull birthdays from your contacts, import a calendar file, or paste a list. everything stays on your phone.',
  },
  {
    key: 'wish',
    sky: 'night',
    art: 'wick-calm',
    artW: 130,
    title: 'the wish, already written.',
    body: 'pick a wish in the right tone, and see photos from past birthdays without digging through your gallery.',
  },
];

export function OnboardingScreen() {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const update = useStore(s => s.updateSettings);
  const [index, setIndex] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const list = useRef<FlatList>(null);
  const last = index === SLIDES.length - 1;

  const finish = async (askNotifications: boolean) => {
    if (askNotifications) {
      try {
        await requestNotificationPermission();
      } catch {
        // The user can enable this later in Settings.
      }
    }
    update({ onboarded: true });
    nav.reset({ index: 0, routes: [{ name: 'Tabs' }] });
  };

  return (
    <View style={styles.root} testID="onboarding">
      <StatusBar barStyle="light-content" />
      <Animated.FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={s => s.key}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / W))}
        renderItem={({ item }) => (
          <Sky
            kind={item.sky}
            clouds={item.sky === 'night' ? [] : [{ top: insets.top + 90, left: -50, width: 170 }, { top: insets.top + 300, right: -40, width: 140 }]}
            style={[styles.slide, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 190 }]}>
            {item.sky === 'night' ? (
              <>
                <View style={[styles.spark, { top: insets.top + 110, left: 50 }]}><Art name="sparkle" width={16} /></View>
                <View style={[styles.spark, { top: insets.top + 180, right: 60 }]}><Art name="sparkle" width={24} /></View>
              </>
            ) : null}
            <View style={styles.artBox}>
              <Art name={item.art} width={item.artW} />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </Sky>
        )}
      />

      <View style={[styles.top, { top: insets.top }]} pointerEvents="box-none">
        <View style={styles.brand}>
          <LogoTile size={34} />
          <Wordmark height={26} tone="cream" />
        </View>
        {!last ? (
          <Text style={styles.skip} onPress={() => finish(false)} accessibilityRole="button" testID="onboarding-skip">
            skip
          </Text>
        ) : null}
      </View>

      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => {
            const range = [(i - 1) * W, i * W, (i + 1) * W];
            const scaleX = scrollX.interpolate({ inputRange: range, outputRange: [0.31, 1, 0.31], extrapolate: 'clamp' });
            const opacity = scrollX.interpolate({ inputRange: range, outputRange: [0.4, 1, 0.4], extrapolate: 'clamp' });
            return <Animated.View key={s.key} style={[styles.dot, { opacity, transform: [{ scaleX }] }]} />;
          })}
        </View>
        {last ? (
          <>
            <Button label="turn on midnight pings" icon="bell" onPress={() => finish(true)} testID="onboarding-notify" />
            <View style={{ height: spacing.sm }} />
            <Button label="maybe later" kind="outlineLight" onPress={() => finish(false)} testID="onboarding-later" />
          </>
        ) : (
          <Button
            label="continue"
            testID="onboarding-next"
            onPress={() => {
              const next = index + 1;
              list.current?.scrollToOffset({ offset: next * W, animated: true });
              setIndex(next);
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  slide: { width: W, flex: 1, paddingHorizontal: spacing.xl, justifyContent: 'center' },
  spark: { position: 'absolute' },
  artBox: { height: 270, alignItems: 'center', justifyContent: 'flex-end', marginBottom: spacing.xl },
  title: { ...type.display, fontSize: 48, lineHeight: 48, color: colors.paper },
  body: { ...type.body, fontSize: 17, lineHeight: 25, color: '#FFF1EE', marginTop: spacing.md, maxWidth: 340 },
  top: { position: 'absolute', left: 0, right: 0, height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skip: { ...type.h3, color: colors.paper, padding: 10 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.xl },
  dots: { flexDirection: 'row', gap: 6, marginBottom: spacing.lg },
  dot: { width: 26, height: 6, borderRadius: radius.xs, backgroundColor: colors.paper },
});
