import notifee, {
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  Event,
  EventType,
  TimestampTrigger,
  TriggerType,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import { notificationCopy, planAll } from '../lib/reminders';
import { BASE_CHANNEL, channelFor, soundLabel } from '../lib/sounds';
import { loadPersisted } from '../store';
import { BloopEvent, Settings, SoundId } from '../types';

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

type ScheduleSettings = Pick<Settings, 'defaultRules' | 'notificationsEnabled'> & { sound?: SoundId };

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
export async function sendTestBloop(event: BloopEvent | undefined, inSeconds = 5, sound: SoundId = 'default'): Promise<void> {
  const channelId = await ensureChannel(sound);
  const name = event?.name ?? 'Someone special';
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
    {
      type: TriggerType.TIMESTAMP,
      timestamp: Date.now() + inSeconds * 1000,
      alarmManager: (await hasExactAlarmPermission()) ? { allowWhileIdle: true } : undefined,
    },
  );
}

export async function getLaunchEventId(): Promise<string | undefined> {
  const initial = await notifee.getInitialNotification();
  const id = initial?.notification?.data?.eventId;
  return typeof id === 'string' ? id : undefined;
}

function pressedEventId({ type, detail }: Event): string | undefined {
  if (type !== EventType.PRESS && type !== EventType.ACTION_PRESS) return undefined;
  const id = detail.notification?.data?.eventId;
  return typeof id === 'string' ? id : undefined;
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
