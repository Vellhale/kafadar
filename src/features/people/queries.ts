import { skipToken, useQuery } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';

import { fetchPerson, fetchSharedFavorites, fetchSimilarPeople } from './api';

export const peopleKeys = {
  similar: (userId: string) => ['people', userId, 'similar'] as const,
  detail: (userId: string, personId: string) => ['people', userId, 'detail', personId] as const,
  shared: (userId: string, personId: string) => ['people', userId, 'shared', personId] as const,
};

export function useSimilarPeople() {
  const userId = useUserId();
  return useQuery({
    queryKey: peopleKeys.similar(userId ?? ''),
    queryFn: userId ? fetchSimilarPeople : skipToken,
  });
}

export function usePerson(personId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: peopleKeys.detail(userId ?? '', personId),
    queryFn: userId ? () => fetchPerson(personId) : skipToken,
  });
}

/** İkinizin de sevdiği filmler; kendi sayfanda sorgulanmaz */
export function useSharedFavorites(personId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: peopleKeys.shared(userId ?? '', personId),
    queryFn: userId && userId !== personId ? () => fetchSharedFavorites(personId) : skipToken,
  });
}
