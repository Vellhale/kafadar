import { useMutation, useQueryClient } from '@tanstack/react-query';

import { profileKeys } from '@/features/profile/queries';

import { submitAgeVerification } from './api';
import { ageVerificationProvider } from './provider';

export function useVerifyAge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await ageVerificationProvider.verify();
      if (result.status === 'verified') {
        await submitAgeVerification(result);
      }
      return result;
    },
    onSuccess: async (result) => {
      if (result.status === 'verified') {
        // Profil tazelenmeden bir sonraki adıma geçilmesin (onboarding yönlendirmesi profile bakar).
        await queryClient.invalidateQueries({ queryKey: profileKeys.all });
      }
    },
  });
}
