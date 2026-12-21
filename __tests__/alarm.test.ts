import { Platform } from 'react-native';
import notifee from '@notifee/react-native';
import { ALARM_LOOKS, alarmCopy, looksFor, pickLook } from '../src/lib/alarmLooks';
import { findRingingAlarm, getLaunchEventId, rescheduleAll, sendTestBloop } from '../src/services/notifications';
import { DEFAULT_SETTINGS } from '../src/store';
import { BloopEvent, Relation } from '../src/types';

const person = (over: Partial<BloopEvent> = {}): BloopEvent => ({
  id: 'a',
  name: 'Aman Gupta',
  kind: 'birthday',
  month: 10,
  day: 12,
  year: 1999,
  relation: 'friend',
  source: 'manual',
  photos: [],
  createdAt: 0,
  ...over,
});

describe('alarm looks', () => {
  const relations: Relation[] = ['friend', 'family', 'partner', 'work', 'other'];

  test('every person has looks to pick from, and only real ones', () => {
    for (const kind of ['birthday', 'anniversary', 'custom'] as const) {
      for (const relation of relations) {
        const looks = looksFor({ kind, relation });
        expect(looks.length).toBeGreaterThan(0);
        looks.forEach(l => expect(ALARM_LOOKS).toContain(l));
      }
    }
  });

  test('looks follow the meaning: candle only for birthdays, pair for anniversaries, star for named days', () => {
    expect(looksFor({ kind: 'anniversary', relation: 'partner' })).toContain('pair');
    expect(looksFor({ kind: 'anniversary', relation: 'partner' })).not.toContain('candle');
    expect(looksFor({ kind: 'custom', relation: 'friend' })).toContain('star');
    expect(looksFor({ kind: 'birthday', relation: 'family' })).toContain('flower');
    expect(looksFor({ kind: 'birthday', relation: 'work' })).toEqual(['candle', 'desk']);
  });

  test('all seven looks are reachable, and the pick is random among the fitting ones', () => {
    const seen = new Set<string>();
    for (const kind of ['birthday', 'anniversary', 'custom'] as const)
      for (const relation of relations)
        for (const r of [0, 0.34, 0.67, 0.999]) seen.add(pickLook({ kind, relation }, () => r));
    expect(seen.size).toBe(7);
    expect(pickLook({ kind: 'birthday', relation: 'friend' }, () => 0)).toBe('candle');
    expect(pickLook({ kind: 'birthday', relation: 'friend' }, () => 0.999)).toBe('mikan');
  });

  test('copy uses the first name, the age, and stays lowercase around it', () => {
    const occ = new Date(2026, 9, 12);
    const c = alarmCopy('gang', person(), occ);
    expect(c.headline).toBe('Aman turns 27!');
    expect(alarmCopy('candle', person({ year: undefined }), occ).headline).toBe("it's Aman's birthday");
    const ann = alarmCopy('pair', person({ kind: 'anniversary', year: 2020 }), occ);
    expect(ann.kicker).toBe('6 years today');
    expect(alarmCopy('star', person({ kind: 'custom', title: 'Graduation' }), occ).headline).toBe("Aman's graduation");
    for (const look of ALARM_LOOKS) {
      const x = alarmCopy(look, person(), occ);
      expect(x.kicker + x.sub).not.toMatch(/[—–]/);
    }
  });
});

describe('alarm notifications', () => {
  const now = new Date(2026, 9, 6, 10, 0);
  beforeEach(() => {
    Platform.OS = 'android';
    jest.clearAllMocks();
  });

  const created = () => (notifee.createTriggerNotification as jest.Mock).mock.calls.map(c => c[0]);

  test('the on-the-day ping rings as a full-screen alarm; the heads-up stays a notification', async () => {
    await rescheduleAll([person()], { defaultRules: DEFAULT_SETTINGS.defaultRules, notificationsEnabled: true, alarmMode: true }, now);
    const all = created();
    const alarms = all.filter(n => n.data.alarm === '1');
    const plain = all.filter(n => n.data.alarm !== '1');
    expect(alarms.length).toBeGreaterThan(0);
    expect(plain.length).toBeGreaterThan(0);
    alarms.forEach(n => {
      expect(n.id).toMatch(/\|midnight$/);
      expect(n.android.fullScreenAction).toEqual({ id: 'alarm', launchActivity: 'default' });
      expect(n.android.loopSound).toBe(true);
      expect(n.android.category).toBe('alarm');
      expect(n.android.actions[0].pressAction.id).toBe('stop');
    });
    plain.forEach(n => expect(n.android.fullScreenAction).toBeUndefined());
  });

  test('with alarm mode off nothing rings full screen', async () => {
    await rescheduleAll([person()], { defaultRules: DEFAULT_SETTINGS.defaultRules, notificationsEnabled: true, alarmMode: false }, now);
    expect(created().some(n => n.data.alarm === '1')).toBe(false);
  });

  test('test alarm and finding a ringing one', async () => {
    await sendTestBloop(person(), 5, 'default', true);
    expect(created()[0].data).toEqual({ eventId: 'a', alarm: '1' });

    (notifee.getDisplayedNotifications as jest.Mock).mockResolvedValueOnce([
      { id: 'x', notification: { id: 'x', data: { eventId: 'b' } } },
      { id: 'y', notification: { id: 'y', data: { eventId: 'a', alarm: '1' } } },
    ]);
    expect(await findRingingAlarm()).toEqual({ notificationId: 'y', eventId: 'a' });
  });

  test('an alarm that launched the app is left to the alarm screen', async () => {
    (notifee.getInitialNotification as jest.Mock).mockResolvedValueOnce({ notification: { id: 'y', data: { eventId: 'a', alarm: '1' } }, pressAction: { id: 'alarm' } });
    expect(await getLaunchEventId()).toBeUndefined();
  });

  test('stop on the notification silences it without opening the app', async () => {
    const { registerBackgroundHandler, onNotificationPress } = require('../src/services/notifications');
    registerBackgroundHandler();
    const handler = (notifee.onBackgroundEvent as jest.Mock).mock.calls[0][0];
    const opened = jest.fn();
    const off = onNotificationPress(opened);
    await handler({ type: 2, detail: { notification: { id: 'y', data: { eventId: 'a', alarm: '1' } }, pressAction: { id: 'stop' } } });
    expect(notifee.cancelDisplayedNotification).toHaveBeenCalledWith('y');
    expect(opened).not.toHaveBeenCalled();
    await handler({ type: 2, detail: { notification: { id: 'y', data: { eventId: 'a', alarm: '1' } }, pressAction: { id: 'wish' } } });
    expect(opened).toHaveBeenCalledWith('a');
    off();
  });
});
