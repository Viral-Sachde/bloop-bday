import { RouteProp, useNavigation, useRoute, useIsFocused } from '@react-navigation/native';
import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateWheels } from '../components/DateWheels';
import { Icon } from '../components/Icon';
import { showToast } from '../components/Toast';
import { Art, ArtName, Avatar } from '../components/Art';
import { Button, Chip, IconButton, SectionLabel, Tap } from '../components/ui';
import { formatFullDate, isValidDate } from '../lib/dates';
import { RELATIONS } from '../lib/filters';
import { RootStackParamList } from '../navigation/types';
import { maybeShowInterstitial } from '../services/ads';
import { useStore } from '../store';
import { colors, radius, relationTile, spacing, type } from '../theme';
import { EventKind, Relation } from '../types';

const KIND_OPTIONS: Array<{ id: EventKind; label: string; art: ArtName }> = [
  { id: 'birthday', label: 'birthday', art: 'wick-calm' },
  { id: 'anniversary', label: 'anniversary', art: 'pair' },
  { id: 'custom', label: 'your own day', art: 'star' },
];

/** Pulls a username out of "@mili", "instagram.com/mili/" or a pasted profile link. */
export function cleanHandle(raw: string): string {
  const t = raw.trim();
  const url = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(t);
  return (url ? url[1] : t).replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 30);
}

export function EditorScreen() {
  const nav = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Editor'>>();
  return (
    <EditorForm
      editingId={route.params?.id}
      prefillName={route.params?.prefill?.name}
      onClose={() => nav.goBack()}
      onSaved={() => nav.goBack()}
    />
  );
}

/**
 * The add / edit form. Used as the Editor modal and, embedded, as the add page you
 * reach by swiping right from home (`embedded`: no close X, a header slot instead).
 */
export function EditorForm({
  editingId,
  prefillName,
  onClose,
  onSaved,
  embedded,
  header,
}: {
  editingId?: string;
  prefillName?: string;
  onClose: () => void;
  onSaved: () => void;
  embedded?: boolean;
  header?: React.ReactNode;
}) {
  const focused = useIsFocused(); // also lives in the quick-add tab, mounted beside Home
  const insets = useSafeAreaInsets();
  const existing = useStore(s => s.events.find(e => e.id === editingId));
  const { addEvent, updateEvent } = useStore.getState();

  const today = new Date();
  const [name, setName] = useState(existing?.name ?? prefillName ?? '');
  const [kind, setKind] = useState<EventKind>(existing?.kind ?? 'birthday');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState<{ month: number; day: number; year?: number }>({
    month: existing?.month ?? today.getMonth() + 1,
    day: existing?.day ?? today.getDate(),
    year: existing?.year,
  });
  const [relation, setRelation] = useState<Relation>(existing?.relation ?? 'friend');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [instagram, setInstagram] = useState(existing?.instagram ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [error, setError] = useState('');

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('add a name first');
    if (kind === 'custom' && !title.trim()) return setError('name the occasion, e.g. graduation');
    if (!isValidDate(date.month, date.day, date.year)) return setError('that date does not exist');
    const payload = {
      name: trimmed,
      kind,
      title: kind === 'custom' ? title.trim() : undefined,
      month: date.month,
      day: date.day,
      year: date.year,
      relation,
      phone: phone.trim() || undefined,
      instagram: cleanHandle(instagram) || undefined,
      email: email.trim() || undefined,
    };
    if (existing) {
      updateEvent(existing.id, payload);
      showToast('saved');
    } else {
      addEvent({ ...payload, source: 'manual' });
      showToast(`${trimmed} added. midnight ping is set`);
    }
    onSaved();
    // A natural pause: after a successful add.
    if (!existing) setTimeout(() => maybeShowInterstitial(), 600);
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding" testID="editor">
      {focused ? <StatusBar barStyle="dark-content" /> : null}
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        {embedded ? (
          <View style={{ flex: 1 }}>{header}</View>
        ) : (
          <IconButton name="x" label="Close" onPress={onClose} bg={colors.paper} testID="editor-close" />
        )}
        <Avatar kind={kind} relation={relation} size={44} />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={[type.display, { marginBottom: spacing.xl }]}>
          {existing ? 'update the details.' : 'who is it?'}
        </Text>

        <SectionLabel>name</SectionLabel>
        <TextInput
          value={name}
          onChangeText={t => {
            setName(t);
            setError('');
          }}
          placeholder="e.g. Aman Gupta"
          placeholderTextColor={colors.muteL}
          style={styles.input}
          testID="editor-name"
          autoCapitalize="words"
          returnKeyType="done"
        />

        <SectionLabel style={{ marginTop: spacing.xl }}>occasion</SectionLabel>
        <View style={styles.kinds}>
          {KIND_OPTIONS.map(k => {
            const on = kind === k.id;
            return (
              <Tap key={k.id} onPress={() => setKind(k.id)} style={[styles.kind, on && styles.kindOn]} testID={`kind-${k.id}`} accessibilityLabel={k.label}>
                <View style={styles.kindArt}>
                  <Art name={k.art} width={k.art === 'wick-calm' ? 30 : 42} />
                </View>
                <Text style={[styles.kindText, on && { color: colors.cream }]}>{k.label}</Text>
              </Tap>
            );
          })}
        </View>
        {kind === 'custom' ? (
          <TextInput
            value={title}
            onChangeText={t => {
              setTitle(t);
              setError('');
            }}
            placeholder="what's the occasion? e.g. graduation"
            placeholderTextColor={colors.muteL}
            style={[styles.input, { marginTop: spacing.sm }]}
            testID="editor-title"
          />
        ) : null}

        <SectionLabel style={{ marginTop: spacing.xl }}>date</SectionLabel>
        <View style={styles.dateCard}>
          <Text style={[type.h2, { textAlign: 'center', marginBottom: spacing.sm }]} testID="editor-date-label">
            {formatFullDate(date.month, date.day, date.year).toLowerCase()}
          </Text>
          <DateWheels month={date.month} day={date.day} year={date.year} onChange={setDate} />
        </View>

        <SectionLabel style={{ marginTop: spacing.xl }}>who are they to you?</SectionLabel>
        <View style={styles.wrap}>
          {RELATIONS.map(r => (
            <Chip key={r.id} label={r.label.toLowerCase()} swatch={relationTile[r.id]} selected={relation === r.id} onPress={() => setRelation(r.id)} style={styles.gap} testID={`rel-${r.id}`} />
          ))}
        </View>

        <SectionLabel style={{ marginTop: spacing.xl }}>phone (optional)</SectionLabel>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="so whatsapp opens their chat directly"
          placeholderTextColor={colors.muteL}
          style={styles.input}
          keyboardType="phone-pad"
          testID="editor-phone"
        />

        <SectionLabel style={{ marginTop: spacing.xl }}>instagram (optional)</SectionLabel>
        <View style={styles.handleRow}>
          <Text style={styles.at}>@</Text>
          <TextInput
            value={instagram}
            onChangeText={setInstagram}
            placeholder="their username, for dms and stories"
            placeholderTextColor={colors.muteL}
            style={styles.handleInput}
            autoCapitalize="none"
            autoCorrect={false}
            testID="editor-instagram"
          />
        </View>

        <SectionLabel style={{ marginTop: spacing.xl }}>email (optional)</SectionLabel>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="for their contact card"
          placeholderTextColor={colors.muteL}
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          testID="editor-email"
        />

        <View style={styles.hint}>
          <Icon name="bell" size={16} color={colors.ink} strokeWidth={2.4} />
          <Text style={[type.small, { flex: 1, marginLeft: spacing.sm, color: colors.ink }]}>
            you'll get your default reminders: 11:55 pm the night before and 12:00 am sharp. change them per person later.
          </Text>
        </View>

      </ScrollView>
      <View style={[styles.footer, { paddingBottom: embedded ? spacing.md : Math.max(insets.bottom, spacing.lg) }]}>
        {error ? (
          <Text style={[type.h3, styles.error]} testID="editor-error" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label={existing ? 'save changes' : 'add to bloop'} onPress={save} testID="editor-save" />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, gap: spacing.md },
  handleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.sm, height: 54, borderWidth: 2, borderColor: colors.ink, paddingLeft: spacing.lg },
  at: { ...type.h3, color: colors.muteL, marginRight: 2 },
  handleInput: { ...type.body, fontSize: 17, flex: 1, height: '100%', paddingRight: spacing.lg, paddingVertical: 0 },
  body: { padding: spacing.xl, paddingBottom: 40 },
  input: {
    ...type.body,
    fontSize: 17,
    backgroundColor: colors.paper,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    height: 54,
    borderWidth: 2,
    borderColor: colors.ink,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  gap: { marginRight: spacing.sm, marginBottom: spacing.sm },
  kinds: { flexDirection: 'row', gap: spacing.sm },
  kind: { flex: 1, borderWidth: 2, borderColor: colors.ink, borderRadius: radius.sm, paddingVertical: spacing.md, alignItems: 'center', backgroundColor: colors.paper },
  kindOn: { backgroundColor: colors.ink },
  kindArt: { height: 46, justifyContent: 'flex-end' },
  kindText: { ...type.h3, fontSize: 14, marginTop: 6, color: colors.ink },
  dateCard: { backgroundColor: colors.paper, borderRadius: radius.sm, padding: spacing.lg },
  error: { color: colors.alarm, textAlign: 'center', marginBottom: spacing.sm },
  hint: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.butter, borderRadius: radius.sm, padding: spacing.md, marginTop: spacing.xl },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.cream, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
