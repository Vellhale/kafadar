// Kafadar'ın iki paleti. Arayüz nötrdür; renk içerikten gelir (kulüp kapakları, avatarlar).
// Kartları kenarlık ve gölge değil ton farkı ayırır: koyuda zemin saf siyah ve öne gelen yüzeyler
// açılır, açıkta zemin beyaz ve yüzeyler bir kademe grileşir.

export const darkColors = {
  background: '#000000',
  surface: '#1C1C1E',
  surfaceRaised: '#2C2C2E',
  /** Gerçekten yüzen öğeler (sekme çubuğu, açılır pencere) */
  elevated: '#1C1C1E',
  /** Girdi alanı, seçilmemiş hap, ikon zemini gibi dolgu yüzeyleri */
  fill: 'rgba(120, 120, 128, 0.24)',
  fillStrong: 'rgba(120, 120, 128, 0.36)',
  /** Kart kenarında ışık çizgisi: kartı zeminden ayırır, kenarlık gibi okunmaz */
  border: 'rgba(255, 255, 255, 0.07)',
  separator: 'rgba(84, 84, 88, 0.55)',
  text: '#FFFFFF',
  textMuted: 'rgba(235, 235, 245, 0.64)',
  textSubtle: 'rgba(235, 235, 245, 0.42)',
  /** Vurgu dolgusu: ana buton, seçili hap. Üstündeki yazı `onAccent` */
  accent: '#FFCB66',
  accentPressed: '#F2B744',
  onAccent: '#3A2600',
  /** Zemin üstündeki vurgu yazısı ve simgesi (bağlantı, yazı buton). Açık temada dolgudan koyudur */
  accentText: '#FFCB66',
  accentSoft: 'rgba(255, 203, 102, 0.16)',
  danger: '#FF4245',
  dangerPressed: '#E0343A',
  onDanger: '#FFFFFF',
  dangerSoft: 'rgba(255, 66, 69, 0.16)',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.16)',
  star: '#FFCB66',
  /** Kapak ve fotoğraf üstündeki yazı: iki temada da aynı */
  scrim: 'rgba(0, 0, 0, 0.55)',
  onMedia: '#FFFFFF',
  onMediaMuted: 'rgba(255, 255, 255, 0.78)',
  /** Yüzen öğenin gölgesi */
  shadow: '#000000',
  shadowOpacity: 0.5,
};

export type Colors = typeof darkColors;

export const lightColors: Colors = {
  background: '#FFFFFF',
  surface: '#F2F2F7',
  surfaceRaised: '#E5E5EA',
  elevated: '#FFFFFF',
  fill: 'rgba(120, 120, 128, 0.14)',
  fillStrong: 'rgba(120, 120, 128, 0.22)',
  border: 'rgba(0, 0, 0, 0.05)',
  separator: 'rgba(60, 60, 67, 0.2)',
  text: '#000000',
  // Sistem tonlarından bir kademe koyu: küçük yazıda da okunur kalsın (beyazda ≥ 4.5:1)
  textMuted: 'rgba(60, 60, 67, 0.76)',
  textSubtle: 'rgba(60, 60, 67, 0.56)',
  accent: '#FFCB66',
  accentPressed: '#F7BC4A',
  onAccent: '#3A2600',
  // Parlak kehribar beyazda okunmaz; yazı ve simge için koyulaştırılmış ton
  accentText: '#9A5B00',
  accentSoft: 'rgba(255, 196, 84, 0.26)',
  danger: '#D92D33',
  dangerPressed: '#BF242A',
  onDanger: '#FFFFFF',
  dangerSoft: 'rgba(217, 45, 51, 0.12)',
  success: '#1F8A3B',
  successSoft: 'rgba(31, 138, 59, 0.14)',
  star: '#F0A000',
  scrim: 'rgba(0, 0, 0, 0.55)',
  onMedia: '#FFFFFF',
  onMediaMuted: 'rgba(255, 255, 255, 0.82)',
  shadow: '#000000',
  shadowOpacity: 0.16,
};

export type ColorScheme = 'light' | 'dark';

export const palettes: Record<ColorScheme, Colors> = { light: lightColors, dark: darkColors };
