import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import {
  Appear,
  AppText,
  Button,
  Chip,
  PressableScale,
  Screen,
  ScreenHeader,
  Skeleton,
  useTabBarInset,
} from '@/components/ui';
import { useUnreadCounts } from '@/features/chat/queries';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { useClubAllowance } from '@/features/premium/queries';
import { compatibilityLabel } from '@/features/taste/compatibility';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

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
  const tabBarInset = useTabBarInset();
  const colors = useColors();
  const styles = useStyles();
  const clubs = useMyClubs();
  const allowance = useClubAllowance();
  const count = clubs.data?.length ?? 0;
  const unread = useUnreadCounts(clubs.data?.map((club) => club.id));

  return (
    <Screen
      scroll
      edges={['top']}
      contentStyle={[styles.content, { paddingBottom: tabBarInset }]}
      refreshing={clubs.isRefetching}
      onRefresh={() => void clubs.refetch()}>
      <ScreenHeader
        title="Kulüplerim"
        eyebrow={`${count}/${allowance.limit} kulüp`}
        trailing={
          // Sınıra gelindiyse aşağıdaki uyarı yol gösterir; buton boşuna basılmasın
          allowance.atLimit ? null : (
            <PressableScale
              onPress={onCreateClub}
              accessibilityRole="button"
              accessibilityLabel="Yeni kulüp kur"
              hitSlop={4}
              style={styles.headerButton}>
              <Ionicons name="add" size={24} color={colors.accentText} />
            </PressableScale>
          )
        }
      />

      {clubs.isPending ? (
        <View style={styles.list}>
          <Skeleton height={80} borderRadius={radius.lg + 4} />
          <Skeleton height={80} borderRadius={radius.lg + 4} />
        </View>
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
            <Ionicons name="people" size={34} color={colors.accentText} />
          </View>
          <AppText variant="title2" align="center">
            Henüz bir kulübün yok
          </AppText>
          <AppText tone="muted" align="center">
            Zevkine uygun kulüpleri keşfet ya da kendi kulübünü kur. Kulüpler 4 kişiye ulaşınca aktifleşir.
          </AppText>
          <View style={styles.emptyActions}>
            <Button title="Kulüpleri keşfet" onPress={onDiscover} />
            <Button title="Kulüp kur" variant="tinted" onPress={onCreateClub} />
          </View>
        </View>
      ) : (
        <View style={styles.list}>
          {clubs.data.map((club, index) => (
            <Appear key={club.id} index={index}>
              <ClubListItem
                name={club.name}
                subtitle={`${club.memberCount}/${MAX_CLUB_MEMBERS} üye · ${clubStatusLabel(club.memberCount)}`}
                trailing={<Chip label={compatibilityLabel(club.compatibility)} tone="accent" />}
                unread={unread.data?.[club.id]}
                onPress={() => onOpenClub(club.id)}
              />
            </Appear>
          ))}
          {allowance.atLimit ? <ClubLimitNotice onWatchAd={onWatchAd} onSeePlans={onSeePlans} /> : null}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  content: {
    gap: spacing.xl,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  list: {
    gap: spacing.md,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxxl,
  },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  emptyActions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
}));
