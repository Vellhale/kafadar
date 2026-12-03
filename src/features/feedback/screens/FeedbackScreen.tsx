import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceChip, Screen, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { spacing, useColors } from '@/theme';

import { useSendFeedback } from '../queries';
import { FEEDBACK_CATEGORIES, FEEDBACK_MAX_LENGTH, feedbackSchema, type FeedbackCategory, type FeedbackValues } from '../schema';

type FeedbackScreenProps = {
  onDone: () => void;
};

export function FeedbackScreen({ onDone }: FeedbackScreenProps) {
  const colors = useColors();
  const send = useSendFeedback();
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof FeedbackValues, string>>>({});

  if (send.isSuccess) {
    return (
      <Screen edges={['bottom']} footer={<Button title="Tamam" onPress={onDone} />}>
        <View style={styles.thanks}>
          <Ionicons name="heart" size={44} color={colors.accentText} />
          <AppText variant="title">Teşekkürler!</AppText>
          <AppText tone="muted" align="center">
            Mesajın bize ulaştı. Kafadar’ı birlikte daha iyi yapıyoruz.
          </AppText>
        </View>
      </Screen>
    );
  }

  const handleSubmit = () => {
    const parsed = feedbackSchema.safeParse({ category, body });
    if (!parsed.success) {
      setErrors(fieldErrors<keyof FeedbackValues>(parsed.error));
      return;
    }
    setErrors({});
    send.mutate(parsed.data);
  };

  const placeholder = FEEDBACK_CATEGORIES.find((option) => option.value === category)?.placeholder ?? 'Aklındakini yaz…';

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={<Button title="Gönder" loading={send.isPending} onPress={handleSubmit} />}>
      <AppText tone="muted">
        Bir hata mı buldun, bir fikrin mi var? Yaz, doğrudan bize ulaşsın. Mesajın hesabınla ve uygulamanın
        sürümüyle birlikte kaydedilir.
      </AppText>

      <View style={styles.section}>
        <AppText variant="overline" tone="muted">
          Ne hakkında?
        </AppText>
        <View style={styles.chips}>
          {FEEDBACK_CATEGORIES.map((option) => (
            <ChoiceChip
              key={option.value}
              label={option.label}
              selected={category === option.value}
              onPress={() => setCategory(option.value)}
            />
          ))}
        </View>
        {errors.category ? (
          <AppText variant="caption" tone="danger">
            {errors.category}
          </AppText>
        ) : null}
      </View>

      <TextField
        label="Mesajın"
        value={body}
        onChangeText={setBody}
        error={errors.body}
        hint={`${body.length}/${FEEDBACK_MAX_LENGTH}`}
        placeholder={placeholder}
        multiline
        maxLength={FEEDBACK_MAX_LENGTH}
        style={styles.body}
      />

      {send.error ? <AppText tone="danger">{toUserMessage(send.error)}</AppText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  body: {
    minHeight: 140,
    textAlignVertical: 'top',
  },
  thanks: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
});
