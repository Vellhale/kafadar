import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, ErrorView, Screen } from '@/components/ui';
import { ClubCover } from '@/features/clubs/components/ClubCover';
import { MAX_CLUB_MEMBERS } from '@/features/clubs/constants';
import { radius, spacing } from '@/theme';

import { findPrivateClub } from '../catalog';
import { SimulationNotice } from '../components/SimulationNotice';
import { formatPlanPrice } from '../pricing';
import { useEntitlements } from '../queries';
import type { PurchaseItem } from '../types';

type PrivateClubScreenProps = {
  clubId: string;
  onCheckout: (item: PurchaseItem) => void;
  onBack: () => void;
};

/** Örnek özel kulüp: konuklu ya da moderatörlü, ücretli katılım (Faz 2'de gerçek kulüpler) */
export function PrivateClubScreen({ clubId, onCheckout, onBack }: PrivateClubScreenProps) {
  const entitlements = useEntitlements();
  const club = findPrivateClub(clubId);

  if (!club) return <ErrorView message="Kulüp bulunamadı." secondaryAction={{ label: 'Geri dön', onPress: onBack }} />;

  const joined = Boolean(entitlements.data?.privateClubs[club.id]);

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        joined ? (
          <Button title="Katıldın · Simülasyon" disabled />
        ) : (
          <Button
            title={`Katıl · ${formatPlanPrice(club.monthlyPrice, 'monthly')}`}
            onPress={() => onCheckout({ kind: 'private_club', clubId: club.id })}
          />
        )
      }>
      <ClubCover name={club.name} height={140} style={styles.cover}>
        <View style={styles.coverChip}>
          <Chip label="Örnek özel kulüp" icon="diamond" tone="onMedia" />
        </View>
      </ClubCover>

      <View style={styles.header}>
        <AppText variant="title">{club.name}</AppText>
        <AppText tone="accent">{club.host}</AppText>
      </View>
      <AppText tone="muted">{club.description}</AppText>

      <View style={styles.chips}>
        <Chip label={club.schedule} icon="mic-outline" />
        <Chip label={`En fazla ${MAX_CLUB_MEMBERS} kişi`} icon="people-outline" />
        <Chip label="Ücretli katılım" icon="diamond-outline" />
      </View>

      <SimulationNotice text="Bu bir örnek: özel kulüpler Faz 2’de açılacak. Katılım simüle edilir; ödeme alınmaz ve gerçek bir kulübe girmezsin." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: radius.lg + 4,
  },
  coverChip: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
  },
  header: {
    gap: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
