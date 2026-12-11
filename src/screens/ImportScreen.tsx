import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { errorCodes, isErrorWithCode, pick, types } from '@react-native-documents/picker';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/BottomSheet';
import { Icon, IconName } from '../components/Icon';
import { showToast } from '../components/Toast';
import { Art, Avatar } from '../components/Art';
import { Button, IconButton, Tap } from '../components/ui';
import { formatMonthDay } from '../lib/dates';
import { dedupeKey, parseBulk, parseICS, parseVCard, ParsedPerson } from '../lib/importers';
import { loadContactBirthdays, requestContactsPermission } from '../services/contacts';
import { maybeShowInterstitial } from '../services/ads';
import { clipboardScreenshot, readScreenshots } from '../services/ocr';
import { RootStackParamList } from '../navigation/types';
import { useStore } from '../store';
import { colors, radius, spacing, type } from '../theme';
import { Source } from '../types';

interface Candidate extends ParsedPerson {
  key: string;
  contactId?: string;
}

function Tile({ icon, tint, title, body, onPress, id, disabled }: { icon: IconName; tint: string; title: string; body: string; onPress: () => void; id: string; disabled?: boolean }) {
  return (
    <Tap onPress={onPress} style={[styles.tile, disabled && { opacity: 0.5 }]} testID={id} disabled={disabled} accessibilityLabel={title}>
      <View style={[styles.tileIcon, { backgroundColor: tint }]}>
        <Icon name={icon} size={22} color={colors.ink} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.h3}>{title}</Text>
        <Text style={type.small}>{body}</Text>
      </View>
      <Icon name="chevron-right" size={18} color={colors.muteL} />
    </Tap>
  );
}

export function ImportScreen() {
  const nav = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Import'>>();
  const insets = useSafeAreaInsets();
  const events = useStore(s => s.events);
  const [shotsOpen, setShotsOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [source, setSource] = useState<Source>('contacts');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const existing = useMemo(() => new Set(events.map(e => dedupeKey(e.name, e.month, e.day))), [events]);

  const present = (list: ParsedPerson[], src: Source, ids?: Map<string, string>) => {
    const seen = new Set<string>();
    const c: Candidate[] = [];
    list.forEach((p, i) => {
      const d = dedupeKey(p.name, p.month, p.day);
      if (seen.has(d)) return;
      seen.add(d);
      c.push({ ...p, key: `${i}-${d}`, contactId: ids?.get(d) });
    });
    setSource(src);
    setCandidates(c);
    setSelected(new Set(c.filter(x => !existing.has(dedupeKey(x.name, x.month, x.day))).map(x => x.key)));
  };

  const fromContacts = async () => {
    setBusy(true);
    try {
      if (!(await requestContactsPermission())) {
        showToast('contacts access is off. turn it on in settings to import.');
        return;
      }
      const list = await loadContactBirthdays();
      if (!list.length) {
        showToast('no contacts with birthdays found on this phone');
        return;
      }
      const ids = new Map(list.map(l => [dedupeKey(l.name, l.month, l.day), l.contactId]));
      present(list, 'contacts', ids);
    } catch {
      showToast('could not read contacts');
    } finally {
      setBusy(false);
    }
  };

  const fromFile = async () => {
    setBusy(true);
    try {
      const [file] = await pick({ type: [types.allFiles] });
      const text = await (await fetch(file.uri)).text();
      const lower = (file.name ?? '').toLowerCase();
      const list = lower.endsWith('.ics') || text.includes('BEGIN:VCALENDAR') ? parseICS(text) : parseVCard(text);
      if (!list.length) {
        showToast('no birthdays found in that file');
        return;
      }
      present(list, 'file');
    } catch (e) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) showToast('could not read that file');
    } finally {
      setBusy(false);
    }
  };

  const fromScreenshots = async (uris: string[]) => {
    if (!uris.length) return;
    setShotsOpen(false);
    setBusy(true);
    setReading(true);
    try {
      const list = await readScreenshots(uris);
      if (!list.length) {
        showToast('no birthdays found. try a sharper screenshot of the list');
        return;
      }
      present(list, 'screenshot');
    } catch {
      showToast('could not read that screenshot');
    } finally {
      setReading(false);
      setBusy(false);
    }
  };

  const pickScreenshots = async () => {
    try {
      const files = await pick({ type: [types.images], allowMultiSelection: true });
      await fromScreenshots(files.map(f => f.uri));
    } catch (e) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) showToast('could not open that image');
    }
  };

  const pasteScreenshot = async () => {
    const uri = await clipboardScreenshot();
    if (!uri) {
      showToast('no screenshot on the clipboard. copy one first, or pick it from your gallery');
      return;
    }
    await fromScreenshots([uri]);
  };

  // Screenshots shared into bloop from another app arrive as a route param.
  const handled = useRef<string[] | undefined>(undefined);
  useEffect(() => {
    const shots = route.params?.screenshots;
    if (shots?.length && handled.current !== shots) {
      handled.current = shots;
      fromScreenshots(shots);
    } else if (route.params?.mode === 'screenshot' && !handled.current) {
      handled.current = [];
      setShotsOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.screenshots, route.params?.mode]);

  const fromPaste = () => {
    const list = parseBulk(pasteText);
    if (!list.length) {
      showToast('nothing recognised. try: Aman 12 Oct');
      return;
    }
    setPasteOpen(false);
    present(list, 'paste');
  };

  const doImport = () => {
    if (!candidates) return;
    const chosen = candidates.filter(c => selected.has(c.key));
    const added = useStore.getState().addMany(
      chosen.map(c => ({
        name: c.name,
        kind: c.kind ?? ('birthday' as const),
        title: c.kind === 'custom' ? c.title ?? 'special day' : undefined,
        month: c.month,
        day: c.day,
        year: c.year,
        phone: c.phone,
        email: c.email,
        instagram: c.instagram,
        contactId: c.contactId,
        relation: c.relation ?? ('friend' as const),
        source,
      })),
    );
    showToast(added ? `${added} ${added === 1 ? 'person' : 'people'} added` : 'everyone was already in bloop');
    nav.goBack();
    if (added) setTimeout(() => maybeShowInterstitial(), 600);
  };

  const toggle = (key: string) =>
    setSelected(s => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  return (
    <View style={styles.root} testID="import">
      <StatusBar barStyle="dark-content" />
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton
          name={candidates ? 'chevron-left' : 'x'}
          label="Back"
          onPress={() => (candidates ? setCandidates(null) : nav.goBack())}
          bg={colors.paper}
          testID="import-back"
        />
        <Text style={type.h3}>{candidates ? 'review' : 'import'}</Text>
        <View style={{ width: 44 }} />
      </View>

      {!candidates ? (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.introArt}><Art name="gang" width={110} /></View>
          <Text style={[type.display, { fontSize: 40, lineHeight: 42 }]}>bring your circle in.</Text>
          <Text style={[type.body, { color: colors.muteL, marginTop: spacing.sm, marginBottom: spacing.xl }]}>
            birthdays are read on your phone and stay on your phone.
          </Text>
          {reading ? (
            <View style={styles.reading} testID="import-reading">
              <Icon name="image" size={18} color={colors.ink} strokeWidth={2.4} />
              <Text style={[type.h3, { flex: 1 }]}>reading your screenshot…</Text>
            </View>
          ) : null}
          <Tile disabled={busy} id="import-screenshot" icon="image" tint={colors.go} title="from a screenshot" body="snapchat birthdays, facebook, a group chat. we read the names and dates" onPress={() => setShotsOpen(true)} />
          <Tile disabled={busy} id="import-contacts" icon="users" tint={colors.butter} title="phone contacts" body="everyone with a birthday saved (google, whatsapp, icloud)" onPress={fromContacts} />
          <Tile disabled={busy} id="import-file" icon="calendar" tint="#BFD6FF" title="a calendar or contacts file" body=".ics or .vcf, e.g. a google calendar export" onPress={fromFile} />
          <Tile disabled={busy} id="import-paste" icon="edit" tint={colors.pink} title="paste a list" body="Aman 12 Oct, Riya 3/7, Neha March 9" onPress={() => setPasteOpen(true)} />
          <Tile disabled={busy} id="import-social" icon="message" tint={colors.lilac} title="facebook, instagram, snapchat" body="how to get those birthdays into bloop" onPress={() => setSocialOpen(true)} />
        </ScrollView>
      ) : (
        <>
          <View style={styles.reviewHead}>
            <Text style={type.h1}>{candidates.length} found</Text>
            <Pressable
              onPress={() =>
                setSelected(s =>
                  s.size === candidates.length ? new Set() : new Set(candidates.map(c => c.key)),
                )
              }
              accessibilityRole="button"
              testID="import-toggle-all">
              <Text style={[type.h3, { color: colors.pinkDeep }]}>{selected.size === candidates.length ? 'select none' : 'select all'}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: 24 }}>
            {candidates.map(c => {
              const on = selected.has(c.key);
              const dup = existing.has(dedupeKey(c.name, c.month, c.day));
              return (
                <Tap key={c.key} onPress={() => toggle(c.key)} style={styles.candidate} testID={`candidate-${c.name}`} accessibilityLabel={`${c.name}, ${on ? 'selected' : 'not selected'}`}>
                  <Avatar kind="birthday" relation="friend" size={44} />
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text style={[type.h3, { fontFamily: type.h2.fontFamily }]}>{c.name}</Text>
                    <Text style={type.small}>
                      {formatMonthDay(c.month, c.day).toLowerCase()}
                      {c.year ? ` ${c.year}` : ''}
                      {dup ? ' · already in bloop' : ''}
                    </Text>
                  </View>
                  <View style={[styles.check, on && styles.checkOn]}>{on ? <Icon name="check" size={14} color={colors.ink} strokeWidth={3.2} /> : null}</View>
                </Tap>
              );
            })}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
            <Button
              label={selected.size ? `add ${selected.size} ${selected.size === 1 ? 'person' : 'people'}` : 'pick who to add'}
              onPress={doImport}
              disabled={!selected.size}
              testID="import-confirm"
            />
          </View>
        </>
      )}

      <BottomSheet
        visible={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="paste a list"
        testID="paste-sheet"
        footer={<Button label="find birthdays" onPress={fromPaste} testID="paste-go" />}>
        <Text style={[type.small, { marginBottom: spacing.md }]}>
          one person per line. dates like 12 Oct, Oct 12, 12/10 or 2001-04-30 all work.
        </Text>
        <TextInput
          value={pasteText}
          onChangeText={setPasteText}
          placeholder={'Aman 12 Oct\nRiya - 3/7\nNeha, March 9 1998'}
          placeholderTextColor={colors.muteL}
          multiline
          style={styles.paste}
          testID="paste-input"
          textAlignVertical="top"
        />
      </BottomSheet>

      <BottomSheet
        visible={shotsOpen}
        onClose={() => setShotsOpen(false)}
        title="from a screenshot"
        testID="screenshot-sheet">
        <Text style={[type.body, { color: colors.muteL, marginBottom: spacing.lg }]}>
          screenshot a list of birthdays (snapchat: profile, then birthdays) and bloop reads the names and dates. it all happens on your phone.
        </Text>
        <Button label="pick screenshots" icon="image" onPress={pickScreenshots} testID="screenshot-pick" />
        <View style={{ height: spacing.sm }} />
        <Button label="paste a copied screenshot" icon="clipboard" kind="outline" onPress={pasteScreenshot} testID="screenshot-paste" />
        <View style={styles.tip}>
          <Icon name="share" size={16} color={colors.ink} strokeWidth={2.4} />
          <Text style={[type.small, { flex: 1, color: colors.ink }]}>
            tip: from your gallery or the screenshot preview, tap share and pick bloop. it lands right here.
          </Text>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={socialOpen}
        onClose={() => setSocialOpen(false)}
        title="social apps"
        testID="social-sheet"
        footer={<Button label="got it" kind="ink" onPress={() => setSocialOpen(false)} />}>
        <View style={{ alignItems: 'center', marginBottom: spacing.md }}><Art name="mumble" width={90} /></View>
        <Text style={[type.h2, { marginBottom: spacing.sm }]}>the honest bit</Text>
        <Text style={[type.body, { color: colors.muteL }]}>
          facebook, instagram and snapchat don't let other apps read your friends' birthdays. that's their rule, and no app can get around it.
        </Text>
        <Text style={[type.h3, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>what works</Text>
        {[
          'contacts: if a friend\'s birthday is in your phone\'s contacts, bloop picks it up.',
          'screenshots: screenshot snapchat\'s birthday list (or facebook\'s) and bloop reads the names and dates, right on your phone.',
          'paste a list: spot a birthday on facebook, instagram or snapchat? type "Name 12 Oct" and paste a whole list at once.',
          'calendar files: export birthdays from google calendar (.ics) and import the file.',
        ].map(t => (
          <View key={t} style={{ flexDirection: 'row', marginBottom: spacing.sm }}>
            <View style={styles.bullet} />
            <Text style={[type.body, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  body: { padding: spacing.xl },
  introArt: { alignItems: 'flex-start', marginBottom: spacing.sm },
  tile: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.sm, padding: spacing.lg, marginBottom: spacing.sm, gap: spacing.md },
  tileIcon: { width: 46, height: 46, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  reviewHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  candidate: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.sm },
  check: { width: 28, height: 28, borderRadius: radius.xs, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.go, borderColor: colors.go },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, backgroundColor: colors.cream },
  paste: { ...type.body, backgroundColor: colors.cream, borderRadius: radius.sm, padding: spacing.lg, minHeight: 150, borderWidth: 2, borderColor: colors.ink },
  reading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.butter, borderRadius: radius.sm, padding: spacing.lg, marginBottom: spacing.sm },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.cream, borderRadius: radius.sm, padding: spacing.md, marginTop: spacing.lg },
  bullet: { width: 8, height: 8, borderRadius: 1, backgroundColor: colors.go, marginTop: 8, marginRight: 10 },
});
