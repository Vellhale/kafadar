import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { radius } from '@/theme';

import type { Title } from '../api';

// TMDB zenginleştirmesi gelene kadar posteri olmayan başlıklar için deterministik renkli kart.
const PALETTE = ['#3A2E5C', '#5C2E3E', '#2E4A5C', '#5C4A2E', '#2E5C46', '#4A2E5C', '#5C3A2E'];

type PosterProps = {
  title: Pick<Title, 'id' | 'title' | 'poster_url'>;
  width?: number;
};

export function Poster({ title, width = 56 }: PosterProps) {
  const size = { width, height: Math.round(width * 1.5) };

  if (title.poster_url) {
    return <Image source={{ uri: title.poster_url }} style={[styles.base, size]} contentFit="cover" transition={150} />;
  }

  return (
    <View style={[styles.base, styles.placeholder, size, { backgroundColor: PALETTE[title.id % PALETTE.length] }]}>
      <AppText variant="bodyStrong" style={styles.initials}>
        {initials(title.title)}
      </AppText>
    </View>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word.replace(/^[^0-9A-Za-zÇĞİÖŞÜçğıöşü]+/, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .map((char) => (char === 'i' ? 'İ' : char.toUpperCase()))
    .join('');
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.sm,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
});
