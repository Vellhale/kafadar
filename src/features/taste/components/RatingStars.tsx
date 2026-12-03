import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { useColors } from '@/theme';

type RatingStarsProps = {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Ekran okuyucu için başlık adı */
  label: string;
  size?: number;
};

const STARS = [1, 2, 3, 4, 5] as const;
const GAP = 2;

export function formatRating(value: number): string {
  return String(value).replace('.', ',');
}

/**
 * Dokun ya da sürükle: yıldızın sol yarısı x,5, sağ yarısı tam puan verir.
 * Mevcut puana tekrar dokunmak puanı kaldırır. Tüm satır tek bir dokunma alanıdır,
 * böylece yarım yıldızlar küçük hedeflere bölünmez.
 */
export function RatingStars({ value, onChange, label, size = 32 }: RatingStarsProps) {
  const colors = useColors();
  const [preview, setPreview] = useState<number | null>(null);
  const width = size * STARS.length + GAP * (STARS.length - 1);
  const shown = preview ?? value;

  const valueAt = (event: GestureResponderEvent) => {
    const position = (event.nativeEvent.locationX / width) * STARS.length;
    return Math.min(5, Math.max(0.5, Math.ceil(position * 2) / 2));
  };

  return (
    <View
      style={[styles.row, { width, height: size }]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(event) => setPreview(valueAt(event))}
      onResponderMove={(event) => setPreview(valueAt(event))}
      onResponderRelease={(event) => {
        const next = valueAt(event);
        setPreview(null);
        onChange(next === value ? null : next);
      }}
      // Kullanıcı dikey kaydırmaya başlarsa liste dokunmayı devralır; puan değişmez.
      onResponderTerminate={() => setPreview(null)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${label} için puan`}
      accessibilityValue={{ text: value === null ? 'Puanlanmadı' : `5 üzerinden ${formatRating(value)}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        const current = value ?? 0;
        if (nativeEvent.actionName === 'increment') onChange(Math.min(5, current + 0.5));
        if (nativeEvent.actionName === 'decrement') onChange(current > 0.5 ? current - 0.5 : null);
      }}>
      <View style={styles.icons}>
        {STARS.map((star) => {
          const icon = shown === null || shown < star - 0.5 ? 'star-outline' : shown >= star ? 'star' : 'star-half';
          return (
            <Ionicons
              key={star}
              name={icon}
              size={size}
              color={icon === 'star-outline' ? colors.textSubtle : colors.star}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    justifyContent: 'center',
  },
  // locationX'in satıra göre hesaplanması için dokunmalar ikonlara değil satıra gitmeli.
  icons: {
    flexDirection: 'row',
    gap: GAP,
    pointerEvents: 'none',
  },
});
