import { BloopEvent, Relation } from '../types';
import { turningAge } from './dates';

/**
 * The 12:00 am alarm screen comes in seven looks. Which ones a person can get depends on the
 * occasion and who they are to you; one of those is picked at random each time it rings.
 * Meaning stays fixed (see Art.tsx): the candle means a birthday, the pair an anniversary,
 * the star a day you named, the gang and mikan celebration.
 */
export type AlarmLookId = 'candle' | 'gang' | 'mikan' | 'pair' | 'flower' | 'star' | 'desk';

export const ALARM_LOOKS: AlarmLookId[] = ['candle', 'gang', 'mikan', 'pair', 'flower', 'star', 'desk'];

const BIRTHDAY_LOOKS: Record<Relation, AlarmLookId[]> = {
  friend: ['candle', 'gang', 'mikan'],
  family: ['candle', 'flower', 'gang'],
  partner: ['candle', 'pair', 'mikan'],
  work: ['candle', 'desk'],
  other: ['candle', 'gang', 'mikan'],
};

/** The looks this person can get. Never empty. */
export function looksFor(event: Pick<BloopEvent, 'kind' | 'relation'>): AlarmLookId[] {
  if (event.kind === 'anniversary') return event.relation === 'work' ? ['pair', 'desk'] : ['pair', 'gang'];
  if (event.kind === 'custom') return event.relation === 'work' ? ['star', 'desk'] : ['star', 'gang'];
  return BIRTHDAY_LOOKS[event.relation] ?? BIRTHDAY_LOOKS.other;
}

export function pickLook(event: Pick<BloopEvent, 'kind' | 'relation'>, rand: () => number = Math.random): AlarmLookId {
  const options = looksFor(event);
  return options[Math.min(options.length - 1, Math.floor(rand() * options.length))];
}

export interface AlarmCopy {
  /** Small line above the headline. */
  kicker: string;
  headline: string;
  sub: string;
}

const first = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Lowercase, like the rest of Bloop. Names keep their capitals. */
export function alarmCopy(look: AlarmLookId, event: BloopEvent, occurrence: Date): AlarmCopy {
  const n = first(event.name);
  const age = event.kind === 'birthday' ? turningAge(event.year, occurrence) : undefined;
  const day =
    event.kind === 'anniversary' ? 'anniversary' : event.kind === 'custom' ? (event.title?.trim().toLowerCase() || 'big day') : 'birthday';
  const years = event.kind === 'anniversary' && event.year ? occurrence.getFullYear() - event.year : undefined;

  switch (look) {
    case 'candle':
      return {
        kicker: '12:00 am · it just turned',
        headline: `it's ${n}'s ${day}`,
        sub: age ? `${n} turns ${age}. be the first text they see.` : 'be the first text they see.',
      };
    case 'gang':
      return {
        kicker: 'the balloons are up',
        headline: age ? `${n} turns ${age}!` : `${n}'s ${day} just started`,
        sub: 'everyone else is asleep. your wish lands first.',
      };
    case 'mikan':
      return {
        kicker: 'mikan already has the hat on',
        headline: `party's at ${n}'s`,
        sub: `it's ${day} o'clock. send it before the group chat wakes up.`,
      };
    case 'pair':
      return event.kind === 'anniversary'
        ? {
            kicker: years && years > 0 ? `${years} ${years === 1 ? 'year' : 'years'} today` : 'today is the day',
            headline: `happy anniversary, ${n}`,
            sub: 'say it at midnight, before anyone else does.',
          }
        : {
            kicker: 'your favourite person',
            headline: `${n}'s birthday, right now`,
            sub: age ? `${age} today. beat everyone to it, especially them.` : 'beat everyone to it, especially them.',
          };
    case 'flower':
      return {
        kicker: 'family first',
        headline: `${n}'s ${day} is here`,
        sub: 'the family group will be up early. be there before it.',
      };
    case 'star':
      return {
        kicker: 'the day you named',
        headline: `${n}'s ${day}`,
        sub: "you asked bloop not to let you miss this one. here it is.",
      };
    case 'desk':
      return {
        kicker: 'before the team wakes up',
        headline: `${n}'s ${day}`,
        sub: 'a quick, kind note now beats a reply-all at 10.',
      };
  }
}
