import { resolveOnboardingStep, type OnboardingSnapshot } from '../steps';

const ready: OnboardingSnapshot = { ageVerified: true, profileComplete: true, ratedCount: 0, libraryCount: 0 };

describe('resolveOnboardingStep', () => {
  it('yaş doğrulanmadıysa diğer her şeyden önce yaş adımına gider', () => {
    expect(resolveOnboardingStep({ ...ready, ageVerified: false, ratedCount: 50, libraryCount: 50 })).toBe(
      'age-verification',
    );
  });

  it('profil eksikse profil adımına gider', () => {
    expect(resolveOnboardingStep({ ...ready, profileComplete: false })).toBe('profile');
  });

  it('hiç kayıt yoksa kaynak seçimine gider', () => {
    expect(resolveOnboardingStep(ready)).toBe('taste-source');
  });

  it('puansız içe aktarımdan (Netflix) sonra puanlamaya gider', () => {
    expect(resolveOnboardingStep({ ...ready, libraryCount: 120 })).toBe('rate');
  });

  it('9 puanda puanlamada kalır, 10 puanda tamamlamaya geçer', () => {
    expect(resolveOnboardingStep({ ...ready, ratedCount: 9, libraryCount: 9 })).toBe('rate');
    expect(resolveOnboardingStep({ ...ready, ratedCount: 10, libraryCount: 10 })).toBe('complete');
  });
});
