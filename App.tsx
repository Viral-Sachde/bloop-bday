import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Grain } from './src/components/Grain';
import { ToastHost } from './src/components/Toast';
import { navigationRef, RootNavigator } from './src/navigation';
import { AlarmScreen } from './src/screens/AlarmScreen';
import { SplashScreen } from './src/screens/SplashScreen';
import { initAds, preloadInterstitial } from './src/services/ads';
import { refreshAdGate } from './src/services/adGate';
import { checkIn } from './src/services/checkIn';
import { consumeSharedImages, dismissKeyguard, leaveIfLocked, setAlarmWindow } from './src/services/native';
import {
  ensureChannel,
  findRingingAlarm,
  getLaunchEventId,
  onAlarm,
  onNotificationPress,
  rescheduleAll,
  RingingAlarm,
  stopAlarm,
  takeOverAlarm,
} from './src/services/notifications';
import { useStore } from './src/store';
import { colors } from './src/theme';

function useReminderSync(ready: boolean) {
  const events = useStore(s => s.events);
  const rules = useStore(s => s.settings.defaultRules);
  const enabled = useStore(s => s.settings.notificationsEnabled);
  const sound = useStore(s => s.settings.sound);
  const alarmMode = useStore(s => s.settings.alarmMode);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Rebuild alarms whenever the circle or the rules change (debounced).
  useEffect(() => {
    if (!ready) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      rescheduleAll(events, { defaultRules: rules, notificationsEnabled: enabled, sound, alarmMode }).catch(() => {});
    }, 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [ready, events, rules, enabled, sound, alarmMode]);

  // And again whenever the app comes back to the foreground: tops up next year's alarms.
  useEffect(() => {
    if (!ready) return;
    const sub = AppState.addEventListener('change', s => {
      if (s !== 'active') return;
      const { events: e, settings } = useStore.getState();
      rescheduleAll(e, settings).catch(() => {});
    });
    return () => sub.remove();
  }, [ready]);
}

function App() {
  const hydrated = useStore(s => s.hydrated);
  const [splashDone, setSplashDone] = useState(false);
  const [navReady, setNavReady] = useState(false);

  useEffect(() => {
    useStore.getState().hydrate();
    ensureChannel().catch(() => {});
    const startAds = () =>
      refreshAdGate().then(live => {
        if (live) initAds().then(preloadInterstitial);
      });
    startAds();
    checkIn();
    // The free week can end while the app sits in the background.
    const sub = AppState.addEventListener('change', s => {
      if (s !== 'active') return;
      startAds();
      checkIn();
    });
    return () => sub.remove();
  }, []);

  useReminderSync(hydrated);

  const openPerson = useCallback((id: string) => {
    if (!navigationRef.isReady()) return;
    if (useStore.getState().events.some(e => e.id === id)) {
      navigationRef.navigate('Person', { id, openWishes: true });
    }
  }, []);

  useEffect(() => onNotificationPress(openPerson), [openPerson]);

  useEffect(() => {
    if (!hydrated || !navReady) return;
    getLaunchEventId().then(id => id && openPerson(id)).catch(() => {});
  }, [hydrated, navReady, openPerson]);

  // Screenshots shared into bloop ("share -> bloop") open the import review, read and ready.
  useEffect(() => {
    if (!hydrated || !navReady) return;
    const check = async () => {
      const uris = await consumeSharedImages();
      if (!uris.length || !navigationRef.isReady()) return;
      navigationRef.navigate('Import', { screenshots: uris });
    };
    check();
    const sub = AppState.addEventListener('change', st => st === 'active' && check());
    return () => sub.remove();
  }, [hydrated, navReady]);

  // The 12:00 am alarm: shown when it rings with Bloop open, when it opens Bloop full screen
  // over the lock screen, or when Bloop comes forward while one is still ringing.
  const [alarm, setAlarm] = useState<RingingAlarm | null>(null);
  const showAlarm = useCallback(
    (a: RingingAlarm) => setAlarm(cur => (cur?.notificationId === a.notificationId ? cur : a)),
    [],
  );
  const alarmGone = useCallback((id: string) => setAlarm(cur => (cur?.notificationId === id ? null : cur)), []);
  useEffect(() => onAlarm(showAlarm, alarmGone), [showAlarm, alarmGone]);
  useEffect(() => {
    if (!hydrated) return;
    const check = () => findRingingAlarm().then(a => a && showAlarm(a)).catch(() => {});
    check();
    const sub = AppState.addEventListener('change', st => st === 'active' && check());
    return () => sub.remove();
  }, [hydrated, showAlarm]);
  useEffect(() => {
    setAlarmWindow(!!alarm);
    if (alarm) takeOverAlarm(alarm, useStore.getState().settings.sound).catch(() => {});
  }, [alarm]);

  const closeAlarm = useCallback(
    async (send: boolean) => {
      if (!alarm) return;
      await stopAlarm(alarm.notificationId).catch(() => {});
      if (send) {
        // Stay over the lock screen until the phone is unlocked, then open the person.
        const open = await dismissKeyguard();
        setAlarm(null);
        if (open && alarm.eventId) openPerson(alarm.eventId);
        return;
      }
      setAlarm(null);
      await leaveIfLocked();
    },
    [alarm, openPerson],
  );
  const alarmEvent = useStore(s => (alarm?.eventId ? s.events.find(e => e.id === alarm.eventId) : undefined));

  const onDone = useCallback(() => setSplashDone(true), []);

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        {hydrated ? <RootNavigator onReady={() => setNavReady(true)} /> : null}
        <ToastHost />
        {!splashDone ? <SplashScreen onDone={onDone} ready={hydrated && navReady} /> : null}
        {alarm && hydrated ? (
          <AlarmScreen key={alarm.notificationId} event={alarmEvent} onStop={() => closeAlarm(false)} onSend={() => closeAlarm(true)} />
        ) : null}
        <Grain />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.cream } });

export default App;
