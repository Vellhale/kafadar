import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip } from '@/components/ui';
import { ClubCover } from '@/features/clubs/components/ClubCover';
import { colors, radius, spacing } from '@/theme';

import type { PrivateClub } from '../catalog';
import { formatPlanPrice } from '../pricing';

type PrivateClubCardProps = {
  club: PrivateClub;
  /** Simüle katılım */
  joined: boolean;
  onPress: () => void;
};

/** Keşfet'teki örnek özel kulüp kartı */
export function PrivateClubCard({ club, joined, onPress }: PrivateClubCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={club.name}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <ClubCover name={club.name} height={88}>
        <View style={styles.coverChip}>
          <Chip label="Özel" icon="diamond" tone="onMedia" />
        </View>
      </ClubCover>
      <View style={styles.body}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {club.name}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {club.host}
        </AppText>
        <AppText variant="caption" tone="accent">
          {joined ? 'Katıldın · Simülasyon' : formatPlanPrice(club.monthlyPrice, 'monthly')}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 220,
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.8,
  },
  coverChip: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
  },
  body: {
    gap: 2,
    padding: spacing.md,
  },
});
