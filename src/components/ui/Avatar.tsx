import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { pickBySeed } from '@/lib/seed';
import { initials } from '@/lib/text';
import { fonts, makeStyles, pastels, ringGradient } from '@/theme';

import { AppText } from './AppText';

type AvatarProps = {
  name: string;
  /** Rengi belirler; aynı kişi her yerde aynı renkte görünsün diye kullanıcı kimliği verilir. */
  seed: string;
  /** Profil fotoğrafının adresi; yoksa ya da yüklenemezse baş harfler görünür */
  uri?: string | null;
  size?: number;
  /** Hikâye tarzı renkli halka */
  ring?: boolean;
};

export function Avatar({ name, seed, uri, size = 40, ring = false }: AvatarProps) {
  const palette = pickBySeed(pastels, seed);
  const styles = useStyles();
  const circle = (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: palette.to },
      ]}>
      <AppText style={[styles.text, { color: palette.ink, fontSize: Math.max(11, size * 0.38), lineHeight: Math.max(14, size * 0.46) }]}>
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

  // Halka kalınlığı ve fotoğrafla arasındaki boşluk boyutla birlikte büyür
  const stroke = size >= 72 ? 3 : 2.5;
  const gap = size >= 72 ? 3 : 2;
  const outer = size + (stroke + gap) * 2;

  return (
    <LinearGradient
      colors={[...ringGradient]}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={[styles.ring, { width: outer, height: outer, borderRadius: outer / 2 }]}>
      <View
        style={[
          styles.ringGap,
          { width: size + gap * 2, height: size + gap * 2, borderRadius: (size + gap * 2) / 2 },
        ]}>
        {circle}
      </View>
    </LinearGradient>
  );
}

const useStyles = makeStyles((colors) => ({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: {
    fontFamily: fonts.heading,
  },
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringGap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
}));
