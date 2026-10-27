import { router } from 'expo-router';

import { ProfileSetupScreen } from '@/features/profile/screens/ProfileSetupScreen';

export default function ProfileRoute() {
  return <ProfileSetupScreen onSaved={() => router.replace('/onboarding')} />;
}
