import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { AD_REWARD_CLUB_BONUS, BASE_CLUB_LIMIT } from '@/features/clubs/constants';
import { useMyClubs } from '@/features/clubs/queries';
import { useNow } from '@/lib/useNow';

import { claimAdReward, fetchAdReward } from './api';
import { activeMembership, applyPurchase, setAutoRenew } from './entitlements';
import { paymentProvider } from './provider';
import { clearEntitlements, loadEntitlements, saveEntitlements } from './storage';
import type { PaymentMethod, PurchaseItem } from './types';

export const premiumKeys = {
  entitlements: (userId: string) => ['premium', userId, 'entitlements'] as const,
  adReward: (userId: string) => ['premium', userId, 'ad-reward'] as const,
};

/** Bu telefonda simüle edilen satın almalar (Faz 1) */
export function useEntitlements() {
  const userId = useUserId();
  return useQuery({
    queryKey: premiumKeys.entitlements(userId ?? ''),
    queryFn: userId ? () => loadEntitlements(userId) : skipToken,
    staleTime: Infinity,
  });
}

/** Süresi dolmamış simüle üyelik; yoksa null */
export function useActiveMembership() {
  const entitlements = useEntitlements();
  const now = useNow(60_000);
  return entitlements.data ? activeMembership(entitlements.data, now) : null;
}

/** Simüle satın almaları değiştiren işlemler: yeni durumu yazar ve önbelleği tazeler. */
function useUpdateEntitlements<TVariables, TResult>(update: (userId: string, variables: TVariables) => Promise<TResult>) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: TVariables) => {
      if (!userId) throw new Error('NOT_AUTHENTICATED');
      return update(userId, variables);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: premiumKeys.entitlements(userId ?? '') }),
  });
}

/** Ödeme sağlayıcısı (Faz 1: simülasyon) satın almayı tamamlarsa yetki bu telefona kaydedilir. */
export function usePurchase() {
  return useUpdateEntitlements(async (userId, { item, method }: { item: PurchaseItem; method: PaymentMethod }) => {
    const result = await paymentProvider.purchase(item, method);
    if (result.status === 'completed') {
      await saveEntitlements(userId, applyPurchase(await loadEntitlements(userId), item, method, Date.now()));
    }
    return result;
  });
}

/** Simüle üyeliğin yenilemesini açar ya da kapatır */
export function useSetAutoRenew() {
  return useUpdateEntitlements(async (userId, enabled: boolean) => {
    await saveEntitlements(userId, setAutoRenew(await loadEntitlements(userId), enabled, Date.now()));
  });
}

/** Bu telefondaki bütün simüle satın almaları siler */
export function useResetSimulation() {
  return useUpdateEntitlements((userId, _: void) => clearEntitlements(userId));
}

export function useAdReward() {
  const userId = useUserId();
  return useQuery({
    queryKey: premiumKeys.adReward(userId ?? ''),
    queryFn: userId ? fetchAdReward : skipToken,
  });
}

export function useClaimAdReward() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: claimAdReward,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: premiumKeys.adReward(userId ?? '') }),
  });
}

/** Kulüp hakkı: kullanılan, sınır (3 + reklam ödülü; private.max_active_clubs ile aynı) ve reklamla artırılabilir mi */
export function useClubAllowance() {
  const clubs = useMyClubs();
  const reward = useAdReward();
  const used = clubs.data?.length ?? 0;
  const limit = BASE_CLUB_LIMIT + (reward.data ? AD_REWARD_CLUB_BONUS : 0);
  return {
    used,
    limit,
    atLimit: clubs.isSuccess && used >= limit,
    canEarnWithAd: reward.isSuccess && reward.data === null,
  };
}
