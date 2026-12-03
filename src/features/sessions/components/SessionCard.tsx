import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionSheet, AppText, Button, Chip } from '@/components/ui';
import { useUserId } from '@/features/auth/AuthProvider';
import type { ClubMemberPreview } from '@/features/clubs/api';
import { formatClock } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { firstName } from '@/lib/text';
import { useNow } from '@/lib/useNow';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { SESSION_JOIN_EARLY_MINUTES } from '../constants';
import { formatSessionCountdown, formatSessionDay, formatTimeRange, sessionPhase } from '../format';
import { useCancelSession, useUpcomingSession } from '../queries';
import { SessionFilmRow } from './SessionFilmRow';

type SessionCardProps = {
  clubId: string;
  /** Oturum yalnızca 4 üyeye ulaşmış (aktif) kulüpte planlanır */
  clubActive: boolean;
  members: ClubMemberPreview[];
  onSchedule: () => void;
  onJoin: (sessionId: string) => void;
};

/** Kulüp sayfasında sıradaki sesli oturum: planla, geri sayım, katıl, iptal. */
export function SessionCard({ clubId, clubActive, members, onSchedule, onJoin }: SessionCardProps) {
  const colors = useColors();
  const styles = useStyles();
  const userId = useUserId();
  const now = useNow();
  const upcoming = useUpcomingSession(clubId);
  const cancel = useCancelSession();
  const [confirming, setConfirming] = useState(false);

  if (upcoming.isPending) {
    return (
      <View style={[styles.card, styles.loading]}>
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }

  const session = upcoming.data;
  const phase = session ? sessionPhase(session.startsAt, session.durationMinutes, now) : 'ended';

  if (!session || phase === 'ended') {
    return (
      <View style={styles.card}>
        <CardHeader title="Sıradaki oturum planlanmadı" overline="Sesli oturum" />
        <AppText variant="caption" tone="muted">
          {clubActive
            ? 'Herkes filmi kendi zamanında izler; konuşmak için 45–60 dakikalık bir sesli oturum planla.'
            : 'Kulüp 4 kişiye ulaşınca sesli oturum planlanabilir.'}
        </AppText>
        {upcoming.isError ? (
          <AppText variant="caption" tone="danger">
            {toUserMessage(upcoming.error)}
          </AppText>
        ) : null}
        {clubActive ? <Button title="Oturum planla" variant="secondary" onPress={onSchedule} /> : null}
      </View>
    );
  }

  const creator = members.find((member) => member.userId === session.createdBy);
  const createdByLabel =
    session.createdBy === userId
      ? 'Sen planladın'
      : creator
        ? `${firstName(creator.displayName, creator.username)} planladı`
        : 'Eski bir üye planladı';
  const canCancel = session.createdBy === userId && (phase === 'upcoming' || phase === 'soon');

  return (
    <View style={styles.card}>
      <CardHeader
        title={`${formatSessionDay(session.startsAt, now)} · ${formatClock(session.startsAt)}`}
        overline="Sıradaki oturum"
        chip={
          <Chip
            label={formatSessionCountdown(session.startsAt, session.durationMinutes, now)}
            tone={phase === 'live' ? 'success' : phase === 'soon' ? 'solid' : 'accent'}
          />
        }
      />
      {session.film ? <SessionFilmRow sessionId={session.id} film={session.film} members={members} /> : null}
      {session.topic ? <AppText variant="bodyStrong">“{session.topic}”</AppText> : null}
      <AppText variant="caption" tone="muted">
        {formatTimeRange(session.startsAt, session.durationMinutes)} · {session.durationMinutes} dk · {createdByLabel}
      </AppText>
      {phase === 'soon' || phase === 'live' ? (
        <Button title="Sesli odaya katıl" onPress={() => onJoin(session.id)} />
      ) : (
        <AppText variant="caption" tone="subtle">
          {session.film ? 'Filmi oturumdan önce kendi zamanında izle. ' : ''}Sesli odaya başlamadan{' '}
          {SESSION_JOIN_EARLY_MINUTES} dakika önce girebilirsin.
        </AppText>
      )}
      {cancel.error ? (
        <AppText variant="caption" tone="danger">
          {toUserMessage(cancel.error)}
        </AppText>
      ) : null}
      {canCancel ? (
        <Button
          title="Oturumu iptal et"
          variant="ghost"
          size="sm"
          loading={cancel.isPending}
          onPress={() => setConfirming(true)}
          style={styles.cancel}
        />
      ) : null}

      <ActionSheet
        visible={confirming}
        title="Oturum iptal edilsin mi?"
        message="Kulüp arkadaşların bu oturumu artık görmez; istersen yenisini planlayabilirsin."
        options={[
          {
            label: 'Oturumu iptal et',
            icon: 'close-circle-outline',
            destructive: true,
            onPress: () => {
              setConfirming(false);
              cancel.mutate(session.id);
            },
          },
        ]}
        onClose={() => setConfirming(false)}
      />
    </View>
  );
}

function CardHeader({ title, overline, chip }: { title: string; overline: string; chip?: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <View style={styles.icon}>
        <Ionicons name="mic" size={20} color={colors.onAccent} />
      </View>
      <View style={styles.headerText}>
        <AppText variant="overline" tone="muted">
          {overline}
        </AppText>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
      </View>
      {chip}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  cancel: {
    alignSelf: 'flex-start',
  },
}));
