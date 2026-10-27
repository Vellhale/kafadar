import { router } from 'expo-router';

import { OnboardingCompleteScreen } from '@/features/onboarding/screens/OnboardingCompleteScreen';

export default function CompleteRoute() {
  // "Kafadar'a başla" sonrası yönlendirmeyi kök yönlendirici yapar (onboarding_completed_at dolar).
  return <OnboardingCompleteScreen onRateMore={() => router.dismissTo('/onboarding/rate')} />;
}
