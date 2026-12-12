import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { AD_FREE_DAYS, ADS_ENABLED } from '../config';
import { firstInstallTime } from './native';

/** Ads stay off for the first AD_FREE_DAYS after install, then switch on by themselves. */

const FIRST_RUN_KEY = 'bloop:firstRun';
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

export async function refreshAdGate(now = Date.now()): Promise<boolean> {
  let live = false;
  try {
    live = ADS_ENABLED && adFreeOver(await installedAt(now), now);
  } catch {
    // Storage failed: stay ad-free until the next check.
  }
  useAdsStore.setState({ live });
  return live;
}
