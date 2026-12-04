import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { makeStyles, spacing } from '@/theme';

import { KeyboardAvoidingContainer } from './KeyboardAvoidingContainer';
import { RefreshableScrollView } from './RefreshableScrollView';

type ScreenProps = {
  children: ReactNode;
  /** İçerik kaydırılabilir olsun mu (formlar, akışlar ve uzun metinler için). */
  scroll?: boolean;
  /** Altta sabit duran alan (ana eylem butonları). */
  footer?: ReactNode;
  /** Üstte navigasyon başlığı ya da altta sekme çubuğu varsa ilgili kenar çıkarılmalı. */
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  /** Aşağı çekip yenileme (yalnızca `scroll` ile) */
  refreshing?: boolean;
  onRefresh?: () => void;
};

export function Screen({
  children,
  scroll = false,
  footer,
  edges = ['top', 'bottom'],
  contentStyle,
  refreshing = false,
  onRefresh,
}: ScreenProps) {
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <KeyboardAvoidingContainer>
        {scroll ? (
          onRefresh ? (
            <RefreshableScrollView
              refreshing={refreshing}
              onRefresh={onRefresh}
              contentContainerStyle={[styles.content, contentStyle]}>
              {children}
            </RefreshableScrollView>
          ) : (
            <ScrollView
              style={styles.fill}
              contentContainerStyle={[styles.content, contentStyle]}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          )
        ) : (
          <View style={[styles.fill, styles.content, contentStyle]}>{children}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingContainer>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
}));
