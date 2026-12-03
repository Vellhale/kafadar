import { ActivityIndicator, View } from 'react-native';

import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export function LoadingView({ label }: { label?: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accentText} size="large" />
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
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <AppText variant="title2" align="center">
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

const useStyles = makeStyles((colors) => ({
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
}));
