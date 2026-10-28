import { skipToken, useQuery } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';

import { fetchMyClub } from './api';

export const clubKeys = {
  mine: (userId: string) => ['clubs', userId, 'mine'] as const,
};

/** Eşleştirme periyodik çalışır: kullanıcı henüz bir kulüpte değilse dakikada bir yeniden bakılır. */
export function useMyClub() {
  const userId = useUserId();
  return useQuery({
    queryKey: clubKeys.mine(userId ?? ''),
    queryFn: userId ? () => fetchMyClub(userId) : skipToken,
    refetchInterval: (query) => (query.state.data ? false : 60_000),
  });
}
