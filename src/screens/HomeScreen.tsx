import { useFocusEffect, useNavigation, useIsFocused } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InlineAdCard } from '../components/AdSlots';
import { Art, Avatar } from '../components/Art';
import { DotKind, DotMatrix } from '../components/DotMatrix';
import { EventRow } from '../components/EventRow';
import { LogoTile, Wordmark } from '../components/Logo';
import { Sky } from '../components/Sky';
import { StatusScrim } from '../components/StatusScrim';
import { Button, Divider, IconButton, Pill, Status } from '../components/ui';
import { daysUntil, formatClock } from '../lib/dates';
import { eventNoun, possessive, rulesFor } from '../lib/reminders';
import { useStore } from '../store';
import { colors, skies, spacing, type } from '../theme';
import { BloopEvent, ReminderRule } from '../types';

function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'still up?';
  if (h < 12) return 'good morning';
  if (h < 17) return 'good afternoon';
  return 'good evening';
}

export interface Group {
  key: string;
  title: string;
  items: BloopEvent[];
}

export function groupUpcoming(events: BloopEvent[], now: Date): Group[] {
  const sorted = [...events].sort(
    (a, b) => daysUntil(a.month, a.day, now) - daysUntil(b.month, b.day, now) || a.name.localeCompare(b.name),
  );
  const buckets: Group[] = [
    { key: 'today', title: 'today', items: [] },
    { key: 'week', title: 'this week', items: [] },
    { key: 'month', title: 'this month', items: [] },
    { key: 'later', title: 'later', items: [] },
  ];
  for (const e of sorted) {
    const d = daysUntil(e.month, e.day, now);
    buckets[d === 0 ? 0 : d <= 7 ? 1 : d <= 30 ? 2 : 3].items.push(e);
  }
  return buckets.filter(b => b.items.length > 0);
}

/** "heads-up 11:55 pm", "ping 12:00 am": the two reminders closest to the day. */
export function ruleStats(rules: ReminderRule[]): Array<{ label: string; value: string }> {
  const close = [...rules].sort((a, b) => a.daysBefore - b.daysBefore || b.hour - a.hour || b.minute - a.minute).slice(0, 2).reverse();
  return close.map(r => ({
    label:
      r.daysBefore === 0
        ? r.hour === 0 && r.minute === 0
          ? 'ping'
          : 'on the day'
        : r.daysBefore === 1
          ? 'heads-up'
          : `${r.daysBefore} days before`,
    value: formatClock(r.hour, r.minute).toLowerCase(),
  }));
}

/** 30 columns, one per day from today. Lit dots = people that day; the next one is green. */
export function next30(events: BloopEvent[], now: Date, nextId?: string): DotKind[][] {
  const cols: DotKind[][] = Array.from({ length: 30 }, () => []);
  for (const e of events) {
    const d = daysUntil(e.month, e.day, now);
    if (d < 30) cols[d].push(e.id === nextId ? 'go' : 'on');
  }
  return cols.map(c => c.sort(a => (a === 'go' ? -1 : 1)));
}

function useMidnightCountdown(active: boolean) {
  const [left, setLeft] = useState('');
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const n = new Date();
      const m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
      const s = Math.max(0, Math.floor((m.getTime() - n.getTime()) / 1000));
      const p = (x: number) => String(x).padStart(2, '0');
      setLeft(`${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [active]);
  return left;
}

export function HomeScreen() {
  const focused = useIsFocused();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const events = useStore(s => s.events);
  const defaults = useStore(s => s.settings.defaultRules);
  const tone = useStore(s => s.settings.defaultTone);
  const [now, setNow] = useState(() => new Date());

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, []),
  );

  const groups = useMemo(() => groupUpcoming(events, now), [events, now]);
  const next = groups[0]?.items[0];
  const nextDays = next ? daysUntil(next.month, next.day, now) : 0;
  const countdown = useMidnightCountdown(!!next && nextDays === 1);
  const dots = useMemo(() => next30(events, now, next?.id), [events, now, next?.id]);
  const stats = next ? ruleStats(rulesFor(next, defaults)) : [];
  let rowsShown = 0;

  return (
    <View style={styles.root} testID="home">
      {focused ? <StatusBar barStyle="light-content" /> : null}
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
        <Sky
          kind="day"
          clouds={[
            { top: insets.top + 96, right: -64, width: 160 },
            { top: insets.top + 250, left: -70, width: 140 },
          ]}
          style={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg }}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <LogoTile size={38} />
              <Wordmark height={30} tone="cream" />
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <IconButton name="upload" label="Import birthdays" onPress={() => nav.navigate('Import')} testID="home-import" />
              <IconButton name="plus" label="Add person" bg={colors.pink} color={colors.paper} onPress={() => nav.navigate('Editor')} testID="home-add" />
            </View>
          </View>
          <Text style={styles.greet}>{greeting(now)}</Text>

          {next ? (
            <View style={styles.stage}>
              <View style={styles.peek} pointerEvents="none">
                <Art name="mikan" width={84} />
              </View>
              <Pressable
                style={styles.card}
                testID="hero-card"
                accessible={false}
                onPress={() => nav.navigate('Person', { id: next.id })}>
                <View style={styles.cardHd}>
                  <Avatar kind={next.kind} relation={next.relation} size={44} />
                  <Text style={styles.cardName} numberOfLines={2}>
                    {possessive(next.name)} {eventNoun(next)}
                  </Text>
                </View>
                <View style={{ marginTop: 8 }}>
                  <Status
                    light
                    tone={nextDays <= 1 ? 'go' : 'butter'}
                    label={nextDays === 0 ? 'today' : nextDays === 1 ? 'midnight check' : 'coming up'}
                  />
                </View>
                <Divider dark space={spacing.md} />
                <View style={styles.bigRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>{nextDays === 1 ? 'ping in' : nextDays === 0 ? 'the day is here' : 'in'}</Text>
                    {nextDays === 1 ? (
                      <Text style={[styles.big, { fontSize: 40, lineHeight: 46 }]} testID="hero-countdown" numberOfLines={1} adjustsFontSizeToFit>{countdown}</Text>
                    ) : nextDays === 0 ? (
                      <Text style={styles.big}>today</Text>
                    ) : (
                      <Text style={styles.big} numberOfLines={1}>
                        {nextDays}
                        <Text style={styles.bigUnit}> {nextDays === 1 ? 'day' : 'days'}</Text>
                      </Text>
                    )}
                  </View>
                  <Pill label={nextDays <= 1 ? 'wish ready' : 'all set'} tone={nextDays <= 1 ? 'go' : 'butter'} style={{ marginBottom: 6 }} />
                </View>

                <Text style={[styles.label, { marginTop: spacing.md }]}>your next 30 days</Text>
                <View style={{ marginTop: 6 }}>
                  <DotMatrix cols={dots} rows={2} dot={6} gap={3} />
                </View>
                <Divider dark space={spacing.md} />
                <View style={styles.stats}>
                  {stats.map(s => (
                    <View key={s.label} style={styles.stat}>
                      <Text style={styles.statLabel} numberOfLines={1}>{s.label}</Text>
                      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{s.value}</Text>
                    </View>
                  ))}
                  <View style={styles.stat}>
                    <Text style={styles.statLabel} numberOfLines={1}>tone</Text>
                    <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{tone}</Text>
                  </View>
                </View>
                <Button
                  label="pick a wish"
                  icon="gift"
                  onPress={() => nav.navigate('Person', { id: next.id, openWishes: true })}
                  style={{ marginTop: spacing.md }}
                  testID="hero-wish"
                />
              </Pressable>
            </View>
          ) : (
            <View style={styles.stage}>
              <View style={[styles.peek, { right: undefined, left: 22, top: 8 }]} pointerEvents="none">
                <Art name="mumble" width={118} />
              </View>
              <View style={[styles.card, styles.emptyCard]} testID="home-empty">
                <Text style={[type.h1, { fontSize: 32 }]}>your circle is empty.</Text>
                <Text style={[type.body, { color: colors.muteL, marginTop: spacing.sm, marginBottom: spacing.lg }]}>
                  add someone, or bring birthdays in from your contacts, a calendar file or a pasted list.
                </Text>
                <Button label="import birthdays" icon="upload" onPress={() => nav.navigate('Import')} testID="empty-import" />
                <View style={{ height: spacing.sm }} />
                <Button label="add someone" kind="outline" icon="plus" onPress={() => nav.navigate('Editor')} testID="empty-add" />
              </View>
            </View>
          )}
        </Sky>

        <View style={{ paddingHorizontal: spacing.xl }}>
          {groups.map(g => (
            <View key={g.key} style={{ marginTop: spacing.xl }}>
              <Text style={styles.groupTitle}>{g.title}</Text>
              {g.items.map(e => {
                rowsShown += 1;
                return (
                  <React.Fragment key={e.id}>
                    <EventRow event={e} now={now} onPress={() => nav.navigate('Person', { id: e.id })} />
                    {rowsShown === 3 ? <InlineAdCard /> : null}
                  </React.Fragment>
                );
              })}
            </View>
          ))}
          {events.length > 0 && events.length < 3 ? <View style={{ marginTop: spacing.lg }}><InlineAdCard /></View> : null}
        </View>
      </ScrollView>
      <StatusScrim color={skies.day.colors[0]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  greet: { ...type.h3, color: '#FFF1EE', marginTop: spacing.sm },
  stage: { paddingTop: 66 },
  peek: { position: 'absolute', top: 2, right: 30 },
  card: { backgroundColor: colors.ink, borderRadius: 3, padding: spacing.lg },
  emptyCard: { backgroundColor: colors.paper },
  cardHd: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardName: { flex: 1, fontFamily: type.h2.fontFamily, fontSize: 22, lineHeight: 26, letterSpacing: -0.8, color: colors.cream },
  label: { ...type.label, color: colors.muteD },
  bigRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  big: { ...type.big, fontSize: 52, lineHeight: 56 },
  bigUnit: { fontSize: 24, letterSpacing: -1, color: colors.muteD },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1 },
  statLabel: { ...type.label, fontSize: 13, color: colors.muteD },
  statValue: { ...type.stat, fontSize: 18, lineHeight: 23 },
  groupTitle: { ...type.h2, marginBottom: spacing.md },
});
