import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui';
import { pickBySeed } from '@/lib/seed';
import { initials } from '@/lib/text';
import { coverGradients } from '@/theme';

type ClubCoverProps = {
  /** Renk ve filigran addan türetilir: kurulum ekranındaki önizleme, kurulan kulüple aynı görünür. */
  name: string;
  height: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function ClubCover({ name, height, style, children }: ClubCoverProps) {
  const [from, to] = pickBySeed(coverGradients, name.trim().toLowerCase());

  return (
    <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.base, { height }, style]}>
      <AppText
        numberOfLines={1}
        style={[styles.watermark, { fontSize: height * 0.6, lineHeight: height * 0.7, bottom: -height * 0.12 }]}>
        {initials(name)}
      </AppText>
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    right: 4,
    color: 'rgba(255, 255, 255, 0.12)',
    fontWeight: '900',
    letterSpacing: -2,
  },
});
