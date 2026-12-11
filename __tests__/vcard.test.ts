import { parseVCard } from '../src/lib/importers';
import { toVCard, toVCards, vcardDate, vcardFileName } from '../src/lib/vcard';
import { BloopEvent } from '../src/types';

const base: BloopEvent = {
  id: '1', name: 'Aman Gupta', kind: 'birthday', month: 10, day: 12, year: 2001, relation: 'friend',
  phone: '+91 98765 43210', email: 'aman@example.com', instagram: 'aman.g', source: 'manual', photos: [], createdAt: 0,
};

describe('vcard export', () => {
  it('writes the fields a contacts app reads', () => {
    const v = toVCard(base);
    expect(v).toContain('BEGIN:VCARD');
    expect(v).toContain('FN:Aman Gupta');
    expect(v).toContain('N:Gupta;Aman;;;');
    expect(v).toContain('TEL;TYPE=CELL:+91 98765 43210');
    expect(v).toContain('EMAIL;TYPE=INTERNET:aman@example.com');
    expect(v).toContain('X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/aman.g');
    expect(v).toContain('BDAY:2001-10-12');
    expect(v.endsWith('END:VCARD')).toBe(true);
  });

  it('uses --MM-DD when the year is unknown', () => {
    expect(vcardDate(4, 27)).toBe('--04-27');
    expect(toVCard({ ...base, year: undefined })).toContain('BDAY:--10-12');
  });

  it('escapes commas and semicolons in names and notes', () => {
    const v = toVCard({ ...base, name: 'Riya, Kabir', notes: 'likes cake; hates surprises' });
    expect(v).toContain('FN:Riya\\, Kabir');
    expect(v).toContain('NOTE:likes cake\\; hates surprises');
  });

  it('round-trips everything through bloop\'s own importer', () => {
    const anniv: BloopEvent = { ...base, id: '2', name: 'Riya & Kabir', kind: 'anniversary', month: 1, day: 3, year: 2019, relation: 'family', email: undefined, instagram: undefined, phone: undefined };
    const job: BloopEvent = { ...base, id: '3', name: 'Zoe', kind: 'custom', title: 'new job', month: 11, day: 9, year: undefined, relation: 'work', instagram: undefined };
    const back = parseVCard(toVCards([base, anniv, job]));
    expect(back).toEqual([
      { name: 'Aman Gupta', month: 10, day: 12, year: 2001, phone: '+91 98765 43210', email: 'aman@example.com', instagram: 'aman.g', relation: 'friend' },
      { name: 'Riya & Kabir', month: 1, day: 3, year: 2019, kind: 'anniversary', relation: 'family' },
      { name: 'Zoe', month: 11, day: 9, phone: '+91 98765 43210', email: 'aman@example.com', kind: 'custom', title: 'new job', relation: 'work' },
    ]);
  });

  it('reads email and instagram from other phones\' cards', () => {
    const card = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:Neha S', 'EMAIL;TYPE=HOME:neha@example.com', 'URL:https://www.instagram.com/neha.s/', 'BDAY:--12-20', 'END:VCARD'].join('\n');
    expect(parseVCard(card)).toEqual([{ name: 'Neha S', month: 12, day: 20, email: 'neha@example.com', instagram: 'neha.s' }]);
  });

  it('names the file after the person, or the whole circle', () => {
    expect(vcardFileName([base])).toBe('aman-gupta.vcf');
    expect(vcardFileName([base, base])).toBe('bloop-circle.vcf');
  });
});
