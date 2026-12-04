import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  useNativeGesture,
  usePanGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { hapticSelection } from '@/lib/haptics';
import { makeStyles, springs } from '@/theme';

import { Reel } from './Reel';

const CHIP_SIZE = 48;
const REEL_SIZE = 34;
/** Makara bu kadar inince bırakıldığında yenilenir (makara parmağın yarı hızında iner) */
const TRIGGER = 48;
/** Yenilenirken makaranın durduğu yer */
const HOLD = 64;
const MAX_PULL = 120;
/** Makara en az bu kadar görünür: hızlı biten yenileme göz kırpması gibi görünmesin */
const MIN_VISIBLE_MS = 700;
const SETTLE = { ...springs.smooth, reduceMotion: ReduceMotion.Never } as const;

type RefreshableScrollViewProps = {
  children: ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

/**
 * Aşağı çekip yenileme, sistemin dönen halkası yerine uygulamanın makarasıyla. Liste en üstteyken
 * aşağı çekilince makara parmağı izleyerek iner ve çekildikçe döner; eşik geçilip bırakılınca
 * yenileme başlar, bitince makara yukarı çekilir. İçerik yerinden oynamaz.
 *
 * Makara yalnızca kullanıcı çektiğinde görünür; arka plandaki yenilemelerde görünmez.
 */
export function RefreshableScrollView({
  children,
  refreshing,
  onRefresh,
  contentContainerStyle,
}: RefreshableScrollViewProps) {
  const styles = useStyles();
  const [pending, setPending] = useState(false);
  const startedAt = useRef(0);

  const pull = useSharedValue(0);
  const atTop = useSharedValue(true);
  const tracking = useSharedValue(false);
  const busy = useSharedValue(false);

  const onScroll = useAnimatedScrollHandler((event) => {
    atTop.value = event.contentOffset.y <= 0;
  });

  const start = () => {
    hapticSelection();
    startedAt.current = Date.now();
    setPending(true);
    onRefresh();
  };

  const scroll = useNativeGesture({});
  const pan = usePanGesture({
    // Yalnızca aşağı doğru, belirgin dikey çekmede; yatay kaydırmalara karışmaz
    activeOffsetY: 12,
    failOffsetX: [-24, 24],
    simultaneousWith: scroll,
    onActivate: () => {
      'worklet';
      tracking.value = atTop.value && !busy.value;
    },
    onUpdate: (event) => {
      'worklet';
      if (!tracking.value) return;
      pull.value = Math.min(MAX_PULL, Math.max(0, event.translationY) * 0.5);
    },
    onFinalize: () => {
      'worklet';
      if (!tracking.value) return;
      tracking.value = false;
      if (pull.value >= TRIGGER) {
        busy.value = true;
        pull.value = withSpring(HOLD, SETTLE);
        scheduleOnRN(start);
      } else {
        pull.value = withSpring(0, SETTLE);
      }
    },
  });
  const gesture = useSimultaneousGestures(pan, scroll);

  // Yenileme bitince (ve makara yeterince göründükten sonra) makarayı kaldır
  useEffect(() => {
    if (!pending || refreshing) return undefined;
    const remaining = Math.max(0, MIN_VISIBLE_MS - (Date.now() - startedAt.current));
    const timer = setTimeout(() => {
      setPending(false);
      busy.value = false;
      pull.value = withTiming(0, { duration: 240, reduceMotion: ReduceMotion.Never });
    }, remaining);
    return () => clearTimeout(timer);
  }, [pending, refreshing, busy, pull]);

  const chip = useAnimatedStyle(() => ({
    opacity: interpolate(pull.value, [0, 16], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: pull.value - CHIP_SIZE },
      { scale: interpolate(pull.value, [0, TRIGGER], [0.6, 1], Extrapolation.CLAMP) },
    ],
  }));
  // Çekerken makara parmakla birlikte döner; yenilenirken kendi kendine
  const wind = useAnimatedStyle(() => ({ transform: [{ rotate: `${pull.value * 5}deg` }] }));

  return (
    <View style={styles.root}>
      <GestureDetector gesture={gesture}>
        <Animated.ScrollView
          style={styles.root}
          contentContainerStyle={contentContainerStyle}
          keyboardShouldPersistTaps="handled"
          // Android'in çekince esneyen kenar efekti makarayla üst üste binmesin
          overScrollMode="never"
          scrollEventThrottle={16}
          onScroll={onScroll}>
          {children}
        </Animated.ScrollView>
      </GestureDetector>
      <View style={styles.overlay} pointerEvents="none">
        <Animated.View style={[styles.chip, chip]}>
          <Animated.View style={wind}>
            <Reel size={REEL_SIZE} spinning={pending} />
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    overflow: 'hidden',
  },
  chip: {
    width: CHIP_SIZE,
    height: CHIP_SIZE,
    borderRadius: CHIP_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.elevated,
    shadowColor: colors.shadow,
    shadowOpacity: colors.shadowOpacity,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
}));
