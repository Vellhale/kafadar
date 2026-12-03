import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { AppText, Chip } from '@/components/ui';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { MEMBERSHIPS, type BillingPeriod, type MembershipTier } from '../catalog';
import { formatPlanPrice, formatPrice, monthlyEquivalent } from '../pricing';
import { PerkRow } from './PerkRow';

type PlanCardProps = {
  tier: MembershipTier;
  period: BillingPeriod;
  selected: boolean;
  /** Kullanıcının şu anki (simüle) planı */
  current: boolean;
  onPress: () => void;
};

/** Plus / VIP seçim kartı: fiyat, kulüp sınırı ve ayrıcalıklar */
export function PlanCard({ tier, period, selected, current, onPress }: PlanCardProps) {
  const colors = useColors();
  const styles = useStyles();
  const plan = MEMBERSHIPS[tier];
  const price = plan.prices[period];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${plan.name}, ${formatPlanPrice(price, period)}`}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}>
      <View style={styles.header}>
        <View style={styles.titles}>
          <AppText variant="heading">{plan.name}</AppText>
          <AppText variant="caption" tone="muted">
            {plan.tagline}
          </AppText>
        </View>
        {current ? <Chip label="Şu anki planın" tone="success" /> : null}
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? colors.accentText : colors.textSubtle}
        />
      </View>

      <View>
        <AppText variant="title">
          {formatPrice(price)}
          <AppText tone="muted">/{period === 'monthly' ? 'ay' : 'yıl'}</AppText>
        </AppText>
        {period === 'yearly' ? (
          <AppText variant="caption" tone="accent">
            Ayda {formatPrice(monthlyEquivalent(price))}
          </AppText>
        ) : null}
      </View>

      <View style={styles.perks}>
        {plan.perks.map((perk) => (
          <PerkRow key={perk.title} perk={perk} />
        ))}
      </View>
    </Pressable>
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
  selected: {
    borderColor: colors.accent,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  perks: {
    gap: spacing.md,
  },
}));
