import type { PaymentProvider, PurchaseResult } from './types';

type MockOptions = {
  /** Ödeme sayfası açılıp kapanıyormuş gibi bekleme (ms) */
  latencyMs?: number;
  /** Vazgeçme akışını denemek için 'cancelled' */
  outcome?: PurchaseResult['status'];
};

// FAZ 1 MOCK — gerçek ödeme (Google Play Billing, iyzico) yayın öncesinde (Faz 2) bunun yerini alacak.
export function createMockPaymentProvider({ latencyMs = 1200, outcome = 'completed' }: MockOptions = {}): PaymentProvider {
  return {
    isSimulated: true,
    purchase: (_item, method) =>
      new Promise((resolve) => {
        setTimeout(() => {
          resolve(
            outcome === 'completed'
              ? { status: 'completed', receiptId: `mock-${method}-${Date.now().toString(36)}` }
              : { status: 'cancelled' },
          );
        }, latencyMs);
      }),
  };
}
