import { router } from 'expo-router';

import { AgeVerificationScreen } from '@/features/age-verification/screens/AgeVerificationScreen';

export default function AgeVerificationRoute() {
  return <AgeVerificationScreen onVerified={() => router.replace('/onboarding')} />;
}
