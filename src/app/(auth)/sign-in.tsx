import { router, useLocalSearchParams } from 'expo-router';

import { SignInScreen } from '@/features/auth/screens/SignInScreen';

export default function SignInRoute() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  // Başarılı girişten sonra yönlendirmeyi kök yönlendirici yapar (src/app/_layout.tsx).
  return (
    <SignInScreen
      initialMode={mode === 'sign-up' ? 'sign-up' : 'sign-in'}
      onForgotPassword={(email) => router.push({ pathname: '/forgot-password', params: email ? { email } : {} })}
    />
  );
}
