import { Stack } from 'expo-router';

import { colors } from '@/theme';

// Form ekranlarında yalnızca geri oku olan sade başlık
const formHeader = {
  headerShown: true,
  title: '',
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
};

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="sign-in" options={formHeader} />
      <Stack.Screen name="forgot-password" options={formHeader} />
    </Stack>
  );
}
