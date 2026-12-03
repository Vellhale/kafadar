import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, Screen } from '@/components/ui';
import { ClubCover } from '@/features/clubs/components/ClubCover';
import { useClub } from '@/features/clubs/queries';
import { radius, spacing } from '@/theme';

import { CLUB_UPGRADE } from '../catalog';
import { PerkRow } from '../components/PerkRow';
import { SimulationNotice } from '../components/SimulationNotice';
import { formatPlanPrice } from '../pricing';
import { useEntitlements } from '../queries';
import type { PurchaseItem } from '../types';

type ClubUpgradeScreenProps = {
  clubId: string;
  onCheckout: (item: PurchaseItem) => void;
};

/** Kulüp yükseltmesi: ayrıcalıklar kulübün bütün üyeleri için, kulüp başına aylık abonelik */
export function ClubUpgradeScreen({ clubId, onCheckout }: ClubUpgradeScreenProps) {
  const club = useClub(clubId);
  const entitlements = useEntitlements();
  const upgraded = Boolean(entitlements.data?.clubUpgrades[clubId]);
  const name = club.data?.name ?? 'Kulübün';

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        upgraded ? (
          <Button title="Kulübün premium · Simülasyon" disabled />
        ) : (
          <Button
            title={`Yükselt · ${formatPlanPrice(CLUB_UPGRADE.monthlyPrice, 'monthly')}`}
            onPress={() => onCheckout({ kind: 'club_upgrade', clubId })}
          />
        )
      }>
      <ClubCover name={name} height={128} style={styles.cover}>
        <View style={styles.coverText}>
          <Chip label={upgraded ? 'Premium kulüp' : 'Premium’a yükselt'} icon="diamond" tone="onMedia" />
          <AppText variant="heading" tone="ink" numberOfLines={1}>
            {name}
          </AppText>
        </View>
      </ClubCover>

      <View style={styles.header}>
        <AppText variant="title">Kulübünü premium’a yükselt</AppText>
        <AppText tone="muted">
          Kulüp başına aylık abonelik; bir üyenin yükseltmesi kulübün bütün üyeleri için geçerli olur.
        </AppText>
      </View>

      {CLUB_UPGRADE.perks.map((perk) => (
        <PerkRow key={perk.title} perk={perk} />
      ))}

      <SimulationNotice text="Gerçek ödeme alınmaz. Yükseltme yalnızca bu telefonda görünür; diğer üyelere yansıması ve 90 dakikalık oturumlar Faz 2’de." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: radius.lg + 4,
    justifyContent: 'flex-end',
  },
  coverText: {
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  header: {
    gap: spacing.sm,
  },
});
