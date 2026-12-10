import { View } from 'react-native';

import { AppText, ChoiceChip } from '@/components/ui';
import { makeStyles, spacing } from '@/theme';

import type { JoinPolicy } from '../api';

const OPTIONS: { value: JoinPolicy; label: string; hint: string }[] = [
  { value: 'approval', label: 'Onayla katılım', hint: 'Katılmak isteyen istek gönderir; sen ya da moderatörler kabul edersiniz.' },
  { value: 'open', label: 'Herkese açık', hint: 'Yer olduğu sürece herkes doğrudan katılabilir.' },
];

type JoinPolicyPickerProps = {
  value: JoinPolicy;
  onChange: (policy: JoinPolicy) => void;
  disabled?: boolean;
};

/** Kulübün katılım biçimi: kurulurken ve kulüp sayfasında yöneticiye */
export function JoinPolicyPicker({ value, onChange, disabled = false }: JoinPolicyPickerProps) {
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <AppText variant="subhead" tone="muted">
        Katılım
      </AppText>
      <View style={styles.options}>
        {OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            label={option.label}
            selected={value === option.value}
            disabled={disabled}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
      <AppText variant="caption" tone="subtle">
        {OPTIONS.find((option) => option.value === value)?.hint}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  root: {
    gap: spacing.sm,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
