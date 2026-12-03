import { router } from 'expo-router';

import { RateTitlesScreen } from '@/features/taste/screens/RateTitlesScreen';

export default function MyRatingsRoute() {
  return <RateTitlesScreen showIntro={false} requireMinimum={false} continueLabel="Bitti" onContinue={() => router.back()} />;
}
