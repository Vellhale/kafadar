import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/components/ui';
import { useMyProfile } from '@/features/profile/queries';
import { useRatingCounts } from '@/features/taste/queries';
import { toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';

import { useCompleteOnboarding } from '../queries';

type OnboardingCompleteScreenProps = {
  onRateMore: () => void;
};

export function OnboardingCompleteScreen({ onRateMore }: OnboardingCompleteScreenProps) {
  const profile = useMyProfile();
  const counts = useRatingCounts();
  const complete = useCompleteOnboarding();

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        <>
          <Button title="Kafadar'a başla" loading={complete.isPending} onPress={() => complete.mutate()} />
          <Button title="Biraz daha puanla" variant="ghost" onPress={onRateMore} />
        </>
      }>
      <View style={styles.icon}>
        <Ionicons name="sparkles" size={28} color={colors.onAccent} />
      </View>
      <View style={styles.header}>
        <AppText variant="title">Profilin hazır!</AppText>
        <AppText tone="muted">Kulübünü kurmak için ihtiyacımız olan her şey tamam.</AppText>
      </View>

      <View style={styles.card}>
        <SummaryRow icon="shield-checkmark-outline" text="18+ doğrulandı" />
        <SummaryRow icon="person-outline" text={`@${profile.data?.username ?? ''}`} />
        <SummaryRow icon="star-outline" text={`${counts.data?.rated ?? 0} başlık puanladın`} />
      </View>

      <View style={styles.header}>
        <AppText variant="heading">Sırada ne var?</AppText>
        <AppText tone="muted">
          Puanlarını, ortak izlediğiniz filmler üzerinden diğer üyelerle karşılaştırıp seni zevkine en yakın 4–6 kişilik
          bir kulübe yerleştireceğiz. Kulübün kurulunca ilk filmi ve oturum saatini birlikte göreceksiniz.
        </AppText>
      </View>

      {complete.error ? <AppText tone="danger">{toUserMessage(complete.error)}</AppText> : null}
    </Screen>
  );
}

function SummaryRow({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.summaryRow}>
      <Ionicons name={icon} size={20} color={colors.success} />
      <AppText>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    gap: spacing.sm,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
