import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';

import { registerThisDevice } from './api';
import { getPushPermission, pushSupported, requestPushPermission } from './push';

export const notificationKeys = {
  permission: ['notifications', 'permission'] as const,
  registration: (userId: string) => ['notifications', userId, 'registration'] as const,
};

/** Bildirim izni; uygulama öne gelince yeniden okunur (telefonun ayarlarından açılmış olabilir) */
export function usePushPermission() {
  return useQuery({
    queryKey: notificationKeys.permission,
    queryFn: pushSupported ? getPushPermission : skipToken,
    staleTime: 0,
  });
}

/** İzni sorar; izin verilirse kayıt usePushRegistration'da kendiliğinden yapılır */
export function useRequestPushPermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestPushPermission,
    onSuccess: (permission) => queryClient.setQueryData(notificationKeys.permission, permission),
  });
}

/**
 * İzin varsa bu cihazın push kodu oturumdaki hesaba kaydedilir: uygulama açılışında, izin yeni verildiğinde
 * ya da telefonun ayarlarından açıldığında. Hesap değişince yeniden kaydedilir.
 */
export function usePushRegistration() {
  const userId = useUserId();
  const permission = usePushPermission();
  return useQuery({
    queryKey: notificationKeys.registration(userId ?? ''),
    queryFn: userId && permission.data === 'granted' ? registerThisDevice : skipToken,
    staleTime: Infinity,
  });
}
