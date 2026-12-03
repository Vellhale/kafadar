import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { hapticSuccess } from '@/lib/haptics';
import { pastels } from '@/theme';

// Kutlama anları: kulübe katılmak, kulübün aktifleşmesi. Uygulamanın herhangi bir yerinden
// `celebrate()` çağrılır; kökteki `CelebrationHost` konfetiyi ekranın üstünde bir kez oynatır.

type Listener = () => void;
const listeners = new Set<Listener>();

export function celebrate(): void {
  hapticSuccess();
  listeners.forEach((listener) => listener());
}

const PIECES = 30;
const DURATION_MS = 1700;

type Piece = { id: number; x: number; drift: number; delay: number; color: string; size: number; spin: number };

function makePieces(width: number, burst: number): Piece[] {
  return Array.from({ length: PIECES }, (_, index) => {
    // Rastgelelik sıra numarasından türetilir: her kutlama aynı düzenle değil, burst'e göre değişir
    const seed = Math.sin((index + 1) * 12.9898 + burst * 78.233) * 43758.5453;
    const random = seed - Math.floor(seed);
    const other = (random * 7919) % 1;
    return {
      id: index,
      x: random * width,
      drift: (other - 0.5) * 120,
      delay: other * 260,
      color: pastels[index % pastels.length].to,
      size: 8 + other * 8,
      spin: (random - 0.5) * 720,
    };
  });
}

function Confetti({ piece, height }: { piece: Piece; height: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(piece.delay, withTiming(1, { duration: DURATION_MS - piece.delay, easing: Easing.in(Easing.quad) }));
  }, [piece.delay, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.8 ? 1 : (1 - progress.value) * 5,
    transform: [
      { translateX: piece.drift * progress.value },
      { translateY: -24 + (height * 0.75 + 24) * progress.value },
      { rotate: `${piece.spin * progress.value}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        { left: piece.x, width: piece.size, height: piece.size * 1.5, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}

/** Kök düzende bir kez yerleştirilir; dokunmaları engellemez */
export function CelebrationHost() {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [burst, setBurst] = useState(0);
  const [active, setActive] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listener = () => {
      // "Hareketi azalt" açıkken konfeti oynatılmaz
      if (reduced) return;
      setBurst((value) => value + 1);
      setActive(true);
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), DURATION_MS + 100);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      clearTimeout(timer);
    };
  }, [reduced]);

  if (!active) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {makePieces(width, burst).map((piece) => (
        <Confetti key={`${burst}-${piece.id}`} piece={piece} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    top: 0,
    borderRadius: 3,
  },
});
