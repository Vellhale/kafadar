import { StyleSheet, View } from 'react-native';

import { initials } from '@/lib/text';
import { placeholderPalette } from '@/theme';

import { AppText } from './AppText';

type AvatarProps = {
  name: string;
  /** Rengi belirler; aynı kişi her yerde aynı renkte görünsün diye kullanıcı kimliği verilir. */
  seed: string;
  size?: number;
};

export function Avatar({ name, seed, size = 40 }: AvatarProps) {
  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(seed) },
      ]}>
      <AppText variant="caption" style={styles.text}>
        {initials(name)}
      </AppText>
    </View>
  );
}

function colorFor(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index++) hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  return placeholderPalette[Math.abs(hash) % placeholderPalette.length];
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '700',
  },
});
