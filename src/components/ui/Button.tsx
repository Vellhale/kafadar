import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, radius, spacing, useColors, type Colors } from '@/theme';

import { hapticTap } from '@/lib/haptics';

import { AppText } from './AppText';
import { PressableScale, type PressableScaleProps } from './PressableScale';

/**
 * 'primary': ekranın tek ana eylemi · 'secondary': nötr dolgu · 'tinted': vurgu renginde yumuşak dolgu ·
 * 'ghost': yalnızca yazı · 'danger': hesabı silmek gibi geri alınamaz eylemler
 */
type Variant = 'primary' | 'secondary' | 'tinted' | 'ghost' | 'danger';
type Size = 'md' | 'sm';

export type ButtonProps = Omit<PressableScaleProps, 'children' | 'style'> & {
  title: string;
  variant?: Variant;
  /** 'sm': kartların içindeki küçük hap buton */
  size?: Size;
  icon?: ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const labelColors = (colors: Colors): Record<Variant, string> => ({
  primary: colors.onAccent,
  secondary: colors.text,
  tinted: colors.accentText,
  ghost: colors.accentText,
  danger: colors.onDanger,
});

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  style,
  onPress,
  ...rest
}: ButtonProps) {
  const variantStyle = useVariantStyle();
  const labelColor = labelColors(useColors());
  const isDisabled = Boolean(disabled) || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={(event) => {
        hapticTap();
        onPress?.(event);
      }}
      // Küçük butonun görünen yüksekliği 36; dokunma alanı 44'e tamamlanır
      hitSlop={size === 'sm' ? 4 : undefined}
      style={[styles.base, size === 'sm' && styles.small, variantStyle[variant], isDisabled && styles.disabled, style]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={labelColor[variant]} size={size === 'sm' ? 'small' : undefined} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 15 : 19} color={labelColor[variant]} /> : null}
          <AppText
            variant={size === 'sm' ? 'subhead' : 'bodyStrong'}
            numberOfLines={1}
            style={[styles.label, { color: labelColor[variant] }]}>
            {title}
          </AppText>
        </>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  small: {
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs + 2,
  },
  label: {
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
});

const useVariantStyle = makeStyles((colors) => ({
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.fill },
  tinted: { backgroundColor: colors.accentSoft },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: colors.danger },
}));
