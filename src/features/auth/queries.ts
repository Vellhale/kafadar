import { useMutation } from '@tanstack/react-query';

import { clearEntitlements } from '@/features/premium/storage';

import { deleteAccount, signOutLocally } from './api';
import { useUserId } from './AuthProvider';

/**
 * Hesabı siler, bu telefondaki kullanıcıya ait kayıtları (simüle premium) temizler ve sunucuda
 * artık geçersiz olan oturumu kapatır; kök yönlendirici karşılama ekranına götürür.
 */
export function useDeleteAccount() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async (password: string) => {
      await deleteAccount(password);
      if (userId) await clearEntitlements(userId);
      await signOutLocally();
    },
  });
}
