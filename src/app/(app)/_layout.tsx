import { Stack } from 'expo-router';

import { colors } from '@/theme';

// Ana uygulama: alt sekmeler + üstlerine açılan sayfalar (kulüp, sohbet, kişi, düzenleme, premium).
export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="club/[id]/index" options={{ headerShown: false }} />
      <Stack.Screen name="club/[id]/chat" options={{ headerShown: false }} />
      <Stack.Screen name="club/[id]/schedule" options={{ title: 'Oturum planla', presentation: 'modal' }} />
      <Stack.Screen name="club/[id]/room" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="club/new" options={{ title: 'Kulüp kur', presentation: 'modal' }} />
      <Stack.Screen name="person/[id]" options={{ title: '' }} />
      <Stack.Screen name="edit-profile" options={{ title: 'Profili düzenle' }} />
      <Stack.Screen name="my-ratings" options={{ title: 'Puanların' }} />
      <Stack.Screen name="delete-account" options={{ title: 'Hesabı sil' }} />
      <Stack.Screen name="premium/index" options={{ title: 'Premium' }} />
      <Stack.Screen name="premium/checkout" options={{ title: 'Ödeme' }} />
      <Stack.Screen name="premium/manage" options={{ title: 'Üyeliğin' }} />
      <Stack.Screen name="premium/reward" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="premium/club/[id]" options={{ title: 'Premium kulüp' }} />
      <Stack.Screen name="premium/private/[id]" options={{ title: 'Özel kulüp' }} />
    </Stack>
  );
}
