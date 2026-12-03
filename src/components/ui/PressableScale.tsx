import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS = { ...springs.snappy, reduceMotion: ReduceMotion.System } as const;

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Basılıyken ölçek: düğmelerde 0.96, büyük kartlarda 0.98 */
  pressedScale?: number;
  /** Basılıyken opaklık */
  pressedOpacity?: number;
};

/**
 * Basınca hafifçe küçülen, bırakınca yayla geri dönen dokunma alanı. Tepki anında başlar ve
 * yarıda kesilebilir. "Hareketi azalt" açıkken ölçek değişmez, yalnızca opaklık düşer.
 */
export function PressableScale({
  style,
  pressedScale = 0.96,
  pressedOpacity = 0.86,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - pressedScale) * pressed.value }],
    opacity: 1 - (1 - pressedOpacity) * pressed.value,
  }));

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(event) => {
        pressed.value = withSpring(1, PRESS);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = withSpring(0, PRESS);
        onPressOut?.(event);
      }}
      style={[style, animatedStyle]}
      {...rest}
    />
  );
}
