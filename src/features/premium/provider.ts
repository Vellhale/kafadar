import { createMockPaymentProvider } from './mockPaymentProvider';
import type { PaymentProvider } from './types';

// Uygulamanın kullandığı tek ödeme sağlayıcısı. Faz 2'de yalnızca bu satır değişir:
//   export const paymentProvider = createStorePaymentProvider({ ... });
export const paymentProvider: PaymentProvider = createMockPaymentProvider();
