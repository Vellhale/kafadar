import { useMutation, useQueryClient } from '@tanstack/react-query';

import { profileKeys } from '@/features/profile/queries';

import { completeOnboarding } from './api';

export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeOnboarding,
    // Profil tazelenince kök yönlendirici (src/app/_layout.tsx) kullanıcıyı ana ekrana alır.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
