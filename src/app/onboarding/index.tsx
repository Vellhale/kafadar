import { Redirect } from 'expo-router';

import { ErrorView, LoadingView } from '@/components/ui';
import { ONBOARDING_ROUTES } from '@/features/onboarding/steps';
import { useOnboardingStatus } from '@/features/onboarding/useOnboardingStatus';
import { toUserMessage } from '@/lib/errors';

// Onboarding'in giriş noktası. Adımlar tamamlandıkça buraya `replace` ile dönülür;
// sıradaki adım her zaman sunucudaki durumdan hesaplanır.
export default function OnboardingIndex() {
  const { step, isSettled, error, retry } = useOnboardingStatus();

  if (error && !step) return <ErrorView message={toUserMessage(error)} onRetry={retry} />;
  if (!step || !isSettled) return <LoadingView />;
  return <Redirect href={ONBOARDING_ROUTES[step]} />;
}
