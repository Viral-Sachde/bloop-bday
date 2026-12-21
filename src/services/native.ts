import { NativeModules, Platform, Share } from 'react-native';

/** Bloop's own Android module (android/app/src/main/java/com/bloop/app/BloopNativeModule.kt). */
interface BloopNativeApi {
  isInstalled(pkg: string): Promise<boolean>;
  firstInstallTime(): Promise<number>;
  appVersion(): Promise<string>;
  shareImage(uri: string, text: string | null, target: ShareTarget, phone: string | null, fbAppId: string | null): Promise<'ok' | 'missing'>;
  consumeSharedImages(): Promise<string[]>;
  saveBase64Image(data: string): Promise<string>;
  previewSound(name: string): Promise<boolean>;
  shareVCard(text: string, fileName: string): Promise<'ok'>;
  ensureAlarmChannel(id: string, name: string, sound: string): Promise<string>;
  canFullScreen(): Promise<boolean>;
  openFullScreenSettings(): void;
  setAlarmWindow(on: boolean): void;
  leaveIfLocked(): Promise<boolean>;
  dismissKeyguard(): Promise<boolean>;
  startAlarmSound(sound: string, maxMs: number): Promise<boolean>;
  stopAlarmSound(): void;
  splashReady(): void;
}

export type ShareTarget = 'whatsapp' | 'whatsapp_status' | 'instagram_story' | 'instagram' | 'any';

const mod: BloopNativeApi | undefined = Platform.OS === 'android' ? NativeModules.BloopNative : undefined;

export const hasNative = !!mod;

export async function isInstalled(pkg: string): Promise<boolean> {
  try {
    return mod ? await mod.isInstalled(pkg) : false;
  } catch {
    return false;
  }
}

export async function firstInstallTime(): Promise<number | null> {
  try {
    return mod ? await mod.firstInstallTime() : null;
  } catch {
    return null;
  }
}

export async function shareImageTo(
  uri: string,
  target: ShareTarget,
  opts: { text?: string; phone?: string; fbAppId?: string } = {},
): Promise<'ok' | 'missing' | 'unsupported'> {
  if (!mod) return 'unsupported';
  return mod.shareImage(uri, opts.text ?? null, target, opts.phone ?? null, opts.fbAppId ?? null);
}

export async function consumeSharedImages(): Promise<string[]> {
  try {
    return mod ? await mod.consumeSharedImages() : [];
  } catch {
    return [];
  }
}

export async function saveBase64Image(data: string): Promise<string | null> {
  try {
    return mod ? await mod.saveBase64Image(data) : null;
  } catch {
    return null;
  }
}

export async function previewSound(name: string): Promise<boolean> {
  try {
    return mod ? await mod.previewSound(name) : false;
  } catch {
    return false;
  }
}

/** Shares a .vcf through the system share sheet. Without the native module, shares the card as text. */
export async function shareVCardFile(text: string, fileName: string): Promise<'file' | 'text'> {
  if (mod) {
    await mod.shareVCard(text, fileName);
    return 'file';
  }
  await Share.share({ message: text, title: fileName });
  return 'text';
}

/** Creates the alarm-stream channel natively. Returns false when there is no native module. */
export async function ensureAlarmChannel(id: string, name: string, sound: string): Promise<boolean> {
  try {
    if (!mod) return false;
    await mod.ensureAlarmChannel(id, name, sound);
    return true;
  } catch {
    return false;
  }
}

/** Android 14+: may Bloop open full screen over the lock screen? */
export async function canFullScreen(): Promise<boolean> {
  try {
    return mod ? await mod.canFullScreen() : true;
  } catch {
    return true;
  }
}

export function openFullScreenSettings(): void {
  mod?.openFullScreenSettings();
}

/** Shows Bloop over the lock screen (and keeps the screen on) while the alarm screen is up. */
export function setAlarmWindow(on: boolean): void {
  mod?.setAlarmWindow(on);
}

/** Sends Bloop to the back when the phone is locked, so stopping the alarm returns to the lock screen. */
export async function leaveIfLocked(): Promise<boolean> {
  try {
    return mod ? await mod.leaveIfLocked() : false;
  } catch {
    return false;
  }
}

/** Asks for the phone's unlock. True once it is open (or was not locked), false if cancelled. */
export async function dismissKeyguard(): Promise<boolean> {
  try {
    return mod ? await mod.dismissKeyguard() : true;
  } catch {
    return true;
  }
}

/** Bloop rings the alarm itself (alarm stream, looped, vibrating). False when it could not. */
export async function startAlarmSound(sound: string, maxMs: number): Promise<boolean> {
  try {
    return mod ? await mod.startAlarmSound(sound, maxMs) : false;
  } catch {
    return false;
  }
}

export function stopAlarmSound(): void {
  mod?.stopAlarmSound();
}

/** Releases the system splash once the JS splash (drawn to match it) is laid out. */
export function splashReady(): void {
  mod?.splashReady();
}

/** The installed version name ("1.5"), or "" if unknown. */
export async function appVersion(): Promise<string> {
  try {
    return (await mod?.appVersion()) ?? '';
  } catch {
    return '';
  }
}
