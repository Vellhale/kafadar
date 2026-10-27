import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type BadgeProps = {
  label: string;
  tone?: 'accent' | 'muted';
};

export function Badge({ label, tone = 'accent' }: BadgeProps) {
  return (
    <View style={[styles.base, tone === 'accent' ? styles.accent : styles.muted]}>
      <AppText variant="overline" tone={tone === 'accent' ? 'accent' : 'muted'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  accent: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(245, 181, 68, 0.35)',
  },
  muted: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
  },
});
