import { Platform, StyleSheet } from 'react-native';

export const colors = {
  primary: '#288AB8',
  primaryPressed: '#2D9CCF',
  primaryTint: '#EAF7FC',
  primarySoft: '#D6EFFA',
  primaryMuted: '#9CCDE5',
  primaryChip: '#ADDEF5',

  text: '#262626',
  textSecondary: '#5D6772',
  placeholder: '#AAB0B6',
  border: '#E2E4E8',

  background: '#F7F8F9',
  card: '#FFFFFF',
  white: '#FFFFFF',
  dark: '#182634',
  onDark: '#AAB0B6',
  darkSelected: '#0B141D',
  darkEdge: 'rgba(255, 255, 255, 0.10)',

  success: '#27AE60',
  successTint: '#F4F8F7',
  error: '#EF1E1E',
  errorTint: '#FEF4F4',
  warningText: '#B8901F',
  warningTint: '#FCF8EB',
  indigo: '#3538C0',
  indigoTint: '#EDEDF8',
  orange: '#E04F16',
  orangeTint: '#FDF8F3',
  cyan: '#06AED4',
  cyanTint: '#E9F8FB',
  teal: '#0E9384',
  tealTint: '#E9F5F4',
  brown: '#8B5E34',
  brownTint: '#F8F1EA',
  grey: '#45505C',
  greyTint: '#F4F4F4',
  info: '#2F80ED',
  infoTint: '#F4F9FE',
  purple: '#800080',
  purpleTint: '#F9F2F9',
  secondary: '#3F88FE',
  secondaryTint: '#EEF4FF',
  pink: '#DD2590',
  pinkTint: '#FDF4F9',
  backdrop: 'rgba(5, 16, 33, 0.4)',
  black: '#000000',
  onBlackButton: 'rgba(255, 255, 255, 0.15)',
  photoCaption: 'rgba(5, 16, 33, 0.7)',
  onPrimaryMuted: 'rgba(255, 255, 255, 0.8)',
} as const;

export const MAX_FONT_SCALE = 1.5;

export const fonts = {
  body: 'Raleway',
  light: 'Raleway-Light',
  number: 'Manrope',
} as const;

export const radius = { sm: 8, md: 12, lg: 20, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, screen: 20, xl: 24, xxl: 32 } as const;
export const touch = 44;

export const type = {
  title: { fontSize: 28, fontWeight: '700' as const, color: colors.text, fontFamily: fonts.body },
  heading: { fontSize: 17, fontWeight: '600' as const, color: colors.text, fontFamily: fonts.body },
  body: { fontSize: 15, color: colors.text, fontFamily: fonts.body },
  label: { fontSize: 13, fontWeight: '500' as const, color: colors.textSecondary, fontFamily: fonts.body },
  small: { fontSize: 12, color: colors.textSecondary, fontFamily: fonts.body },
  kpi: { fontSize: 30, fontWeight: '600' as const, color: colors.text, fontFamily: fonts.number },
};

export const shadow = {
  shadowColor: '#051021',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 2 },
  ...(Platform.OS === 'android' ? { elevation: 1, borderWidth: StyleSheet.hairlineWidth, borderColor: '#E2E4E8' } : { elevation: 2 }),
} as const;

export const tabBar = { height: 68, gap: 6 } as const;
