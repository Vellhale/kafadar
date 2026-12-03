import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, ChoiceChip, LoadingView, PressableScale, Screen, SectionHeader, useTabBarInset } from '@/components/ui';
import { appVersionLabel } from '@/features/app-update/version';
import { signOut } from '@/features/auth/api';
import { useMyClubs } from '@/features/clubs/queries';
import { MembershipBadge } from '@/features/premium/components/MembershipBadge';
import { PremiumProfileCard } from '@/features/premium/components/PremiumProfileCard';
import { Poster } from '@/features/taste/components/Poster';
import { formatRating } from '@/features/taste/components/RatingStars';
import { useMyTopTitles, useRatingCounts } from '@/features/taste/queries';
import { avatarUrl } from '@/lib/avatars';
import { makeStyles, radius, spacing, useColors, useTheme, type ThemePreference } from '@/theme';

import { useMyProfile } from '../queries';

type IconName = ComponentProps<typeof Ionicons>['name'];

const APPEARANCES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
];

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
  const tabBarInset = useTabBarInset();
  const colors = useColors();
  const styles = useStyles();
  const profile = useMyProfile();
  const counts = useRatingCounts();
  const clubs = useMyClubs();
  const favorites = useMyTopTitles();
  const { preference, setPreference } = useTheme();

  if (!profile.data) return <LoadingView />;

  const me = profile.data;
  const name = me.display_name ?? me.username ?? 'Kafadar';

  return (
    <Screen scroll edges={['top']} contentStyle={[styles.content, { paddingBottom: tabBarInset }]}>
      <View style={styles.header}>
        <Avatar name={name} seed={me.id} uri={avatarUrl(me.avatar_path)} size={104} ring />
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
          <Pressable onPress={onEditProfile} accessibilityRole="button" hitSlop={12}>
            <AppText variant="bodyStrong" tone="accent">
              Kendini kısaca tanıt
            </AppText>
          </Pressable>
        )}
      </View>

      <View style={styles.block}>
        <View style={styles.stats}>
          <Stat value={counts.data?.rated ?? 0} label="Puan" icon="star" onPress={onEditRatings} />
          <Stat value={clubs.data?.length ?? 0} label="Kulüp" icon="people" onPress={onOpenClubs} />
        </View>
        <Button title="Profili düzenle" variant="tinted" onPress={onEditProfile} />
      </View>

      <PremiumProfileCard onOpenPremium={onOpenPremium} onManageMembership={onManageMembership} />

      <View style={styles.section}>
        <SectionHeader title="En sevdiğin filmler" />
        {favorites.data && favorites.data.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.posters}>
            {favorites.data.map(({ title, rating }) => (
              <View key={title.id} style={styles.posterItem}>
                {/* Filmin adı ve yılı kapağın üstünde yazar */}
                <Poster title={title} width={112} />
                <View style={styles.posterRating}>
                  <Ionicons name="star" size={12} color={colors.star} />
                  <AppText variant="caption" tone="accent" style={styles.posterRatingText}>
                    {formatRating(rating)}
                  </AppText>
                </View>
              </View>
            ))}
          </ScrollView>
        ) : (
          <AppText tone="muted">Puan verdiğin filmler burada görünecek.</AppText>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Görünüm" />
        <View style={styles.appearance} accessibilityRole="radiogroup">
          {APPEARANCES.map((option) => (
            <View key={option.value} style={styles.appearanceOption}>
              <ChoiceChip
                label={option.label}
                selected={preference === option.value}
                onPress={() => setPreference(option.value)}
              />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Row icon="star-half" label="Puanlarım" onPress={onEditRatings} />
        <Row icon="chatbox-ellipses" label="Geri bildirim gönder" onPress={onSendFeedback} />
        <Row icon="log-out" label="Çıkış yap" onPress={() => void signOut()} last />
      </View>

      <View style={styles.account}>
        <Pressable onPress={onDeleteAccount} accessibilityRole="button" hitSlop={12} style={styles.deleteAccount}>
          <AppText variant="subhead" tone="danger">
            Hesabı sil
          </AppText>
        </Pressable>
        <AppText variant="caption" tone="subtle">
          {appVersionLabel()}
        </AppText>
        {/* Atıf zorunlu değil (CC0), Wikidata rica ediyor */}
        <AppText variant="caption" tone="subtle" align="center">
          Film bilgileri Wikidata’dan alınır.
        </AppText>
      </View>
    </Screen>
  );
}

type StatProps = {
  value: number;
  label: string;
  icon: IconName;
  onPress: () => void;
};

function Stat({ value, label, icon, onPress }: StatProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      style={styles.stat}>
      <AppText variant="title">{value}</AppText>
      <View style={styles.statLabel}>
        <Ionicons name={icon} size={13} color={colors.textMuted} />
        <AppText variant="subhead" tone="muted">
          {label}
        </AppText>
      </View>
    </PressableScale>
  );
}

type RowProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Son satırın altında ayraç olmaz */
  last?: boolean;
};

function Row({ icon, label, onPress, last = false }: RowProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <Ionicons name={icon} size={22} color={colors.accentText} />
      {/* Ayraç metnin başladığı yerden girintili */}
      <View style={[styles.rowBody, !last && styles.rowSeparator]}>
        <AppText style={styles.rowLabel}>{label}</AppText>
        <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  content: {
    gap: spacing.xxl,
  },
  header: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  names: {
    gap: 2,
  },
  block: {
    gap: spacing.md,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg + 4,
    backgroundColor: colors.surface,
  },
  statLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  section: {
    gap: spacing.lg,
  },
  bleed: {
    marginHorizontal: -spacing.xl,
  },
  posters: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  posterItem: {
    width: 112,
    gap: spacing.xs + 2,
  },
  posterRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  posterRatingText: {
    fontWeight: '700',
  },
  appearance: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  appearanceOption: {
    flex: 1,
  },
  group: {
    borderRadius: radius.lg + 4,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    minHeight: 54,
  },
  rowPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  rowSeparator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  rowLabel: {
    flex: 1,
  },
  account: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: -spacing.md,
  },
  deleteAccount: {
    paddingVertical: spacing.sm,
  },
}));
