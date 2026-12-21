import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import { Art, ArtName } from '../components/Art';
import { Button } from '../components/ui';
import { AlarmLookId, alarmCopy, pickLook } from '../lib/alarmLooks';
import { nextOccurrence, turningAge } from '../lib/dates';
import { suggestWishes } from '../lib/wishes';
import { colors, fillAbs, fonts, type } from '../theme';
import { BloopEvent } from '../types';

/** What each look paints: background, the character, and whether text sits on dark or light. */
/** `send`: the main button, chosen to stand out on that background. */
const LOOKS: Record<AlarmLookId, { bg: string[]; art: ArtName; artW: number; dark: boolean; ring: string; send: 'primary' | 'cream' | 'ink' }> = {
  candle: { bg: ['#17154F', '#2A2280', '#5A34A6', '#A24AB4', '#C55DB3'], art: 'wick-calm', artW: 120, dark: true, ring: colors.butter, send: 'primary' },
  gang: { bg: ['#2B3FD4', '#4B4FDC', '#8A5FD3', '#D877B0', '#F5A9A6'], art: 'gang', artW: 200, dark: true, ring: colors.paper, send: 'cream' },
  mikan: { bg: ['#F26B1D', '#EE4FA8', '#C92F86'], art: 'mikan-hat', artW: 170, dark: true, ring: colors.butter, send: 'cream' },
  pair: { bg: ['#2B3FD4', '#5A55DA', '#A968C4', '#EE8AA0'], art: 'pair', artW: 190, dark: true, ring: colors.coral, send: 'cream' },
  flower: { bg: ['#F9D1AF', '#F8CBAA', '#F4EEE3'], art: 'flower', artW: 170, dark: false, ring: colors.pink, send: 'primary' },
  star: { bg: ['#1E1A63', '#5B33A3', '#6E56DA'], art: 'star', artW: 170, dark: true, ring: colors.butter, send: 'primary' },
  desk: { bg: ['#FBF8F2', '#F4EEE3', '#E6DED1'], art: 'sparkle', artW: 130, dark: false, ring: colors.go, send: 'primary' },
};

const SAMPLE: BloopEvent = {
  id: 'sample',
  name: 'Someone special',
  kind: 'birthday',
  month: 1,
  day: 1,
  relation: 'friend',
  source: 'manual',
  photos: [],
  createdAt: 0,
};

const two = (n: number) => String(n).padStart(2, '0');

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/**
 * Full-screen 12:00 am alarm. It rings (looped on the alarm stream by the notification) until
 * stop or send is pressed. The look is picked at random from the ones that fit the person.
 */
export function AlarmScreen({
  event,
  onStop,
  onSend,
  look: forced,
}: {
  event?: BloopEvent;
  onStop: () => void;
  onSend: () => void;
  look?: AlarmLookId;
}) {
  const insets = useSafeAreaInsets();
  const now = useClock();
  const person = event ?? SAMPLE;
  const look = useMemo(() => forced ?? pickLook(person), [forced, person]);
  const L = LOOKS[look];
  const occurrence = useMemo(() => nextOccurrence(person.month, person.day, new Date(Date.now() - 12 * 3600e3)), [person]);
  const copy = alarmCopy(look, person, occurrence);
  const wish = useMemo(() => {
    const age = person.kind === 'birthday' ? turningAge(person.year, occurrence) : undefined;
    return suggestWishes(person, person.relation === 'work' ? 'formal' : 'sweet', age).find(w => !w.premium)?.text;
  }, [person, occurrence]);

  const fg = L.dark ? colors.paper : colors.ink;
  const mute = L.dark ? 'rgba(251,248,242,0.78)' : colors.muteL;

  // Entrance, a slow bob for the character, and rings that pulse out like a ringing bell.
  const enter = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const r = Animated.stagger(
      600,
      rings.map(v => Animated.loop(Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }))),
    );
    b.start();
    r.start();
    return () => {
      b.stop();
      r.stop();
    };
  }, [enter, bob, rings]);

  // Back does not dismiss an alarm by accident: it stops it, the same as the stop button.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onStop();
      return true;
    });
    return () => sub.remove();
  }, [onStop]);

  const h = now.getHours() % 12 || 12;
  const ampm = now.getHours() < 12 ? 'am' : 'pm';
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase();
  const lift = enter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  const y = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -12] });
  const tilt = bob.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] });

  return (
    <View style={[fillAbs, styles.root]} testID="alarm-screen" accessibilityViewIsModal>
      <StatusBar barStyle={L.dark ? 'light-content' : 'dark-content'} />
      <LinearGradient colors={L.bg} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.body, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20, opacity: enter, transform: [{ translateY: lift }] }]}>
        <View style={styles.top}>
          <Text style={[styles.clock, { color: fg }]} accessibilityLabel={`${h}:${two(now.getMinutes())} ${ampm}`}>
            {h}:{two(now.getMinutes())}
            <Text style={[styles.ampm, { color: fg }]}> {ampm}</Text>
          </Text>
          <Text style={[type.label, { color: mute }]}>{date}</Text>
        </View>

        <View style={styles.stage}>
          {rings.map((v, i) => (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                styles.ring,
                { borderColor: L.ring, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.5] }) }] },
              ]}
            />
          ))}
          <Animated.View style={{ transform: [{ translateY: y }, { rotate: tilt }] }}>
            <Art name={L.art} width={L.artW} />
          </Animated.View>
        </View>

        <View>
          <Text style={[type.label, { color: mute, marginBottom: 6 }]}>{copy.kicker}</Text>
          <Text style={[styles.headline, { color: fg }]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7} testID="alarm-headline">
            {copy.headline}
          </Text>
          <Text style={[type.body, { color: mute, marginTop: 8 }]}>{copy.sub}</Text>
          {wish ? (
            <View style={styles.wish}>
              <Text style={[type.small, { color: colors.ink }]} numberOfLines={3}>
                {wish}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Button label="send the wish" icon="message" kind={L.send} onPress={onSend} testID="alarm-send" />
          <Button label="stop" kind={L.dark ? 'outlineLight' : 'outline'} onPress={onStop} style={{ marginTop: 10 }} testID="alarm-stop" />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, elevation: 100 },
  body: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  top: { alignItems: 'center' },
  clock: { fontFamily: fonts.black, fontSize: 84, lineHeight: 88, letterSpacing: -4, fontVariant: ['tabular-nums'] },
  ampm: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.5 },
  stage: { alignSelf: 'center', width: 230, height: 230, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 210, height: 210, borderRadius: 105, borderWidth: 3 },
  headline: { fontFamily: fonts.black, fontSize: 40, lineHeight: 42, letterSpacing: -1.8 },
  wish: { marginTop: 14, backgroundColor: colors.paper, borderRadius: 6, padding: 12 },
  actions: { marginTop: 18 },
});
