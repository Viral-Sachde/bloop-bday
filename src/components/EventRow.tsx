import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { countdownLabel, daysUntil, formatMonthDay, nextOccurrence, turningAge } from '../lib/dates';
import { eventNoun } from '../lib/reminders';
import { colors, spacing, type } from '../theme';
import { BloopEvent } from '../types';
import { Avatar } from './Art';
import { Icon } from './Icon';
import { Pill, Tap } from './ui';

export function subtitleFor(e: BloopEvent, now: Date = new Date()): string {
  const occ = nextOccurrence(e.month, e.day, now);
  const age = e.kind === 'birthday' ? turningAge(e.year, occ) : undefined;
  const base = e.kind === 'birthday' ? '' : `${eventNoun(e)} · `;
  return `${base}${formatMonthDay(e.month, e.day).toLowerCase()}${age ? ` · turns ${age}` : ''}`;
}

/** When the ping goes off relative to the day: the night before is "tonight". */
export function whenTag(days: number): { label: string; tone: 'go' | 'butter' | 'plain' | 'pink' } {
  if (days === 0) return { label: 'today', tone: 'pink' };
  if (days === 1) return { label: 'tonight', tone: 'go' };
  if (days <= 7) return { label: countdownLabel(days).toLowerCase(), tone: 'butter' };
  return { label: countdownLabel(days).toLowerCase(), tone: 'plain' };
}

/** One person in a list. Flat paper row, square avatar tile, the countdown as a small tag. */
export function EventRow({ event, onPress, now, flush }: { event: BloopEvent; onPress: () => void; now?: Date; flush?: boolean }) {
  const days = daysUntil(event.month, event.day, now);
  const tag = whenTag(days);
  return (
    <Tap
      onPress={onPress}
      style={[styles.row, flush && styles.flush]}
      testID={`event-row-${event.name}`}
      accessibilityLabel={`${event.name}, ${countdownLabel(days)}`}>
      <Avatar kind={event.kind} relation={event.relation} size={50} />
      <View style={styles.mid}>
        <Text style={styles.name} numberOfLines={1}>
          {event.name}
        </Text>
        <Text style={type.small} numberOfLines={1}>
          {subtitleFor(event, now)}
        </Text>
      </View>
      <Pill label={tag.label} tone={tag.tone} />
      <Icon name="chevron-right" size={18} color={colors.muteL} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderRadius: 3,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  flush: { backgroundColor: 'transparent', borderRadius: 0, paddingHorizontal: 0, marginBottom: 0 },
  mid: { flex: 1 },
  name: { fontFamily: type.h2.fontFamily, fontSize: 19, lineHeight: 23, letterSpacing: -0.6, color: colors.ink },
});
