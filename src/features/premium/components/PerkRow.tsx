import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

import type { Perk } from '../catalog';

export function PerkRow({ perk }: { perk: Perk }) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Ionicons name={perk.icon} size={18} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{perk.title}</AppText>
        <AppText variant="caption" tone="muted">
          {perk.body}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
