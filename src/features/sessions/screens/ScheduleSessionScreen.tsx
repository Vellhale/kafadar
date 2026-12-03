import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText, Button, ChoiceChip, Screen, TextField } from '@/components/ui';
import { Poster } from '@/features/taste/components/Poster';
import { formatTitleDetails } from '@/features/taste/format';
import { toUserMessage } from '@/lib/errors';
import { useNow } from '@/lib/useNow';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { SessionFilm } from '../api';
import { FilmPicker } from '../components/FilmPicker';
import { SESSION_DEFAULT_SLOT, SESSION_DURATIONS, SESSION_JOIN_EARLY_MINUTES, SESSION_TOPIC_MAX_LENGTH } from '../constants';
import { formatSessionDay, formatTimeRange } from '../format';
import { useScheduleSession } from '../queries';
import { buildDayOptions, buildTimeOptions } from '../slots';

type ScheduleSessionScreenProps = {
  clubId: string;
  onScheduled: () => void;
};

export function ScheduleSessionScreen({ clubId, onScheduled }: ScheduleSessionScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const now = useNow(60_000);
  const schedule = useScheduleSession();
  const [dayStart, setDayStart] = useState<number | null>(null);
  const [startsAt, setStartsAt] = useState<number | null>(null);
  const [duration, setDuration] = useState<number>(SESSION_DURATIONS[SESSION_DURATIONS.length - 1]);
  const [topic, setTopic] = useState('');
  const [film, setFilm] = useState<SessionFilm | null>(null);
  const [pickingFilm, setPickingFilm] = useState(false);
  const filmDetails = film ? formatTitleDetails(film) : '';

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
      { clubId, startsAt: time.startsAt, durationMinutes: duration, topic: topic.trim() || null, titleId: film?.id ?? null },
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
          {film ? (
            <AppText variant="caption" tone="accent" numberOfLines={1}>
              Film: {film.title}
            </AppText>
          ) : null}
          {topic.trim() ? (
            <AppText variant="caption" tone="accent" numberOfLines={1}>
              “{topic.trim()}”
            </AppText>
          ) : null}
        </View>
      </View>

      <Section title="Film">
        {film ? (
          <View style={styles.filmCard}>
            <Poster title={film} width={44} />
            <View style={styles.filmText}>
              <AppText variant="bodyStrong" numberOfLines={2}>
                {film.title}
              </AppText>
              {filmDetails ? (
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {filmDetails}
                </AppText>
              ) : null}
            </View>
            <Button title="Değiştir" variant="secondary" size="sm" onPress={() => setPickingFilm(true)} />
            <Pressable
              onPress={() => setFilm(null)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Filmi kaldır">
              <Ionicons name="close" size={20} color={colors.textSubtle} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setPickingFilm(true)}
            accessibilityRole="button"
            accessibilityLabel="Film seç"
            style={({ pressed }) => [styles.filmCard, styles.filmEmpty, pressed && styles.pressed]}>
            <Ionicons name="film-outline" size={24} color={colors.accentText} />
            <View style={styles.filmText}>
              <AppText variant="bodyStrong">Film seç</AppText>
              <AppText variant="caption" tone="muted">
                Herkes oturumdan önce kendi zamanında izler (isteğe bağlı)
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
          </Pressable>
        )}
      </Section>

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

      <FilmPicker visible={pickingFilm} onSelect={setFilm} onClose={() => setPickingFilm(false)} />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <AppText variant="overline" tone="muted">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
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
  filmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filmEmpty: {
    borderStyle: 'dashed',
    paddingVertical: spacing.lg,
  },
  filmText: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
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
}));
