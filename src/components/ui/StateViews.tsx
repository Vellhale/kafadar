import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export function LoadingView({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} size="large" />
      {label ? (
        <AppText tone="muted" align="center">
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

type ErrorViewProps = {
  message: string;
  onRetry?: () => void;
  secondaryAction?: { label: string; onPress: () => void };
};

export function ErrorView({ message, onRetry, secondaryAction }: ErrorViewProps) {
  return (
    <View style={styles.center}>
      <AppText variant="heading" align="center">
        Bir sorun oluştu
      </AppText>
      <AppText tone="muted" align="center">
        {message}
      </AppText>
      <View style={styles.actions}>
        {onRetry ? <Button title="Tekrar dene" onPress={onRetry} /> : null}
        {secondaryAction ? (
          <Button title={secondaryAction.label} variant="ghost" onPress={secondaryAction.onPress} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
