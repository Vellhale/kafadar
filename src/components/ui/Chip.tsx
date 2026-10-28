import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Tone = 'neutral' | 'accent' | 'solid' | 'success' | 'onMedia';

type ChipProps = {
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  tone?: Tone;
};

const TONES: Record<Tone, { background: string; border: string; text: string }> = {
  neutral: { background: colors.surfaceRaised, border: colors.border, text: colors.textMuted },
  accent: { background: colors.accentSoft, border: 'rgba(245, 181, 68, 0.35)', text: colors.accent },
  solid: { background: colors.accent, border: colors.accent, text: colors.onAccent },
  success: { background: 'rgba(78, 210, 154, 0.12)', border: 'rgba(78, 210, 154, 0.35)', text: colors.success },
  // Kapak görselinin üstünde okunur kalsın diye yarı saydam koyu zemin
  onMedia: { background: 'rgba(14, 13, 18, 0.7)', border: 'rgba(255, 255, 255, 0.14)', text: colors.text },
};

export function Chip({ label, icon, tone = 'neutral' }: ChipProps) {
  const palette = TONES[tone];
  return (
    <View style={[styles.base, { backgroundColor: palette.background, borderColor: palette.border }]}>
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
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: {
    fontWeight: '600',
  },
});
