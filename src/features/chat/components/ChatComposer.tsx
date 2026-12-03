import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui';
import { makeStyles, radius, spacing, typography, useColors } from '@/theme';

import { MESSAGE_MAX_LENGTH } from '../constants';

type ChatComposerProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
};

/** Kalan karakter sayısı sınıra bu kadar yaklaşınca görünür */
const COUNTER_THRESHOLD = 200;

export function ChatComposer({ value, onChangeText, onSend }: ChatComposerProps) {
  const colors = useColors();
  const styles = useStyles();
  const canSend = value.trim().length > 0;
  const remaining = MESSAGE_MAX_LENGTH - value.length;

  return (
    <View style={styles.bar}>
      <View style={styles.field}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="Mesaj yaz…"
          placeholderTextColor={colors.textSubtle}
          multiline
          maxLength={MESSAGE_MAX_LENGTH}
          accessibilityLabel="Mesaj"
          style={styles.input}
        />
        {remaining <= COUNTER_THRESHOLD ? (
          <AppText variant="caption" tone={remaining <= 20 ? 'danger' : 'subtle'} style={styles.counter}>
            {remaining}
          </AppText>
        ) : null}
      </View>
      <Pressable
        onPress={onSend}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel="Gönder"
        accessibilityState={{ disabled: !canSend }}
        style={({ pressed }) => [styles.send, !canSend && styles.sendDisabled, pressed && styles.sendPressed]}>
        <Ionicons name="arrow-up" size={20} color={canSend ? colors.onAccent : colors.textSubtle} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  field: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  input: {
    ...typography.body,
    minHeight: 42,
    maxHeight: 120,
    paddingVertical: spacing.sm,
    color: colors.text,
  },
  counter: {
    alignSelf: 'flex-end',
    marginBottom: spacing.xs,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  sendDisabled: {
    backgroundColor: colors.surfaceRaised,
  },
  sendPressed: {
    backgroundColor: colors.accentPressed,
  },
}));
