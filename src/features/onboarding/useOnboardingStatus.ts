import { useMyProfile } from '@/features/profile/queries';
import { useRatingCounts } from '@/features/taste/queries';

import { resolveOnboardingStep, type OnboardingSnapshot } from './steps';

export function useOnboardingStatus() {
  const profile = useMyProfile();
  const counts = useRatingCounts();

  const snapshot: OnboardingSnapshot | null =
    profile.data && counts.data
      ? {
          ageVerified: profile.data.age_verified_at !== null,
          profileComplete: Boolean(profile.data.username && profile.data.display_name),
          ratedCount: counts.data.rated,
          libraryCount: counts.data.total,
        }
      : null;

  return {
    step: snapshot ? resolveOnboardingStep(snapshot) : null,
    // Bayat önbellekle yanlış adıma gitmemek için tazeleme bitene kadar bekle.
    isSettled: snapshot !== null && !profile.isFetching && !counts.isFetching,
    error: profile.error ?? counts.error,
    retry: () => {
      void profile.refetch();
      void counts.refetch();
    },
  };
}
