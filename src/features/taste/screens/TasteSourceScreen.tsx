import { StyleSheet, View } from 'react-native';

import { AppText, Screen } from '@/components/ui';
import { spacing } from '@/theme';

import { SourceOptionCard } from '../components/SourceOptionCard';
import { MIN_RATINGS } from '../constants';
import type { ImportSource } from '../csv/types';

export type TasteSourceChoice = ImportSource | 'manual';

type TasteSourceScreenProps = {
  onSelect: (choice: TasteSourceChoice) => void;
};

export function TasteSourceScreen({ onSelect }: TasteSourceScreenProps) {
  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.header}>
        <AppText variant="title">Zevk profilini oluşturalım</AppText>
        <AppText tone="muted">
          Eşleştirme, ortak izlediğiniz filmlere verdiğiniz puanları karşılaştırır. En hızlı yol geçmişini içe aktarmak.
        </AppText>
      </View>

      <SourceOptionCard
        icon="film-outline"
        title="Letterboxd'dan aktar"
        badge="Önerilen"
        description="Puanların olduğu gibi aktarılır; en isabetli eşleşmeyi sağlar."
        onPress={() => onSelect('letterboxd')}
      />
      <SourceOptionCard
        icon="tv-outline"
        title="Netflix geçmişini yükle"
        description="İzlediklerini aktarırız, ardından birkaçını puanlarsın."
        onPress={() => onSelect('netflix')}
      />
      <SourceOptionCard
        icon="star-outline"
        title="Kendim puanlayacağım"
        description={`Popüler filmlerden en az ${MIN_RATINGS} tanesini puanla (yaklaşık 2 dakika).`}
        onPress={() => onSelect('manual')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
});
