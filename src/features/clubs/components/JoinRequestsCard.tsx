import { View } from 'react-native';

import { AppText, Avatar, Button } from '@/components/ui';
import { compatibilityLabel } from '@/features/taste/compatibility';
import { avatarUrl } from '@/lib/avatars';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing } from '@/theme';

import { MAX_CLUB_MEMBERS } from '../constants';
import { useJoinRequests, useRespondJoinRequest } from '../queries';

type JoinRequestsCardProps = {
  clubId: string;
  memberCount: number;
  onOpenPerson: (userId: string) => void;
};

/** Yönetene ve moderatörlere: bekleyen katılma istekleri */
export function JoinRequestsCard({ clubId, memberCount, onOpenPerson }: JoinRequestsCardProps) {
  const styles = useStyles();
  const requests = useJoinRequests(clubId, true);
  const respond = useRespondJoinRequest();
  const full = memberCount >= MAX_CLUB_MEMBERS;

  if (!requests.data?.length) return null;

  return (
    <View style={styles.card}>
      <AppText variant="overline" tone="muted">
        Katılma istekleri · {requests.data.length}
      </AppText>
      {full ? (
        <AppText variant="caption" tone="muted">
          Kulüp dolu; yer açılınca istekleri kabul edebilirsin.
        </AppText>
      ) : null}
      {requests.data.map((request) => {
        const name = request.displayName ?? request.username ?? 'Kafadar';
        const busy = respond.isPending && respond.variables?.requestId === request.id;
        return (
          <View key={request.id} style={styles.request}>
            <View style={styles.person}>
              <Avatar name={name} seed={request.userId} uri={avatarUrl(request.avatarPath)} size={44} />
              <View style={styles.personText}>
                <AppText variant="bodyStrong" numberOfLines={1} onPress={() => onOpenPerson(request.userId)}>
                  {name}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {[request.username ? `@${request.username}` : null, compatibilityLabel(request.compatibility)]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>
            </View>
            {request.note ? <AppText tone="muted">“{request.note}”</AppText> : null}
            <View style={styles.actions}>
              <Button
                title="Reddet"
                variant="secondary"
                size="sm"
                disabled={busy}
                style={styles.action}
                onPress={() => respond.mutate({ requestId: request.id, accept: false })}
              />
              <Button
                title="Kabul et"
                size="sm"
                disabled={full || busy}
                loading={busy && respond.variables?.accept}
                style={styles.action}
                onPress={() => respond.mutate({ requestId: request.id, accept: true })}
              />
            </View>
          </View>
        );
      })}
      {respond.error ? <AppText tone="danger">{toUserMessage(respond.error)}</AppText> : null}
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
  request: {
    gap: spacing.sm,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  personText: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
}));
