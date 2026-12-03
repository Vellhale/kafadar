import { View } from 'react-native';

import { AppText, Chip, PressableScale } from '@/components/ui';
import { ClubCover } from '@/features/clubs/components/ClubCover';
import { makeStyles, radius, spacing } from '@/theme';

import type { PrivateClub } from '../catalog';
import { formatPlanPrice } from '../pricing';

type PrivateClubCardProps = {
  club: PrivateClub;
  /** Simüle katılım */
  joined: boolean;
  onPress: () => void;
};

/** Keşfet'teki örnek özel kulüp kartı: kapak kartın tamamıdır, yazı kapağın üstünde durur */
export function PrivateClubCard({ club, joined, onPress }: PrivateClubCardProps) {
  const styles = useStyles();
  const price = joined ? 'Katıldın · Simülasyon' : formatPlanPrice(club.monthlyPrice, 'monthly');

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${club.name}, ${club.host}, ${price}`}>
      <ClubCover name={club.name} height={200} style={styles.card}>
        <View style={styles.chip}>
          <Chip label="Özel" icon="diamond" tone="onMedia" />
        </View>
        <View style={styles.body}>
          <AppText variant="heading" tone="ink" numberOfLines={2}>
            {club.name}
          </AppText>
          <AppText variant="subhead" tone="inkMuted" numberOfLines={1} style={styles.host}>
            {club.host}
          </AppText>
          <AppText variant="subhead" tone="ink" style={styles.price}>
            {price}
          </AppText>
        </View>
      </ClubCover>
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    width: 220,
    borderRadius: radius.xl - 4,
    justifyContent: 'space-between',
  },
  chip: {
    flexDirection: 'row',
    padding: spacing.md,
  },
  body: {
    gap: 2,
    padding: spacing.lg,
  },
  host: {
    fontWeight: '500',
  },
  price: {
    fontWeight: '700',
    marginTop: spacing.xs,
  },
}));
