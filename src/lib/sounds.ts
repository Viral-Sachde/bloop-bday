import { SoundId } from '../types';

export const SOUNDS: Array<{ id: SoundId; label: string }> = [
  { id: 'default', label: 'phone default' },
  { id: 'bloop_chime', label: 'chime' },
  { id: 'bloop_pop', label: 'pop' },
  { id: 'bloop_twinkle', label: 'twinkle' },
  { id: 'bloop_party', label: 'party' },
  { id: 'bloop_ring', label: 'ring ring' },
];

export const BASE_CHANNEL = 'bloop-birthdays';

/**
 * Android fixes a channel's sound when it is created, so each sound gets its own
 * channel. The phone-default one keeps the original id so existing installs carry on.
 */
export function channelFor(sound: SoundId | undefined): string {
  return !sound || sound === 'default' ? BASE_CHANNEL : `${BASE_CHANNEL}-${sound.replace('bloop_', '')}`;
}

export function soundLabel(sound: SoundId | undefined): string {
  return SOUNDS.find(s => s.id === sound)?.label ?? 'phone default';
}
