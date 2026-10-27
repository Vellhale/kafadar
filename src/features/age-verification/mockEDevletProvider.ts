import type { AgeVerificationProvider, AgeVerificationResult } from './types';

type MockOutcome = 'adult' | 'minor' | 'cancelled';

type MockOptions = {
  /** Reddedilme ekranını denemek için 'minor', vazgeçme akışı için 'cancelled'. */
  outcome?: MockOutcome;
  /** e-Devlet'e gidip dönme süresini taklit eder. */
  latencyMs?: number;
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// FAZ 1 MOCK — gerçek e-Devlet entegrasyonu yayın öncesinde (Faz 2) bunun yerini alacak.
export function createMockEDevletProvider({ outcome = 'adult', latencyMs = 1200 }: MockOptions = {}): AgeVerificationProvider {
  return {
    method: 'edevlet_mock',
    isSimulated: true,
    async verify(): Promise<AgeVerificationResult> {
      await wait(latencyMs);
      switch (outcome) {
        case 'adult':
          return { status: 'verified', isOver18: true, method: 'edevlet_mock', assertion: createMockAssertion() };
        case 'minor':
          return { status: 'rejected', isOver18: false, method: 'edevlet_mock' };
        case 'cancelled':
          return { status: 'cancelled' };
      }
    },
  };
}

function createMockAssertion(): string {
  return `edevlet-mock.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}`;
}
