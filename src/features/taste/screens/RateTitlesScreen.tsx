import { SectionList, StyleSheet, View } from 'react-native';

import { AppText, Button, ErrorView, LoadingView, ProgressBar, Screen } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, spacing } from '@/theme';

import type { RatingCandidate } from '../api';
import { TitleRatingRow } from '../components/TitleRatingRow';
import { MIN_RATINGS } from '../constants';
import { useRateTitle, useRatingCandidates, useRatingCounts } from '../queries';

type RateTitlesScreenProps = {
  onContinue: () => void;
  /** Uygulama içinde (onboarding dışında) "Bitti" gibi farklı bir metin */
  continueLabel?: string;
  /** Liste başındaki tanıtım metni; üstte navigasyon başlığı varsa gizlenebilir */
  showIntro?: boolean;
};

export function RateTitlesScreen({ onContinue, continueLabel = 'Devam et', showIntro = true }: RateTitlesScreenProps) {
  const styles = useStyles();
  const candidates = useRatingCandidates();
  const counts = useRatingCounts();
  const rate = useRateTitle();

  if (candidates.isPending || counts.isPending) return <LoadingView label="Filmler yükleniyor…" />;
  if (candidates.isError || counts.isError) {
    return (
      <ErrorView
        message={toUserMessage(candidates.error ?? counts.error)}
        onRetry={() => {
          void candidates.refetch();
          void counts.refetch();
        }}
      />
    );
  }

  const rated = counts.data.rated;
  const remaining = Math.max(0, MIN_RATINGS - rated);

  return (
    <Screen
      edges={['bottom']}
      contentStyle={styles.content}
      footer={
        <>
          {rate.isError ? (
            <AppText variant="caption" tone="danger" align="center">
              Son puan kaydedilemedi, tekrar dene.
            </AppText>
          ) : null}
          <Button
            title={remaining > 0 ? `${remaining} puan daha` : continueLabel}
            disabled={remaining > 0}
            onPress={onContinue}
          />
        </>
      }>
      <View style={styles.progress}>
        <View style={styles.progressLabel}>
          <AppText variant="caption" tone="muted">
            Puanladığın
          </AppText>
          <AppText variant="caption" tone={remaining === 0 ? 'success' : 'default'}>
            {rated} / {MIN_RATINGS}
          </AppText>
        </View>
        <ProgressBar value={rated / MIN_RATINGS} />
      </View>

      <SectionList
        sections={buildSections(candidates.data)}
        keyExtractor={(item) => String(item.title.id)}
        ListHeaderComponent={
          showIntro ? (
            <View style={styles.header}>
              <AppText variant="title">Zevkini tanıyalım</AppText>
              <AppText tone="muted">
                İzlediğin filmleri puanla, izlemediklerini geç. Ne kadar çok puanlarsan önerilen kulüpler ve kafadarlar o
                kadar isabetli olur.
              </AppText>
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <AppText variant="overline" tone="muted" style={styles.sectionHeader}>
            {section.title}
          </AppText>
        )}
        renderItem={({ item }) => (
          <TitleRatingRow candidate={item} onRate={(rating) => rate.mutate({ titleId: item.title.id, rating })} />
        )}
        ItemSeparatorComponent={Separator}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function buildSections(candidates: RatingCandidate[]) {
  const imported = candidates.filter((candidate) => candidate.imported);
  const pool = candidates.filter((candidate) => !candidate.imported);
  return [
    ...(imported.length > 0 ? [{ title: 'İzlediklerin (içe aktarıldı)', data: imported }] : []),
    { title: 'Popüler filmler', data: pool },
  ];
}

function Separator() {
  const styles = useStyles();
  return <View style={styles.separator} />;
}

const useStyles = makeStyles((colors) => ({
  content: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    gap: 0,
  },
  progress: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  progressLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  list: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  header: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  sectionHeader: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
}));
