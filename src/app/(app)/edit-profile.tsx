import { router } from 'expo-router';

import { ProfileSetupScreen } from '@/features/profile/screens/ProfileSetupScreen';

export default function EditProfileRoute() {
  return <ProfileSetupScreen heading={null} submitLabel="Kaydet" onSaved={() => router.back()} />;
}
