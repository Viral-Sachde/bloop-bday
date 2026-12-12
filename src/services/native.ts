import { NativeModules, Platform, Share } from 'react-native';

/** Bloop's own Android module (android/app/src/main/java/com/bloop/app/BloopNativeModule.kt). */
interface BloopNativeApi {
  isInstalled(pkg: string): Promise<boolean>;
  firstInstallTime(): Promise<number>;
  shareImage(uri: string, text: string | null, target: ShareTarget, phone: string | null, fbAppId: string | null): Promise<'ok' | 'missing'>;
  consumeSharedImages(): Promise<string[]>;
  saveBase64Image(data: string): Promise<string>;
  previewSound(name: string): Promise<boolean>;
  shareVCard(text: string, fileName: string): Promise<'ok'>;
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
