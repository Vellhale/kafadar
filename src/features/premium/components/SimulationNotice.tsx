import { View } from 'react-native';

import { AppText, Badge } from '@/components/ui';
import { makeStyles, radius, spacing } from '@/theme';

/** Faz 1 simülasyonunu açıkça işaretleyen vurgu tonunda dolgulu not (yaş doğrulamadakiyle aynı görünüm) */
export function SimulationNotice({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <Badge label="Simülasyon · Faz 1" />
      <AppText variant="caption" tone="muted">
        {text}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
}));
