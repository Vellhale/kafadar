import { useMutation } from '@tanstack/react-query';

import { clearEntitlements } from '@/features/premium/storage';
import { removeAvatarFiles } from '@/features/profile/api';

import { deleteAccount, signOutLocally } from './api';
import { useUserId } from './AuthProvider';

/**
 * Hesabı siler, profil fotoğrafının dosyalarını ve bu telefondaki kullanıcıya ait kayıtları (simüle premium)
 * temizler, sunucuda artık geçersiz olan oturumu kapatır; kök yönlendirici karşılama ekranına götürür.
 */
export function useDeleteAccount() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async (password: string) => {
      await deleteAccount(password);
      if (userId) {
        // Hesap silindi: fotoğraflar silinemese de oturum kapanmalı
        await removeAvatarFiles(userId).catch(() => undefined);
        await clearEntitlements(userId);
      }
      await signOutLocally();
    },
  });
}
