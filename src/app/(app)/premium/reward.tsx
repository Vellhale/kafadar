import { router } from 'expo-router';

import { RewardedAdScreen } from '@/features/premium/screens/RewardedAdScreen';

export default function RewardedAdRoute() {
  return (
    <RewardedAdScreen
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onSeePlans={() => router.replace('/premium')}
    />
  );
}
