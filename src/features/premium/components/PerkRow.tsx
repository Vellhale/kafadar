import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { Perk } from '../catalog';

export function PerkRow({ perk }: { perk: Perk }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Ionicons name={perk.icon} size={18} color={colors.accentText} />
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

const useStyles = makeStyles((colors) => ({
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
}));
