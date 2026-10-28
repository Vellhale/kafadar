import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { colors, radius, spacing } from '@/theme';

import { MEMBERSHIPS } from '../catalog';
import { useActiveMembership } from '../queries';

type PremiumProfileCardProps = {
  onOpenPremium: () => void;
  onManageMembership: () => void;
};

/** Profil sekmesinde: Plus ve VIP'i tanıtır ya da (simüle) üyeliği yönetmeye götürür */
export function PremiumProfileCard({ onOpenPremium, onManageMembership }: PremiumProfileCardProps) {
  const membership = useActiveMembership();

  const title = membership ? `${MEMBERSHIPS[membership.tier].name} · Simülasyon` : 'Kafadar Plus ve VIP';
  const caption = membership
    ? membership.endsAt
      ? `Yenilenmeyecek; ${formatDate(Date.parse(membership.endsAt))} tarihinde bitiyor`
      : 'Üyeliğini yönet'
    : 'Daha fazla kulüp, ayrıntılı uyum raporu ve öne çıkma';

  return (
    <Pressable
      onPress={membership ? onManageMembership : onOpenPremium}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <Ionicons name="diamond" size={20} color={colors.onAccent} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" tone="muted">
          {caption}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(245, 181, 68, 0.35)',
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
