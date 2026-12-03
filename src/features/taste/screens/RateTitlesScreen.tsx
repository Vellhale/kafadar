import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, ChoiceChip, ErrorView, LoadingView, ProgressBar, Screen } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { CatalogSort, Title } from '../api';
import { TitleRatingRow } from '../components/TitleRatingRow';
import { MIN_RATINGS, MIN_SCORED_TITLES, TITLE_SEARCH_MIN_LENGTH } from '../constants';
import {
  useCatalog,
  useImportedUnrated,
  useMyRatings,
  useRateTitle,
  useRatingCounts,
  useScoredTitleCount,
  useTitleSearch,
} from '../queries';

type RateTitlesScreenProps = {
  onContinue: () => void;
  /** Uygulama içinde (onboarding dışında) "Bitti" gibi farklı bir metin */
  continueLabel?: string;
  /** Liste başındaki tanıtım metni; üstte navigasyon başlığı varsa gizlenebilir */
  showIntro?: boolean;
  /**
   * Tanışma akışında eşleşme için en az `MIN_RATINGS` puan gerekir (`complete_onboarding` da zorunlu tutar).
   * Uygulama içindeki "Puanlarım"da böyle bir eşik yoktur: sayaç yalnızca kaç film puanlandığını söyler.
   */
  requireMinimum?: boolean;
};

const SORTS: { value: CatalogSort; label: string; section: string }[] = [
  { value: 'popular', label: 'Popüler', section: 'Tüm filmler · popüler olanlar önce' },
  { value: 'score', label: 'Kafadar puanı', section: 'Tüm filmler · en beğenilenler önce' },
  { value: 'name', label: 'Ada göre', section: 'Tüm filmler · ada göre' },
];

type Section = { title: string; data: Title[] };

export function RateTitlesScreen({
  onContinue,
  continueLabel = 'Devam et',
  showIntro = true,
  requireMinimum = true,
}: RateTitlesScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const [sort, setSort] = useState<CatalogSort>('popular');
  const [query, setQuery] = useState('');
  const term = useDebouncedValue(query.trim(), 250);
  const searching = term.length >= TITLE_SEARCH_MIN_LENGTH;

  const ratings = useMyRatings();
  const counts = useRatingCounts();
  const imported = useImportedUnrated();
  const catalog = useCatalog(sort);
  const scored = useScoredTitleCount();
  const search = useTitleSearch(searching ? term : '');
  const rate = useRateTitle();

  if (ratings.isPending || counts.isPending) return <LoadingView label="Filmler yükleniyor…" />;
  if (ratings.isError || counts.isError) {
    return (
      <ErrorView
        message={toUserMessage(ratings.error ?? counts.error)}
        onRetry={() => {
          void ratings.refetch();
          void counts.refetch();
        }}
      />
    );
  }

  // Yeterli puan birikene kadar Kafadar puanı sıralaması "Popüler" ile aynı olurdu: seçenek gösterilmez
  const sorts = SORTS.filter((option) => option.value !== 'score' || (scored.data ?? 0) >= MIN_SCORED_TITLES);
  const rated = counts.data.rated;
  const remaining = requireMinimum ? Math.max(0, MIN_RATINGS - rated) : 0;

  const listing = searching ? search : catalog;
  const loading = searching ? search.isPending || search.isPlaceholderData : catalog.isPending;
  const sections = loading
    ? []
    : searching
      ? buildSearchSections(search.data ?? [])
      : buildCatalogSections(sort, catalog.data?.pages.flat() ?? [], imported.data ?? []);

  const loadMore = () => {
    if (!searching && catalog.hasNextPage && !catalog.isFetchingNextPage) void catalog.fetchNextPage();
  };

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
          <Button title={remaining > 0 ? `${remaining} puan daha` : continueLabel} disabled={remaining > 0} onPress={onContinue} />
        </>
      }>
      <View style={styles.top}>
        {remaining > 0 ? (
          <View style={styles.progress}>
            <View style={styles.progressLabel}>
              <AppText variant="caption" tone="muted">
                Puanladığın
              </AppText>
              <AppText variant="caption">
                {rated} / {MIN_RATINGS}
              </AppText>
            </View>
            <ProgressBar value={rated / MIN_RATINGS} />
          </View>
        ) : (
          <AppText variant="caption" tone="success">
            {rated} film puanladın{requireMinimum ? '. İstediğin kadar devam edebilirsin.' : ''}
          </AppText>
        )}

        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.textSubtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Film ara"
            placeholderTextColor={colors.textSubtle}
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Film ara"
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Aramayı temizle">
              <Ionicons name="close-circle" size={18} color={colors.textSubtle} />
            </Pressable>
          ) : null}
        </View>

        {searching ? null : (
          <View style={styles.sorts} accessibilityRole="radiogroup" accessibilityLabel="Sıralama">
            {sorts.map((option) => (
              <ChoiceChip key={option.value} label={option.label} selected={sort === option.value} onPress={() => setSort(option.value)} />
            ))}
          </View>
        )}
      </View>

      <SectionList
        // Sıralama ya da arama değişince liste baştan başlar
        key={searching ? 'search' : sort}
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          showIntro && !searching ? (
            <View style={styles.header}>
              <AppText variant="title">Zevkini tanıyalım</AppText>
              <AppText tone="muted">
                İzlediğin filmleri puanla, izlemediklerini geç. Ne kadar çok puanlarsan önerilen kulüpler ve kafadarlar o
                kadar isabetli olur.
              </AppText>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.accentText} style={styles.loader} />
          ) : listing.isError ? (
            <View style={styles.empty}>
              <AppText tone="danger" align="center">
                {toUserMessage(listing.error)}
              </AppText>
              <Button title="Tekrar dene" variant="secondary" onPress={() => void listing.refetch()} />
            </View>
          ) : (
            <AppText tone="muted" align="center" style={styles.empty}>
              Bu adla bir film bulunamadı.
            </AppText>
          )
        }
        ListFooterComponent={
          !searching && catalog.isFetchingNextPage ? <ActivityIndicator color={colors.accentText} style={styles.loader} /> : undefined
        }
        renderSectionHeader={({ section }) => (
          <AppText variant="overline" tone="muted" style={styles.sectionHeader}>
            {section.title}
          </AppText>
        )}
        renderItem={({ item }) => (
          <TitleRatingRow
            title={item}
            rating={ratings.data[item.id] ?? null}
            onRate={(rating) => rate.mutate({ titleId: item.id, rating })}
          />
        )}
        ItemSeparatorComponent={Separator}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function buildSearchSections(results: Title[]): Section[] {
  return results.length > 0 ? [{ title: 'Arama sonuçları', data: results }] : [];
}

function buildCatalogSections(sort: CatalogSort, titles: Title[], imported: Title[]): Section[] {
  const section = SORTS.find((option) => option.value === sort)?.section ?? '';
  if (sort !== 'popular') return titles.length > 0 ? [{ title: section, data: titles }] : [];

  // İçe aktarılıp henüz puanlanmamış filmler en üstte ayrı durur, aşağıda ikinci kez görünmez
  const importedIds = new Set(imported.map((title) => title.id));
  const rest = titles.filter((title) => !importedIds.has(title.id));
  return [
    ...(imported.length > 0 ? [{ title: 'İzlediklerin (içe aktarıldı)', data: imported }] : []),
    ...(rest.length > 0 ? [{ title: section, data: rest }] : []),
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
  top: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  progress: {
    gap: spacing.sm,
  },
  progressLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.fill,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.sm,
    fontSize: 16,
    color: colors.text,
  },
  sorts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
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
  loader: {
    paddingVertical: spacing.xl,
  },
  empty: {
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
}));
