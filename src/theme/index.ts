import { DarkTheme, type Theme } from 'expo-router';
import type { TextStyle } from 'react-native';

// Kafadar tek (koyu) temayla çalışır: sinema salonu hissi, posterler öne çıkar.
export const colors = {
  background: '#0E0D12',
  surface: '#17161D',
  surfaceRaised: '#211F29',
  border: '#2E2B38',
  text: '#F4F1EA',
  textMuted: '#A9A4B5',
  textSubtle: '#6F6A7C',
  accent: '#F5B544',
  accentPressed: '#D99A2B',
  onAccent: '#1A1305',
  accentSoft: 'rgba(245, 181, 68, 0.12)',
  danger: '#F26D6D',
  dangerPressed: '#D95757',
  onDanger: '#2A0B0B',
  success: '#4ED29A',
  star: '#F5B544',
} as const;

/** Posteri ya da fotoğrafı olmayan başlık/üye kartları için arka planlar */
export const placeholderPalette = ['#3A2E5C', '#5C2E3E', '#2E4A5C', '#5C4A2E', '#2E5C46', '#4A2E5C', '#5C3A2E'] as const;

/** Kulüp kapakları: koyu, sinematik gradyanlar (açık → koyu) */
export const coverGradients = [
  ['#6D3BB3', '#1B1033'],
  ['#B4441A', '#2A0F06'],
  ['#0E8AA8', '#082F3A'],
  ['#C27A12', '#2B1604'],
  ['#4D7C16', '#141F06'],
  ['#B3164A', '#2A0510'],
  ['#2C5BE0', '#0B1640'],
] as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.5 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
    notification: colors.accent,
  },
};
