import AsyncStorage from '@react-native-async-storage/async-storage';
import { checkIn, newInstallId } from '../src/services/checkIn';
import { CHECK_IN_EVERY_MS } from '../src/config';

let mockVersion = '1.5';
jest.mock('../src/services/native', () => ({ appVersion: jest.fn(async () => mockVersion) }));

const reply = (ok: boolean) => jest.fn(async () => ({ ok })) as unknown as jest.Mock & typeof fetch;
const sent = (f: jest.Mock, i = 0) => JSON.parse(f.mock.calls[i][1].body);

beforeEach(async () => {
  mockVersion = '1.5';
  await AsyncStorage.clear();
});

test('ids are 24 hex characters', () => {
  expect(newInstallId()).toMatch(/^[0-9a-f]{24}$/);
  expect(newInstallId(() => 0)).toBe('0'.repeat(24));
});

test('sends the install id, app version and phone details', async () => {
  const f = reply(true);
  globalThis.fetch = f;
  expect(await checkIn(1000)).toBe(true);
  const body = sent(f);
  expect(body.id).toMatch(/^[0-9a-f]{24}$/);
  expect(body.app).toBe('1.5');
  expect(Object.keys(body).sort()).toEqual(['api', 'app', 'brand', 'id', 'model', 'os']);
});

test('once a day, straight away after an update, same id throughout', async () => {
  const f = reply(true);
  globalThis.fetch = f;
  await checkIn(1000);
  await checkIn(2000);
  expect(f).toHaveBeenCalledTimes(1);
  mockVersion = '1.6';
  await checkIn(3000);
  expect(f).toHaveBeenCalledTimes(2);
  await checkIn(3000 + CHECK_IN_EVERY_MS);
  expect(f).toHaveBeenCalledTimes(3);
  expect(new Set([0, 1, 2].map(i => sent(f, i).id)).size).toBe(1);
});

test('a failed check-in retries next time; offline never throws', async () => {
  globalThis.fetch = reply(false);
  expect(await checkIn(1000)).toBe(false);
  const f = reply(true);
  globalThis.fetch = f;
  await checkIn(1500);
  expect(f).toHaveBeenCalledTimes(1);
  await AsyncStorage.clear();
  globalThis.fetch = jest.fn(async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;
  expect(await checkIn(1)).toBe(false);
});
