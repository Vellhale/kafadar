import { router, useLocalSearchParams } from 'expo-router';

import { purchaseParams } from '@/features/premium/items';
import { PrivateClubScreen } from '@/features/premium/screens/PrivateClubScreen';

export default function PrivateClubRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PrivateClubScreen
      clubId={id}
      onCheckout={(item) => router.push({ pathname: '/premium/checkout', params: purchaseParams(item) })}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
