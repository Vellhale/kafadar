import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, Screen } from '@/components/ui';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { useClubAllowance } from '@/features/premium/queries';
import { compatibilityLabel } from '@/features/taste/compatibility';
import { toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';

import { ClubListItem } from '../components/ClubListItem';
import { MAX_CLUB_MEMBERS } from '../constants';
import { clubStatusLabel } from '../format';
import { useMyClubs } from '../queries';

type MyClubsScreenProps = {
  onOpenClub: (clubId: string) => void;
  onDiscover: () => void;
  onCreateClub: () => void;
  onWatchAd: () => void;
  onSeePlans: () => void;
};

export function MyClubsScreen({ onOpenClub, onDiscover, onCreateClub, onWatchAd, onSeePlans }: MyClubsScreenProps) {
  const clubs = useMyClubs();
  const allowance = useClubAllowance();
  const count = clubs.data?.length ?? 0;

  return (
    <Screen scroll edges={['top']} refreshing={clubs.isRefetching} onRefresh={() => void clubs.refetch()}>
      <View style={styles.header}>
        <AppText variant="title">Kulüplerim</AppText>
        <AppText variant="caption" tone="muted">
          {count}/{allowance.limit} kulüp
        </AppText>
      </View>

      {clubs.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loader} />
      ) : clubs.isError ? (
        <View style={styles.empty}>
          <AppText tone="danger" align="center">
            {toUserMessage(clubs.error)}
          </AppText>
          <Button title="Tekrar dene" variant="secondary" onPress={() => void clubs.refetch()} />
        </View>
      ) : count === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="people-outline" size={30} color={colors.accent} />
          </View>
          <AppText variant="heading" align="center">
            Henüz bir kulübün yok
          </AppText>
          <AppText tone="muted" align="center">
            Zevkine uygun kulüpleri keşfet ya da kendi kulübünü kur. Kulüpler 4 kişiye ulaşınca aktifleşir.
          </AppText>
          <View style={styles.emptyActions}>
            <Button title="Kulüpleri keşfet" onPress={onDiscover} />
            <Button title="Kulüp kur" variant="secondary" onPress={onCreateClub} />
          </View>
        </View>
      ) : (
        <View style={styles.list}>
          {clubs.data.map((club) => (
            <ClubListItem
              key={club.id}
              name={club.name}
              subtitle={`${club.memberCount}/${MAX_CLUB_MEMBERS} üye · ${clubStatusLabel(club.memberCount)}`}
              trailing={<Chip label={compatibilityLabel(club.compatibility)} tone="accent" />}
              onPress={() => onOpenClub(club.id)}
            />
          ))}
          {allowance.atLimit ? (
            <ClubLimitNotice onWatchAd={onWatchAd} onSeePlans={onSeePlans} />
          ) : (
            <Button title="Yeni kulüp kur" variant="secondary" onPress={onCreateClub} />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 2,
  },
  loader: {
    marginTop: spacing.xxl,
  },
  list: {
    gap: spacing.md,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  emptyActions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
