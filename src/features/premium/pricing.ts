import type { BillingPeriod } from './catalog';

/** "₺79,99" */
export function formatPrice(amount: number): string {
  return `₺${amount.toFixed(2).replace('.', ',')}`;
}

/** "₺79,99/ay", "₺599,99/yıl" */
export function formatPlanPrice(amount: number, period: BillingPeriod): string {
  return `${formatPrice(amount)}/${period === 'monthly' ? 'ay' : 'yıl'}`;
}

/** Yıllık ücretin aylık karşılığı, kuruş aşağı yuvarlanır: ₺599,99/yıl → ₺49,99 */
export function monthlyEquivalent(yearly: number): number {
  return Math.floor((yearly / 12) * 100) / 100;
}

/** Yıllık ödemenin 12 aylık ödemeye göre indirimi, tam yüzde */
export function yearlySavingsPercent(prices: Record<BillingPeriod, number>): number {
  return Math.round((1 - prices.yearly / (prices.monthly * 12)) * 100);
}
