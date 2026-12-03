import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { celebrate } from '@/components/ui/Celebration';
import { useUserId } from '@/features/auth/AuthProvider';

import { createClub, fetchClub, fetchClubRecommendations, fetchMyClubs, joinClub, leaveClub } from './api';
import type { CreateClubValues } from './schema';

export const clubKeys = {
  all: (userId: string) => ['clubs', userId] as const,
  recommendations: (userId: string) => ['clubs', userId, 'recommendations'] as const,
  mine: (userId: string) => ['clubs', userId, 'mine'] as const,
  detail: (userId: string, clubId: string) => ['clubs', userId, 'detail', clubId] as const,
};

export function useClubRecommendations() {
  const userId = useUserId();
  return useQuery({
    queryKey: clubKeys.recommendations(userId ?? ''),
    queryFn: userId ? fetchClubRecommendations : skipToken,
  });
}

export function useMyClubs() {
  const userId = useUserId();
  return useQuery({
    queryKey: clubKeys.mine(userId ?? ''),
    queryFn: userId ? fetchMyClubs : skipToken,
  });
}

export function useClub(clubId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: clubKeys.detail(userId ?? '', clubId),
    queryFn: userId ? () => fetchClub(clubId) : skipToken,
  });
}

/** Kulüp üyeliğini değiştiren her işlemden sonra öneriler, kulüplerim ve kulüp sayfaları tazelenir. */
function useInvalidateClubs() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: clubKeys.all(userId ?? '') });
}

export function useJoinClub() {
  const invalidate = useInvalidateClubs();
  return useMutation({
    mutationFn: joinClub,
    onSuccess: () => {
      // Bir kulübe katılmak uygulamanın en önemli anı: kısa bir kutlama
      celebrate();
      return invalidate();
    },
  });
}

export function useLeaveClub() {
  const invalidate = useInvalidateClubs();
  return useMutation({ mutationFn: leaveClub, onSuccess: invalidate });
}

export function useCreateClub() {
  const invalidate = useInvalidateClubs();
  return useMutation({
    mutationFn: (values: CreateClubValues) => createClub(values),
    onSuccess: invalidate,
  });
}
