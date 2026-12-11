import { findDate, ParsedPerson } from './importers';

/**
 * Turns the text found in a screenshot of a birthday list (Snapchat's "birthdays",
 * Facebook's birthdays page, a group chat, a notes app...) into people.
 *
 * Text recognition hands back lines with boxes. Lines that sit on the same row are
 * joined left to right ("Mili ........ Dec 14"); a row that is only a date is paired
 * with the name row just above it ("Mili" / "🎂 Dec 14").
 */

export interface OcrFrame {
  top: number;
  left: number;
  width: number;
  height: number;
}
export interface OcrLine {
  text: string;
  frame?: OcrFrame;
}
export interface OcrResult {
  blocks: Array<{ lines: OcrLine[] }>;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** App chrome that shows up in screenshots and is never a person. */
const UI_WORDS = new Set(
  [
    'birthday', 'birthdays', 'upcoming', 'upcoming birthdays', 'today', 'tomorrow', 'this week', 'next week', 'later',
    'this month', 'next month', 'recent', 'recent birthdays', 'friends', 'my friends', 'chat', 'chats', 'send', 'send chat',
    'add', 'add friends', 'search', 'stories', 'story', 'spotlight', 'map', 'snap map', 'camera', 'profile', 'settings',
    'message', 'messages', 'write on timeline', 'notifications', 'see all', 'view all', 'more', 'back', 'done', 'cancel',
    'wish', 'celebrate', 'happy birthday', 'birthday party', 'calendar', 'events', 'reply', 'new chat', 'home', 'menu',
    'quick add', 'best friends', 'all', 'contacts', 'people', 'year', 'years', 'snap', 'call', 'video', 'online',
  ].map(w => w.toLowerCase()),
);

const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu;

export function cleanText(s: string): string {
  return s
    .replace(EMOJI, ' ')
    .replace(/[•·|>›»<‹«]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** "Mili's birthday", "Birthday: Mili", "Mili turns 25", "Mili · 25 years old" → "Mili". */
export function cleanName(s: string): string {
  return cleanText(s)
    .replace(/[’']s\s+(birthday|bday|b'day)\b/i, '')
    .replace(/\b(happy\s+)?(birthday|bday|b'day)\b\s*[:\-–]?/gi, '')
    .replace(/\b(is\s+)?turn(s|ing)\s+\d{1,3}\b/gi, '')
    .replace(/\b\d{1,3}\s+years?\s+old\b/gi, '')
    .replace(/\b(today|tomorrow|on)\b\s*$/i, '')
    .replace(/^[\s,:\-–—|@.]+|[\s,:\-–—|@.]+$/g, '')
    .trim();
}

export function looksLikeName(s: string): boolean {
  const t = s.trim();
  if (t.length < 2 || t.length > 40) return false;
  if (!/\p{L}/u.test(t)) return false;
  if (UI_WORDS.has(t.toLowerCase())) return false;
  if (/^\d{1,2}:\d{2}/.test(t)) return false; // clock
  if (/https?:|www\.|\.com\b/i.test(t)) return false;
  if (t.split(/\s+/).length > 5) return false;
  if (WEEKDAYS.includes(t.toLowerCase())) return false;
  return true;
}

/** snapchat / instagram handles sit under the display name: "mili_23", "aman.g". */
export function looksLikeUsername(s: string): boolean {
  const t = s.trim();
  return /^@?[a-z0-9._]{3,30}$/.test(t) && /[0-9._]/.test(t);
}

function addDays(now: Date, n: number) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  return { month: d.getMonth() + 1, day: d.getDate() };
}

/** A date written relative to today: "today", "tomorrow", "friday", "in 3 days". */
export function findRelativeDate(line: string, now: Date): { month: number; day: number; matched: string } | null {
  const lower = line.toLowerCase();
  let m = /\btoday\b/.exec(lower);
  if (m) return { ...addDays(now, 0), matched: line.substr(m.index, m[0].length) };
  m = /\btomorrow\b/.exec(lower);
  if (m) return { ...addDays(now, 1), matched: line.substr(m.index, m[0].length) };
  m = /\bin\s+(\d{1,2})\s+days?\b/.exec(lower);
  if (m) return { ...addDays(now, +m[1]), matched: line.substr(m.index, m[0].length) };
  m = new RegExp(`\\b(${WEEKDAYS.join('|')}|${WEEKDAYS.map(w => w.slice(0, 3)).join('|')})\\b`).exec(lower);
  if (m) {
    const idx = WEEKDAYS.findIndex(w => w.startsWith(m![1].slice(0, 3)));
    const diff = (idx - now.getDay() + 7) % 7;
    return { ...addDays(now, diff), matched: line.substr(m.index, m[0].length) };
  }
  return null;
}

/** Joins lines that share a row, top to bottom, each row left to right. */
export function toRows(result: OcrResult): string[] {
  const lines = result.blocks.flatMap(b => b.lines).filter(l => l.text.trim());
  if (!lines.every(l => l.frame)) return lines.map(l => l.text);
  const sorted = [...lines].sort((a, b) => a.frame!.top - b.frame!.top);
  const rows: Array<{ center: number; height: number; items: OcrLine[] }> = [];
  for (const l of sorted) {
    const f = l.frame!;
    const center = f.top + f.height / 2;
    const row = rows.find(r => Math.abs(r.center - center) < Math.min(r.height, f.height) * 0.6);
    if (row) row.items.push(l);
    else rows.push({ center, height: f.height, items: [l] });
  }
  return rows.map(r =>
    r.items
      .sort((a, b) => a.frame!.left - b.frame!.left)
      .map(i => i.text)
      .join('  '),
  );
}

interface Found {
  month: number;
  day: number;
  year?: number;
  matched: string;
}

function dateIn(row: string, now: Date): Found | null {
  return findDate(row) ?? findRelativeDate(row, now);
}

export function parseScreenshotRows(rows: string[], now: Date = new Date()): ParsedPerson[] {
  const out: ParsedPerson[] = [];
  const used = new Set<number>();
  const clean = rows.map(cleanText);
  const dates = clean.map(r => (r ? dateIn(r, now) : null));

  /** The display name just above row i (skipping a handle under it), if nothing claimed it yet. */
  const nameAbove = (i: number): { name: string; rows: number[] } | null => {
    let handle = -1;
    for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
      if (used.has(j) || dates[j]) break;
      const cand = cleanName(clean[j]);
      if (!cand) continue;
      if (looksLikeUsername(cand)) {
        if (handle < 0) handle = j;
        continue;
      }
      if (looksLikeName(cand)) return { name: cand, rows: handle >= 0 ? [j, handle] : [j] };
    }
    return handle >= 0 ? { name: cleanName(clean[handle]).replace(/^@/, ''), rows: [handle] } : null;
  };

  clean.forEach((row, i) => {
    const date = dates[i];
    if (!date || used.has(i)) return;
    used.add(i);
    const rest = cleanName(row.replace(date.matched, ' '));
    if (looksLikeName(rest)) {
      out.push({ name: rest, month: date.month, day: date.day, year: date.year });
      return;
    }
    const above = nameAbove(i);
    if (above) {
      // "Mili" / "🎂 Dec 14": the date is the subtitle under the name.
      above.rows.forEach(r => used.add(r));
      out.push({ name: above.name, month: date.month, day: date.day, year: date.year });
      return;
    }
    // "Today" / "Mili" / "Aman" / "Tomorrow" ...: a section header over a list of names.
    for (let j = i + 1; j < clean.length && !dates[j]; j++) {
      const cand = cleanName(clean[j]);
      if (!cand || looksLikeUsername(cand) || !looksLikeName(cand)) continue;
      used.add(j);
      out.push({ name: cand, month: date.month, day: date.day, year: date.year });
    }
  });

  // Same person seen twice (two screenshots overlapping) counts once.
  const seen = new Set<string>();
  return out.filter(p => {
    const k = `${p.name.toLowerCase()}|${p.month}|${p.day}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function parseScreenshot(result: OcrResult, now: Date = new Date()): ParsedPerson[] {
  return parseScreenshotRows(toRows(result), now);
}
