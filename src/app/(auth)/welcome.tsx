import { router } from 'expo-router';

import { WelcomeScreen } from '@/features/auth/screens/WelcomeScreen';

export default function WelcomeRoute() {
  return (
    <WelcomeScreen
      onCreateAccount={() => router.push({ pathname: '/sign-in', params: { mode: 'sign-up' } })}
      onSignIn={() => router.push({ pathname: '/sign-in', params: { mode: 'sign-in' } })}
    />
  );
}
