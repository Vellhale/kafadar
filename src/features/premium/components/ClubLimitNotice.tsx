import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { MEMBERSHIPS } from '../catalog';
import { useClubAllowance } from '../queries';

type ClubLimitNoticeProps = {
  onWatchAd: () => void;
  onSeePlans: () => void;
};

/** Kulüp sınırına gelince: reklamla bir hak daha ya da Plus / VIP */
export function ClubLimitNotice({ onWatchAd, onSeePlans }: ClubLimitNoticeProps) {
  const colors = useColors();
  const styles = useStyles();
  const { limit, canEarnWithAd } = useClubAllowance();
  const plans = `Plus ile ${MEMBERSHIPS.plus.clubLimit}, VIP ile sınırsız kulübe üye olabilirsin`;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name="lock-closed" size={18} color={colors.accentText} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyStrong">
            Kulüp sınırına ulaştın ({limit}/{limit})
          </AppText>
          <AppText variant="caption" tone="muted">
            {canEarnWithAd
              ? `Kısa bir reklam izleyip bir kulüp hakkı daha kazanabilirsin. ${plans}.`
              : `${plans}; ya da bir kulüpten ayrıl.`}
          </AppText>
        </View>
      </View>
      <View style={styles.actions}>
        {canEarnWithAd ? <Button title="Reklam izle · +1 kulüp" size="sm" onPress={onWatchAd} /> : null}
        <Button title="Plus ve VIP" variant="secondary" size="sm" onPress={onSeePlans} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  header: {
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
