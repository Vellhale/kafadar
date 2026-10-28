import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type ChoiceChipProps = {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** Seçenek listelerindeki seçilebilir hap (gün, saat, süre gibi) */
export function ChoiceChip({ label, selected, disabled = false, onPress }: ChoiceChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.base,
        selected && styles.selected,
        disabled && styles.disabled,
        pressed && !selected && styles.pressed,
      ]}>
      <AppText variant="caption" style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: 64,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  selected: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  disabled: {
    opacity: 0.35,
  },
  pressed: {
    backgroundColor: colors.surface,
  },
  label: {
    fontWeight: '700',
    color: colors.text,
  },
  selectedLabel: {
    color: colors.onAccent,
  },
});
