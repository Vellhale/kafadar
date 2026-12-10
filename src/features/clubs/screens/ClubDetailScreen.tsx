import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionSheet, AppText, Avatar, Button, Chip, ErrorView, LoadingView } from '@/components/ui';
import { useUserId } from '@/features/auth/AuthProvider';
import { NotificationPrompt } from '@/features/notifications/components/NotificationPrompt';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { ClubUpgradeCard } from '@/features/premium/components/ClubUpgradeCard';
import { ClubQuestionCard } from '@/features/research/components/ClubQuestionCard';
import { SessionCard } from '@/features/sessions/components/SessionCard';
import { compatibilityLabel } from '@/features/taste/compatibility';
import { avatarUrl } from '@/lib/avatars';
import { isErrorKey, toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { ClubMemberPreview } from '../api';
import { ClubCover, coverPalette } from '../components/ClubCover';
import { JoinPolicyPicker } from '../components/JoinPolicyPicker';
import { JoinRequestPanel } from '../components/JoinRequestPanel';
import { JoinRequestsCard } from '../components/JoinRequestsCard';
import { MAX_CLUB_MEMBERS, MIN_ACTIVE_MEMBERS } from '../constants';
import { clubStatusLabel } from '../format';
import { useClub, useJoinClub, useLeaveClub, useSetJoinPolicy, useSetModerator } from '../queries';

type ClubDetailScreenProps = {
  clubId: string;
  onBack: () => void;
  onOpenPerson: (userId: string) => void;
  onOpenChat: () => void;
  onScheduleSession: () => void;
  onJoinSession: (sessionId: string) => void;
  onUpgradeClub: () => void;
  onWatchAd: () => void;
  onSeePlans: () => void;
};

export function ClubDetailScreen({
  clubId,
  onBack,
  onOpenPerson,
  onOpenChat,
  onScheduleSession,
  onJoinSession,
  onUpgradeClub,
  onWatchAd,
  onSeePlans,
}: ClubDetailScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const userId = useUserId();
  const insets = useSafeAreaInsets();
  const club = useClub(clubId);
  const join = useJoinClub();
  const leave = useLeaveClub();
  const setPolicy = useSetJoinPolicy(clubId);
  const setModerator = useSetModerator(clubId);
  // Yönetici bir üyeye dokununca açılan seçenekler
  const [managed, setManaged] = useState<ClubMemberPreview | null>(null);

  if (club.isPending) return <LoadingView />;
  if (club.isError) {
    return (
      <ErrorView
        message={toUserMessage(club.error)}
        onRetry={() => void club.refetch()}
        secondaryAction={{ label: 'Geri dön', onPress: onBack }}
      />
    );
  }
  if (!club.data) {
    return <ErrorView message="Kulüp bulunamadı ya da kapanmış." secondaryAction={{ label: 'Geri dön', onPress: onBack }} />;
  }

  const data = club.data;
  const full = data.memberCount >= MAX_CLUB_MEMBERS;
  const actionError = join.error ?? leave.error;
  const isOwner = data.myRole === 'owner';
  const canModerate = isOwner || data.myRole === 'moderator';
  const managedName = managed ? (managed.displayName ?? managed.username ?? 'Kafadar') : '';

  const confirmLeave = () => {
    const isLastMember = data.memberCount === 1;
    Alert.alert(
      'Kulüpten ayrılınsın mı?',
      isLastMember ? 'Son üye sensin; ayrılırsan kulüp kapanır.' : 'Yer olduğu sürece istediğin zaman yeniden katılabilirsin.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Ayrıl',
          style: 'destructive',
          onPress: () => leave.mutate(clubId, { onSuccess: isLastMember ? onBack : undefined }),
        },
      ],
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}>
      <ClubCover name={data.name} height={180 + insets.top}>
        <Pressable
          onPress={onBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Geri"
          style={[styles.back, { top: insets.top + spacing.sm }]}>
          <Ionicons name="chevron-back" size={22} color={coverPalette(data.name).ink} />
        </Pressable>
      </ClubCover>

      <View style={styles.content}>
        <View style={styles.titleBlock}>
          <AppText variant="title">{data.name}</AppText>
          <View style={styles.chips}>
            <Chip label={compatibilityLabel(data.compatibility)} tone="solid" icon="sparkles" />
            <Chip label={`${data.memberCount}/${MAX_CLUB_MEMBERS} üye`} icon="people-outline" />
            <Chip
              label={clubStatusLabel(data.memberCount)}
              tone={data.memberCount >= MIN_ACTIVE_MEMBERS ? 'success' : 'neutral'}
            />
            {data.joinPolicy === 'approval' ? <Chip label="Onayla katılım" icon="lock-closed-outline" /> : null}
          </View>
        </View>

        {data.description ? <AppText tone="muted">{data.description}</AppText> : null}
        {data.memberCount < MIN_ACTIVE_MEMBERS ? (
          <AppText variant="caption" tone="subtle">
            Kulüp {MIN_ACTIVE_MEMBERS} kişiye ulaşınca aktifleşir; oturumlar o zaman planlanır.
          </AppText>
        ) : null}

        {data.isMember ? (
          <Pressable
            onPress={onOpenChat}
            accessibilityRole="button"
            accessibilityLabel="Kulüp sohbetini aç"
            style={({ pressed }) => [styles.chatCard, pressed && styles.pressed]}>
            <View style={styles.chatIcon}>
              <Ionicons name="chatbubbles" size={22} color={colors.onAccent} />
            </View>
            <View style={styles.chatText}>
              <AppText variant="bodyStrong">Kulüp sohbeti</AppText>
              <AppText variant="caption" tone="muted">
                Filmleri konuşmak için kulüp arkadaşlarına yaz.
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
          </Pressable>
        ) : data.joinPolicy === 'approval' ? (
          <JoinRequestPanel club={data} onWatchAd={onWatchAd} onSeePlans={onSeePlans} />
        ) : (
          <Button
            title={full ? 'Kulüp dolu' : 'Kulübe katıl'}
            disabled={full}
            loading={join.isPending}
            onPress={() => join.mutate(clubId)}
          />
        )}
        {isErrorKey(join.error, 'CLUB_LIMIT_REACHED') ? (
          // Reklamdan ya da planlardan dönünce eski hata uyarıyı açık tutmasın
          <ClubLimitNotice
            onWatchAd={() => {
              join.reset();
              onWatchAd();
            }}
            onSeePlans={() => {
              join.reset();
              onSeePlans();
            }}
          />
        ) : actionError ? (
          <AppText tone="danger">{toUserMessage(actionError)}</AppText>
        ) : null}

        {data.isMember ? (
          <>
            {canModerate ? (
              <JoinRequestsCard clubId={clubId} memberCount={data.memberCount} onOpenPerson={onOpenPerson} />
            ) : null}
            <ClubQuestionCard clubId={clubId} />
            <SessionCard
              clubId={clubId}
              clubActive={data.memberCount >= MIN_ACTIVE_MEMBERS}
              members={data.members}
              onSchedule={onScheduleSession}
              onJoin={onJoinSession}
            />
            <NotificationPrompt />
            <ClubUpgradeCard clubId={clubId} onPress={onUpgradeClub} />
            {isOwner ? (
              <View style={styles.settings}>
                <JoinPolicyPicker
                  value={data.joinPolicy}
                  disabled={setPolicy.isPending}
                  onChange={(policy) => setPolicy.mutate(policy)}
                />
                {setPolicy.error ? <AppText tone="danger">{toUserMessage(setPolicy.error)}</AppText> : null}
              </View>
            ) : null}
          </>
        ) : null}

        <View style={styles.section}>
          <AppText variant="overline" tone="muted">
            Üyeler
          </AppText>
          {data.members.map((member) => {
            const name = member.displayName ?? member.username ?? 'Kafadar';
            const isMe = member.userId === userId;
            return (
              <Pressable
                key={member.userId}
                disabled={isMe}
                // Yönetici üyelere dokununca moderatörlük seçenekleri de çıkar
                onPress={() => (isOwner ? setManaged(member) : onOpenPerson(member.userId))}
                accessibilityRole="button"
                accessibilityLabel={name}
                style={({ pressed }) => [styles.memberRow, pressed && styles.pressed]}>
                <Avatar name={name} seed={member.userId} uri={avatarUrl(member.avatarPath)} size={44} />
                <View style={styles.memberText}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {name}
                  </AppText>
                  {member.username ? (
                    <AppText variant="caption" tone="muted">
                      @{member.username}
                    </AppText>
                  ) : null}
                </View>
                {member.role === 'owner' ? (
                  <Chip label={member.userId === data.createdBy ? 'Kurucu' : 'Yönetici'} tone="accent" />
                ) : null}
                {member.role === 'moderator' ? <Chip label="Moderatör" icon="shield-checkmark-outline" /> : null}
                {isMe ? <Chip label="Sen" /> : null}
              </Pressable>
            );
          })}
        </View>

        {setModerator.error ? <AppText tone="danger">{toUserMessage(setModerator.error)}</AppText> : null}

        {data.isMember ? (
          <Button title="Kulüpten ayrıl" variant="secondary" loading={leave.isPending} onPress={confirmLeave} />
        ) : null}
      </View>

      <ActionSheet
        visible={managed !== null}
        title={managedName}
        message={managed?.role === 'moderator' ? 'Moderatör, katılma isteklerini seninle birlikte yanıtlar.' : undefined}
        onClose={() => setManaged(null)}
        options={
          managed
            ? [
                {
                  label: 'Profili gör',
                  icon: 'person-outline',
                  onPress: () => {
                    setManaged(null);
                    onOpenPerson(managed.userId);
                  },
                },
                {
                  label: managed.role === 'moderator' ? 'Moderatörlükten çıkar' : 'Moderatör yap',
                  icon: managed.role === 'moderator' ? 'shield-outline' : 'shield-checkmark-outline',
                  onPress: () => {
                    setManaged(null);
                    setModerator.mutate({ userId: managed.userId, moderator: managed.role !== 'moderator' });
                  },
                },
              ]
            : []
        }
      />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  back: {
    position: 'absolute',
    left: spacing.lg,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  titleBlock: {
    gap: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  pressed: {
    opacity: 0.7,
  },
  chatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chatIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  chatText: {
    flex: 1,
    gap: 2,
  },
  memberText: {
    flex: 1,
  },
  settings: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
}));
