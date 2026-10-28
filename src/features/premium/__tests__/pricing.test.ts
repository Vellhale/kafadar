import { MEMBERSHIPS } from '../catalog';
import { formatPlanPrice, formatPrice, monthlyEquivalent, yearlySavingsPercent } from '../pricing';

describe('fiyat etiketleri', () => {
  it('kuruşlu ve Türkçe ondalık virgüllü', () => {
    expect(formatPrice(79.99)).toBe('₺79,99');
    expect(formatPrice(150)).toBe('₺150,00');
    expect(formatPlanPrice(599.99, 'yearly')).toBe('₺599,99/yıl');
    expect(formatPlanPrice(39.99, 'monthly')).toBe('₺39,99/ay');
  });

  it('yıllık planın aylık karşılığı kuruşu aşağı yuvarlar', () => {
    expect(monthlyEquivalent(599.99)).toBe(49.99);
    expect(monthlyEquivalent(299.99)).toBe(24.99);
  });

  it('yıllık indirim 12 aylık ödemeye göre hesaplanır', () => {
    expect(yearlySavingsPercent(MEMBERSHIPS.vip.prices)).toBe(37);
    expect(yearlySavingsPercent(MEMBERSHIPS.plus.prices)).toBe(37);
    expect(yearlySavingsPercent({ monthly: 10, yearly: 120 })).toBe(0);
  });
});
