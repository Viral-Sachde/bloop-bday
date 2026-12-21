import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { CHECK_IN_EVERY_MS, CHECK_IN_URL } from '../config';
import { appVersion } from './native';

const ID_KEY = 'bloop:installId';
const LAST_KEY = 'bloop:checkIn';

/** 24 random hex characters, made on the phone. Not tied to the person, the phone or any account. */
export function newInstallId(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 24; i++) s += Math.floor(rand() * 16).toString(16);
  return s;
}

export type CheckIn = { id: string; app: string; os: string; api: number; brand: string; model: string };

/** What a check-in says: the install's random id, Bloop's version and the phone's make and Android version. */
export async function describe(id: string): Promise<CheckIn> {
  const c = (Platform.constants ?? {}) as { Release?: string; Brand?: string; Manufacturer?: string; Model?: string };
  return {
    id,
    app: await appVersion(),
    os: String(c.Release ?? ''),
    api: typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version) || 0,
    brand: String(c.Brand || c.Manufacturer || ''),
    model: String(c.Model ?? ''),
  };
}

/**
 * Tells the site "this install is here, on this version" so it can count unique installs and
 * see which versions and phones are in use. At most once a day, and straight away after an
 * update. The same id is kept for the life of the install, so nothing is ever counted twice.
 * Sends nothing about the person or their birthdays. Never throws and never delays the app.
 */
export async function checkIn(now = Date.now(), url = CHECK_IN_URL, timeoutMs = 5000): Promise<boolean> {
  try {
    let id = await AsyncStorage.getItem(ID_KEY);
    if (!id) {
      id = newInstallId();
      await AsyncStorage.setItem(ID_KEY, id);
    }
    const body = await describe(id);
    const [at, version] = (await AsyncStorage.getItem(LAST_KEY))?.split('|') ?? [];
    if (version === body.app && now - Number(at) < CHECK_IN_EVERY_MS) return true;

    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) return false;
    } finally {
      clearTimeout(t);
    }
    await AsyncStorage.setItem(LAST_KEY, `${now}|${body.app}`);
    return true;
  } catch {
    return false;
  }
}
