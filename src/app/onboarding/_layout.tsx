import { Stack } from 'expo-router';

import { OnboardingHeader } from '@/features/onboarding/components/OnboardingHeader';
import { useColors } from '@/theme';

export default function OnboardingLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
        header: ({ route, back, navigation }) => (
          <OnboardingHeader routeName={route.name} canGoBack={back !== undefined} onBack={() => navigation.goBack()} />
        ),
      }}>
      {/* Yalnızca yönlendirir: kullanıcıyı sunucudaki duruma göre kaldığı adıma gönderir. */}
      <Stack.Screen name="index" options={{ headerShown: false, animation: 'none' }} />
    </Stack>
  );
}
