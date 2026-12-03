import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, ErrorView, Screen } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { findPrivateClub, MEMBERSHIPS } from '../catalog';
import { SimulationNotice } from '../components/SimulationNotice';
import { describePurchase } from '../items';
import { formatPlanPrice, formatPrice } from '../pricing';
import { usePurchase } from '../queries';
import type { PaymentMethod, PurchaseItem } from '../types';

type CheckoutScreenProps = {
  item: PurchaseItem;
  onDone: () => void;
};

const METHODS: { id: PaymentMethod; icon: ComponentProps<typeof Ionicons>['name']; title: string; body: string }[] = [
  {
    id: 'google_play',
    icon: 'logo-google-playstore',
    title: 'Google Play',
    body: 'Google hesabındaki ödeme yöntemiyle; aboneliği Play Store’dan da yönetebilirsin.',
  },
  {
    id: 'card',
    icon: 'card-outline',
    title: 'Kart · iyzico',
    body: 'Kart bilgilerin iyzico’nun güvenli ödeme sayfasında alınır; Kafadar’da saklanmaz.',
  },
];

/** Sipariş özeti ve ödeme yöntemi; ödeme Faz 1'de simüle edilir, kart bilgisi istenmez. */
export function CheckoutScreen({ item, onDone }: CheckoutScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const purchase = usePurchase();
  const [method, setMethod] = useState<PaymentMethod>('google_play');
  const summary = describePurchase(item);

  if (!summary) return <ErrorView message="Bu ürün bulunamadı." secondaryAction={{ label: 'Geri dön', onPress: onDone }} />;
  if (purchase.data?.status === 'completed') return <PurchaseSuccess item={item} onDone={onDone} />;

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        <Button
          title={`Satın almayı simüle et · ${formatPrice(summary.price)}`}
          loading={purchase.isPending}
          onPress={() => purchase.mutate({ item, method })}
        />
      }>
      <View style={styles.card}>
        <AppText variant="overline" tone="muted">
          Sipariş özeti
        </AppText>
        <AppText variant="heading">{summary.title}</AppText>
        <AppText variant="caption" tone="muted">
          {summary.subtitle}
        </AppText>
        <View style={styles.divider} />
        <View style={styles.row}>
          <AppText tone="muted">{summary.period === 'monthly' ? 'Aylık abonelik' : 'Yıllık abonelik'}</AppText>
          <AppText variant="bodyStrong">{formatPlanPrice(summary.price, summary.period)}</AppText>
        </View>
        <AppText variant="caption" tone="subtle">
          Her dönemin sonunda otomatik yenilenir; yenilemeyi istediğin zaman kapatabilirsin.
        </AppText>
      </View>

      <View style={styles.methods}>
        <AppText variant="overline" tone="muted">
          Ödeme yöntemi
        </AppText>
        {METHODS.map((option) => {
          const selected = option.id === method;
          return (
            <Pressable
              key={option.id}
              onPress={() => setMethod(option.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={option.title}
              style={({ pressed }) => [styles.method, selected && styles.methodSelected, pressed && styles.pressed]}>
              <Ionicons name={option.icon} size={22} color={colors.text} />
              <View style={styles.methodText}>
                <AppText variant="bodyStrong">{option.title}</AppText>
                <AppText variant="caption" tone="muted">
                  {option.body}
                </AppText>
              </View>
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={selected ? colors.accentText : colors.textSubtle}
              />
            </Pressable>
          );
        })}
      </View>

      <SimulationNotice text="Gerçek ödeme alınmaz ve kart bilgisi istenmez. Satın alma yalnızca bu telefonda kaydedilir." />
      {purchase.data?.status === 'cancelled' ? (
        <AppText tone="muted">Ödeme tamamlanmadı; istediğin zaman yeniden deneyebilirsin.</AppText>
      ) : null}
      {purchase.error ? <AppText tone="danger">{toUserMessage(purchase.error)}</AppText> : null}
    </Screen>
  );
}

function PurchaseSuccess({ item, onDone }: CheckoutScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const { title, body } = successCopy(item);
  return (
    <Screen edges={['bottom']} footer={<Button title="Tamam" onPress={onDone} />} contentStyle={styles.success}>
      <View style={styles.successIcon}>
        <Ionicons name="checkmark" size={32} color={colors.onAccent} />
      </View>
      <AppText variant="title" align="center">
        {title}
      </AppText>
      <AppText tone="muted" align="center">
        {body}
      </AppText>
    </Screen>
  );
}

function successCopy(item: PurchaseItem): { title: string; body: string } {
  const simulated = 'Bu bir simülasyondu: ödeme alınmadı.';
  switch (item.kind) {
    case 'membership':
      return {
        title: MEMBERSHIPS[item.tier].welcome,
        body: `${simulated} Profilinde rozetin görünür; ayrıcalıklar Faz 2’de açılacak.`,
      };
    case 'club_upgrade':
      return {
        title: 'Kulübün artık premium',
        body: `${simulated} Kulüp sayfasında görünür; 90 dakikalık oturumlar Faz 2’de açılacak.`,
      };
    case 'private_club': {
      const club = findPrivateClub(item.clubId);
      return {
        title: club ? `${club.name} kulübüne katıldın` : 'Özel kulübe katıldın',
        body: `${simulated} Özel kulüpler Faz 2’de açılacak; o zaman sohbet ve oturumlarına buradan gireceksin.`,
      };
    }
  }
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.sm,
    backgroundColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  methods: {
    gap: spacing.sm,
  },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  methodSelected: {
    borderColor: colors.accent,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  methodText: {
    flex: 1,
    gap: 2,
  },
  success: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
}));
