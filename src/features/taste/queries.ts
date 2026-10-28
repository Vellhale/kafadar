import { keepPreviousData, skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';

import {
  addTitle,
  fetchMyTopTitles,
  fetchPoolTitles,
  fetchRatingCandidates,
  fetchRatingCounts,
  importRatings,
  searchTitles,
  upsertRating,
  type RatingCandidate,
  type RatingCounts,
} from './api';
import { TITLE_SEARCH_MIN_LENGTH } from './constants';
import type { ParsedImport } from './csv/types';

export const tasteKeys = {
  all: ['taste'] as const,
  user: (userId: string) => ['taste', userId] as const,
  counts: (userId: string) => ['taste', userId, 'counts'] as const,
  candidates: (userId: string) => ['taste', userId, 'candidates'] as const,
  top: (userId: string) => ['taste', userId, 'top'] as const,
};

/** Katalog sorguları kullanıcıya göre değişmez. */
export const titleKeys = {
  all: ['titles'] as const,
  pool: ['titles', 'pool'] as const,
  search: (query: string) => ['titles', 'search', query] as const,
};

const RATE_MUTATION_KEY = ['taste', 'rate'] as const;

export function usePoolTitles() {
  return useQuery({ queryKey: titleKeys.pool, queryFn: fetchPoolTitles, staleTime: Infinity });
}

/** Kısa aramada sorgu çalışmaz; yazarken önceki sonuçlar ekranda kalır. */
export function useTitleSearch(query: string) {
  return useQuery({
    queryKey: titleKeys.search(query),
    queryFn: query.length >= TITLE_SEARCH_MIN_LENGTH ? () => searchTitles(query) : skipToken,
    placeholderData: keepPreviousData,
  });
}

export function useAddTitle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addTitle,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: titleKeys.all }),
  });
}

export function useRatingCounts() {
  const userId = useUserId();
  return useQuery({
    queryKey: tasteKeys.counts(userId ?? ''),
    queryFn: userId ? () => fetchRatingCounts(userId) : skipToken,
  });
}

export function useMyTopTitles() {
  const userId = useUserId();
  return useQuery({
    queryKey: tasteKeys.top(userId ?? ''),
    queryFn: userId ? () => fetchMyTopTitles(userId) : skipToken,
  });
}

export function useRatingCandidates() {
  const userId = useUserId();
  return useQuery({
    queryKey: tasteKeys.candidates(userId ?? ''),
    queryFn: userId ? () => fetchRatingCandidates(userId) : skipToken,
  });
}

type RateInput = { titleId: number; rating: number | null };

/**
 * Puanı anında (optimistik) uygular. Liste bilerek yeniden çekilmez: CSV'den gelen
 * puansız başlıklar puanlanınca sorgudan düşer ve satırlar kullanıcının elinin altından kayardı.
 */
export function useRateTitle() {
  const userId = useUserId();
  const queryClient = useQueryClient();

  const applyRating = (uid: string, titleId: number, rating: number | null) => {
    queryClient.setQueryData<RatingCandidate[]>(tasteKeys.candidates(uid), (list) =>
      list?.map((candidate) => (candidate.title.id === titleId ? { ...candidate, rating } : candidate)),
    );
  };
  const shiftRatedCount = (uid: string, delta: number) => {
    if (delta === 0) return;
    queryClient.setQueryData<RatingCounts>(tasteKeys.counts(uid), (counts) =>
      counts ? { ...counts, rated: counts.rated + delta } : counts,
    );
  };

  return useMutation({
    mutationKey: RATE_MUTATION_KEY,
    mutationFn: ({ titleId, rating }: RateInput) => {
      if (!userId) throw new Error('NOT_AUTHENTICATED');
      return upsertRating(userId, titleId, rating);
    },
    onMutate: async ({ titleId, rating }) => {
      if (!userId) return undefined;
      await queryClient.cancelQueries({ queryKey: tasteKeys.user(userId) });
      const previousRating =
        queryClient
          .getQueryData<RatingCandidate[]>(tasteKeys.candidates(userId))
          ?.find((candidate) => candidate.title.id === titleId)?.rating ?? null;
      const delta = Number(rating !== null) - Number(previousRating !== null);
      applyRating(userId, titleId, rating);
      shiftRatedCount(userId, delta);
      return { previousRating, delta };
    },
    onError: (_error, { titleId }, context) => {
      if (!userId || !context) return;
      applyRating(userId, titleId, context.previousRating);
      shiftRatedCount(userId, -context.delta);
    },
    onSettled: () => {
      // Art arda puanlamalarda sayaç ve profil vitrini yalnızca son istek bitince sunucudan tazelenir.
      if (userId && queryClient.isMutating({ mutationKey: RATE_MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: tasteKeys.top(userId) });
        return queryClient.invalidateQueries({ queryKey: tasteKeys.counts(userId) });
      }
    },
  });
}

type ImportInput = {
  parsed: ParsedImport;
  onProgress?: (done: number, total: number) => void;
};

export function useImportRatings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ parsed, onProgress }: ImportInput) => importRatings(parsed.source, parsed.items, onProgress),
    // Onboarding yönlendirmesi sayaçlara bakar: ekranda olmayan sorgular dahil hepsini tazele.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasteKeys.all, refetchType: 'all' }),
  });
}
