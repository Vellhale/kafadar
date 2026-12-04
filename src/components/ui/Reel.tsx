import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import bubbleImage from '@/assets/images/reel-bubble.png';
import { useColors } from '@/theme';

// Uygulama ikonundaki film makarası: altı delik, kulübün altı üyesi. Ölçüler ikonla aynı orandadır
// (assets/images/icon.png); yarıçapa göre verilir.
const HOLE_COLORS = ['#FF8E80', '#8CC8FF', '#8FDDB0', '#C7A6FF', '#FFA9CF', '#FFFFFF'];
const HOLE_RADIUS = 0.249;
const HOLE_DISTANCE = 0.623;
const HUB_RADIUS = 0.111;
const TURN_MS = 1500;

type ReelProps = {
  /** Makaranın çapı */
  size?: number;
  /** Verilirse makara tek renk çizilir (dolgulu butonun ya da fotoğrafın üstü için): yalnızca delikler */
  color?: string;
  /** Arkadaki disk; açılış ekranında disk görselden gelir */
  disc?: boolean;
  spinning?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Dönen film makarası: uygulamanın yükleniyor göstergesi (ActivityIndicator yerine).
 * Sistemin kendi göstergesi gibi "hareketi azalt" açıkken de döner; küçük ve yerinde bir harekettir.
 */
export function Reel({ size = 28, color, disc = true, spinning = true, style }: ReelProps) {
  const colors = useColors();
  const turn = useSharedValue(0);

  useEffect(() => {
    if (!spinning) return undefined;
    turn.value = withRepeat(
      withTiming(turn.value + 360, { duration: TURN_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
      -1,
    );
    return () => cancelAnimation(turn);
  }, [spinning, turn]);

  const animated = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  const radius = size / 2;
  const hole = radius * HOLE_RADIUS;
  const hub = radius * HUB_RADIUS;

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Yükleniyor"
      // Dönerken her karede yeniden çizilmesin: Android'de tek doku olarak döner
      renderToHardwareTextureAndroid
      style={[
        { width: size, height: size, borderRadius: radius },
        disc && !color ? { backgroundColor: colors.accent } : null,
        animated,
        style,
      ]}>
      {HOLE_COLORS.map((holeColor, index) => {
        const angle = ((-90 + 60 * index) * Math.PI) / 180;
        return (
          <View
            key={holeColor}
            style={{
              position: 'absolute',
              left: radius + radius * HOLE_DISTANCE * Math.cos(angle) - hole,
              top: radius + radius * HOLE_DISTANCE * Math.sin(angle) - hole,
              width: hole * 2,
              height: hole * 2,
              borderRadius: hole,
              backgroundColor: color ?? holeColor,
            }}
          />
        );
      })}
      <View
        style={{
          position: 'absolute',
          left: radius - hub,
          top: radius - hub,
          width: hub * 2,
          height: hub * 2,
          borderRadius: hub,
          backgroundColor: color ?? colors.onAccent,
        }}
      />
    </Animated.View>
  );
}

// Konuşma balonu görselinde (assets/images/reel-bubble.png) diskin yeri ve yarıçapı, görselin kenarına oranla
const BUBBLE_SIZE = 160;
const DISC_CENTER_X = 0.508;
const DISC_CENTER_Y = 0.46;
const DISC_RADIUS = 0.417;
const LAUNCH_MIN_MS = 1100;
const LAUNCH_FADE_MS = 260;

type LaunchOverlayProps = {
  /** Uygulamanın ilk ekranı çizilmeye hazır */
  ready: boolean;
  /** Katman ilk kez çizildi: yerel açılış ekranı artık kaldırılabilir */
  onShown: () => void;
};

/**
 * Açılış animasyonu: yerel açılış ekranındaki ikonla aynı yerde durur, makarası döner. Uygulama hazır
 * olunca (ve animasyon en az bir tur görününce) solarak kalkar.
 */
export function LaunchOverlay({ ready, onShown }: LaunchOverlayProps) {
  const colors = useColors();
  const [minElapsed, setMinElapsed] = useState(false);
  const [gone, setGone] = useState(false);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), LAUNCH_MIN_MS);
    return () => clearTimeout(timer);
  }, []);

  const leaving = ready && minElapsed;
  useEffect(() => {
    if (!leaving) return undefined;
    opacity.value = withTiming(0, { duration: LAUNCH_FADE_MS, reduceMotion: ReduceMotion.Never });
    const timer = setTimeout(() => setGone(true), LAUNCH_FADE_MS);
    return () => clearTimeout(timer);
  }, [leaving, opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (gone) return null;

  const discSize = BUBBLE_SIZE * DISC_RADIUS * 2;
  return (
    <Animated.View
      onLayout={onShown}
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.launch, { backgroundColor: colors.background }, animated]}>
      <View style={styles.bubble}>
        <Image source={bubbleImage} style={styles.bubble} />
        <Reel
          size={discSize}
          disc={false}
          style={{
            position: 'absolute',
            left: BUBBLE_SIZE * DISC_CENTER_X - discSize / 2,
            top: BUBBLE_SIZE * DISC_CENTER_Y - discSize / 2,
          }}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  launch: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
  },
});
