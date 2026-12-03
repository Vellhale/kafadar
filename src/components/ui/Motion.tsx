import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, radius } from '@/theme';

import { AppText, type AppTextProps } from './AppText';

type AppearProps = {
  children: ReactNode;
  /** Listedeki sıra: öğeler birbirinin ardından gelir (en çok 6 adım gecikir, uzun listede son öğeler beklemez) */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

const APPEAR_OFFSET = 14;

/**
 * İçerik ekrana ilk geldiğinde hafifçe aşağıdan belirir. Animasyon bileşen ilk çizildiğinde bir kez
 * başlar ve sonraki çizimlerden etkilenmez. "Hareketi azalt" açıkken içerik doğrudan yerinde görünür.
 */
export function Appear({ children, index = 0, style }: AppearProps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    progress.value = withDelay(
      Math.min(index, 6) * 60,
      withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }),
    );
    // Yalnızca ilk çizimde
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * APPEAR_OFFSET }],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

type CountUpProps = Omit<AppTextProps, 'children'> & {
  value: number;
  /** Sayının önüne ve arkasına gelen yazı (ör. "%") */
  prefix?: string;
  suffix?: string;
};

const COUNT_MS = 700;

/** Sayı ilk göründüğünde sıfırdan değerine doğru sayar; ekran okuyucu baştan son değeri okur */
export function CountUp({ value, prefix = '', suffix = '', ...rest }: CountUpProps) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return undefined;
    }
    const startedAt = Date.now();
    let frame = requestAnimationFrame(function tick() {
      const progress = Math.min(1, (Date.now() - startedAt) / COUNT_MS);
      // Sona doğru yavaşlar
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <AppText accessibilityLabel={`${prefix}${value}${suffix}`} {...rest}>
      {prefix}
      {shown}
      {suffix}
    </AppText>
  );
}

type SkeletonProps = {
  height: number;
  width?: number | `${number}%`;
  /** Varsayılan: kart köşesi */
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/** Yüklenen içeriğin yerini tutan, hafifçe nefes alan blok */
export function Skeleton({ height, width = '100%', borderRadius = radius.lg, style }: SkeletonProps) {
  const styles = useStyles();
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.System }),
      -1,
      true,
    );
  }, [pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.skeleton, { height, width, borderRadius }, animated, style]}
    />
  );
}

/** Keşfet akışı yüklenirken: kulüp kartının iskeleti */
export function CardSkeleton() {
  return (
    <View style={skeletonStyles.card} accessibilityLabel="Yükleniyor">
      <Skeleton height={188} borderRadius={radius.xl - 6} />
      <View style={skeletonStyles.footer}>
        <Skeleton height={30} width={96} borderRadius={radius.pill} />
        <Skeleton height={36} width={84} borderRadius={radius.pill} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  skeleton: {
    backgroundColor: colors.fillStrong,
  },
}));

const skeletonStyles = StyleSheet.create({
  card: {
    gap: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
});
