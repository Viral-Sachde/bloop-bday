import { toVCards, vcardFileName } from '../lib/vcard';
import { BloopEvent } from '../types';
import { shareVCardFile } from './native';

/** Share one person, or the whole circle, as a contact card file. */
export async function shareCards(events: BloopEvent[]): Promise<'file' | 'text' | 'empty'> {
  if (!events.length) return 'empty';
  return shareVCardFile(toVCards(events), vcardFileName(events));
}
