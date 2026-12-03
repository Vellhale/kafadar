import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, KeyboardAvoidingContainer, TextField } from '@/components/ui';
import { Poster } from '@/features/taste/components/Poster';
import { TITLE_SEARCH_MIN_LENGTH } from '@/features/taste/constants';
import { formatTitleDetails, normalizeTitle } from '@/features/taste/format';
import { useAddTitle, usePoolTitles, useTitleSearch } from '@/features/taste/queries';
import { toUserMessage } from '@/lib/errors';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { SessionFilm } from '../api';

type FilmPickerProps = {
  visible: boolean;
  onSelect: (film: SessionFilm) => void;
  onClose: () => void;
};

/** Oturumun filmi: popüler filmlerden seç, katalogda ara ya da katalogda yoksa ekle. */
export function FilmPicker({ visible, onSelect, onClose }: FilmPickerProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const term = useDebouncedValue(typed, 250);
  const searching = term.length >= TITLE_SEARCH_MIN_LENGTH;
  const pool = usePoolTitles();
  const search = useTitleSearch(searching ? term : '');
  const add = useAddTitle();

  const titles = (searching ? search.data : pool.data) ?? [];
  const loading = searching ? search.isPending || search.isPlaceholderData : pool.isPending;
  // Ekleme, yazılan adla başlayan bir film yoksa önerilir: yarım yazılmış ad ("kis uyk") ya da katalogdaki
  // bir filmin aynısı (Türkçe karakter ve noktalamadan bağımsız) ayrıca eklenmesin
  const key = normalizeTitle(typed);
  const canAdd =
    searching &&
    !loading &&
    key.length > 0 &&
    !titles.some(
      (title) => normalizeTitle(title.title).startsWith(key) || normalizeTitle(title.original_title ?? '').startsWith(key),
    );

  const close = () => {
    setQuery('');
    add.reset();
    onClose();
  };
  const choose = (film: SessionFilm) => {
    onSelect(film);
    close();
  };
  const addTyped = () =>
    add.mutate(typed, {
      onSuccess: (id) =>
        choose({ id, title: typed, original_title: null, release_year: null, poster_url: null, kind: 'movie' }),
    });

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.header}>
          <AppText variant="heading" style={styles.headerTitle}>
            Film seç
          </AppText>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat" style={styles.close}>
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>

        <KeyboardAvoidingContainer>
          <View style={styles.search}>
            <TextField
              label="Katalogda ara"
              value={query}
              onChangeText={setQuery}
              placeholder="Örn. Kış Uykusu"
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>
          <FlatList
            data={titles}
            keyExtractor={(title) => String(title.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xl }]}
            ListHeaderComponent={
              <AppText variant="overline" tone="muted" style={styles.listTitle}>
                {searching ? 'Katalogda' : 'Popüler filmler'}
              </AppText>
            }
            renderItem={({ item }) => <FilmRow film={item} onPress={() => choose(item)} />}
            ListEmptyComponent={
              loading ? (
                <ActivityIndicator color={colors.accentText} style={styles.loader} />
              ) : searching ? (
                <AppText tone="muted">“{term}” katalogda yok.</AppText>
              ) : undefined
            }
            ListFooterComponent={
              <>
                {canAdd ? (
                  <Pressable
                    onPress={addTyped}
                    disabled={add.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={`${typed} filmini kataloğa ekle`}
                    style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
                    {add.isPending ? (
                      <ActivityIndicator color={colors.accentText} />
                    ) : (
                      <Ionicons name="add-circle-outline" size={22} color={colors.accentText} />
                    )}
                    <View style={styles.rowText}>
                      <AppText variant="bodyStrong">“{typed}” filmini ekle</AppText>
                      <AppText variant="caption" tone="muted">
                        Aradığın film katalogda yoksa adıyla eklenir.
                      </AppText>
                    </View>
                  </Pressable>
                ) : null}
                {add.error ? <AppText tone="danger">{toUserMessage(add.error)}</AppText> : null}
              </>
            }
          />
        </KeyboardAvoidingContainer>
      </View>
    </Modal>
  );
}

function FilmRow({ film, onPress }: { film: SessionFilm; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const details = formatTitleDetails(film);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={film.title}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Poster title={film} width={40} />
      <View style={styles.rowText}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {film.title}
        </AppText>
        {details ? (
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {details}
          </AppText>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    flex: 1,
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  search: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  list: {
    paddingHorizontal: spacing.xl,
    gap: spacing.xs,
  },
  listTitle: {
    marginBottom: spacing.xs,
  },
  loader: {
    marginTop: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    backgroundColor: colors.surface,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
}));
