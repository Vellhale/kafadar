import { addMonths } from '@/lib/dates';

import type { BillingPeriod, MembershipTier } from './catalog';
import type { PaymentMethod, PurchaseItem } from './types';

// Faz 1: simüle edilen satın almalar. Yalnızca bu telefonda saklanır (storage.ts) ve ayrıcalık
// açmaz; profildeki rozet ve yönetim ekranı içindir.
// Faz 2: yetkiler ödeme sağlayıcısının doğrulanmış makbuzundan sunucuda üretilir.

export type SimulatedMembership = {
  tier: MembershipTier;
  period: BillingPeriod;
  method: PaymentMethod;
  /** ISO zaman damgası */
  startedAt: string;
  /** Yenileme kapatıldıysa üyeliğin biteceği an (ISO); açıksa null */
  endsAt: string | null;
};

export type SimulatedSubscription = {
  method: PaymentMethod;
  startedAt: string;
};

export type Entitlements = {
  membership: SimulatedMembership | null;
  /** Premium'a yükseltilen kulüpler: kulüp kimliği → abonelik */
  clubUpgrades: Record<string, SimulatedSubscription>;
  /** Katılınan örnek özel kulüpler: kulüp kimliği → abonelik */
  privateClubs: Record<string, SimulatedSubscription>;
};

export const EMPTY_ENTITLEMENTS: Entitlements = { membership: null, clubUpgrades: {}, privateClubs: {} };

const PERIOD_MONTHS: Record<BillingPeriod, number> = { monthly: 1, yearly: 12 };

export function applyPurchase(entitlements: Entitlements, item: PurchaseItem, method: PaymentMethod, now: number): Entitlements {
  const startedAt = new Date(now).toISOString();
  switch (item.kind) {
    case 'membership':
      return { ...entitlements, membership: { tier: item.tier, period: item.period, method, startedAt, endsAt: null } };
    case 'club_upgrade':
      return { ...entitlements, clubUpgrades: { ...entitlements.clubUpgrades, [item.clubId]: { method, startedAt } } };
    case 'private_club':
      return { ...entitlements, privateClubs: { ...entitlements.privateClubs, [item.clubId]: { method, startedAt } } };
  }
}

/** İçinde bulunulan dönemin sonu (yenilenme tarihi): başlangıçtan itibaren dönem dönem ilerler. */
export function currentPeriodEnd(membership: SimulatedMembership, now: number): number {
  const start = Date.parse(membership.startedAt);
  const months = PERIOD_MONTHS[membership.period];
  let periods = 1;
  while (addMonths(start, months * periods) <= now) periods += 1;
  return addMonths(start, months * periods);
}

/** Süresi dolmamış üyelik; yenilemesi kapatılıp bitiş anı geçtiyse null */
export function activeMembership(entitlements: Entitlements, now: number): SimulatedMembership | null {
  const { membership } = entitlements;
  if (!membership) return null;
  if (membership.endsAt !== null && Date.parse(membership.endsAt) <= now) return null;
  return membership;
}

/** Yenileme kapatılınca üyelik içinde bulunulan dönemin sonunda biter; açılınca süresiz devam eder. */
export function setAutoRenew(entitlements: Entitlements, enabled: boolean, now: number): Entitlements {
  const { membership } = entitlements;
  if (!membership) return entitlements;
  const endsAt = enabled ? null : new Date(currentPeriodEnd(membership, now)).toISOString();
  return { ...entitlements, membership: { ...membership, endsAt } };
}

export function hasSimulatedPurchases(entitlements: Entitlements): boolean {
  return (
    entitlements.membership !== null ||
    Object.keys(entitlements.clubUpgrades).length > 0 ||
    Object.keys(entitlements.privateClubs).length > 0
  );
}
