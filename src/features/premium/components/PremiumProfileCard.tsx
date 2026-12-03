import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AppText, PressableScale } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { pastels, radius, spacing } from '@/theme';

import { MEMBERSHIPS } from '../catalog';
import { useActiveMembership } from '../queries';

// Tereyağı sarısı: uygulamanın vurgu rengiyle aynı aileden
const BANNER = pastels[3];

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
    <PressableScale
      onPress={membership ? onManageMembership : onOpenPremium}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${caption}`}>
      <LinearGradient colors={[BANNER.from, BANNER.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <Ionicons name="diamond" size={120} color={BANNER.ink} style={styles.motif} />
        <View style={styles.text}>
          <AppText variant="heading" style={styles.title}>
            {title}
          </AppText>
          <AppText variant="subhead" style={styles.caption}>
            {caption}
          </AppText>
        </View>
        <View style={styles.chevron}>
          <Ionicons name="chevron-forward" size={18} color={BANNER.ink} />
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl - 4,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  motif: {
    position: 'absolute',
    right: -18,
    bottom: -34,
    opacity: 0.1,
    transform: [{ rotate: '-14deg' }],
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: BANNER.ink,
  },
  caption: {
    color: BANNER.inkMuted,
    fontWeight: '500',
  },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
});
