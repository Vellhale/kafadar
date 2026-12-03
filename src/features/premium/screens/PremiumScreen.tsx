import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, ChoiceChip, Screen } from '@/components/ui';
import { AD_REWARD_CLUB_BONUS, BASE_CLUB_LIMIT } from '@/features/clubs/constants';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { CLUB_UPGRADE, MEMBERSHIP_TIERS, MEMBERSHIPS, type BillingPeriod, type MembershipTier } from '../catalog';
import { PlanCard } from '../components/PlanCard';
import { SimulationNotice } from '../components/SimulationNotice';
import { formatPlanPrice, yearlySavingsPercent } from '../pricing';
import { useActiveMembership, useClubAllowance } from '../queries';
import type { PurchaseItem } from '../types';

type PremiumScreenProps = {
  onCheckout: (item: PurchaseItem) => void;
  onWatchAd: () => void;
  onManageMembership: () => void;
};

/** Plus ve VIP: plan seçimi; ücretsiz plandaki reklam ödülü ve kulüp yükseltmesi bilgisi */
export function PremiumScreen({ onCheckout, onWatchAd, onManageMembership }: PremiumScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const membership = useActiveMembership();
  const allowance = useClubAllowance();
  const [period, setPeriod] = useState<BillingPeriod>('yearly');
  const [tier, setTier] = useState<MembershipTier>('vip');

  const plan = MEMBERSHIPS[tier];
  const isCurrentPlan = membership?.tier === tier && membership.period === period;

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        isCurrentPlan ? (
          <Button title="Üyeliğini yönet" variant="secondary" onPress={onManageMembership} />
        ) : (
          <Button
            title={`${plan.name} · ${formatPlanPrice(plan.prices[period], period)}`}
            onPress={() => onCheckout({ kind: 'membership', tier, period })}
          />
        )
      }>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons name="diamond" size={28} color={colors.accentText} />
        </View>
        <AppText variant="title">Kafadar’ı genişlet</AppText>
        <AppText tone="muted">Daha fazla kulübe katıl, kafadarlarınla uyumunu ayrıntısıyla gör.</AppText>
      </View>

      {membership ? (
        <View style={styles.current}>
          <AppText variant="bodyStrong" style={styles.currentText}>
            Şu anki planın: {MEMBERSHIPS[membership.tier].name}
          </AppText>
          <Button title="Yönet" variant="secondary" size="sm" onPress={onManageMembership} />
        </View>
      ) : null}

      <View style={styles.periods}>
        <ChoiceChip label="Aylık" selected={period === 'monthly'} onPress={() => setPeriod('monthly')} />
        <ChoiceChip
          label={`Yıllık · %${yearlySavingsPercent(plan.prices)} indirim`}
          selected={period === 'yearly'}
          onPress={() => setPeriod('yearly')}
        />
      </View>

      {MEMBERSHIP_TIERS.map((option) => (
        <PlanCard
          key={option}
          tier={option}
          period={period}
          selected={option === tier}
          current={membership?.tier === option}
          onPress={() => setTier(option)}
        />
      ))}

      <View style={styles.info}>
        <AppText variant="overline" tone="muted">
          Ücretsiz plan
        </AppText>
        <AppText variant="bodyStrong">
          {BASE_CLUB_LIMIT} kulüp · şu an {allowance.used}/{allowance.limit}
        </AppText>
        <AppText variant="caption" tone="muted">
          {allowance.canEarnWithAd
            ? `Kısa bir reklam izleyerek bir kulüp hakkı daha kazanabilirsin (${BASE_CLUB_LIMIT} → ${BASE_CLUB_LIMIT + AD_REWARD_CLUB_BONUS}).`
            : `Reklam ödülünü aldın: ${allowance.limit} kulübe kadar üye olabilirsin.`}
        </AppText>
        {allowance.canEarnWithAd ? (
          <Button title="Reklam izle · +1 kulüp" variant="secondary" size="sm" onPress={onWatchAd} style={styles.inline} />
        ) : null}
      </View>

      <View style={styles.info}>
        <AppText variant="overline" tone="muted">
          Kulübün için
        </AppText>
        <AppText variant="bodyStrong">
          {CLUB_UPGRADE.name} · {formatPlanPrice(CLUB_UPGRADE.monthlyPrice, 'monthly')}
        </AppText>
        <AppText variant="caption" tone="muted">
          90 dakikalık oturumlar ve Keşfet’te öne çıkma; kulübün bütün üyeleri yararlanır. Kulübünün sayfasından
          yükseltebilirsin.
        </AppText>
      </View>

      <SimulationNotice text="Gerçek ödeme alınmaz. Seçtiğin plan bu telefonda kaydedilir ve profilinde rozet olarak görünür; ayrıcalıklar Faz 2’de açılacak." />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  hero: {
    gap: spacing.sm,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  currentText: {
    flex: 1,
  },
  periods: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  info: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  inline: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
}));
