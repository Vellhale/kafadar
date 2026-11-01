import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, AvatarStack, Button, Chip } from '@/components/ui';
import { avatarUrl } from '@/lib/avatars';
import { compatibilityLabel } from '@/features/taste/compatibility';
import { colors, radius, spacing } from '@/theme';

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

// Kapak ve başlık kulüp sayfasını açar; "Katıl" ayrı bir dokunma alanıdır (iç içe buton olmasın diye).
export function ClubFeedCard({ club, onPress, onJoin, joining = false }: ClubFeedCardProps) {
  const full = club.memberCount >= MAX_CLUB_MEMBERS;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${club.name} kulübü, ${compatibilityLabel(club.compatibility)}`}
        style={({ pressed }) => pressed && styles.pressed}>
        <ClubCover name={club.name} height={116}>
          <View style={styles.coverChips}>
            <Chip label={compatibilityLabel(club.compatibility)} tone="solid" icon="sparkles" />
            <Chip
              label={clubStatusLabel(club.memberCount)}
              tone="onMedia"
              icon={club.memberCount >= MIN_ACTIVE_MEMBERS ? 'radio-button-on' : 'hourglass-outline'}
            />
          </View>
        </ClubCover>

        <View style={styles.body}>
          <AppText variant="heading" numberOfLines={1}>
            {club.name}
          </AppText>
          {club.description ? (
            <AppText variant="caption" tone="muted" numberOfLines={2}>
              {club.description}
            </AppText>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.footer}>
        <AvatarStack
          people={club.members.map((member) => ({
            id: member.userId,
            name: member.displayName ?? member.username ?? '?',
            uri: avatarUrl(member.avatarPath),
          }))}
        />
        <AppText variant="caption" tone="muted" style={styles.count}>
          {club.memberCount}/{MAX_CLUB_MEMBERS} üye
        </AppText>
        {club.isMember ? (
          <Chip label="Üyesin" tone="success" icon="checkmark" />
        ) : (
          <Button title={full ? 'Dolu' : 'Katıl'} size="sm" disabled={full} loading={joining} onPress={onJoin} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg + 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.85,
  },
  coverChips: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  body: {
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  count: {
    flex: 1,
  },
});
