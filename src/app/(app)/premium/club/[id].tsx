import { router, useLocalSearchParams } from 'expo-router';

import { purchaseParams } from '@/features/premium/items';
import { ClubUpgradeScreen } from '@/features/premium/screens/ClubUpgradeScreen';

export default function ClubUpgradeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ClubUpgradeScreen
      clubId={id}
      onCheckout={(item) => router.push({ pathname: '/premium/checkout', params: purchaseParams(item) })}
    />
  );
}
