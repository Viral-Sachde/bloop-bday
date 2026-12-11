import { NativeModules, Platform } from 'react-native';

/** Bloop's own Android module (android/app/src/main/java/com/bloop/app/BloopNativeModule.kt). */
interface BloopNativeApi {
  isInstalled(pkg: string): Promise<boolean>;
  shareImage(uri: string, text: string | null, target: ShareTarget, phone: string | null, fbAppId: string | null): Promise<'ok' | 'missing'>;
  consumeSharedImages(): Promise<string[]>;
  saveBase64Image(data: string): Promise<string>;
  previewSound(name: string): Promise<boolean>;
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
