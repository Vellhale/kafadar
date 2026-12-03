import { Stack } from 'expo-router';

import { useColors } from '@/theme';

export default function AuthLayout() {
  const colors = useColors();
  // Form ekranlarında yalnızca geri oku olan sade başlık
  const formHeader = {
    headerShown: true,
    title: '',
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.text,
  };
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="sign-in" options={formHeader} />
      <Stack.Screen name="forgot-password" options={formHeader} />
    </Stack>
  );
}
