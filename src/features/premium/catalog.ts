import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

// Premium ürünleri. Faz 1: fiyatlar örnektir ve ödeme alınmaz; ayrıcalıklar Faz 2'de açılır.
// Faz 2: ürünler ve fiyatlar Google Play ve iyzico kataloğundan gelir.

type IconName = ComponentProps<typeof Ionicons>['name'];

export type Perk = {
  icon: IconName;
  title: string;
  body: string;
};

export type MembershipTier = 'plus' | 'vip';
export type BillingPeriod = 'monthly' | 'yearly';

type Membership = {
  name: string;
  /** Profil rozetindeki kısa ad */
  badge: string;
  tagline: string;
  /** Satın alma sonrası başlık (ek, adın son hecesine uyar) */
  welcome: string;
  /** Kulüp sınırı; null = sınırsız */
  clubLimit: number | null;
  prices: Record<BillingPeriod, number>;
  perks: Perk[];
};

export const MEMBERSHIP_TIERS: MembershipTier[] = ['plus', 'vip'];

export const MEMBERSHIPS: Record<MembershipTier, Membership> = {
  plus: {
    name: 'Kafadar Plus',
    badge: 'Plus',
    tagline: 'Daha fazla kulüp',
    welcome: 'Kafadar Plus’a hoş geldin',
    clubLimit: 5,
    prices: { monthly: 39.99, yearly: 299.99 },
    perks: [
      {
        icon: 'people',
        title: '5 kulübe kadar üyelik',
        body: 'Ücretsiz plandaki 3 kulüp sınırı 5’e çıkar; reklam izlemene gerek kalmaz.',
      },
    ],
  },
  vip: {
    name: 'Kafadar VIP',
    badge: 'VIP',
    tagline: 'Sınırsız kulüp ve bütün ayrıcalıklar',
    welcome: 'Kafadar VIP’e hoş geldin',
    clubLimit: null,
    prices: { monthly: 79.99, yearly: 599.99 },
    perks: [
      { icon: 'infinite', title: 'Sınırsız kulüp', body: 'İstediğin kadar kulüp kur, istediğin kadar kulübe katıl.' },
      {
        icon: 'analytics',
        title: 'Ayrıntılı uyum raporu',
        body: 'Bir kafadarla hangi filmlerde anlaşıp hangilerinde ayrıştığını gör.',
      },
      {
        icon: 'sparkles',
        title: 'Keşfet’te öne çıkma',
        body: 'Profilin, zevkine uyan kişilerin önerilerinde daha üstte görünür.',
      },
    ],
  },
};

/** Kulüp yükseltmesi: kulüp başına aylık abonelik, ayrıcalıklar bütün üyeler için */
export const CLUB_UPGRADE: { name: string; monthlyPrice: number; perks: Perk[] } = {
  name: 'Premium kulüp',
  monthlyPrice: 149.99,
  perks: [
    { icon: 'time', title: '90 dakikalık oturumlar', body: 'Sesli oturumlar 60 yerine 90 dakikaya kadar planlanır.' },
    {
      icon: 'trending-up',
      title: 'Keşfet’te öne çıkan kulüp',
      body: 'Kulübün, zevki uyan kafadarların akışında üstte görünür.',
    },
    { icon: 'people', title: 'Bütün üyeler yararlanır', body: 'Bir üyenin yükseltmesi kulübün tamamı için geçerli olur.' },
  ],
};

export type PrivateClub = {
  id: string;
  name: string;
  host: string;
  description: string;
  schedule: string;
  monthlyPrice: number;
};

/** Faz 1: örnek özel kulüpler (konuklu ya da moderatörlü, ücretli katılım). Faz 2'de veritabanından gelir. */
export const PRIVATE_CLUBS: PrivateClub[] = [
  {
    id: 'kara-film-atolyesi',
    name: 'Kara Film Atölyesi',
    host: 'Konuk eleştirmen eşliğinde',
    description: '1940’lar ve 50’lerin kara filmlerini her hafta bir konuk eleştirmenle konuşuyoruz.',
    schedule: 'Haftada bir · 90 dk',
    monthlyPrice: 49.99,
  },
  {
    id: 'yonetmen-masasi',
    name: 'Yönetmen Masası',
    host: 'Moderatörlü',
    description: 'Her ay bir yönetmenin filmografisini baştan sona izleyip moderatörle tartışıyoruz.',
    schedule: 'İki haftada bir · 60 dk',
    monthlyPrice: 59.99,
  },
];

export function findPrivateClub(id: string): PrivateClub | undefined {
  return PRIVATE_CLUBS.find((club) => club.id === id);
}

/** Simüle ödüllü reklamın süresi (saniye) */
export const REWARDED_AD_SECONDS = 15;
