import { errorCodes, isErrorWithCode, pick, types } from '@react-native-documents/picker';
import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Image, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import { FACEBOOK_APP_ID } from '../config';
import { eventNoun, possessive } from '../lib/reminders';
import { maybeShowInterstitial } from '../services/ads';
import { shareImageTo, ShareTarget } from '../services/native';
import { copyText, sendSms, sendViaWhatsApp } from '../services/share';
import { colors, radius, spacing, type } from '../theme';
import { BloopEvent } from '../types';
import { Art } from './Art';
import { BottomSheet } from './BottomSheet';
import { Icon, IconName } from './Icon';
import { Sky } from './Sky';
import { showToast } from './Toast';
import { Tap } from './ui';
import { Wordmark } from './Logo';

const CARD_W = Math.min(Dimensions.get('window').width - spacing.xl * 2, 420);
const CARD_H = Math.round(CARD_W * 1.25); // 4:5, sits well in a chat, a status and a story

type Channel = {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  tint: string;
};

/**
 * Turns a wish into a card (their photo + the words) and sends it where people
 * actually wish: whatsapp chat or status, instagram story or dm, sms, anywhere else.
 */
export function SendSheet({
  visible,
  onClose,
  event,
  wish,
}: {
  visible: boolean;
  onClose: () => void;
  event: BloopEvent;
  wish: string;
}) {
  const card = useRef<React.ComponentRef<typeof View>>(null);
  const [photo, setPhoto] = useState<string | null>(event.photos[0] ?? null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) setPhoto(event.photos[0] ?? picked[0] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const photos = Array.from(new Set([...event.photos, ...picked]));

  const pickPhoto = async () => {
    try {
      const [file] = await pick({ type: [types.images] });
      setPicked(p => [file.uri, ...p]);
      setPhoto(file.uri);
    } catch (e) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) showToast('could not open that photo');
    }
  };

  const snapshot = async (): Promise<string | null> => {
    try {
      return await captureRef(card as never, { format: 'jpg', quality: 0.92, result: 'tmpfile', width: 1080 });
    } catch {
      return null;
    }
  };

  /** Image share with graceful fallbacks: missing app -> system share sheet -> text only. */
  const sendCard = async (target: ShareTarget, opts: { text?: string; phone?: string } = {}) => {
    const uri = await snapshot();
    if (!uri) {
      showToast('could not make the card, sending the words instead');
      await Share.share({ message: wish });
      return;
    }
    const res = await shareImageTo(uri, target, { ...opts, fbAppId: FACEBOOK_APP_ID || undefined }).catch(() => 'unsupported' as const);
    if (res === 'missing') {
      showToast(target.startsWith('whatsapp') ? 'whatsapp is not installed' : 'instagram is not installed');
      await shareImageTo(uri, 'any', { text: wish }).catch(() => Share.share({ message: wish }));
    } else if (res === 'unsupported') {
      await Share.share(Platform.OS === 'ios' ? { url: uri, message: wish } : { message: wish });
    }
  };

  const run = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      switch (id) {
        case 'wa-chat':
          if (photo) await sendCard('whatsapp', { text: wish, phone: event.phone });
          else {
            const via = await sendViaWhatsApp(wish, event.phone);
            if (via === 'share') showToast('whatsapp not found, opened share');
          }
          break;
        case 'wa-status':
          copyText(wish);
          await sendCard('whatsapp_status', { text: wish });
          showToast('pick "my status" at the top. the wish is copied too');
          break;
        case 'ig-story':
          copyText(wish);
          await sendCard('instagram_story');
          showToast('wish copied. tag them and paste it as a caption');
          break;
        case 'ig-dm':
          copyText(wish);
          if (event.instagram) {
            await Linking.openURL(`https://ig.me/m/${event.instagram}`).catch(() => Linking.openURL(`https://instagram.com/${event.instagram}`));
            showToast('wish copied. paste it in the chat');
          } else {
            await sendCard('instagram');
            showToast('wish copied. pick "chats" and paste it');
          }
          break;
        case 'sms':
          await sendSms(wish, event.phone!).catch(() => showToast('could not open messages'));
          break;
        case 'more':
          await sendCard('any', { text: wish });
          break;
      }
      maybeShowInterstitial();
    } catch {
      showToast('could not open that app');
    } finally {
      setBusy(false);
    }
  };

  const channels: Channel[] = [
    { id: 'wa-chat', label: 'whatsapp chat', hint: event.phone ? 'straight to their chat' : 'pick their chat', icon: 'message', tint: colors.go },
    { id: 'wa-status', label: 'whatsapp status', hint: 'card on your status', icon: 'status', tint: colors.goSoft },
    { id: 'ig-story', label: 'insta story', hint: 'card on your story', icon: 'instagram', tint: colors.pink },
    { id: 'ig-dm', label: 'insta dm', hint: event.instagram ? `@${event.instagram}` : 'card in their chat', icon: 'send', tint: colors.lilac },
    ...(event.phone ? [{ id: 'sms', label: 'sms', hint: 'just the words', icon: 'message' as IconName, tint: colors.butter }] : []),
    { id: 'more', label: 'more', hint: 'any other app', icon: 'share', tint: colors.sand },
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose} title="send the wish" testID="send-sheet">
      {/* The card that gets sent. Captured as an image. */}
      <View style={styles.cardWrap}>
        <View ref={card} collapsable={false} style={styles.card} testID="wish-card">
          {photo ? (
            <>
              <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <LinearGradient colors={['rgba(23,21,79,0)', 'rgba(23,21,79,0.25)', 'rgba(23,21,79,0.88)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
            </>
          ) : (
            <Sky kind="night" style={StyleSheet.absoluteFill}>
              <View style={styles.cardArt}>
                <Art name="mikan-hat" width={CARD_W * 0.42} />
              </View>
            </Sky>
          )}
          <View style={styles.cardBody}>
            <Text style={styles.cardKicker}>{`${possessive(event.name)} ${eventNoun(event)}`.toLowerCase()}</Text>
            <Text style={styles.cardWish} numberOfLines={7} adjustsFontSizeToFit minimumFontScale={0.6}>
              {wish}
            </Text>
            <View style={styles.cardMark}>
              <Wordmark height={16} tone="cream" />
            </View>
          </View>
        </View>
      </View>

      <Text style={[type.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>photo</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Pressable onPress={() => setPhoto(null)} style={[styles.thumb, styles.thumbPlain, !photo && styles.thumbOn]} accessibilityLabel="No photo" testID="send-nophoto">
          <Art name="mikan" width={34} />
        </Pressable>
        {photos.map(uri => (
          <Pressable key={uri} onPress={() => setPhoto(uri)} style={[styles.thumb, photo === uri && styles.thumbOn]} accessibilityLabel="Use this photo">
            <Image source={{ uri }} style={styles.thumbImg} />
          </Pressable>
        ))}
        <Pressable onPress={pickPhoto} style={[styles.thumb, styles.thumbPlain]} accessibilityLabel="Pick a photo" testID="send-pick">
          <Icon name="plus" size={22} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
      </ScrollView>

      <Text style={[type.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>send to</Text>
      <View style={styles.grid}>
        {channels.map(c => (
          <Tap key={c.id} onPress={() => run(c.id)} disabled={busy} style={styles.channel} accessibilityLabel={c.label} testID={`send-${c.id}`}>
            <View style={[styles.channelIcon, { backgroundColor: c.tint }]}>
              <Icon name={c.icon} size={18} color={c.tint === colors.pink ? colors.paper : colors.ink} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.channelLabel} numberOfLines={1}>
                {c.label}
              </Text>
              <Text style={styles.channelHint} numberOfLines={1}>
                {c.hint}
              </Text>
            </View>
          </Tap>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  cardWrap: { alignItems: 'center' },
  card: { width: CARD_W, height: CARD_H, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.night, justifyContent: 'flex-end' },
  cardArt: { position: 'absolute', top: CARD_H * 0.1, left: 0, right: 0, alignItems: 'center' },
  cardBody: { padding: spacing.xl },
  cardKicker: { ...type.label, color: '#E9E0FF' },
  cardWish: { fontFamily: type.h2.fontFamily, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: colors.paper, marginTop: 6 },
  cardMark: { marginTop: spacing.lg, opacity: 0.9 },
  thumb: { width: 60, height: 60, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 3, borderColor: 'transparent' },
  thumbPlain: { backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  thumbOn: { borderColor: colors.ink },
  thumbImg: { width: '100%', height: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  channel: { flexBasis: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.cream, borderRadius: radius.sm, padding: 10, minHeight: 58 },
  channelIcon: { width: 36, height: 36, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  channelLabel: { ...type.h3, fontSize: 15, lineHeight: 19 },
  channelHint: { ...type.small, fontSize: 12, lineHeight: 16 },
});
