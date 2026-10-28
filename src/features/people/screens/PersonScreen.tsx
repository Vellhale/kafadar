import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Chip, ErrorView, LoadingView, Screen } from '@/components/ui';
import { ClubListItem } from '@/features/clubs/components/ClubListItem';
import { compatibilityPercent } from '@/features/taste/compatibility';
import { toUserMessage } from '@/lib/errors';
import { spacing } from '@/theme';

import { usePerson } from '../queries';

type PersonScreenProps = {
  personId: string;
  onOpenClub: (clubId: string) => void;
};

export function PersonScreen({ personId, onOpenClub }: PersonScreenProps) {
  const person = usePerson(personId);

  if (person.isPending) return <LoadingView />;
  if (person.isError) return <ErrorView message={toUserMessage(person.error)} onRetry={() => void person.refetch()} />;
  if (!person.data) return <ErrorView message="Bu profil görüntülenemiyor." />;

  const data = person.data;
  const name = data.displayName ?? data.username ?? 'Kafadar';
  const percent = compatibilityPercent(data.compatibility);

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.header}>
        <Avatar name={name} seed={data.id} size={96} ring />
        <View style={styles.names}>
          <AppText variant="title" align="center">
            {name}
          </AppText>
          {data.username ? (
            <AppText tone="muted" align="center">
              @{data.username}
            </AppText>
          ) : null}
        </View>
        <Chip
          label={percent === null ? 'Henüz yeterli ortak film yok' : `%${percent} uyumlusunuz`}
          tone={percent === null ? 'neutral' : 'solid'}
          icon="sparkles"
        />
        {data.bio ? (
          <AppText tone="muted" align="center">
            {data.bio}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="overline" tone="muted">
          Kulüpleri
        </AppText>
        {data.clubs.length === 0 ? (
          <AppText tone="subtle">Henüz bir kulübe katılmadı.</AppText>
        ) : (
          data.clubs.map((club) => (
            <ClubListItem
              key={club.id}
              name={club.name}
              subtitle={club.status === 'active' ? 'Aktif kulüp' : 'Üye topluyor'}
              onPress={() => onOpenClub(club.id)}
            />
          ))
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  names: {
    gap: 2,
  },
  section: {
    gap: spacing.md,
  },
});
