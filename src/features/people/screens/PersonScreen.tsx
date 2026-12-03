import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  ActionSheet,
  AppText,
  Avatar,
  Button,
  Chip,
  ErrorView,
  LoadingView,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { useUserId } from '@/features/auth/AuthProvider';
import { ClubListItem } from '@/features/clubs/components/ClubListItem';
import { useBlockUser, useIsBlocked, useReport, useUnblockUser } from '@/features/moderation/queries';
import { blockSheet, reportSheet, type SheetContent } from '@/features/moderation/sheets';
import { compatibilityPercent } from '@/features/taste/compatibility';
import { Poster } from '@/features/taste/components/Poster';
import { avatarUrl } from '@/lib/avatars';
import { toUserMessage } from '@/lib/errors';
import { firstName } from '@/lib/text';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { usePerson, useSharedFavorites } from '../queries';

type PersonScreenProps = {
  personId: string;
  onOpenClub: (clubId: string) => void;
};

export function PersonScreen({ personId, onOpenClub }: PersonScreenProps) {
  const styles = useStyles();
  const userId = useUserId();
  const person = usePerson(personId);
  const shared = useSharedFavorites(personId);
  const blocked = useIsBlocked(personId);
  const block = useBlockUser();
  const unblock = useUnblockUser();
  const report = useReport();
  const [sheet, setSheet] = useState<'report' | 'block' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (person.isPending) return <LoadingView />;
  if (person.isError) return <ErrorView message={toUserMessage(person.error)} onRetry={() => void person.refetch()} />;
  if (!person.data) return <ErrorView message="Bu profil görüntülenemiyor." />;

  const data = person.data;
  const name = data.displayName ?? data.username ?? 'Kafadar';
  const shortName = firstName(data.displayName, data.username);
  const percent = compatibilityPercent(data.compatibility);
  const onError = (error: Error) => setNotice(toUserMessage(error));

  const content: SheetContent | null =
    sheet === 'report'
      ? reportSheet((reason) => {
          setSheet(null);
          report.mutate(
            { reportedUserId: personId, reason },
            { onSuccess: () => setNotice('Teşekkürler, raporun alındı.'), onError },
          );
        })
      : sheet === 'block'
        ? blockSheet(shortName, () => {
            setSheet(null);
            block.mutate(personId, { onSuccess: () => setNotice(`${shortName} engellendi.`), onError });
          })
        : null;

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.header}>
        <Avatar name={name} seed={data.id} uri={avatarUrl(data.avatarPath)} size={96} ring />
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

      {shared.data && shared.data.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="İkinizin de sevdiği filmler" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.posters}>
            {shared.data.map((title) => (
              <View key={title.id} style={styles.posterItem}>
                <Poster title={title} width={96} />
                <AppText variant="caption" numberOfLines={2} style={styles.posterTitle}>
                  {title.title}
                </AppText>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title="Kulüpleri" />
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

      {data.id === userId ? null : (
        <View style={styles.section}>
          <AppText variant="overline" tone="muted">
            Güvenlik
          </AppText>
          {blocked.data ? (
            <>
              <AppText variant="caption" tone="muted">
                Bu kişiyi engelledin: mesajlarını görmüyorsun ve aynı kulübe katılamıyorsunuz.
              </AppText>
              <Button
                title="Engeli kaldır"
                variant="secondary"
                loading={unblock.isPending}
                onPress={() => unblock.mutate(personId, { onSuccess: () => setNotice('Engel kaldırıldı.'), onError })}
              />
            </>
          ) : (
            <>
              <SafetyAction icon="flag-outline" label="Raporla" onPress={() => setSheet('report')} />
              <SafetyAction icon="ban-outline" label="Engelle" destructive onPress={() => setSheet('block')} />
            </>
          )}
          {notice ? (
            <AppText variant="caption" tone="muted">
              {notice}
            </AppText>
          ) : null}
        </View>
      )}

      <ActionSheet
        visible={content !== null}
        title={content?.title}
        message={content?.message}
        options={content?.options ?? []}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

type SafetyActionProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  destructive?: boolean;
  onPress: () => void;
};

function SafetyAction({ icon, label, destructive = false, onPress }: SafetyActionProps) {
  const colors = useColors();
  const styles = useStyles();
  const color = destructive ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.safetyAction, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={color} />
      <AppText variant="bodyStrong" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  bleed: {
    marginHorizontal: -spacing.xl,
  },
  posters: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  posterItem: {
    width: 96,
    gap: spacing.xs + 2,
  },
  posterTitle: {
    fontWeight: '600',
  },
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
  safetyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
}));
