import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionSheet, AppText, Button, Chip, LoadingView, Screen } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { useNow } from '@/lib/useNow';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { MEMBERSHIPS } from '../catalog';
import { SimulationNotice } from '../components/SimulationNotice';
import { currentPeriodEnd, hasSimulatedPurchases } from '../entitlements';
import { formatPlanPrice } from '../pricing';
import { useActiveMembership, useEntitlements, useResetSimulation, useSetAutoRenew } from '../queries';

type ManageMembershipScreenProps = {
  onChangePlan: () => void;
};

const METHOD_LABELS = { google_play: 'Google Play', card: 'Kart · iyzico' } as const;

/** Simüle üyeliğin ayrıntıları: yenilemeyi aç / kapat, planı değiştir, simülasyonu sıfırla */
export function ManageMembershipScreen({ onChangePlan }: ManageMembershipScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const entitlements = useEntitlements();
  const membership = useActiveMembership();
  const now = useNow(60_000);
  const autoRenew = useSetAutoRenew();
  const reset = useResetSimulation();
  const [sheet, setSheet] = useState<'cancel' | 'reset' | null>(null);

  if (entitlements.isPending) return <LoadingView />;

  const canReset = entitlements.data ? hasSimulatedPurchases(entitlements.data) : false;
  const error = autoRenew.error ?? reset.error;
  const periodEnd = membership
    ? membership.endsAt
      ? Date.parse(membership.endsAt)
      : currentPeriodEnd(membership, now)
    : null;

  return (
    <Screen scroll edges={['bottom']}>
      {membership && periodEnd !== null ? (
        <>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <AppText variant="heading" style={styles.cardTitle}>
                {MEMBERSHIPS[membership.tier].name}
              </AppText>
              <Chip label="Simülasyon" tone="accent" />
            </View>
            <DetailRow
              label="Plan"
              value={`${membership.period === 'monthly' ? 'Aylık' : 'Yıllık'} · ${formatPlanPrice(
                MEMBERSHIPS[membership.tier].prices[membership.period],
                membership.period,
              )}`}
            />
            <DetailRow label="Başlangıç" value={formatDate(Date.parse(membership.startedAt))} />
            <DetailRow label={membership.endsAt ? 'Bitiş' : 'Yenilenme'} value={formatDate(periodEnd)} />
            <DetailRow label="Ödeme yöntemi" value={METHOD_LABELS[membership.method]} />
            {membership.endsAt ? (
              <AppText variant="caption" tone="muted">
                Yenileme kapalı: üyeliğin {formatDate(periodEnd)} tarihine kadar sürer.
              </AppText>
            ) : null}
          </View>

          <Button title="Planı değiştir" variant="secondary" onPress={onChangePlan} />
          {membership.endsAt ? (
            <Button
              title="Yenilemeyi aç"
              variant="ghost"
              loading={autoRenew.isPending}
              onPress={() => autoRenew.mutate(true)}
            />
          ) : (
            <Button title="Yenilemeyi kapat" variant="ghost" onPress={() => setSheet('cancel')} />
          )}
        </>
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="diamond-outline" size={28} color={colors.accentText} />
          </View>
          <AppText variant="heading" align="center">
            Aktif bir üyeliğin yok
          </AppText>
          <AppText tone="muted" align="center">
            Plus ile {MEMBERSHIPS.plus.clubLimit}, VIP ile sınırsız kulübe üye olabilirsin.
          </AppText>
          <Button title="Planları gör" onPress={onChangePlan} style={styles.emptyButton} />
        </View>
      )}

      <SimulationNotice text="Ödeme alınmadı ve ayrıcalıklar Faz 2’de açılacak. Gerçek abonelikte yenileme Google Play ya da iyzico üzerinden yönetilir." />
      {error ? <AppText tone="danger">{toUserMessage(error)}</AppText> : null}
      {canReset ? (
        <Button
          title="Simülasyonu sıfırla"
          variant="ghost"
          size="sm"
          loading={reset.isPending}
          onPress={() => setSheet('reset')}
          style={styles.reset}
        />
      ) : null}

      <ActionSheet
        visible={sheet === 'cancel'}
        title="Yenileme kapatılsın mı?"
        message={periodEnd !== null ? `Üyeliğin ${formatDate(periodEnd)} tarihine kadar sürer, sonra yenilenmez.` : undefined}
        options={[
          {
            label: 'Yenilemeyi kapat',
            icon: 'close-circle-outline',
            destructive: true,
            onPress: () => {
              setSheet(null);
              autoRenew.mutate(false);
            },
          },
        ]}
        onClose={() => setSheet(null)}
      />
      <ActionSheet
        visible={sheet === 'reset'}
        title="Simülasyon sıfırlansın mı?"
        message="Bu telefondaki simüle üyelik, kulüp yükseltmeleri ve özel kulüp katılımları silinir. Reklam ödülü kalır."
        options={[
          {
            label: 'Sıfırla',
            icon: 'refresh',
            destructive: true,
            onPress: () => {
              setSheet(null);
              reset.mutate();
            },
          },
        ]}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <AppText tone="muted">{label}</AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  cardTitle: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  emptyButton: {
    alignSelf: 'stretch',
  },
  reset: {
    alignSelf: 'center',
  },
}));
