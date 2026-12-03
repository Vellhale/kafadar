import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, LoadingView, ProgressBar, Screen } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { ImportSummary } from '../api';
import { formatRating } from '../components/RatingStars';
import { parseTasteCsv } from '../csv/parseTasteCsv';
import { CsvTooLargeError, pickCsvFile } from '../csv/pickCsvFile';
import { UnsupportedCsvError, type ImportSource, type ParsedImport } from '../csv/types';
import { useImportRatings } from '../queries';

type Preview = { kind: 'preview'; fileName: string; parsed: ParsedImport };

type Phase =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | Preview
  | { kind: 'importing'; done: number; total: number }
  | { kind: 'done'; summary: ImportSummary };

const SOURCE_LABEL: Record<ImportSource, string> = { letterboxd: 'Letterboxd', netflix: 'Netflix' };

const GUIDES: Record<ImportSource, { title: string; steps: string[] }> = {
  letterboxd: {
    title: "Letterboxd'dan aktar",
    steps: [
      'letterboxd.com’da Settings → Import & Export sayfasını aç.',
      '“Export your data” ile .zip dosyasını indir ve aç.',
      'İçindeki ratings.csv dosyasını seç (diary.csv veya watched.csv da olur).',
    ],
  },
  netflix: {
    title: 'Netflix geçmişini yükle',
    steps: [
      'netflix.com’da Hesap → Profiller → profilin → İzleme etkinliği sayfasını aç.',
      'Sayfanın altındaki “Tümünü indir” bağlantısına dokun.',
      'İnen NetflixViewingHistory.csv dosyasını seç.',
    ],
  },
};

type CsvImportScreenProps = {
  /** Kullanıcının seçtiği kaynak; yalnızca yönergeleri belirler, dosya türü içerikten tanınır. */
  source: ImportSource;
  onContinue: () => void;
};

export function CsvImportScreen({ source, onContinue }: CsvImportScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState<string | null>(null);
  const importRatings = useImportRatings();
  const guide = GUIDES[source];

  const handlePick = async () => {
    setError(null);
    setPhase({ kind: 'reading' });
    try {
      const file = await pickCsvFile();
      if (!file) {
        setPhase({ kind: 'idle' });
        return;
      }
      const parsed = parseTasteCsv(file.text);
      if (parsed.items.length === 0) {
        setError('Dosyada içe aktarılacak kayıt bulunamadı.');
        setPhase({ kind: 'idle' });
        return;
      }
      setPhase({ kind: 'preview', fileName: file.name, parsed });
    } catch (pickError) {
      setError(describeFileError(pickError));
      setPhase({ kind: 'idle' });
    }
  };

  const handleImport = (preview: Preview) => {
    setError(null);
    setPhase({ kind: 'importing', done: 0, total: preview.parsed.items.length });
    importRatings.mutate(
      { parsed: preview.parsed, onProgress: (done, total) => setPhase({ kind: 'importing', done, total }) },
      {
        onSuccess: (summary) => setPhase({ kind: 'done', summary }),
        onError: (importError) => {
          // Başarılı parçalar kaydedildi; tekrar denemek güvenli (sunucu upsert yapar).
          setError(toUserMessage(importError));
          setPhase(preview);
        },
      },
    );
  };

  if (phase.kind === 'reading') return <LoadingView label="Dosya okunuyor…" />;

  if (phase.kind === 'importing') {
    return (
      <Screen edges={['bottom']} contentStyle={styles.centered}>
        <AppText variant="heading" align="center">
          Aktarılıyor…
        </AppText>
        <ProgressBar value={phase.total === 0 ? 0 : phase.done / phase.total} />
        <AppText tone="muted" align="center">
          {phase.done} / {phase.total} başlık
        </AppText>
      </Screen>
    );
  }

  if (phase.kind === 'done') {
    const { saved, rated } = phase.summary;
    return (
      <Screen edges={['bottom']} footer={<Button title="Devam et" onPress={onContinue} />}>
        <View style={styles.doneIcon}>
          <Ionicons name="checkmark" size={30} color={colors.onAccent} />
        </View>
        <AppText variant="title">Aktarım tamamlandı</AppText>
        <AppText tone="muted">
          {saved} başlık kütüphanene eklendi{rated > 0 ? `, ${rated} tanesi puanlı` : ''}.
          {rated === 0 ? ' Sıradaki adımda izlediklerinden birkaçını puanlayacaksın.' : ''}
        </AppText>
      </Screen>
    );
  }

  if (phase.kind === 'preview') {
    const { parsed, fileName } = phase;
    return (
      <Screen
        scroll
        edges={['bottom']}
        footer={
          <>
            <Button title={`${parsed.items.length} başlığı içe aktar`} onPress={() => handleImport(phase)} />
            <Button title="Başka dosya seç" variant="ghost" onPress={handlePick} />
          </>
        }>
        <AppText variant="title">Dosya hazır</AppText>
        <View style={styles.card}>
          <AppText variant="overline" tone="accent">
            {SOURCE_LABEL[parsed.source]} · {fileName}
          </AppText>
          <AppText variant="heading">{parsed.items.length} başlık bulundu</AppText>
          <AppText tone="muted">
            {parsed.ratedCount > 0
              ? `${parsed.ratedCount} tanesi puanlı.`
              : 'Dosyada puan yok; aktardıktan sonra izlediklerinden birkaçını puanlayacaksın.'}
          </AppText>
          {parsed.source !== source ? (
            <AppText variant="caption" tone="muted">
              Bu bir {SOURCE_LABEL[parsed.source]} dosyası, o şekilde aktarılacak.
            </AppText>
          ) : null}
        </View>

        <View style={styles.sample}>
          {parsed.items.slice(0, 5).map((item) => (
            <View key={`${item.kind}|${item.title}|${item.year ?? ''}`} style={styles.sampleRow}>
              <AppText numberOfLines={1} style={styles.sampleTitle}>
                {item.title}
                {item.year ? ` (${item.year})` : ''}
              </AppText>
              <AppText variant="caption" tone={item.rating === null ? 'subtle' : 'accent'}>
                {item.rating === null ? 'izlendi' : `★ ${formatRating(item.rating)}`}
              </AppText>
            </View>
          ))}
          {parsed.items.length > 5 ? (
            <AppText variant="caption" tone="subtle">
              ve {parsed.items.length - 5} başlık daha
            </AppText>
          ) : null}
        </View>

        {error ? <AppText tone="danger">{error}</AppText> : null}
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']} footer={<Button title="CSV dosyasını seç" onPress={handlePick} />}>
      <AppText variant="title">{guide.title}</AppText>
      <View style={styles.card}>
        {guide.steps.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <AppText variant="caption" tone="accent">
                {index + 1}
              </AppText>
            </View>
            <AppText style={styles.stepText}>{step}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" tone="subtle">
        Dosya cihazında okunur; yalnızca başlıklar, yıllar ve puanlar sunucuya gönderilir.
      </AppText>
      {error ? <AppText tone="danger">{error}</AppText> : null}
    </Screen>
  );
}

function describeFileError(error: unknown): string {
  if (error instanceof UnsupportedCsvError) {
    return 'Bu dosyayı tanıyamadık. Letterboxd için ratings.csv, Netflix için NetflixViewingHistory.csv dosyasını seç.';
  }
  if (error instanceof CsvTooLargeError) return 'Dosya çok büyük (en fazla 10 MB).';
  return 'Dosya okunamadı. Doğru dosyayı seçtiğinden emin ol.';
}

const useStyles = makeStyles((colors) => ({
  centered: {
    justifyContent: 'center',
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  stepRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    flex: 1,
  },
  sample: {
    gap: spacing.sm,
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sampleTitle: {
    flex: 1,
  },
  doneIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
