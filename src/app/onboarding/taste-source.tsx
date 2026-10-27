import { router } from 'expo-router';

import { TasteSourceScreen } from '@/features/taste/screens/TasteSourceScreen';

export default function TasteSourceRoute() {
  return (
    <TasteSourceScreen
      onSelect={(choice) =>
        choice === 'manual'
          ? router.push('/onboarding/rate')
          : router.push({ pathname: '/onboarding/import', params: { source: choice } })
      }
    />
  );
}
