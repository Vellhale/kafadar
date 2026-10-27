import { Stack } from 'expo-router';

import { colors } from '@/theme';

// Ana uygulama. Kulüp odası, sohbet ve sesli oturum rotaları sonraki görevlerde buraya eklenecek.
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
