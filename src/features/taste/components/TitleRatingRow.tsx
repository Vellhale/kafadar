import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { spacing } from '@/theme';

import type { RatingCandidate } from '../api';

import { Poster } from './Poster';
import { RatingStars } from './RatingStars';

type TitleRatingRowProps = {
  candidate: RatingCandidate;
  onRate: (rating: number | null) => void;
};

export function TitleRatingRow({ candidate, onRate }: TitleRatingRowProps) {
  const { title, rating } = candidate;
  const details = [
    title.kind === 'series' ? 'Dizi' : null,
    title.release_year,
    title.original_title && title.original_title !== title.title ? title.original_title : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.row}>
      <Poster title={title} />
      <View style={styles.body}>
        <View>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {title.title}
          </AppText>
          {details ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {details}
            </AppText>
          ) : null}
        </View>
        <RatingStars value={rating} onChange={onRate} label={title.title} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
