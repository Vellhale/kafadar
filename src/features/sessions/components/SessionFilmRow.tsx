import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, AvatarStack, Button, Chip } from '@/components/ui';
import { useUserId } from '@/features/auth/AuthProvider';
import type { ClubMemberPreview } from '@/features/clubs/api';
import { Poster } from '@/features/taste/components/Poster';
import { formatTitleDetails } from '@/features/taste/format';
import { avatarUrl } from '@/lib/avatars';
import { firstName } from '@/lib/text';
import { spacing } from '@/theme';

import type { SessionFilm } from '../api';
import { useSessionWatchers } from '../queries';
import { WatchedSheet } from './WatchedSheet';

type SessionFilmRowProps = {
  sessionId: string;
  film: SessionFilm;
  members: ClubMemberPreview[];
};

/** Oturum kartında film: kimlerin izlediği ve "İzledim" */
export function SessionFilmRow({ sessionId, film, members }: SessionFilmRowProps) {
  const userId = useUserId();
  const watchers = useSessionWatchers(sessionId);
  const [marking, setMarking] = useState(false);

  const watcherIds = new Set(watchers.data ?? []);
  const watched = members.filter((member) => watcherIds.has(member.userId));
  const details = formatTitleDetails(film);

  return (
    <View style={styles.row}>
      <Poster title={film} width={52} />
      <View style={styles.body}>
        <View>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {film.title}
          </AppText>
          {details ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {details}
            </AppText>
          ) : null}
        </View>
        {watchers.isSuccess ? (
          <View style={styles.watchers}>
            {watched.length > 0 ? (
              <AvatarStack
                people={watched.map((member) => ({
                  id: member.userId,
                  name: firstName(member.displayName, member.username),
                  uri: avatarUrl(member.avatarPath),
                }))}
                size={22}
                max={5}
              />
            ) : null}
            <AppText variant="caption" tone="muted">
              {watched.length === 0 ? 'Henüz kimse izlemedi' : `${watched.length}/${members.length} kişi izledi`}
            </AppText>
          </View>
        ) : null}
      </View>
      {watchers.isSuccess ? (
        userId && watcherIds.has(userId) ? (
          <Chip label="İzledin" icon="checkmark" tone="success" />
        ) : (
          <Button title="İzledim" variant="secondary" size="sm" onPress={() => setMarking(true)} />
        )
      ) : null}
      {marking ? <WatchedSheet film={film} onClose={() => setMarking(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  body: {
    flex: 1,
    gap: spacing.xs,
  },
  watchers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
