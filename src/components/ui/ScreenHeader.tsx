import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './AppText';

type ScreenHeaderProps = {
  title: string;
  /** Başlığın üstündeki küçük satır (ör. selamlama, sayaç) */
  eyebrow?: string;
  /** Sağdaki eylemler: en fazla bir iki yuvarlak buton ya da avatar */
  trailing?: ReactNode;
};

/** Sekme ekranlarının iri başlığı. Ekranın ana eylemi sağda durur; yüzen ayrı bir buton gerekmez. */
export function ScreenHeader({ title, eyebrow, trailing }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        {eyebrow ? (
          <AppText variant="overline" tone="muted">
            {eyebrow}
          </AppText>
        ) : null}
        <AppText variant="display" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {title}
        </AppText>
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    // İri başlığın taban çizgisiyle hizalansın
    paddingBottom: 2,
  },
});
