import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, radius, spacing, springs, tabBar, useColors } from '@/theme';

import { hapticSelection } from '@/lib/haptics';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

/**
 * Sekme ekranlarının altta bırakacağı boşluk: çubuğun yüksekliği + altındaki pay (telefonun gezinme
 * çubuğu ya da jest alanı) + nefes payı. Son kart çubuğun arkasında kalmaz.
 */
export function useTabBarInset(): number {
  const { bottom } = useSafeAreaInsets();
  return tabBar.height + Math.max(bottom, tabBar.bottomGap) + 24;
}

const SLIDE = { ...springs.snappy, reduceMotion: ReduceMotion.System } as const;
const PADDING = 6;

/**
 * Yüzen hap biçimli sekme çubuğu. İçerik çubuğun altından kayar; sekme ekranları altta
 * `useTabBarInset()` kadar boşluk bırakır. Seçili sekmenin arkasındaki hap yayla kayar.
 * Zemin opaktır: Android'de cam taklidi yapılmaz.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const itemWidth = width > 0 ? (width - PADDING * 2) / count : 0;
  const position = useSharedValue(state.index);

  useEffect(() => {
    position.value = withSpring(state.index, SLIDE);
  }, [position, state.index]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * itemWidth }],
  }));

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, tabBar.bottomGap) }]}>
      <View style={styles.bar} onLayout={onLayout} accessibilityRole="tablist">
        {itemWidth > 0 ? <Animated.View style={[styles.indicator, { width: itemWidth }, indicatorStyle]} /> : null}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = options.title ?? route.name;
          const color = focused ? colors.accentText : colors.textMuted;

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              hapticSelection();
              navigateToTab(route.key);
            }
          };

          return (
            <PressableScale
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityLabel={`${options.tabBarAccessibilityLabel ?? label}${options.tabBarBadge !== undefined ? ', okunmamış mesaj var' : ''}`}
              accessibilityState={{ selected: focused }}
              pressedScale={0.94}
              style={styles.item}>
              <View>
                {options.tabBarIcon?.({ focused, color, size: 24 })}
                {options.tabBarBadge !== undefined ? <View style={styles.badge} /> : null}
              </View>
              <AppText variant="caption2" numberOfLines={1} style={{ color }}>
                {label}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  bar: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    maxWidth: 420,
    height: tabBar.height,
    padding: PADDING,
    borderRadius: radius.pill,
    backgroundColor: colors.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    // Gerçekten yüzen tek öğe: geniş ve hafif gölge
    elevation: 12,
    shadowColor: colors.shadow,
    shadowOpacity: colors.shadowOpacity,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  indicator: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.pill,
    backgroundColor: colors.fill,
  },
  // Sayı yerine nokta: küçük simgenin üstünde rakam okunmaz; sayı kulüp satırında yazar
  badge: {
    position: 'absolute',
    top: -2,
    right: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.elevated,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
}));
