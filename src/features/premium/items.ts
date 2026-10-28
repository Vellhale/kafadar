import { CLUB_UPGRADE, findPrivateClub, MEMBERSHIPS, type BillingPeriod, type MembershipTier } from './catalog';
import type { PurchaseItem } from './types';

type RouteParams = Record<string, string | string[] | undefined>;

const isTier = (value: string | undefined): value is MembershipTier => value === 'plus' || value === 'vip';
const isPeriod = (value: string | undefined): value is BillingPeriod => value === 'monthly' || value === 'yearly';

/** Ödeme rotasına ürünü taşıyan parametreler (parsePurchaseItem'ın tersi) */
export function purchaseParams(item: PurchaseItem): Record<string, string> {
  switch (item.kind) {
    case 'membership':
      return { kind: item.kind, tier: item.tier, period: item.period };
    case 'club_upgrade':
    case 'private_club':
      return { kind: item.kind, clubId: item.clubId };
  }
}

/** Ödeme rotasının parametrelerinden ürün; tanınmayan ya da eksik parametrede null */
export function parsePurchaseItem(params: RouteParams): PurchaseItem | null {
  const get = (key: string) => {
    const value = params[key];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  };
  const clubId = get('clubId');

  switch (get('kind')) {
    case 'membership': {
      const tier = get('tier');
      const period = get('period');
      return isTier(tier) && isPeriod(period) ? { kind: 'membership', tier, period } : null;
    }
    case 'club_upgrade':
      return clubId ? { kind: 'club_upgrade', clubId } : null;
    case 'private_club':
      return clubId && findPrivateClub(clubId) ? { kind: 'private_club', clubId } : null;
    default:
      return null;
  }
}

export type PurchaseSummary = {
  title: string;
  subtitle: string;
  price: number;
  period: BillingPeriod;
};

/** Sipariş özetindeki ad, açıklama ve fiyat */
export function describePurchase(item: PurchaseItem): PurchaseSummary | null {
  switch (item.kind) {
    case 'membership': {
      const plan = MEMBERSHIPS[item.tier];
      return { title: plan.name, subtitle: plan.tagline, price: plan.prices[item.period], period: item.period };
    }
    case 'club_upgrade':
      return {
        title: CLUB_UPGRADE.name,
        subtitle: 'Kulübün bütün üyeleri için 90 dakikalık oturumlar ve öne çıkma',
        price: CLUB_UPGRADE.monthlyPrice,
        period: 'monthly',
      };
    case 'private_club': {
      const club = findPrivateClub(item.clubId);
      return club
        ? { title: club.name, subtitle: `Özel kulüp · ${club.host}`, price: club.monthlyPrice, period: 'monthly' }
        : null;
    }
  }
}
