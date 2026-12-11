import { cleanName, findRelativeDate, looksLikeName, parseScreenshot, parseScreenshotRows, toRows } from '../src/lib/screenshot';

// Friday 11 Dec 2026
const NOW = new Date(2026, 11, 10 + 1, 10, 0);

describe('screenshot parsing', () => {
  test('name and date on one line', () => {
    expect(parseScreenshotRows(['Mili 🎂 Dec 14', 'Aman  12 Oct', '10:03'], NOW)).toEqual([
      { name: 'Mili', month: 12, day: 14, year: undefined },
      { name: 'Aman', month: 10, day: 12, year: undefined },
    ]);
  });

  test('date as a subtitle under the name, handle skipped', () => {
    const rows = ['Birthdays', 'Mili Shah', 'mili_23', '🎂 December 14', 'Aman', 'Birthday Today'];
    expect(parseScreenshotRows(rows, NOW)).toEqual([
      { name: 'Mili Shah', month: 12, day: 14, year: undefined },
      { name: 'Aman', month: 12, day: 11, year: undefined },
    ]);
  });

  test('section headers: today / tomorrow / weekday over lists of names', () => {
    const rows = ['Upcoming Birthdays', 'Today', 'Riya 🎂', 'riya.k', 'Dev', 'Tomorrow', 'Neha', 'Sunday', 'Karan'];
    expect(parseScreenshotRows(rows, NOW)).toEqual([
      { name: 'Riya', month: 12, day: 11, year: undefined },
      { name: 'Dev', month: 12, day: 11, year: undefined },
      { name: 'Neha', month: 12, day: 12, year: undefined },
      { name: 'Karan', month: 12, day: 13, year: undefined },
    ]);
  });

  test('joins boxes that share a row before parsing', () => {
    const line = (text: string, top: number, left: number) => ({ text, frame: { top, left, width: 100, height: 40 } });
    const result = { blocks: [{ lines: [line('Dec 20', 205, 700), line('Mili', 200, 120)] }, { lines: [line('Snap Map', 20, 300)] }] };
    expect(toRows(result)).toEqual(['Snap Map', 'Mili  Dec 20']);
    expect(parseScreenshot(result, NOW)).toEqual([{ name: 'Mili', month: 12, day: 20, year: undefined }]);
  });

  test('drops duplicates from overlapping screenshots', () => {
    expect(parseScreenshotRows(['Mili Dec 14', 'Mili Dec 14'], NOW)).toHaveLength(1);
  });

  test('helpers', () => {
    expect(cleanName("Aman's birthday")).toBe('Aman');
    expect(cleanName('Riya turns 25')).toBe('Riya');
    expect(looksLikeName('See all')).toBe(false);
    expect(looksLikeName('10:03')).toBe(false);
    expect(findRelativeDate('in 3 days', NOW)).toMatchObject({ month: 12, day: 14 });
  });
});
