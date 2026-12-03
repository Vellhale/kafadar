import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { InkContext } from '@/components/ui/InkContext';
import { pickBySeed } from '@/lib/seed';
import { pastels, type InkPalette } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Kapağın köşesindeki iri, silik simge: her kulübün kendine özgü bir kapağı olsun
const MOTIFS: readonly IconName[] = ['film', 'videocam', 'ticket', 'star', 'planet', 'rocket', 'moon', 'flame', 'sparkles'];

/** Kulübün kapak renkleri: addan türetilir, her yerde aynıdır */
export function coverPalette(name: string): InkPalette {
  return pickBySeed(pastels, name.trim().toLowerCase());
}

type ClubCoverProps = {
  /** Renk ve simge addan türetilir: kurulum ekranındaki önizleme, kurulan kulüple aynı görünür. */
  name: string;
  height: number;
  style?: StyleProp<ViewStyle>;
  /** Kapağın üstündeki yazılar `AppText tone="ink"` ile kapağın kendi koyu tonunu alır */
  children?: ReactNode;
};

export function ClubCover({ name, height, style, children }: ClubCoverProps) {
  const seed = name.trim().toLowerCase();
  const palette = coverPalette(name);
  const motif = pickBySeed(MOTIFS, `${seed}·simge`);

  return (
    <LinearGradient
      colors={[palette.from, palette.to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.base, { height }, style]}>
      {/* Işık lekesi: düz gradyanı kırar, kapağa derinlik verir */}
      <View
        style={[
          styles.glow,
          { width: height * 1.5, height: height * 1.5, borderRadius: height, top: -height * 0.7, left: -height * 0.4 },
        ]}
      />
      <Ionicons
        name={motif}
        size={height * 0.92}
        color={palette.ink}
        style={[styles.motif, { right: -height * 0.14, bottom: -height * 0.2 }]}
      />
      <InkContext.Provider value={palette}>{children}</InkContext.Provider>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  motif: {
    position: 'absolute',
    opacity: 0.1,
    transform: [{ rotate: '-14deg' }],
  },
});
