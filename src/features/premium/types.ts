import type { BillingPeriod, MembershipTier } from './catalog';

export type PaymentMethod = 'google_play' | 'card';

/** Satın alınabilecek ürünler. Faz 2'de Google Play / iyzico ürün kimliklerine eşlenir. */
export type PurchaseItem =
  | { kind: 'membership'; tier: MembershipTier; period: BillingPeriod }
  | { kind: 'club_upgrade'; clubId: string }
  | { kind: 'private_club'; clubId: string };

export type PurchaseResult = { status: 'completed'; receiptId: string } | { status: 'cancelled' };

/**
 * Ödeme sağlayıcısı.
 *
 * Faz 1: `createMockPaymentProvider` — ağ çağrısı yok, ödeme alınmaz, sonucu simüle eder.
 * Faz 2: Abonelikler Google Play Billing, kartla ödemeler iyzico'nun ödeme sayfasıyla alınır;
 * makbuz sunucuda doğrulanır ve yetkiler (entitlement) veritabanına yazılır.
 */
export interface PaymentProvider {
  /** true ise arayüz "Simülasyon · Faz 1" bilgisini gösterir */
  readonly isSimulated: boolean;
  purchase(item: PurchaseItem, method: PaymentMethod): Promise<PurchaseResult>;
}
