import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchRemoteAds, refreshAdGate, remoteAdsOn, resetRemoteAds } from '../src/services/adGate';
import { REMOTE_EVERY_MS } from '../src/config';

jest.mock('../src/services/native', () => ({ firstInstallTime: jest.fn(async () => 1) }));

const DAY = 24 * 3600 * 1000;
const answer = (body: unknown, ok = true) =>
  jest.fn(async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

beforeEach(async () => {
  resetRemoteAds();
  await AsyncStorage.clear();
});

test('reads the switch and ignores anything that is not a boolean', async () => {
  globalThis.fetch = answer({ ads: false });
  expect(await fetchRemoteAds()).toBe(false);
  globalThis.fetch = answer({ ads: 'no' });
  expect(await fetchRemoteAds()).toBeNull();
  globalThis.fetch = answer({ ads: true }, false);
  expect(await fetchRemoteAds()).toBeNull();
  globalThis.fetch = jest.fn(async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;
  expect(await fetchRemoteAds()).toBeNull();
});

test('paused from the web: no ads even after the free week', async () => {
  globalThis.fetch = answer({ ads: false });
  expect(await refreshAdGate(30 * DAY)).toBe(false);
  globalThis.fetch = answer({ ads: true });
  resetRemoteAds();
  expect(await refreshAdGate(30 * DAY)).toBe(true);
});

test('offline keeps the last answer; never answered means on', async () => {
  globalThis.fetch = answer({}, false);
  expect(await remoteAdsOn(1)).toBe(true);
  resetRemoteAds();
  globalThis.fetch = answer({ ads: false });
  expect(await remoteAdsOn(2)).toBe(false);
  resetRemoteAds();
  globalThis.fetch = answer({}, false);
  expect(await remoteAdsOn(3)).toBe(false);
});

test('asks at most every few minutes, and not at all in the free week', async () => {
  const f = answer({ ads: true });
  globalThis.fetch = f;
  await remoteAdsOn(1000);
  await remoteAdsOn(2000);
  expect(f).toHaveBeenCalledTimes(1);
  await remoteAdsOn(1000 + REMOTE_EVERY_MS);
  expect(f).toHaveBeenCalledTimes(2);

  resetRemoteAds();
  const g = answer({ ads: true });
  globalThis.fetch = g;
  expect(await refreshAdGate(1 * DAY)).toBe(false);
  expect(g).not.toHaveBeenCalled();
});
