import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceChip, Screen, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { useNow } from '@/lib/useNow';
import { colors, radius, spacing } from '@/theme';

import { SESSION_DEFAULT_SLOT, SESSION_DURATIONS, SESSION_JOIN_EARLY_MINUTES, SESSION_TOPIC_MAX_LENGTH } from '../constants';
import { formatSessionDay, formatTimeRange } from '../format';
import { useScheduleSession } from '../queries';
import { buildDayOptions, buildTimeOptions } from '../slots';

type ScheduleSessionScreenProps = {
  clubId: string;
  onScheduled: () => void;
};

export function ScheduleSessionScreen({ clubId, onScheduled }: ScheduleSessionScreenProps) {
  const now = useNow(60_000);
  const schedule = useScheduleSession();
  const [dayStart, setDayStart] = useState<number | null>(null);
  const [startsAt, setStartsAt] = useState<number | null>(null);
  const [duration, setDuration] = useState<number>(SESSION_DURATIONS[SESSION_DURATIONS.length - 1]);
  const [topic, setTopic] = useState('');

  // Seçim geçersizleşirse (gün değişti, saat geçti) varsayılana döner: ilk uygun gün, akşam 21:00 ya da ilk uygun saat
  const days = buildDayOptions(now);
  const day = days.find((option) => option.dayStart === dayStart) ?? days[0];
  const times = buildTimeOptions(day.dayStart, now);
  const available = times.filter((option) => !option.disabled);
  const time =
    available.find((option) => option.startsAt === startsAt) ??
    available.find((option) => option.label === SESSION_DEFAULT_SLOT) ??
    available[0];

  const submit = () => {
    schedule.mutate(
      { clubId, startsAt: time.startsAt, durationMinutes: duration, topic: topic.trim() || null },
      { onSuccess: onScheduled },
    );
  };

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        <>
          {schedule.error ? (
            <AppText variant="caption" tone="danger" align="center">
              {toUserMessage(schedule.error)}
            </AppText>
          ) : null}
          <Button title="Oturumu planla" loading={schedule.isPending} onPress={submit} />
        </>
      }>
      <View style={styles.summary}>
        <View style={styles.summaryIcon}>
          <Ionicons name="mic" size={22} color={colors.onAccent} />
        </View>
        <View style={styles.summaryText}>
          <AppText variant="heading">{formatSessionDay(time.startsAt, now)}</AppText>
          <AppText tone="muted">
            {formatTimeRange(time.startsAt, duration)} · {duration} dk
          </AppText>
          {topic.trim() ? (
            <AppText variant="caption" tone="accent" numberOfLines={1}>
              “{topic.trim()}”
            </AppText>
          ) : null}
        </View>
      </View>

      <Section title="Gün">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {days.map((option) => (
            <ChoiceChip
              key={option.key}
              label={option.label}
              selected={option.dayStart === day.dayStart}
              onPress={() => setDayStart(option.dayStart)}
            />
          ))}
        </ScrollView>
      </Section>

      <Section title="Saat">
        <View style={styles.grid}>
          {times.map((option) => (
            <ChoiceChip
              key={option.key}
              label={option.label}
              selected={option.startsAt === time.startsAt}
              disabled={option.disabled}
              onPress={() => setStartsAt(option.startsAt)}
            />
          ))}
        </View>
      </Section>

      <Section title="Süre">
        <View style={styles.row}>
          {SESSION_DURATIONS.map((minutes) => (
            <ChoiceChip
              key={minutes}
              label={`${minutes} dk`}
              selected={minutes === duration}
              onPress={() => setDuration(minutes)}
            />
          ))}
        </View>
      </Section>

      <TextField
        label="Konu (isteğe bağlı)"
        value={topic}
        onChangeText={setTopic}
        placeholder="Örn. Tenet'in finalini konuşuyoruz"
        maxLength={SESSION_TOPIC_MAX_LENGTH}
        hint={`${topic.length}/${SESSION_TOPIC_MAX_LENGTH}`}
      />

      <AppText variant="caption" tone="subtle">
        Oturum kulüp sayfasında görünür. Sesli odaya başlamadan {SESSION_JOIN_EARLY_MINUTES} dakika önce girilebilir;
        kulübün aynı anda tek bir planlı oturumu olur.
      </AppText>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="overline" tone="muted">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  section: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
