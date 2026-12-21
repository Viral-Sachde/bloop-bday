export type EventKind = 'birthday' | 'anniversary' | 'custom';
export type Relation = 'friend' | 'family' | 'partner' | 'work' | 'other';
export type Tone = 'sweet' | 'funny' | 'short' | 'hype' | 'formal';
export type Source = 'manual' | 'contacts' | 'file' | 'paste' | 'screenshot';
/** Reminder sound. 'default' is the phone's own notification sound; the rest live in res/raw. */
export type SoundId = 'default' | 'bloop_chime' | 'bloop_pop' | 'bloop_twinkle' | 'bloop_party' | 'bloop_ring';

/** Reminder: fire `daysBefore` days before the event, at hour:minute (24h, local time). */
export interface ReminderRule {
  id: string;
  daysBefore: number;
  hour: number;
  minute: number;
}

export interface BloopEvent {
  id: string;
  name: string;
  kind: EventKind;
  /** Only for kind === 'custom', e.g. "Graduation". */
  title?: string;
  month: number; // 1-12
  day: number; // 1-31
  year?: number; // birth / start year, optional
  relation: Relation;
  phone?: string;
  email?: string;
  /** Instagram username without the @, for DMs and their profile. */
  instagram?: string;
  notes?: string;
  source: Source;
  contactId?: string;
  /** Gallery URIs the user pinned to this person. */
  photos: string[];
  /** Per-person override. undefined = use the global defaults. */
  reminders?: ReminderRule[];
  createdAt: number;
}

export interface Settings {
  onboarded: boolean;
  notificationsEnabled: boolean;
  defaultRules: ReminderRule[];
  defaultTone: Tone;
  /** epoch ms until which the premium wish pack (rewarded-video unlock) stays open */
  premiumWishesUntil: number;
  /** What a reminder sounds like. */
  sound: SoundId;
  /** On-the-day reminders (12:00 am by default) ring full screen like an alarm until stopped. */
  alarmMode: boolean;
}
