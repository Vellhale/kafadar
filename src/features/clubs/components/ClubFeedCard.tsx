import { View } from 'react-native';

import { AppText, AvatarStack, Button, Chip, PressableScale } from '@/components/ui';
import { avatarUrl } from '@/lib/avatars';
import { compatibilityLabel } from '@/features/taste/compatibility';
import { makeStyles, radius, spacing } from '@/theme';

import type { ClubCard } from '../api';
import { MAX_CLUB_MEMBERS, MIN_ACTIVE_MEMBERS } from '../constants';
import { clubStatusLabel } from '../format';

import { ClubCover } from './ClubCover';

type ClubFeedCardProps = {
  club: ClubCard;
  onPress: () => void;
  onJoin: () => void;
  joining?: boolean;
};

// Kapak kulüp sayfasını açar; "Katıl" ayrı bir dokunma alanıdır (iç içe buton olmasın diye).
export function ClubFeedCard({ club, onPress, onJoin, joining = false }: ClubFeedCardProps) {
  const styles = useStyles();
  const full = club.memberCount >= MAX_CLUB_MEMBERS;

  return (
    <View style={styles.card}>
      <PressableScale
        onPress={onPress}
        pressedScale={0.98}
        pressedOpacity={0.92}
        accessibilityRole="button"
        accessibilityLabel={`${club.name} kulübü, ${compatibilityLabel(club.compatibility)}`}>
        <ClubCover name={club.name} height={188} style={styles.cover}>
          <View style={styles.chips}>
            <Chip label={compatibilityLabel(club.compatibility)} tone="onMediaStrong" icon="sparkles" />
            <Chip
              label={clubStatusLabel(club.memberCount)}
              tone="onMedia"
              icon={club.memberCount >= MIN_ACTIVE_MEMBERS ? 'radio-button-on' : 'hourglass-outline'}
            />
          </View>
          <View style={styles.titleBlock}>
            <AppText variant="title" tone="ink" numberOfLines={2}>
              {club.name}
            </AppText>
            {club.description ? (
              <AppText variant="subhead" tone="inkMuted" numberOfLines={2} style={styles.description}>
                {club.description}
              </AppText>
            ) : null}
          </View>
        </ClubCover>
      </PressableScale>

      <View style={styles.footer}>
        <AvatarStack
          size={30}
          people={club.members.map((member) => ({
            id: member.userId,
            name: member.displayName ?? member.username ?? '?',
            uri: avatarUrl(member.avatarPath),
          }))}
        />
        <AppText variant="subhead" tone="muted" style={styles.count}>
          {club.memberCount}/{MAX_CLUB_MEMBERS} üye
        </AppText>
        {club.isMember ? (
          <Chip label="Üyesin" tone="success" icon="checkmark" />
        ) : club.myRequest === 'pending' ? (
          <Chip label="İstek gönderildi" icon="time-outline" />
        ) : club.joinPolicy === 'approval' && !full ? (
          // İstek notu kulüp sayfasında yazılır
          <Button title="İstek gönder" size="sm" variant="tinted" onPress={onPress} />
        ) : (
          <Button title={full ? 'Dolu' : 'Katıl'} size="sm" disabled={full} loading={joining} onPress={onJoin} />
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    // Kapağın köşeleri kartla eş merkezli: kapak 6 içeride, yarıçapı 6 küçük
    padding: 6,
  },
  cover: {
    borderRadius: radius.xl - 6,
    justifyContent: 'space-between',
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  titleBlock: {
    gap: 2,
    padding: spacing.lg,
  },
  description: {
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md,
  },
  count: {
    flex: 1,
  },
}));
