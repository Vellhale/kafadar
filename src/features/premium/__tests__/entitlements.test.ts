import {
  activeMembership,
  applyPurchase,
  currentPeriodEnd,
  EMPTY_ENTITLEMENTS,
  hasSimulatedPurchases,
  setAutoRenew,
} from '../entitlements';

const at = (month: number, day: number) => new Date(2026, month - 1, day, 12).getTime();

describe('simüle satın almalar', () => {
  it('üyelik, kulüp yükseltmesi ve özel kulüp ayrı ayrı kaydedilir', () => {
    const now = at(10, 29);
    let entitlements = applyPurchase(EMPTY_ENTITLEMENTS, { kind: 'membership', tier: 'vip', period: 'yearly' }, 'card', now);
    entitlements = applyPurchase(entitlements, { kind: 'club_upgrade', clubId: 'kulup-1' }, 'google_play', now);
    entitlements = applyPurchase(entitlements, { kind: 'private_club', clubId: 'kara-film-atolyesi' }, 'card', now);

    expect(entitlements.membership).toMatchObject({ tier: 'vip', period: 'yearly', method: 'card', endsAt: null });
    expect(Object.keys(entitlements.clubUpgrades)).toEqual(['kulup-1']);
    expect(Object.keys(entitlements.privateClubs)).toEqual(['kara-film-atolyesi']);
    expect(hasSimulatedPurchases(entitlements)).toBe(true);
    expect(hasSimulatedPurchases(EMPTY_ENTITLEMENTS)).toBe(false);
  });

  it('yeni plan eskisinin yerini alır', () => {
    const plus = applyPurchase(EMPTY_ENTITLEMENTS, { kind: 'membership', tier: 'plus', period: 'monthly' }, 'card', at(10, 1));
    const vip = applyPurchase(plus, { kind: 'membership', tier: 'vip', period: 'monthly' }, 'card', at(10, 15));
    expect(vip.membership?.tier).toBe('vip');
  });
});

describe('üyelik dönemi', () => {
  const monthly = applyPurchase(
    EMPTY_ENTITLEMENTS,
    { kind: 'membership', tier: 'plus', period: 'monthly' },
    'google_play',
    at(1, 31),
  );

  it('yenilenme tarihi dönem dönem ilerler; ayın son gününe çekilir', () => {
    const membership = monthly.membership!;
    expect(new Date(currentPeriodEnd(membership, at(2, 10))).getDate()).toBe(28);
    expect(new Date(currentPeriodEnd(membership, at(3, 1))).getMonth()).toBe(2);
  });

  it('yenileme kapatılınca dönem sonunda biter, açılınca süresiz devam eder', () => {
    const cancelled = setAutoRenew(monthly, false, at(2, 10));
    expect(cancelled.membership?.endsAt).not.toBeNull();
    expect(activeMembership(cancelled, at(2, 20))).not.toBeNull();
    expect(activeMembership(cancelled, at(3, 5))).toBeNull();

    const resumed = setAutoRenew(cancelled, true, at(2, 20));
    expect(activeMembership(resumed, at(9, 1))).not.toBeNull();
  });

  it('üyelik yoksa yenileme değişikliği bir şey yapmaz', () => {
    expect(setAutoRenew(EMPTY_ENTITLEMENTS, false, at(2, 10))).toBe(EMPTY_ENTITLEMENTS);
    expect(activeMembership(EMPTY_ENTITLEMENTS, at(2, 10))).toBeNull();
  });
});
