
import { makeStyles, radius, spacing } from '@/theme';

import { hapticSelection } from '@/lib/haptics';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type ChoiceChipProps = {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** Seçenek listelerindeki seçilebilir hap (gün, saat, süre gibi) */
export function ChoiceChip({ label, selected, disabled = false, onPress }: ChoiceChipProps) {
  const styles = useStyles();
  return (
    <PressableScale
      onPress={() => {
        if (!selected) hapticSelection();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      // Görünen yükseklik 40; dokunma alanı 44'e tamamlanır
      hitSlop={2}
      style={[styles.base, selected && styles.selected, disabled && styles.disabled]}>
      <AppText variant="subhead" style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  base: {
    minWidth: 64,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.fill,
  },
  selected: {
    backgroundColor: colors.accent,
  },
  disabled: {
    opacity: 0.35,
  },
  label: {
    fontWeight: '600',
    color: colors.text,
  },
  selectedLabel: {
    fontWeight: '700',
    color: colors.onAccent,
  },
}));
