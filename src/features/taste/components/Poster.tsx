import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { initials } from '@/lib/text';
import { pastels, radius } from '@/theme';

import type { Title } from '../api';

type PosterProps = {
  title: Pick<Title, 'id' | 'title' | 'poster_url'>;
  width?: number;
};

// TMDB zenginleştirmesi gelene kadar posteri olmayan başlıklar için deterministik renkli kart.
export function Poster({ title, width = 56 }: PosterProps) {
  const size = { width, height: Math.round(width * 1.5) };

  const palette = pastels[title.id % pastels.length];

  if (title.poster_url) {
    return <Image source={{ uri: title.poster_url }} style={[styles.base, size]} contentFit="cover" transition={150} />;
  }

  return (
    <View
      style={[
        styles.base,
        styles.placeholder,
        size,
        { backgroundColor: palette.to },
      ]}>
      <AppText variant="heading" style={{ color: palette.ink }}>
        {initials(title.title)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.sm,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
