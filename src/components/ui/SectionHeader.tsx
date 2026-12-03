import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

type SectionHeaderProps = {
  title: string;
  caption?: string;
};

/** Bölüm başlığı: hiyerarşiyi çizgi ya da kutu değil, yazının ağırlığı ve boşluk kurar */
export function SectionHeader({ title, caption }: SectionHeaderProps) {
  return (
    <View style={styles.base}>
      <AppText variant="title2" accessibilityRole="header">
        {title}
      </AppText>
      {caption ? (
        <AppText variant="subhead" tone="muted">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    gap: 2,
  },
});
