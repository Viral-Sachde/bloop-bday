import { Platform, TextStyle } from 'react-native';

/**
 * Bloop brand v2: painted skies, warm ink cards, pop pink actions, small crisp greens.
 * Same tokens as site/bloop.css and the brand kit (bloop-bday.vercel.app/design-system).
 * Voice is lowercase; corners are near-square; no shadows on cards.
 */
export const colors = {
  // skies
  sky: '#2F43D6',
  violet: '#6E56DA',
  dusk: '#E27AA6',
  peach: '#F8CBAA',
  night: '#1E1A63',
  plum: '#5B33A3',
  // pops
  pink: '#EE4FA8',
  pinkDeep: '#C92F86',
  tang: '#F26B1D',
  go: '#22D36B',
  goHi: '#5BE88F',
  goText: '#11823F', // green text on cream, passes AA
  goSoft: '#D4F2DE',
  alarm: '#F2456E',
  alarmSoft: '#FBD3DD',
  butter: '#FFD23F',
  blue: '#2F6FE0',
  lilac: '#C9C0F2',
  coral: '#FF8A8A',
  // neutrals
  ink: '#231B1B',
  ink2: '#3A302E',
  cream: '#F4EEE3',
  paper: '#FBF8F2',
  sand: '#E6DED1',
  line: '#E2D8C8',
  muteD: '#ABA199', // secondary text on ink
  muteL: '#6B5F59', // secondary text on cream
} as const;

/** Sky gradients, top to bottom. Use with react-native-linear-gradient. */
export const skies = {
  day: { colors: ['#2B3FD4', '#4B4FDC', '#8A5FD3', '#D877B0', '#F5A9A6', '#F9D1AF'], locations: [0, 0.26, 0.5, 0.7, 0.84, 1] },
  night: { colors: ['#17154F', '#2A2280', '#5A34A6', '#A24AB4', '#C55DB3'], locations: [0, 0.34, 0.66, 0.88, 1] },
  dusk: { colors: ['#2B3FD4', '#5A55DA', '#A968C4', '#EE8AA0'], locations: [0, 0.35, 0.7, 1] },
} as const;

/** Avatar tile colour says who they are to you. */
export const relationTile: Record<string, string> = {
  friend: colors.pink,
  family: '#F9D9BF',
  partner: colors.coral,
  work: '#BFD6FF',
  other: colors.sand,
};

export const radius = { xs: 2, sm: 3, md: 6, lg: 10, sheet: 18, pill: 999 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/**
 * Geist, one file per weight in assets/fonts. Set the weight by family name, never with
 * `fontWeight`, or Android falls back to the system font.
 */
export const fonts = {
  regular: 'Geist-Regular',
  medium: 'Geist-Medium',
  semi: 'Geist-SemiBold',
  bold: 'Geist-Bold',
  black: 'Geist-Black',
} as const;

export const type = {
  display: { fontFamily: fonts.black, fontSize: 46, lineHeight: 46, letterSpacing: -2.4, color: colors.ink } as TextStyle,
  h1: { fontFamily: fonts.black, fontSize: 36, lineHeight: 38, letterSpacing: -1.6, color: colors.ink } as TextStyle,
  h2: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 28, letterSpacing: -0.8, color: colors.ink } as TextStyle,
  h3: { fontFamily: fonts.semi, fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: colors.ink } as TextStyle,
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.ink } as TextStyle,
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muteL } as TextStyle,
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 18, letterSpacing: -0.1, color: colors.muteL } as TextStyle,
  button: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 } as TextStyle,
  big: { fontFamily: fonts.black, fontSize: 64, lineHeight: 64, letterSpacing: -3.4, color: colors.cream, fontVariant: ['tabular-nums'] } as TextStyle,
  stat: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 26, letterSpacing: -0.8, color: colors.cream } as TextStyle,
};

/** Cards are flat. Only floating things (tab bar, toast) get this soft lift. */
export const shadow = Platform.select({
  ios: { shadowColor: '#120A0A', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  default: { elevation: 6 },
})!;

export const fillAbs = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

/** UI copy is lowercase. Times read "11:55 pm". */
export const lc = (s: string) => s.replace(/\b(AM|PM)\b/g, m => m.toLowerCase()).replace(/^./, c => c.toLowerCase());
