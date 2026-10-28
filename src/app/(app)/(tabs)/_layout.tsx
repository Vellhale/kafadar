import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, type BottomTabNavigationOptions } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';

import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
type TabBarIcon = NonNullable<BottomTabNavigationOptions['tabBarIcon']>;

function tabIcon(active: IconName, inactive: IconName): TabBarIcon {
  return function TabIcon({ color, size, focused }) {
    // Sekme renkleri tema dizgesi olarak verilir; ikon bileşeni yalnızca dizge/yerel renk kabul eder
    return <Ionicons name={focused ? active : inactive} size={size} color={typeof color === 'string' ? color : undefined} />;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Keşfet', tabBarIcon: tabIcon('compass', 'compass-outline') }} />
      <Tabs.Screen name="clubs" options={{ title: 'Kulüplerim', tabBarIcon: tabIcon('people', 'people-outline') }} />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-circle', 'person-circle-outline') }}
      />
    </Tabs>
  );
}
