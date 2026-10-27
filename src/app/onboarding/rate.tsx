import { router } from 'expo-router';

import { RateTitlesScreen } from '@/features/taste/screens/RateTitlesScreen';

export default function RateRoute() {
  return <RateTitlesScreen onContinue={() => router.push('/onboarding/complete')} />;
}
