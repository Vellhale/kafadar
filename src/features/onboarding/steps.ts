import type { Href } from 'expo-router';

import { MIN_RATINGS } from '@/features/taste/constants';

export type OnboardingStep = 'age-verification' | 'profile' | 'taste-source' | 'rate' | 'complete';

/** Onboarding durumunun sunucudaki kaynağı: profiles + ratings. */
export type OnboardingSnapshot = {
  ageVerified: boolean;
  profileComplete: boolean;
  ratedCount: number;
  /** Puanlı ve yalnızca "izlendi" (ör. Netflix) kayıtların toplamı */
  libraryCount: number;
};

/**
 * Kullanıcının kaldığı adımı sunucu durumundan çıkarır. Böylece uygulama kapanıp
 * açılsa ya da başka cihazdan girilse de onboarding doğru yerden devam eder.
 */
export function resolveOnboardingStep(snapshot: OnboardingSnapshot): OnboardingStep {
  if (!snapshot.ageVerified) return 'age-verification';
  if (!snapshot.profileComplete) return 'profile';
  if (snapshot.ratedCount >= MIN_RATINGS) return 'complete';
  if (snapshot.libraryCount > 0) return 'rate';
  return 'taste-source';
}

export const ONBOARDING_ROUTES = {
  'age-verification': '/onboarding/age-verification',
  profile: '/onboarding/profile',
  'taste-source': '/onboarding/taste-source',
  rate: '/onboarding/rate',
  complete: '/onboarding/complete',
} as const satisfies Record<OnboardingStep, Href>;

/** Üst bilgideki ilerleme göstergesinin adımları */
export const PROGRESS_STEPS = ['Yaş doğrulama', 'Profil', 'Zevk profili', 'Hazır'] as const;

const ROUTE_PROGRESS: Record<string, number> = {
  'age-verification': 0,
  profile: 1,
  'taste-source': 2,
  import: 2,
  rate: 2,
  complete: 3,
};

export function progressIndexForRoute(routeName: string): number {
  return ROUTE_PROGRESS[routeName] ?? 0;
}
