import { StyleSheet, View } from 'react-native';

import { AppText, Badge } from '@/components/ui';
import { radius, spacing } from '@/theme';

/** Faz 1 simülasyonunu açıkça işaretleyen kesikli çerçeveli not (yaş doğrulamadakiyle aynı görünüm) */
export function SimulationNotice({ text }: { text: string }) {
  return (
    <View style={styles.card}>
      <Badge label="Simülasyon · Faz 1" />
      <AppText variant="caption" tone="muted">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(245, 181, 68, 0.4)',
  },
});
