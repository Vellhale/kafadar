import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { Poster } from '@/features/taste/components/Poster';
import { formatRating, RatingStars } from '@/features/taste/components/RatingStars';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing } from '@/theme';

import type { SessionFilm } from '../api';
import { useMarkWatched } from '../queries';

type WatchedSheetProps = {
  film: SessionFilm;
  onClose: () => void;
};

/** "İzledim": filmi isteğe bağlı puanla kullanıcının puanlarına ekler. */
export function WatchedSheet({ film, onClose }: WatchedSheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const markWatched = useMarkWatched();
  const [rating, setRating] = useState<number | null>(null);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.header}>
            <Poster title={film} width={56} />
            <View style={styles.headerText}>
              <AppText variant="heading" numberOfLines={2}>
                {film.title}
              </AppText>
              <AppText variant="caption" tone="muted">
                İstersen puanla: puanın kulüp arkadaşlarına görünmez, yalnızca uyum hesabına katılır.
              </AppText>
            </View>
          </View>

          <View style={styles.stars}>
            <RatingStars value={rating} onChange={setRating} label={film.title} size={36} />
          </View>

          {markWatched.error ? (
            <AppText tone="danger" align="center">
              {toUserMessage(markWatched.error)}
            </AppText>
          ) : null}
          <Button
            title={rating === null ? 'İzledim, puanlamadan kaydet' : `İzledim · ${formatRating(rating)} puan`}
            loading={markWatched.isPending}
            onPress={() => markWatched.mutate({ titleId: film.id, rating }, { onSuccess: onClose })}
          />
          <Button title="Vazgeç" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  sheet: {
    gap: spacing.md,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: radius.lg + 8,
    borderTopRightRadius: radius.lg + 8,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  stars: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
}));
