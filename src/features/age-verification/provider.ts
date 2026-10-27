import { createMockEDevletProvider } from './mockEDevletProvider';
import type { AgeVerificationProvider } from './types';

// Uygulamanın kullandığı tek sağlayıcı. Faz 2'de yalnızca bu satır değişir:
//   export const ageVerificationProvider = createEDevletProvider({ ... });
export const ageVerificationProvider: AgeVerificationProvider = createMockEDevletProvider();
