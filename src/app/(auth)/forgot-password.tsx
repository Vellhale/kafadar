import { router, useLocalSearchParams } from 'expo-router';

import { ForgotPasswordScreen } from '@/features/auth/screens/ForgotPasswordScreen';

export default function ForgotPasswordRoute() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  // Yeni şifre kaydedilince yönlendirmeyi kök yönlendirici yapar (src/app/_layout.tsx).
  return (
    <ForgotPasswordScreen
      initialEmail={email}
      onCancel={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
    />
  );
}
