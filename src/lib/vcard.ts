import { BloopEvent } from '../types';

/**
 * Contact cards (vCard 3.0) for sharing people out of Bloop.
 * Any phone's contacts app can open the file. Bloop's own importer reads the
 * X-BLOOP-* lines back, so a card moved between two phones keeps the occasion,
 * relation and Instagram handle.
 */

const pad = (n: number) => String(n).padStart(2, '0');

function esc(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
}

/** "2001-10-12", or "--10-12" when the year is unknown (the vCard 4 / Google form). */
export function vcardDate(month: number, day: number, year?: number): string {
  return year ? `${year}-${pad(month)}-${pad(day)}` : `--${pad(month)}-${pad(day)}`;
}

/** Fold lines longer than 75 octets, as RFC 6350 asks. */
function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 74) parts.push((i ? ' ' : '') + line.slice(i, i + 74));
  return parts.join('\r\n');
}

export function toVCard(e: BloopEvent): string {
  const parts = e.name.trim().split(/\s+/);
  const given = parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0] ?? '';
  const family = parts.length > 1 ? parts[parts.length - 1] : '';
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(e.name.trim())}`, `N:${esc(family)};${esc(given)};;;`];
  if (e.phone) lines.push(`TEL;TYPE=CELL:${e.phone.trim()}`);
  if (e.email) lines.push(`EMAIL;TYPE=INTERNET:${e.email.trim()}`);
  if (e.instagram) {
    lines.push(`X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/${e.instagram}`);
    lines.push(`URL:https://instagram.com/${e.instagram}`);
  }
  const date = vcardDate(e.month, e.day, e.year);
  if (e.kind === 'birthday') lines.push(`BDAY:${date}`);
  else if (e.kind === 'anniversary') lines.push(`X-ANNIVERSARY:${date}`);
  lines.push(`X-BLOOP-KIND:${e.kind}`, `X-BLOOP-DATE:${date}`, `X-BLOOP-RELATION:${e.relation}`);
  if (e.kind === 'custom' && e.title) lines.push(`X-BLOOP-TITLE:${esc(e.title)}`);
  const note = [e.kind === 'custom' && e.title ? `${e.title}: ${date.replace(/^--/, '')}` : '', e.notes ?? ''].filter(Boolean).join('\n');
  if (note) lines.push(`NOTE:${esc(note)}`);
  lines.push('END:VCARD');
  return lines.map(fold).join('\r\n');
}

export function toVCards(events: BloopEvent[]): string {
  return events.map(toVCard).join('\r\n') + '\r\n';
}

/** A filesystem-safe name: "aman-gupta.vcf", "bloop-circle.vcf". */
export function vcardFileName(events: BloopEvent[]): string {
  if (events.length !== 1) return 'bloop-circle.vcf';
  const slug = events[0].name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'contact'}.vcf`;
}
