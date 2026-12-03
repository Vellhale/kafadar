import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { PROGRESS_STEPS, progressIndexForRoute } from '../steps';

type OnboardingHeaderProps = {
  routeName: string;
  canGoBack: boolean;
  onBack: () => void;
};

export function OnboardingHeader({ routeName, canGoBack, onBack }: OnboardingHeaderProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const current = progressIndexForRoute(routeName);

  const confirmSignOut = () => {
    Alert.alert('Çıkış yapılsın mı?', 'İlerlemen kaydedildi; tekrar giriş yaptığında kaldığın yerden devam edersin.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış yap', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.row}>
        <View style={styles.side}>
          {canGoBack ? (
            <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri">
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
        <AppText variant="caption" tone="muted">
          Adım {current + 1}/{PROGRESS_STEPS.length} · {PROGRESS_STEPS[current]}
        </AppText>
        <View style={[styles.side, styles.sideEnd]}>
          <Pressable onPress={confirmSignOut} hitSlop={12} accessibilityRole="button">
            <AppText variant="caption" tone="subtle">
              Çıkış
            </AppText>
          </Pressable>
        </View>
      </View>
      <View style={styles.segments}>
        {PROGRESS_STEPS.map((label, index) => (
          <View key={label} style={[styles.segment, index <= current && styles.segmentActive]} />
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
  },
  side: {
    width: 56,
  },
  sideEnd: {
    alignItems: 'flex-end',
  },
  segments: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  segmentActive: {
    backgroundColor: colors.accent,
  },
}));
