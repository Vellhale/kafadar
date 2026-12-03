import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { initials } from '@/lib/text';
import { fonts, pastels, radius, type InkPalette } from '@/theme';

import type { Title } from '../api';

type PosterProps = {
  title: Pick<Title, 'id' | 'title' | 'poster_url'> & { release_year?: number | null };
  width?: number;
};

/** Bu genişlikten itibaren kapakta filmin adı ve yılı yazar; daha küçüğünde yalnızca baş harfler sığar */
const COVER_MIN_WIDTH = 88;
const MOTIF_COUNT = 3;

/**
 * Film kapağı. Katalogda afiş yok (docs/ARCHITECTURE.md, Film kataloğu): her film kendi pastel
 * kapağıyla gösterilir. Renk ve desen filmin kimliğinden gelir, yani aynı film her yerde aynı görünür.
 */
export function Poster({ title, width = 56 }: PosterProps) {
  const size = { width, height: Math.round(width * 1.5) };

  if (title.poster_url) {
    return <Image source={{ uri: title.poster_url }} style={[styles.base, size]} contentFit="cover" transition={150} />;
  }

  const palette = pastels[title.id % pastels.length];
  const large = width >= COVER_MIN_WIDTH;

  if (!large) {
    return (
      <LinearGradient
        colors={[palette.from, palette.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.base, styles.small, size]}>
        <AppText variant="heading" style={{ color: palette.ink, fontSize: Math.max(13, Math.round(width * 0.34)) }}>
          {initials(title.title)}
        </AppText>
      </LinearGradient>
    );
  }

  // Uzun adlar bir kademe küçük yazılır; dört satırdan fazlası kesilir
  const fontSize = Math.round(width * (title.title.length > 26 ? 0.118 : 0.138));
  const year = title.release_year ?? null;

  return (
    <LinearGradient
      accessible
      accessibilityRole="image"
      accessibilityLabel={year ? `${title.title}, ${year}` : title.title}
      colors={[palette.from, palette.to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.base, styles.large, size, { padding: Math.round(width * 0.09) }]}>
      {/* Kimliği karıştırarak seçilir: art arda eklenen filmler aynı desene düşmez, renkle de eşleşmez */}
      <Motif kind={((Math.imul(title.id, 0x9e3779b1) >>> 16) % MOTIF_COUNT)} width={width} palette={palette} />
      {year ? (
        <AppText variant="caption2" style={[styles.year, { color: palette.inkMuted }]}>
          {year}
        </AppText>
      ) : null}
      <AppText
        numberOfLines={4}
        style={{ color: palette.ink, fontFamily: fonts.heading, fontSize, lineHeight: Math.round(fontSize * 1.16) }}>
        {title.title}
      </AppText>
    </LinearGradient>
  );
}

type MotifProps = {
  kind: number;
  width: number;
  palette: InkPalette;
};

/** Kapağın üst yarısındaki süs: güneş, perde şeritleri ya da halkalar. Yazının arkasında kalmaz. */
function Motif({ kind, width, palette }: MotifProps) {
  const light = 'rgba(255, 255, 255, 0.42)';

  if (kind === 0) {
    const sun = width * 0.78;
    const dot = width * 0.16;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[styles.round, { width: sun, height: sun, top: -sun * 0.22, right: -sun * 0.3, backgroundColor: light }]} />
        <View style={[styles.round, { width: dot, height: dot, top: width * 0.52, right: width * 0.5, backgroundColor: palette.ink, opacity: 0.16 }]} />
      </View>
    );
  }

  if (kind === 1) {
    const stripe = width * 0.2;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {[0, 1, 2].map((index) => (
          <View
            key={index}
            style={{
              position: 'absolute',
              top: -width * 0.3,
              right: -width * 0.1 + index * stripe * 1.5,
              width: stripe,
              height: width * 1.25,
              backgroundColor: index === 1 ? palette.ink : '#FFFFFF',
              opacity: index === 1 ? 0.12 : 0.4,
              transform: [{ rotate: '32deg' }],
            }}
          />
        ))}
      </View>
    );
  }

  const ring = width * 0.62;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[1, 0.62, 0.28].map((scale, index) => (
        <View
          key={scale}
          style={[
            styles.round,
            {
              width: ring * scale,
              height: ring * scale,
              top: width * 0.12 + (ring * (1 - scale)) / 2,
              right: width * 0.1 + (ring * (1 - scale)) / 2,
              backgroundColor: index === 2 ? palette.ink : light,
              opacity: index === 2 ? 0.18 : 1,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  small: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: {
    borderRadius: radius.md,
    justifyContent: 'flex-end',
  },
  year: {
    position: 'absolute',
    top: 9,
    left: 10,
    fontWeight: '700',
  },
  round: {
    position: 'absolute',
    borderRadius: 999,
  },
});
