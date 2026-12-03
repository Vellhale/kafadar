import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';
import type { TextStyle } from 'react-native';

import type { Colors, ColorScheme } from './colors';

export { darkColors, lightColors, type Colors, type ColorScheme } from './colors';
export { AppThemeProvider, makeStyles, useColors, useTheme, type ThemePreference } from './AppThemeProvider';

// Renkler temaya bağlıdır ve bileşenlerde `useColors()` ya da `makeStyles` ile alınır (bkz. colors.ts).
// Aşağıdakiler iki temada da aynıdır.

// Pastel içerik renkleri. Her rengin kendi koyu yazı tonu (`ink`) vardır: kapağın ya da avatarın
// üstündeki yazı beyaz değil, zeminle aynı aileden koyu bir tondur. Böylece yazı karartma katmanı
// olmadan okunur ve renkler birbiriyle yarışmaz. İki temada da aynıdır.
export type InkPalette = {
  /** Gradyanın açık ucu (sol üst) ve koyu ucu (sağ alt) */
  from: string;
  to: string;
  /** Zeminin üstündeki başlık ve simge */
  ink: string;
  /** İkincil yazı */
  inkMuted: string;
};

const ink = (from: string, to: string, color: string, muted: string): InkPalette => ({ from, to, ink: color, inkMuted: muted });

/** Kulüp kapakları, avatarlar ve afişsiz film kartları aynı aileyi kullanır */
export const pastels: readonly InkPalette[] = [
  ink('#DDD2FF', '#B9A8FF', '#241A57', 'rgba(36, 26, 87, 0.72)'),
  ink('#FFDCC7', '#FFB79E', '#4D2012', 'rgba(77, 32, 18, 0.72)'),
  ink('#CBE6FF', '#A2CBFF', '#102B4E', 'rgba(16, 43, 78, 0.72)'),
  ink('#FFEDB5', '#FFD479', '#483106', 'rgba(72, 49, 6, 0.72)'),
  ink('#CBF3DF', '#9BE0C4', '#0F3D2C', 'rgba(15, 61, 44, 0.72)'),
  ink('#FFD4E3', '#FFA9C6', '#4E1331', 'rgba(78, 19, 49, 0.72)'),
  ink('#C4F0F3', '#93DAE2', '#0C3B41', 'rgba(12, 59, 65, 0.72)'),
];

/** Avatar halkaları: uyumlu kişilerde ve profilde */
export const ringGradient = ['#FFD98A', '#FFB79E', '#FFA9C6'] as const;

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
  sm: 10,
  md: 14,
  lg: 20,
  /** Büyük kapaklı kartlar */
  xl: 28,
  pill: 999,
} as const;

/** Yüzen sekme çubuğunun kapladığı alan: sekme ekranları içeriğin altına bu kadar boşluk bırakır */
export const tabBar = {
  height: 64,
  bottomGap: 12,
} as const;

/**
 * Başlıkların yuvarlak hatlı yazı tipi (Nunito); gövde metni telefonun kendi yazı tipinde kalır.
 * Dosyalar kök düzende yüklenir (src/app/_layout.tsx). Android'de özel yazı tipinin her ağırlığı
 * ayrı bir ailedir: bu stillerde `fontWeight` verilmez, yoksa sistem yapay kalınlık ekler.
 */
export const fonts = {
  display: 'Nunito_900Black',
  heading: 'Nunito_800ExtraBold',
} as const;

// Apple'ın metin ölçeği. Vurgu boyutla değil ağırlıkla verilir; tümü büyük harf yok.
export const typography = {
  /** Sekme ekranlarının iri başlığı */
  display: { fontSize: 34, lineHeight: 41, fontFamily: fonts.display },
  title: { fontSize: 28, lineHeight: 34, fontFamily: fonts.heading },
  /** Bölüm başlığı */
  title2: { fontSize: 22, lineHeight: 28, fontFamily: fonts.heading },
  /** Kart başlığı */
  heading: { fontSize: 20, lineHeight: 25, fontFamily: fonts.heading },
  body: { fontSize: 17, lineHeight: 23, fontWeight: '400', letterSpacing: -0.2 },
  bodyStrong: { fontSize: 17, lineHeight: 23, fontWeight: '600', letterSpacing: -0.2 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.1 },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /** Küçük grup etiketi (eskiden tümü büyük harfti) */
  overline: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: '600' },
} satisfies Record<string, TextStyle>;

/** Yay ayarları (react-native-reanimated withSpring). Açık değer verilmezse kütüphanenin ağır varsayılanı kullanılır. */
export const springs = {
  /** Geçişler: zıplamasız */
  smooth: { stiffness: 158, damping: 25, mass: 1 },
  /** Basma ve seçim tepkisi: kısa, hafif canlı */
  snappy: { stiffness: 322, damping: 30.5, mass: 1 },
  /** Yalnızca kutlama anları */
  bouncy: { stiffness: 158, damping: 17.6, mass: 1 },
} as const;

/** Gezinme kitaplığının teması: başlık, zemin ve geçiş renkleri */
export function navigationThemeFor(scheme: ColorScheme, colors: Colors): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accentText,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.separator,
      notification: colors.accent,
    },
  };
}
