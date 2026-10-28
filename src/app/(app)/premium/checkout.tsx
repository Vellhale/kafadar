import { router, useLocalSearchParams } from 'expo-router';

import { ErrorView } from '@/components/ui';
import { parsePurchaseItem } from '@/features/premium/items';
import { CheckoutScreen } from '@/features/premium/screens/CheckoutScreen';

export default function CheckoutRoute() {
  const item = parsePurchaseItem(useLocalSearchParams());

  if (!item) {
    return <ErrorView message="Ödeme bilgisi okunamadı." secondaryAction={{ label: 'Geri dön', onPress: () => router.back() }} />;
  }
  // Bitince ödeme ve onu açan sayfa (planlar, kulüp yükseltme, özel kulüp) kapanır: akışın başladığı yere dönülür
  return <CheckoutScreen item={item} onDone={() => router.dismiss(2)} />;
}
