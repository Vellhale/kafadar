import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, LoadingView, Screen } from '@/components/ui';
import { appVersionLabel } from '@/features/app-update/version';
import { signOut } from '@/features/auth/api';
import { useMyClubs } from '@/features/clubs/queries';
import { MembershipBadge } from '@/features/premium/components/MembershipBadge';
import { PremiumProfileCard } from '@/features/premium/components/PremiumProfileCard';
import { Poster } from '@/features/taste/components/Poster';
import { formatRating } from '@/features/taste/components/RatingStars';
import { useMyTopTitles, useRatingCounts } from '@/features/taste/queries';
import { avatarUrl } from '@/lib/avatars';
import { colors, radius, spacing } from '@/theme';

import { useMyProfile } from '../queries';

type MyProfileScreenProps = {
  onEditProfile: () => void;
  onEditRatings: () => void;
  onOpenClubs: () => void;
  onOpenPremium: () => void;
  onManageMembership: () => void;
  onSendFeedback: () => void;
  onDeleteAccount: () => void;
};

export function MyProfileScreen({
  onEditProfile,
  onEditRatings,
  onOpenClubs,
  onOpenPremium,
  onManageMembership,
  onSendFeedback,
  onDeleteAccount,
}: MyProfileScreenProps) {
  const profile = useMyProfile();
  const counts = useRatingCounts();
  const clubs = useMyClubs();
  const favorites = useMyTopTitles();

  if (!profile.data) return <LoadingView />;

  const me = profile.data;
  const name = me.display_name ?? me.username ?? 'Kafadar';

  return (
    <Screen scroll edges={['top']}>
      <View style={styles.header}>
        <Avatar name={name} seed={me.id} uri={avatarUrl(me.avatar_path)} size={88} ring />
        <View style={styles.names}>
          <AppText variant="title" align="center">
            {name}
          </AppText>
          {me.username ? (
            <AppText tone="muted" align="center">
              @{me.username}
            </AppText>
          ) : null}
        </View>
        <MembershipBadge />
        {me.bio ? (
          <AppText tone="muted" align="center">
            {me.bio}
          </AppText>
        ) : (
          <Pressable onPress={onEditProfile} accessibilityRole="button">
            <AppText tone="accent">+ Kendini kısaca tanıt</AppText>
          </Pressable>
        )}
      </View>

      <View style={styles.stats}>
        <Stat value={counts.data?.rated ?? 0} label="Puan" onPress={onEditRatings} />
        <Stat value={clubs.data?.length ?? 0} label="Kulüp" onPress={onOpenClubs} />
      </View>

      <View style={styles.actions}>
        <Button title="Profili düzenle" variant="secondary" size="sm" onPress={onEditProfile} style={styles.action} />
        <Button title="Puanlarım" variant="secondary" size="sm" onPress={onEditRatings} style={styles.action} />
      </View>

      <PremiumProfileCard onOpenPremium={onOpenPremium} onManageMembership={onManageMembership} />

      <View style={styles.section}>
        <AppText variant="overline" tone="muted">
          En sevdiğin filmler
        </AppText>
        {favorites.data && favorites.data.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.posters}>
            {favorites.data.map(({ title, rating }) => (
              <View key={title.id} style={styles.posterItem}>
                <Poster title={title} width={84} />
                <AppText variant="caption" numberOfLines={1}>
                  {title.title}
                </AppText>
                <AppText variant="caption" tone="accent">
                  ★ {formatRating(rating)}
                </AppText>
              </View>
            ))}
          </ScrollView>
        ) : (
          <AppText tone="subtle">Puan verdiğin filmler burada görünecek.</AppText>
        )}
      </View>

      <View style={styles.account}>
        <Button title="Geri bildirim gönder" variant="secondary" onPress={onSendFeedback} />
        <Button title="Çıkış yap" variant="ghost" onPress={() => void signOut()} />
        <Pressable onPress={onDeleteAccount} accessibilityRole="button" hitSlop={8} style={styles.deleteAccount}>
          <AppText variant="caption" tone="danger">
            Hesabı sil
          </AppText>
        </Pressable>
        <AppText variant="caption" tone="subtle">
          {appVersionLabel()}
        </AppText>
      </View>
    </Screen>
  );
}

type StatProps = {
  value: number;
  label: string;
  onPress: () => void;
};

function Stat({ value, label, onPress }: StatProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  names: {
    gap: 2,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flex: 1,
  },
  section: {
    gap: spacing.md,
  },
  bleed: {
    marginHorizontal: -spacing.xl,
  },
  posters: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  posterItem: {
    width: 84,
    gap: 2,
  },
  account: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  deleteAccount: {
    paddingVertical: spacing.sm,
  },
});
