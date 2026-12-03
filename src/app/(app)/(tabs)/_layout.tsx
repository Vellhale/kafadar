import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, type BottomTabNavigationOptions } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';

import { FloatingTabBar } from '@/components/ui/FloatingTabBar';
import { useUnreadCounts } from '@/features/chat/queries';
import { useMyClubs } from '@/features/clubs/queries';
import { useColors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
type TabBarIcon = NonNullable<BottomTabNavigationOptions['tabBarIcon']>;

function tabIcon(active: IconName, inactive: IconName): TabBarIcon {
  return function TabIcon({ color, size, focused }) {
    // Sekme renkleri tema dizgesi olarak verilir; ikon bileşeni yalnızca dizge/yerel renk kabul eder
    return <Ionicons name={focused ? active : inactive} size={size} color={typeof color === 'string' ? color : undefined} />;
  };
}

export default function TabsLayout() {
  const colors = useColors();
  const clubs = useMyClubs();
  const unread = useUnreadCounts(clubs.data?.map((club) => club.id));
  const unreadTotal = Object.values(unread.data ?? {}).reduce((sum, count) => sum + count, 0);
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Keşfet', tabBarIcon: tabIcon('sparkles', 'sparkles-outline') }} />
      <Tabs.Screen
        name="clubs"
        options={{
          title: 'Kulüplerim',
          tabBarIcon: tabIcon('people', 'people-outline'),
          tabBarBadge: unreadTotal > 0 ? unreadTotal : undefined,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs>
  );
}
