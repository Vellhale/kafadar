import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { spacing } from '@/theme';

import type { Title } from '../api';
import { formatTitleDetails } from '../format';

import { Poster } from './Poster';
import { formatRating, RatingStars } from './RatingStars';

type TitleRatingRowProps = {
  title: Title;
  rating: number | null;
  onRate: (rating: number | null) => void;
};

export function TitleRatingRow({ title, rating, onRate }: TitleRatingRowProps) {
  const details = formatTitleDetails(title);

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
          {title.kafadar_score !== null ? (
            <AppText variant="caption" tone="accent" numberOfLines={1}>
              Kafadar puanı {formatRating(title.kafadar_score)} · {title.kafadar_votes} kişi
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
