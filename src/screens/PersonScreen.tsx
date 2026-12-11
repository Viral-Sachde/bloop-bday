import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { Icon } from '../components/Icon';
import { PhotoPicker } from '../components/PhotoPicker';
import { SendSheet } from '../components/SendSheet';
import { showToast } from '../components/Toast';
import { TimePickerSheet } from '../components/TimePickerSheet';
import { Art, Avatar } from '../components/Art';
import { whenTag } from '../components/EventRow';
import { Sky } from '../components/Sky';
import { StatusScrim } from '../components/StatusScrim';
import { Button, Chip, IconButton, Pill, Status, Tap } from '../components/ui';
import {
  daysUntil,
  formatFullDate,
  nextOccurrence,
  turningAge,
  zodiac,
} from '../lib/dates';
import { describeRule, eventNoun, rulesFor } from '../lib/reminders';
import { suggestWishes, TONES, Wish } from '../lib/wishes';
import { RootStackParamList } from '../navigation/types';
import { maybeShowInterstitial, showRewardedVideo } from '../services/ads';
import { ADS_ENABLED } from '../config';
import { findMemoryPhotos, GalleryPhoto, requestGalleryPermission } from '../services/gallery';
import { copyText, sendViaWhatsApp } from '../services/share';
import { shareCards } from '../services/cards';
import { useStore } from '../store';
import { colors, lc, radius, skies, spacing, type } from '../theme';
import { ReminderRule, Tone } from '../types';

export function PersonScreen() {
  const nav = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Person'>>();
  const insets = useSafeAreaInsets();
  const event = useStore(s => s.events.find(e => e.id === route.params.id));
  const settings = useStore(s => s.settings);
  const { updateEvent, removeEvent, addPhotos, removePhoto, updateSettings } = useStore.getState();

  const [tone, setTone] = useState<Tone>(settings.defaultTone);
  const [timeSheet, setTimeSheet] = useState<{ open: boolean; editing?: ReminderRule }>({ open: false });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [picker, setPicker] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [memories, setMemories] = useState<GalleryPhoto[] | null>(null);
  const [memoriesLoading, setMemoriesLoading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const wishesY = useRef(0);
  const heroH = useRef(0);

  useEffect(() => {
    if (route.params.openWishes) {
      const t = setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, heroH.current + wishesY.current - insets.top), animated: true }), 350);
      return () => clearTimeout(t);
    }
  }, [route.params.openWishes, insets.top]);

  const now = useMemo(() => new Date(), []);
  const occ = event ? nextOccurrence(event.month, event.day, now) : now;
  const age = event?.kind === 'birthday' ? turningAge(event.year, occ) : undefined;
  const days = event ? daysUntil(event.month, event.day, now) : 0;
  const premiumOpen = !ADS_ENABLED || settings.premiumWishesUntil > Date.now();
  const wishes = useMemo(() => (event ? suggestWishes(event, tone, age) : []), [event, tone, age]);

  const loadMemories = useCallback(async () => {
    if (!event) return;
    setMemoriesLoading(true);
    try {
      const ok = await requestGalleryPermission();
      if (!ok) {
        showToast('allow gallery access to see past birthday photos');
        return;
      }
      setMemories(await findMemoryPhotos(event.month, event.day));
    } finally {
      setMemoriesLoading(false);
    }
  }, [event]);

  if (!event) {
    return (
      <View style={styles.missing}>
        <Art name="mumble" width={120} />
        <Text style={[type.h2, { marginTop: spacing.md }]}>this person was removed.</Text>
        <Button label="back" kind="ink" onPress={() => nav.goBack()} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  const unlock = async () => {
    if (unlocking) return;
    setUnlocking(true);
    const earned = await showRewardedVideo();
    setUnlocking(false);
    if (earned) {
      updateSettings({ premiumWishesUntil: Date.now() + 24 * 3600 * 1000 });
      showToast('premium wishes unlocked for 24 hours');
    } else {
      showToast('no video was available. try again in a moment.');
    }
  };

  const customRules = event.reminders;
  const rules = rulesFor(event, settings.defaultRules);

  const saveRule = (rule: ReminderRule) => {
    const base = customRules ?? [...settings.defaultRules];
    const next = timeSheet.editing ? base.map(r => (r.id === timeSheet.editing!.id ? rule : r)) : [...base.filter(r => r.id !== rule.id), rule];
    updateEvent(event.id, { reminders: next.sort((a, b) => b.daysBefore - a.daysBefore || a.hour - b.hour || a.minute - b.minute) });
    setTimeSheet({ open: false });
  };

  const onRemoveConfirmed = () => {
    setConfirmRemove(false);
    removeEvent(event.id);
    nav.goBack();
    showToast(`${event.name} removed`);
  };

  const wishActions = (w: Wish) => (
    <View style={styles.wishActions}>
      <Button small kind="outline" icon="copy" iconOnly label="copy" onPress={() => { copyText(w.text); showToast('copied'); }} testID="wish-copy" />
      <Button
        small
        kind="go"
        icon="message"
        label="whatsapp"
        style={{ flex: 1 }}
        onPress={async () => {
          const via = await sendViaWhatsApp(w.text, event.phone);
          if (via === 'share') showToast('whatsapp not found, opened share');
          maybeShowInterstitial();
        }}
        testID="wish-whatsapp"
      />
      <Button small kind="ink" icon="send" label="photo + more" style={{ flex: 1 }} onPress={() => setSending(w.text)} testID="wish-send" />
    </View>
  );

  const tag = whenTag(days);

  return (
    <View style={styles.root} testID="person">
      <StatusBar barStyle="light-content" />
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <Sky kind="night" onLayout={e => (heroH.current = e.nativeEvent.layout.height)} style={[styles.hero, { paddingTop: insets.top + spacing.md }]}>
          <View style={[styles.spark, { top: insets.top + 70, left: 40 }]}><Art name="sparkle" width={14} /></View>
          <View style={[styles.spark, { top: insets.top + 120, right: 46 }]}><Art name="sparkle" width={20} /></View>
          <View style={styles.heroBar}>
            <IconButton name="chevron-left" label="Back" onPress={() => nav.goBack()} bg={colors.paper} testID="person-back" />
            <IconButton name="edit" label="Edit" onPress={() => nav.navigate('Editor', { id: event.id })} bg={colors.paper} testID="person-edit" />
          </View>
          <View style={{ alignItems: 'center' }}>
            <Avatar kind={event.kind} relation={event.relation} size={104} />
            <Text style={styles.name}>{event.name}</Text>
            <Text style={styles.sub}>
              {eventNoun(event)} · {formatFullDate(event.month, event.day, event.kind === 'birthday' ? event.year : undefined).toLowerCase()}
            </Text>
            <View style={styles.heroPills}>
              <Pill label={days <= 1 ? tag.label : `in ${tag.label}`} tone={tag.tone === 'plain' ? 'ink' : tag.tone} />
              {age ? <Pill label={`turns ${age}`} tone="butter" /> : null}
              {event.kind === 'birthday' ? <Pill label={zodiac(event.month, event.day).toLowerCase()} tone="lilac" /> : null}
            </View>
            {event.instagram ? (
              <Tap
                onPress={() => Linking.openURL(`https://instagram.com/${event.instagram}`).catch(() => showToast('could not open instagram'))}
                style={styles.igChip}
                accessibilityLabel={`Open @${event.instagram} on Instagram`}
                testID="person-instagram">
                <Icon name="instagram" size={15} color={colors.paper} strokeWidth={2.4} />
                <Text style={styles.igText}>@{event.instagram}</Text>
              </Tap>
            ) : null}
          </View>
        </Sky>

        <View style={styles.body}>
          {/* Reminders */}
          <View style={styles.dark} testID="reminders-card">
            <View style={styles.cardHead}>
              <Text style={[type.h2, { color: colors.cream }]}>reminders</Text>
              <Status light tone={customRules ? 'butter' : 'go'} label={customRules ? 'custom' : 'your defaults'} />
            </View>
            {rules.length === 0 ? <Text style={[type.small, { color: colors.muteD, marginTop: spacing.md }]}>no reminders. you will not be notified.</Text> : null}
            {rules.map(r => (
              <View key={r.id} style={styles.ruleRow}>
                <Icon name="clock" size={18} color={colors.go} strokeWidth={2.4} />
                <Text style={[type.body, { flex: 1, marginLeft: spacing.md, color: colors.cream }]}>{lc(describeRule(r))}</Text>
                {customRules ? (
                  <Pressable hitSlop={12} onPress={() => updateEvent(event.id, { reminders: customRules.filter(x => x.id !== r.id) })} accessibilityLabel="Remove reminder" testID="rule-remove">
                    <Icon name="x" size={18} color={colors.muteD} />
                  </Pressable>
                ) : null}
              </View>
            ))}
            <View style={styles.ruleBtns}>
              <Button small kind="cream" icon="plus" label="add a time" onPress={() => setTimeSheet({ open: true })} testID="rule-add" />
              {customRules ? (
                <Button small kind="outlineLight" label="use defaults" onPress={() => updateEvent(event.id, { reminders: undefined })} testID="rule-reset" />
              ) : null}
            </View>
          </View>

          {/* Wishes */}
          <View onLayout={e => (wishesY.current = e.nativeEvent.layout.y)} style={{ marginTop: spacing.xxl }}>
            <Text style={[type.h1, { fontSize: 30, marginBottom: spacing.md }]}>the wish</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.lg, marginHorizontal: -spacing.xl }} contentContainerStyle={{ paddingHorizontal: spacing.xl }}>
              {TONES.map(t => (
                <Chip key={t.id} label={t.label.toLowerCase()} selected={tone === t.id} onPress={() => setTone(t.id)} style={{ marginRight: spacing.sm }} testID={`tone-${t.id}`} />
              ))}
            </ScrollView>
            {wishes.map(w => {
              const locked = w.premium && !premiumOpen;
              return (
                <View key={w.id} style={[styles.wish, w.premium && styles.wishPrem]} testID={locked ? 'wish-locked' : 'wish'}>
                  {w.premium ? (
                    <View style={styles.premTag}>
                      <Icon name={locked ? 'lock' : 'star'} size={13} color={colors.ink} strokeWidth={2.4} />
                      <Text style={styles.premText}>{locked ? 'premium' : ADS_ENABLED ? 'premium · unlocked' : 'premium'}</Text>
                    </View>
                  ) : null}
                  {locked ? (
                    <>
                      <Text style={[type.body, { color: colors.muteL }]} numberOfLines={2}>
                        {w.text.slice(0, 38)}…
                      </Text>
                      <View style={{ marginTop: spacing.md }}>
                        <Button label={unlocking ? 'loading video…' : 'watch a short video to unlock'} icon="play" kind="primary" onPress={unlock} disabled={unlocking} testID="unlock-wishes" />
                      </View>
                    </>
                  ) : (
                    <>
                      <Text style={styles.wishText} testID="wish-text">{w.text}</Text>
                      {wishActions(w)}
                    </>
                  )}
                </View>
              );
            })}
          </View>

          {/* Memories */}
          <View style={{ marginTop: spacing.xxl }}>
            <View style={styles.cardHead}>
              <Text style={[type.h1, { fontSize: 30 }]}>memories</Text>
              <Chip label="add photos" icon="image" onPress={() => setPicker(true)} testID="memories-add" />
            </View>

            <Text style={[type.small, { marginTop: spacing.sm, marginBottom: spacing.lg }]}>
              photos you pin here are ready to share on the day.
            </Text>
            {event.photos.length > 0 ? (
              <View style={styles.grid} testID="saved-photos">
                {event.photos.map((uri, i) => (
                  <Pressable key={uri} onPress={() => setViewer(uri)} accessibilityLabel="Open photo" style={[styles.pola, { transform: [{ rotate: `${[-2.5, 2, -1, 1.5][i % 4]}deg` }] }]}>
                    <Image source={{ uri }} style={styles.thumb} />
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={styles.noPhotos}>
                <Art name="gang" width={64} />
                <Text style={[type.small, { marginTop: 6 }]}>no saved photos yet</Text>
              </View>
            )}

            <View style={[styles.card, { marginTop: spacing.lg }]}>
              <Text style={type.h3}>from past birthdays</Text>
              <Text style={[type.small, { marginTop: 2 }]}>
                photos taken on {event.day}/{event.month} in earlier years. often the ones with them in.
              </Text>
              {memories === null ? (
                <View style={{ marginTop: spacing.md }}>
                  <Button label={memoriesLoading ? 'looking…' : 'look through my gallery'} kind="outline" icon="image" onPress={loadMemories} disabled={memoriesLoading} testID="memories-find" />
                </View>
              ) : memories.length === 0 ? (
                <Text style={[type.small, { marginTop: spacing.md }]} testID="memories-none">nothing found for this date yet.</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.md }} testID="memories-found">
                  {memories.map(m => {
                    const saved = event.photos.includes(m.uri);
                    return (
                      <Pressable
                        key={m.uri}
                        onPress={() => {
                          if (saved) removePhoto(event.id, m.uri);
                          else addPhotos(event.id, [m.uri]);
                        }}
                        style={{ marginRight: spacing.sm }}
                        accessibilityLabel={saved ? 'Remove from saved' : 'Save photo'}>
                        <Image source={{ uri: m.uri }} style={styles.memThumb} />
                        <View style={[styles.memBadge, saved && { backgroundColor: colors.go }]}>
                          <Icon name={saved ? 'check' : 'plus'} size={14} color={colors.ink} strokeWidth={3} />
                        </View>
                        <Text style={[type.small, { textAlign: 'center', marginTop: 4 }]}>{new Date(m.takenAt).getFullYear()}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>

          <Button
            label="share contact card"
            kind="outline"
            icon="share"
            onPress={() => shareCards([event]).catch(() => showToast('could not share the card'))}
            style={{ marginTop: spacing.xl }}
            testID="person-share-card"
          />
          <Text style={[type.small, { marginTop: spacing.sm, textAlign: 'center' }]}>
            a .vcf with their name, {[event.phone && 'number', event.email && 'email', event.instagram && 'instagram'].filter(Boolean).concat(eventNoun(event)).join(', ')}. opens in any phone's contacts, or in bloop.
          </Text>

          <Tap onPress={() => setConfirmRemove(true)} testID="person-remove" accessibilityLabel="Remove from Bloop" style={styles.remove}>
            <Icon name="trash" size={18} color={colors.alarm} strokeWidth={2.4} />
            <Text style={[type.h3, { color: colors.alarm }]}>remove from bloop</Text>
          </Tap>
        </View>
      </ScrollView>

      <StatusScrim color={skies.night.colors[0]} />

      <TimePickerSheet visible={timeSheet.open} initial={timeSheet.editing} onClose={() => setTimeSheet({ open: false })} onSave={saveRule} />

      <ConfirmSheet
        visible={confirmRemove}
        title={`remove ${event.name}?`}
        message="if you remove them, bloop stops reminding you."
        bullets={['their reminders are cancelled', 'saved photo links are forgotten (your gallery is untouched)', 'you can always add them back']}
        confirmLabel="yes, remove"
        destructive
        onConfirm={onRemoveConfirmed}
        onCancel={() => setConfirmRemove(false)}
      />

      <SendSheet visible={sending !== null} onClose={() => setSending(null)} event={event} wish={sending ?? ''} />

      <PhotoPicker
        visible={picker}
        onClose={() => setPicker(false)}
        onDone={uris => {
          addPhotos(event.id, uris);
          setPicker(false);
          showToast(`${uris.length} photo${uris.length > 1 ? 's' : ''} added`);
        }}
      />

      <Modal visible={viewer !== null} transparent animationType="fade" onRequestClose={() => setViewer(null)} statusBarTranslucent navigationBarTranslucent>
        <View style={styles.viewer}>
          {viewer ? <Image source={{ uri: viewer }} style={styles.viewerImg} resizeMode="contain" /> : null}
          <View style={[styles.viewerBar, { paddingBottom: insets.bottom + spacing.md }]}>
            <IconButton name="x" label="Close photo" onPress={() => setViewer(null)} bg={colors.paper} />
            <IconButton
              name="trash"
              label="Unpin photo"
              onPress={() => {
                if (viewer) removePhoto(event.id, viewer);
                setViewer(null);
              }}
              bg={colors.alarm}
              color={colors.paper}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const THUMB = 96;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream, padding: spacing.xl },
  hero: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  spark: { position: 'absolute' },
  heroBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  name: { fontFamily: type.h1.fontFamily, fontSize: 42, lineHeight: 46, letterSpacing: -2, color: colors.paper, marginTop: spacing.lg, textAlign: 'center' },
  sub: { ...type.body, color: '#E9E0FF', marginTop: 4, textAlign: 'center' },
  igChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, marginTop: spacing.md, paddingHorizontal: 12, minHeight: 32, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.16)' },
  igText: { ...type.h3, fontSize: 14, color: colors.paper },
  heroPills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: spacing.lg },
  body: { padding: spacing.xl },
  dark: { backgroundColor: colors.ink, borderRadius: 3, padding: spacing.xl },
  card: { backgroundColor: colors.paper, borderRadius: 3, padding: spacing.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  ruleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(244,238,227,0.16)' },
  ruleBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  wish: { backgroundColor: colors.paper, borderRadius: 14, borderBottomLeftRadius: 3, padding: spacing.lg, marginBottom: spacing.md },
  wishPrem: { backgroundColor: colors.lilac },
  wishText: { ...type.body, fontSize: 17, lineHeight: 25 },
  wishActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  premTag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
  premText: { ...type.label, color: colors.ink, fontFamily: type.button.fontFamily, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pola: { backgroundColor: colors.paper, padding: 5, paddingBottom: 14, borderRadius: 2 },
  thumb: { width: THUMB, height: THUMB, backgroundColor: colors.sand },
  noPhotos: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.lg, borderRadius: 3, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.sand },
  memThumb: { width: 110, height: 110, borderRadius: 2, backgroundColor: colors.sand },
  memBadge: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 3, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  remove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54, marginTop: spacing.xxl },
  viewer: { flex: 1, backgroundColor: 'rgba(23,21,79,0.96)', justifyContent: 'center' },
  viewerImg: { width: '100%', height: '80%' },
  viewerBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
});
