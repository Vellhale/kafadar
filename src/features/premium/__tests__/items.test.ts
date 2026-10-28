import { describePurchase, parsePurchaseItem, purchaseParams } from '../items';
import type { PurchaseItem } from '../types';

describe('ödeme rotası parametreleri', () => {
  const items: PurchaseItem[] = [
    { kind: 'membership', tier: 'vip', period: 'yearly' },
    { kind: 'club_upgrade', clubId: 'd8d99637-3db8-e3ea-3941-16b7df89aa66' },
    { kind: 'private_club', clubId: 'yonetmen-masasi' },
  ];

  it('ürün parametrelere çevrilip geri okunur', () => {
    for (const item of items) expect(parsePurchaseItem(purchaseParams(item))).toEqual(item);
  });

  it('eksik ya da tanınmayan parametrede ürün yok', () => {
    expect(parsePurchaseItem({})).toBeNull();
    expect(parsePurchaseItem({ kind: 'membership', tier: 'gold', period: 'yearly' })).toBeNull();
    expect(parsePurchaseItem({ kind: 'membership', tier: 'vip' })).toBeNull();
    expect(parsePurchaseItem({ kind: 'club_upgrade', clubId: '' })).toBeNull();
    expect(parsePurchaseItem({ kind: 'private_club', clubId: 'olmayan-kulup' })).toBeNull();
    expect(parsePurchaseItem({ kind: ['membership'], tier: 'vip', period: 'yearly' })).toBeNull();
  });

  it('sipariş özeti fiyatı katalogdan alır', () => {
    expect(describePurchase(items[0])).toMatchObject({ title: 'Kafadar VIP', price: 599.99, period: 'yearly' });
    expect(describePurchase(items[1])).toMatchObject({ title: 'Premium kulüp', price: 149.99, period: 'monthly' });
    expect(describePurchase(items[2])).toMatchObject({ title: 'Yönetmen Masası', price: 59.99 });
  });
});
