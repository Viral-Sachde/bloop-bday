import notifee, {
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  Event,
  EventType,
  Notification,
  TimestampTrigger,
  TriggerType,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import { notificationCopy, planAll } from '../lib/reminders';
import { BASE_CHANNEL, channelFor, soundLabel } from '../lib/sounds';
import { loadPersisted } from '../store';
import { BloopEvent, Settings, SoundId } from '../types';
import { ensureAlarmChannel as nativeAlarmChannel, startAlarmSound, stopAlarmSound } from './native';

export const CHANNEL_ID = BASE_CHANNEL;

/** Creates (idempotently) the channel for this sound and returns its id. */
export async function ensureChannel(sound: SoundId = 'default'): Promise<string> {
  const id = channelFor(sound);
  if (Platform.OS !== 'android') return id;
  await notifee.createChannel({
    id,
    name: sound === 'default' ? 'Birthday reminders' : `Birthday reminders (${soundLabel(sound)})`,
    ...(sound === 'default' ? {} : { sound }),
    description: 'Midnight and heads-up pings for the people in your circle',
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    vibration: true,
    lights: true,
    lightColor: '#EE4FA8',
  });
  return id;
}

/** Alarm channels play on the alarm stream; v1 so a later change of settings can get a fresh channel. */
export function alarmChannelFor(sound: SoundId = 'default'): string {
  return `bloop-alarm-v1-${sound.replace('bloop_', '')}`;
}

/** The alarm channel for this sound. Without the native module (iOS, tests) it falls back to a normal channel. */
export async function ensureAlarmChannel(sound: SoundId = 'default'): Promise<string> {
  const id = alarmChannelFor(sound);
  if (Platform.OS !== 'android') return ensureChannel(sound);
  const made = await nativeAlarmChannel(id, sound === 'default' ? 'Midnight alarm' : `Midnight alarm (${soundLabel(sound)})`, sound);
  return made ? id : ensureChannel(sound);
}

/** How long the alarm rings if nobody stops it. */
export const ALARM_RING_MS = 10 * 60 * 1000;

/**
 * The on-the-day reminder as an alarm: opens full screen over the lock screen, loops its sound
 * on the alarm stream until stopped (or for ALARM_RING_MS), and carries a stop button.
 */
export function alarmNotification(
  base: { id: string; title: string; body: string; eventId?: string },
  channelId: string,
): Notification {
  return {
    id: base.id,
    title: base.title,
    body: base.body,
    data: { ...(base.eventId ? { eventId: base.eventId } : {}), alarm: '1' },
    android: {
      channelId,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      smallIcon: 'ic_stat_bloop',
      color: '#EE4FA8',
      fullScreenAction: { id: 'alarm', launchActivity: 'default' },
      pressAction: { id: 'alarm', launchActivity: 'default' },
      loopSound: true,
      ongoing: true,
      autoCancel: false,
      timeoutAfter: ALARM_RING_MS,
      actions: [
        { title: 'Stop', pressAction: { id: 'stop' } },
        { title: 'Send wish', pressAction: { id: 'wish', launchActivity: 'default' } },
      ],
    },
    ios: { sound: 'default', interruptionLevel: 'timeSensitive' },
  };
}

export async function requestNotificationPermission(): Promise<boolean> {
  const settings = await notifee.requestPermission();
  // 1 = AUTHORIZED, 2 = PROVISIONAL
  return settings.authorizationStatus >= 1;
}

export async function hasNotificationPermission(): Promise<boolean> {
  const settings = await notifee.getNotificationSettings();
  return settings.authorizationStatus >= 1;
}

/** Exact alarms are what make "12:00 AM sharp" actually sharp on Android 12+. */
export async function hasExactAlarmPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const settings = await notifee.getNotificationSettings();
  return settings.android.alarm === AndroidNotificationSetting.ENABLED;
}

export async function openExactAlarmSettings(): Promise<void> {
  if (Platform.OS === 'android') await notifee.openAlarmPermissionSettings();
}

const TEST_ID = 'bloop-test';

type ScheduleSettings = Pick<Settings, 'defaultRules' | 'notificationsEnabled'> & { sound?: SoundId; alarmMode?: boolean };

let queue: Promise<unknown> = Promise.resolve();

/**
 * Brings the scheduled reminders in line with the current events. Ids are
 * deterministic, so a reminder that still applies is replaced in place and only
 * ones that no longer apply are cancelled: there is never a moment with nothing
 * scheduled, even if Android kills the app halfway. Runs one at a time.
 */
export function rescheduleAll(events: BloopEvent[], settings: ScheduleSettings, now?: Date): Promise<number> {
  const run = queue.then(() => reschedule(events, settings, now ?? new Date()));
  queue = run.catch(() => {});
  return run;
}

async function cancelStale(keep: Set<string>, now: Date): Promise<void> {
  const scheduled = await notifee.getTriggerNotifications();
  const stale = scheduled
    .filter(({ notification, trigger }) => {
      if (!notification.id || notification.id === TEST_ID || keep.has(notification.id)) return false;
      // Due this very minute: Android may be delivering it right now.
      const late = now.getTime() - ((trigger as TimestampTrigger).timestamp ?? 0);
      return late < 0 || late > 60_000;
    })
    .map(({ notification }) => notification.id!);
  if (stale.length) await notifee.cancelTriggerNotifications(stale);
}

async function reschedule(
  events: BloopEvent[],
  settings: ScheduleSettings,
  now: Date,
): Promise<number> {
  if (!settings.notificationsEnabled) {
    await cancelStale(new Set(), now);
    return 0;
  }
  const channelId = await ensureChannel(settings.sound ?? 'default');
  const alarms = settings.alarmMode !== false;
  const alarmChannel = alarms ? await ensureAlarmChannel(settings.sound ?? 'default') : channelId;

  const byId = new Map(events.map(e => [e.id, e]));
  const plan = planAll(events, settings.defaultRules, now);
  await cancelStale(new Set(plan.map(i => i.id)), now);
  const canExact = await hasExactAlarmPermission();

  for (const item of plan) {
    const event = byId.get(item.eventId)!;
    const copy = notificationCopy(event, item.rule, item.occurrence);
    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: item.fireAt.getTime(),
      alarmManager: canExact ? { allowWhileIdle: true } : undefined,
    };
    if (alarms && item.rule.daysBefore === 0) {
      await notifee.createTriggerNotification(
        alarmNotification({ id: item.id, title: copy.title, body: copy.body, eventId: event.id }, alarmChannel),
        trigger,
      );
      continue;
    }
    await notifee.createTriggerNotification(
      {
        id: item.id,
        title: copy.title,
        body: copy.body,
        data: { eventId: event.id },
        android: {
          channelId,
          smallIcon: 'ic_stat_bloop',
          color: '#EE4FA8',
          importance: AndroidImportance.HIGH,
          pressAction: { id: 'default', launchActivity: 'default' },
          actions: [{ title: 'Send wish', pressAction: { id: 'wish', launchActivity: 'default' } }],
        },
        ios: { sound: 'default', interruptionLevel: 'timeSensitive' },
      },
      trigger,
    );
  }
  return plan.length;
}

/** Used from the headless background handler where React state does not exist. */
export async function rescheduleFromStorage(): Promise<void> {
  const { events, settings } = await loadPersisted();
  await rescheduleAll(events, settings);
}

/** A real, immediate notification so people (and QA) can see exactly what a bloop looks like. */
export async function sendTestBloop(
  event: BloopEvent | undefined,
  inSeconds = 5,
  sound: SoundId = 'default',
  alarm = false,
): Promise<void> {
  const name = event?.name ?? 'Someone special';
  const trigger: TimestampTrigger = {
    type: TriggerType.TIMESTAMP,
    timestamp: Date.now() + inSeconds * 1000,
    alarmManager: (await hasExactAlarmPermission()) ? { allowWhileIdle: true } : undefined,
  };
  if (alarm) {
    const channel = await ensureAlarmChannel(sound);
    await notifee.createTriggerNotification(
      alarmNotification({ id: TEST_ID, title: `It's ${name}'s birthday! 🎉`, body: '12:00 AM sharp. Be the first to wish.', eventId: event?.id }, channel),
      trigger,
    );
    return;
  }
  const channelId = await ensureChannel(sound);
  await notifee.createTriggerNotification(
    {
      id: TEST_ID,
      title: `It's ${name}'s birthday! 🎉`,
      body: '12:00 AM sharp. Be the first to wish.',
      data: event ? { eventId: event.id } : {},
      android: {
        channelId,
        smallIcon: 'ic_stat_bloop',
        color: '#EE4FA8',
        pressAction: { id: 'default', launchActivity: 'default' },
        actions: [{ title: 'Send wish', pressAction: { id: 'wish', launchActivity: 'default' } }],
      },
    },
    trigger,
  );
}

/** An alarm that is ringing (or was opened from): the alarm screen shows for it. */
export interface RingingAlarm {
  notificationId: string;
  eventId?: string;
  title?: string;
  body?: string;
}

const isAlarm = (n?: Notification) => n?.data?.alarm === '1';

function asAlarm(n?: Notification): RingingAlarm | undefined {
  if (!n?.id || !isAlarm(n)) return undefined;
  const eventId = n.data?.eventId;
  return { notificationId: n.id, eventId: typeof eventId === 'string' ? eventId : undefined, title: n.title, body: n.body };
}

/** The alarm currently on screen in the shade, if any. */
export async function findRingingAlarm(): Promise<RingingAlarm | undefined> {
  const shown = await notifee.getDisplayedNotifications();
  for (const d of shown) {
    const a = asAlarm(d.notification);
    if (a) return a;
  }
  return undefined;
}

/** Stops the ringing: Bloop's own sound, and the notification with its looped sound and vibration. */
export async function stopAlarm(notificationId: string): Promise<void> {
  stopAlarmSound();
  await notifee.cancelDisplayedNotification(notificationId);
}

const QUIET_CHANNEL = 'bloop-alarm-quiet';

/**
 * With the alarm screen up, Bloop takes over the ringing and swaps the loud notification
 * (same id) for a quiet one: no heads-up over the alarm screen, and the shade still has stop.
 * Without the native player it leaves the notification ringing.
 */
export async function takeOverAlarm(alarm: RingingAlarm, sound: SoundId = 'default'): Promise<void> {
  if (Platform.OS !== 'android') return;
  if (!(await startAlarmSound(sound, ALARM_RING_MS))) return;
  await notifee.createChannel({ id: QUIET_CHANNEL, name: 'Alarm ringing', importance: AndroidImportance.LOW, vibration: false, visibility: AndroidVisibility.PUBLIC });
  const base = alarmNotification(
    { id: alarm.notificationId, title: alarm.title ?? 'Bloop', body: alarm.body ?? 'Ringing', eventId: alarm.eventId },
    QUIET_CHANNEL,
  );
  const android = { ...base.android!, importance: AndroidImportance.LOW, onlyAlertOnce: true };
  delete android.fullScreenAction;
  delete android.loopSound;
  await notifee.displayNotification({ ...base, android });
}

/** A reminder tap that started the app. Alarms are left out: the alarm screen handles those. */
export async function getLaunchEventId(): Promise<string | undefined> {
  const initial = await notifee.getInitialNotification();
  if (isAlarm(initial?.notification)) return undefined;
  const id = initial?.notification?.data?.eventId;
  return typeof id === 'string' ? id : undefined;
}

/** "Send wish" on any reminder, or a tap on a normal one, opens the person. */
function pressedEventId({ type, detail }: Event): string | undefined {
  if (type !== EventType.PRESS && type !== EventType.ACTION_PRESS) return undefined;
  const action = detail.pressAction?.id;
  if (action === 'stop' || (isAlarm(detail.notification) && action !== 'wish')) return undefined;
  const id = detail.notification?.data?.eventId;
  return typeof id === 'string' ? id : undefined;
}

/** Any press on an alarm (stop, send wish, or opening it) silences it. */
async function silenceIfAlarm({ type, detail }: Event): Promise<void> {
  if (type !== EventType.PRESS && type !== EventType.ACTION_PRESS) return;
  const n = detail.notification;
  if (n?.id && isAlarm(n) && detail.pressAction?.id !== 'alarm') await stopAlarm(n.id);
}

let alarmHandler: ((alarm: RingingAlarm) => void) | null = null;

/** Calls back when an alarm rings or is tapped with Bloop open, so the alarm screen can show. */
export function onAlarm(handler: (alarm: RingingAlarm) => void, onGone?: (notificationId: string) => void): () => void {
  alarmHandler = handler;
  const unsubscribe = notifee.onForegroundEvent(({ type, detail }) => {
    const a = asAlarm(detail.notification);
    if (!a) return;
    if (type === EventType.DELIVERED || (type === EventType.PRESS && detail.pressAction?.id === 'alarm')) handler(a);
    // Stopped from the shade (or swiped away): the alarm screen goes too.
    else if ((type === EventType.ACTION_PRESS && detail.pressAction?.id === 'stop') || type === EventType.DISMISSED) onGone?.(a.notificationId);
  });
  return () => {
    if (alarmHandler === handler) alarmHandler = null;
    unsubscribe();
  };
}

let pressHandler: ((eventId: string) => void) | null = null;

/**
 * Calls back when a reminder is tapped while Bloop is running. With the app on screen the tap
 * is a foreground event; with it in the background, notifee sends it to the background handler.
 * A tap that starts the app from nothing is read by getLaunchEventId instead.
 */
export function onNotificationPress(handler: (eventId: string) => void): () => void {
  pressHandler = handler;
  const unsubscribe = notifee.onForegroundEvent(e => {
    silenceIfAlarm(e).catch(() => {});
    const id = pressedEventId(e);
    if (id) handler(id);
  });
  return () => {
    if (pressHandler === handler) pressHandler = null;
    unsubscribe();
  };
}

/** Registered once from index.js. */
export function registerBackgroundHandler(): void {
  notifee.onBackgroundEvent(async event => {
    const { type } = event;
    try {
      await silenceIfAlarm(event);
    } catch {
      // Never throw from a headless task.
    }
    const pressed = pressedEventId(event);
    if (pressed) pressHandler?.(pressed);
    // After any delivery, top the schedule back up so next year's alarms exist.
    if (type === EventType.DELIVERED) {
      try {
        await rescheduleFromStorage();
      } catch {
        // Never throw from a headless task.
      }
    }
  });
}
