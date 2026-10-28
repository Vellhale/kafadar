import { router } from 'expo-router';

import { purchaseParams } from '@/features/premium/items';
import { PremiumScreen } from '@/features/premium/screens/PremiumScreen';

export default function PremiumRoute() {
  return (
    <PremiumScreen
      onCheckout={(item) => router.push({ pathname: '/premium/checkout', params: purchaseParams(item) })}
      onWatchAd={() => router.push('/premium/reward')}
      onManageMembership={() => router.push('/premium/manage')}
    />
  );
}
