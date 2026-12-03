import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { useEntitlements } from '../queries';

type ClubUpgradeCardProps = {
  clubId: string;
  onPress: () => void;
};

/** Kulüp sayfasında üyelere: kulübü premium'a yükselt ya da (simüle) yükseltmeyi gör */
export function ClubUpgradeCard({ clubId, onPress }: ClubUpgradeCardProps) {
  const colors = useColors();
  const styles = useStyles();
  const entitlements = useEntitlements();
  const upgraded = Boolean(entitlements.data?.clubUpgrades[clubId]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={upgraded ? 'Premium kulüp' : 'Kulübü premium’a yükselt'}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <Ionicons name="diamond" size={20} color={colors.onAccent} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{upgraded ? 'Premium kulüp' : 'Kulübü premium’a yükselt'}</AppText>
        <AppText variant="caption" tone="muted">
          {upgraded
            ? 'Simülasyon · ayrıcalıklar Faz 2’de açılacak'
            : '90 dakikalık oturumlar ve Keşfet’te öne çıkma'}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  text: {
    flex: 1,
    gap: 2,
  },
}));
