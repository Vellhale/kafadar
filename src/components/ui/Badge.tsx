import { View } from 'react-native';

import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type BadgeProps = {
  label: string;
  tone?: 'accent' | 'muted';
};

export function Badge({ label, tone = 'accent' }: BadgeProps) {
  const styles = useStyles();
  return (
    <View style={[styles.base, tone === 'accent' ? styles.accent : styles.muted]}>
      <AppText variant="overline" tone={tone === 'accent' ? 'accent' : 'muted'}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  accent: {
    backgroundColor: colors.accentSoft,
  },
  muted: {
    backgroundColor: colors.fill,
  },
}));
