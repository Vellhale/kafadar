import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

export type ActionSheetOption = {
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Engelle, sil gibi geri alınması zor eylemler kırmızı görünür */
  destructive?: boolean;
  onPress: () => void;
};

type ActionSheetProps = {
  visible: boolean;
  title?: string;
  message?: string;
  options: ActionSheetOption[];
  onClose: () => void;
  cancelLabel?: string;
};

/**
 * Alttan açılan seçenek listesi. Android'deki Alert en fazla üç buton gösterdiği
 * ve web'de çalışmadığı için uzun listeler ve onaylar bununla sorulur.
 */
export function ActionSheet({ visible, title, message, options, onClose, cancelLabel = 'Vazgeç' }: ActionSheetProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          {title || message ? (
            <View style={styles.header}>
              {title ? (
                <AppText variant="heading" align="center">
                  {title}
                </AppText>
              ) : null}
              {message ? (
                <AppText variant="caption" tone="muted" align="center">
                  {message}
                </AppText>
              ) : null}
            </View>
          ) : null}

          {options.map((option) => {
            const color = option.destructive ? colors.danger : colors.text;
            return (
              <Pressable
                key={option.label}
                onPress={option.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                {option.icon ? <Ionicons name={option.icon} size={20} color={color} /> : null}
                <AppText variant="bodyStrong" style={{ color }}>
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, styles.cancel, pressed && styles.pressed]}>
            <AppText variant="bodyStrong" tone="muted">
              {cancelLabel}
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  sheet: {
    gap: spacing.xs,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderTopLeftRadius: radius.lg + 8,
    borderTopRightRadius: radius.lg + 8,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  cancel: {
    justifyContent: 'center',
    marginTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderRadius: 0,
  },
}));
