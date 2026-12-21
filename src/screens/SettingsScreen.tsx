import { useFocusEffect, useNavigation, useIsFocused } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Linking, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { Icon } from '../components/Icon';
import { TimePickerSheet } from '../components/TimePickerSheet';
import { showToast } from '../components/Toast';
import { Button, Chip, IconButton, SectionLabel, Tap } from '../components/ui';
import { DEFAULT_RULES, describeRule, upsertRule } from '../lib/reminders';
import { TONES } from '../lib/wishes';
import { SOUNDS } from '../lib/sounds';
import { canFullScreen, hasNative, openFullScreenSettings, previewSound } from '../services/native';
import { shareCards } from '../services/cards';
import {
  hasExactAlarmPermission,
  hasNotificationPermission,
  openExactAlarmSettings,
  requestNotificationPermission,
  sendTestBloop,
} from '../services/notifications';
import { hasGalleryPermission, requestGalleryPermission } from '../services/gallery';
import { useStore } from '../store';
import { LogoTile, Wordmark } from '../components/Logo';
import { StatusScrim } from '../components/StatusScrim';
import { ADS_ENABLED } from '../config';
import { useAdsLive } from '../services/adGate';
import { colors, lc, radius, spacing, type } from '../theme';
import { ReminderRule } from '../types';

function Row({ title, body, right, onPress, testID }: { title: string; body?: string; right?: React.ReactNode; onPress?: () => void; testID?: string }) {
  const content = (
    <View style={styles.row} testID={onPress ? undefined : testID}>
      <View style={{ flex: 1 }}>
        <Text style={[type.h3, { fontSize: 16 }]}>{title}</Text>
        {body ? <Text style={[type.small, { marginTop: 1 }]}>{body}</Text> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Tap onPress={onPress} testID={testID} accessibilityLabel={title}>
      {content}
    </Tap>
  ) : (
    content
  );
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <View style={[styles.status, { backgroundColor: ok ? colors.go : colors.alarm }]}>
      <Text style={[type.button, { fontSize: 13, color: ok ? colors.ink : colors.paper }]}>{label}</Text>
    </View>
  );
}

export function SettingsScreen() {
  const focused = useIsFocused();
  const adsOn = useAdsLive();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const settings = useStore(s => s.settings);
  const events = useStore(s => s.events);
  const { updateSettings, setDefaultRules, resetAll } = useStore.getState();

  const [notifOk, setNotifOk] = useState(true);
  const [alarmOk, setAlarmOk] = useState(true);
  const [fullOk, setFullOk] = useState(true);
  const [galleryOk, setGalleryOk] = useState(true);
  const [sheet, setSheet] = useState<{ open: boolean; editing?: ReminderRule }>({ open: false });
  const [confirmReset, setConfirmReset] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          setNotifOk(await hasNotificationPermission());
          setAlarmOk(await hasExactAlarmPermission());
          setFullOk(await canFullScreen());
          setGalleryOk(await hasGalleryPermission());
        } catch {
          // Status rows simply stay as they were.
        }
      })();
    }, []),
  );

  const saveRule = (rule: ReminderRule) => {
    const base = settings.defaultRules;
    setDefaultRules(upsertRule(base, rule, sheet.editing?.id));
    setSheet({ open: false });
  };

  return (
    <View style={styles.root} testID="settings">
      {focused ? <StatusBar barStyle="dark-content" /> : null}
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={type.h1}>settings</Text>
          <IconButton name="plus" label="Add person" bg={colors.pink} color={colors.paper} onPress={() => nav.navigate('Editor')} testID="settings-add" />
        </View>

        <SectionLabel>reminders</SectionLabel>
        <View style={styles.card}>
          <Row
            title="midnight pings"
            body="master switch for every reminder"
            right={
              <Switch
                value={settings.notificationsEnabled}
                onValueChange={async v => {
                  if (v && !(await requestNotificationPermission())) {
                    showToast('allow notifications in system settings');
                    setNotifOk(false);
                  }
                  updateSettings({ notificationsEnabled: v });
                }}
                trackColor={{ false: colors.sand, true: colors.go }}
                thumbColor={settings.notificationsEnabled ? colors.ink : colors.paper}
                testID="switch-notifications"
              />
            }
          />
          <Row
            title="ring like an alarm"
            body={settings.alarmMode ? 'on the day, bloop opens full screen and rings until you stop it' : 'on the day, a normal notification'}
            right={
              <Switch
                value={settings.alarmMode}
                onValueChange={v => updateSettings({ alarmMode: v })}
                trackColor={{ false: colors.sand, true: colors.go }}
                thumbColor={settings.alarmMode ? colors.ink : colors.paper}
                testID="switch-alarm"
              />
            }
          />
        </View>

        <Text style={[type.small, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>default times for everyone</Text>
        <View style={styles.card} testID="default-rules">
          {settings.defaultRules.length === 0 ? <Text style={[type.small, { padding: spacing.md }]}>no default reminders.</Text> : null}
          {settings.defaultRules.map(r => (
            <Row
              key={r.id}
              title={lc(describeRule(r))}
              onPress={() => setSheet({ open: true, editing: r })}
              testID="default-rule"
              right={
                <Tap onPress={() => setDefaultRules(settings.defaultRules.filter(x => x.id !== r.id))} accessibilityLabel="Remove default reminder" testID="default-rule-remove">
                  <Icon name="x" size={18} color={colors.muteL} />
                </Tap>
              }
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
          <Chip label="add a time" icon="plus" onPress={() => setSheet({ open: true })} testID="default-rule-add" />
          <Chip label="reset" onPress={() => setDefaultRules(DEFAULT_RULES)} style={{ marginLeft: spacing.sm }} testID="default-rule-reset" />
        </View>

        <SectionLabel style={{ marginTop: spacing.xxl }}>sound</SectionLabel>
        <Text style={[type.small, { marginBottom: spacing.sm }]}>
          what a bloop sounds like. tap one to hear it.
        </Text>
        <View style={styles.wrap} testID="sound-picker">
          {SOUNDS.map(snd => (
            <Chip
              key={snd.id}
              label={snd.label}
              icon={settings.sound === snd.id ? 'check' : 'volume'}
              selected={settings.sound === snd.id}
              onPress={() => {
                updateSettings({ sound: snd.id });
                if (hasNative) previewSound(snd.id);
              }}
              style={{ marginRight: spacing.sm, marginBottom: spacing.sm }}
              testID={`sound-${snd.id}`}
            />
          ))}
        </View>

        <SectionLabel style={{ marginTop: spacing.xxl }}>permissions</SectionLabel>
        <View style={styles.card}>
          <Row
            title="notifications"
            right={<Status ok={notifOk} label={notifOk ? 'on' : 'off'} />}
            onPress={notifOk ? undefined : async () => (await requestNotificationPermission()) ? setNotifOk(true) : Linking.openSettings()}
            body={notifOk ? undefined : 'tap to turn on'}
            testID="perm-notifications"
          />
          <Row
            title="exact alarms"
            body={alarmOk ? 'pings land at the exact minute' : 'needed for 12:00 am sharp. tap to allow'}
            right={<Status ok={alarmOk} label={alarmOk ? 'on' : 'off'} />}
            onPress={alarmOk ? undefined : () => openExactAlarmSettings()}
            testID="perm-alarms"
          />
          {settings.alarmMode ? (
            <Row
              title="full-screen alarm"
              body={fullOk ? 'the alarm opens over the lock screen' : 'needed for the alarm screen. tap to allow'}
              right={<Status ok={fullOk} label={fullOk ? 'on' : 'off'} />}
              onPress={fullOk ? undefined : () => openFullScreenSettings()}
              testID="perm-fullscreen"
            />
          ) : null}
          <Row
            title="photos"
            body={galleryOk ? undefined : 'tap to allow memories from your gallery'}
            right={<Status ok={galleryOk} label={galleryOk ? 'on' : 'off'} />}
            onPress={galleryOk ? undefined : async () => setGalleryOk(await requestGalleryPermission())}
            testID="perm-photos"
          />
        </View>

        <SectionLabel style={{ marginTop: spacing.xxl }}>wishes</SectionLabel>
        <Text style={[type.small, { marginBottom: spacing.sm }]}>default tone</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {TONES.map(t => (
            <Chip key={t.id} label={t.label.toLowerCase()} selected={settings.defaultTone === t.id} onPress={() => updateSettings({ defaultTone: t.id })} style={{ marginRight: spacing.sm }} testID={`default-tone-${t.id}`} />
          ))}
        </ScrollView>

        <SectionLabel style={{ marginTop: spacing.xxl }}>try it</SectionLabel>
        <Button
          label={settings.alarmMode ? 'ring a test alarm in 5 seconds' : 'send me a test bloop in 5 seconds'}
          icon="bell"
          kind="outline"
          testID="send-test"
          onPress={async () => {
            if (!(await requestNotificationPermission())) {
              showToast('turn on notifications first');
              return;
            }
            await sendTestBloop(events[0], 5, settings.sound, settings.alarmMode);
            showToast(settings.alarmMode ? 'test alarm in 5 seconds. lock your phone!' : 'test bloop on its way. lock your phone!');
          }}
        />

        <SectionLabel style={{ marginTop: spacing.xxl }}>your data</SectionLabel>
        <View style={styles.card}>
          <Row title="stays on this phone" body="no account, no uploads. birthdays, photos and settings are stored locally." />
          <Row
            title="export everyone"
            body={events.length ? `one .vcf with all ${events.length}: names, numbers, emails, instagram and dates. import it on any phone.` : 'add someone first'}
            onPress={events.length ? () => shareCards(events).catch(() => showToast('could not export')) : undefined}
            testID="export-all"
            right={<Icon name="share" size={18} color={colors.ink} strokeWidth={2.4} />}
          />
          <Row title="erase everything" body={`${events.length} ${events.length === 1 ? 'person' : 'people'} and all settings`} onPress={() => setConfirmReset(true)} testID="erase-all" right={<Icon name="trash" size={18} color={colors.alarm} strokeWidth={2.4} />} />
        </View>

        <View style={styles.foot}>
          <LogoTile size={44} />
          <Wordmark height={26} />
          <Text style={[type.small, { textAlign: 'center', marginTop: 4 }]}>
            version 1.5 · made for midnight people{adsOn ? '\nfree, kept running by a few ads' : ADS_ENABLED ? '\nno ads in your first week' : ''}
          </Text>
        </View>
      </ScrollView>
      <StatusScrim />

      <TimePickerSheet visible={sheet.open} initial={sheet.editing} onClose={() => setSheet({ open: false })} onSave={saveRule} />

      <ConfirmSheet
        visible={confirmReset}
        title="erase everything?"
        message="this removes everyone you added and resets your settings."
        bullets={['all reminders are cancelled', 'pinned photo links are forgotten', 'this cannot be undone']}
        confirmLabel="yes, erase it all"
        destructive
        onConfirm={() => {
          setConfirmReset(false);
          resetAll();
          showToast('all clear');
          nav.navigate('Tabs', { screen: 'Home' });
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { backgroundColor: colors.paper, borderRadius: radius.sm, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  status: { borderRadius: radius.xs, paddingHorizontal: 10, minHeight: 26, justifyContent: 'center' },
  foot: { alignItems: 'center', gap: 8, marginTop: spacing.xxl },
});
