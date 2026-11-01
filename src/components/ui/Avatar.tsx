import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { pickBySeed } from '@/lib/seed';
import { initials } from '@/lib/text';
import { colors, placeholderPalette } from '@/theme';

import { AppText } from './AppText';

type AvatarProps = {
  name: string;
  /** Rengi belirler; aynı kişi her yerde aynı renkte görünsün diye kullanıcı kimliği verilir. */
  seed: string;
  /** Profil fotoğrafının adresi; yoksa ya da yüklenemezse baş harfler görünür */
  uri?: string | null;
  size?: number;
  /** Hikâye tarzı vurgulu çerçeve */
  ring?: boolean;
};

export function Avatar({ name, seed, uri, size = 40, ring = false }: AvatarProps) {
  const circle = (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: pickBySeed(placeholderPalette, seed) },
      ]}>
      <AppText style={[styles.text, { fontSize: Math.max(11, size * 0.36), lineHeight: Math.max(14, size * 0.44) }]}>
        {initials(name)}
      </AppText>
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          recyclingKey={uri}
          accessibilityLabel={`${name} profil fotoğrafı`}
        />
      ) : null}
    </View>
  );

  if (!ring) return circle;

  return (
    <View style={[styles.ring, { width: size + 8, height: size + 8, borderRadius: (size + 8) / 2 }]}>{circle}</View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontWeight: '700',
  },
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.accent,
  },
});
