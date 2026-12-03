import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors, type Colors } from '@/theme';

import { AppText } from './AppText';
import { useInk, type Ink } from './InkContext';

/**
 * 'onMedia': renkli zeminin (kulüp kapağı) üstünde yarı saydam açık hap ·
 * 'onMediaStrong': aynı zeminde en önemli bilgi için opak açık hap (ör. uyum oranı)
 */
type Tone = 'neutral' | 'accent' | 'solid' | 'success' | 'onMedia' | 'onMediaStrong';

type ChipProps = {
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  tone?: Tone;
};

// Zemin dışında kullanılırsa okunur kalsın diye koyu bir yedek ton
const FALLBACK_INK = '#1C1C1E';

// Kenarlık yok: ton, dolgunun kendisinden okunur
const tones = (colors: Colors, ink: Ink | null): Record<Tone, { background: string; text: string }> => ({
  neutral: { background: colors.fill, text: colors.textMuted },
  accent: { background: colors.accentSoft, text: colors.accentText },
  solid: { background: colors.accent, text: colors.onAccent },
  success: { background: colors.successSoft, text: colors.success },
  onMedia: { background: 'rgba(255, 255, 255, 0.46)', text: ink?.ink ?? FALLBACK_INK },
  onMediaStrong: { background: 'rgba(255, 255, 255, 0.92)', text: ink?.ink ?? FALLBACK_INK },
});

export function Chip({ label, icon, tone = 'neutral' }: ChipProps) {
  const palette = tones(useColors(), useInk())[tone];
  return (
    <View style={[styles.base, { backgroundColor: palette.background }]}>
      {icon ? <Ionicons name={icon} size={13} color={palette.text} /> : null}
      <AppText variant="caption" style={[styles.label, { color: palette.text }]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // Hizalamayı üst bileşen belirler (satırda ortalanır, ortalı başlıkta ortada durur)
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  label: {
    fontWeight: '700',
  },
});
