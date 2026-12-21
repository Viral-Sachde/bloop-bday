import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { AD_FREE_DAYS, ADS_ENABLED, REMOTE_CONFIG_URL, REMOTE_EVERY_MS } from '../config';
import { firstInstallTime } from './native';

/**
 * Ads stay off for the first AD_FREE_DAYS after install, then switch on by themselves, unless
 * they are paused for everyone from the web (see REMOTE_CONFIG_URL).
 */

const FIRST_RUN_KEY = 'bloop:firstRun';
const REMOTE_KEY = 'bloop:remoteAds';
const DAY = 24 * 3600 * 1000;

export const useAdsStore = create<{ live: boolean }>(() => ({ live: false }));

export const adsLive = () => ADS_ENABLED && useAdsStore.getState().live;

export function useAdsLive(): boolean {
  const live = useAdsStore(s => s.live);
  return ADS_ENABLED && live;
}

export const adFreeOver = (installedAt: number, now: number) => now - installedAt >= AD_FREE_DAYS * DAY;

async function installedAt(now: number): Promise<number> {
  const fromAndroid = await firstInstallTime();
  if (fromAndroid) return fromAndroid;
  // No native answer: remember the first launch instead.
  const saved = Number(await AsyncStorage.getItem(FIRST_RUN_KEY));
  if (saved) return saved;
  await AsyncStorage.setItem(FIRST_RUN_KEY, String(now));
  return now;
}

let lastAsked = 0;

/** Reads `{ ads: boolean }` from the site. Anything else (timeout, bad JSON) is "no answer". */
export async function fetchRemoteAds(url = REMOTE_CONFIG_URL, timeoutMs = 4000): Promise<boolean | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const body = await res.json();
    return typeof body?.ads === 'boolean' ? body.ads : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** The switch from the web: the newest answer, else the last one saved, else on. */
export async function remoteAdsOn(now = Date.now()): Promise<boolean> {
  const saved = await AsyncStorage.getItem(REMOTE_KEY);
  if (now - lastAsked < REMOTE_EVERY_MS && saved !== null) return saved !== '0';
  lastAsked = now;
  const fresh = await fetchRemoteAds();
  if (fresh === null) return saved !== '0';
  await AsyncStorage.setItem(REMOTE_KEY, fresh ? '1' : '0');
  return fresh;
}

/** For tests. */
export const resetRemoteAds = () => {
  lastAsked = 0;
};

export async function refreshAdGate(now = Date.now()): Promise<boolean> {
  let live = false;
  try {
    live = ADS_ENABLED && adFreeOver(await installedAt(now), now) && (await remoteAdsOn(now));
  } catch {
    // Storage failed: stay ad-free until the next check.
  }
  useAdsStore.setState({ live });
  return live;
}
