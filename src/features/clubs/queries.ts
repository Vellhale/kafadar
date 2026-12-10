import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { celebrate } from '@/components/ui/Celebration';
import { useUserId } from '@/features/auth/AuthProvider';

import {
  cancelJoinRequest,
  createClub,
  fetchClub,
  fetchClubRecommendations,
  fetchJoinRequests,
  fetchMyClubs,
  joinClub,
  leaveClub,
  requestToJoin,
  respondJoinRequest,
  setJoinPolicy,
  setModerator,
  type JoinPolicy,
} from './api';
import type { CreateClubValues } from './schema';

export const clubKeys = {
  all: (userId: string) => ['clubs', userId] as const,
  recommendations: (userId: string) => ['clubs', userId, 'recommendations'] as const,
  mine: (userId: string) => ['clubs', userId, 'mine'] as const,
  detail: (userId: string, clubId: string) => ['clubs', userId, 'detail', clubId] as const,
  joinRequests: (userId: string, clubId: string) => ['clubs', userId, 'join-requests', clubId] as const,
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

export function useRequestToJoin(clubId: string) {
  const invalidate = useInvalidateClubs();
  return useMutation({
    mutationFn: (note: string) => requestToJoin(clubId, note),
    onSuccess: invalidate,
  });
}

export function useCancelJoinRequest(clubId: string) {
  const invalidate = useInvalidateClubs();
  return useMutation({ mutationFn: () => cancelJoinRequest(clubId), onSuccess: invalidate });
}

/** Yalnızca istekleri yanıtlayabilenler için açılır */
export function useJoinRequests(clubId: string, enabled: boolean) {
  const userId = useUserId();
  return useQuery({
    queryKey: clubKeys.joinRequests(userId ?? '', clubId),
    queryFn: userId && enabled ? () => fetchJoinRequests(clubId) : skipToken,
  });
}

export function useRespondJoinRequest() {
  const invalidate = useInvalidateClubs();
  return useMutation({
    mutationFn: ({ requestId, accept }: { requestId: string; accept: boolean }) => respondJoinRequest(requestId, accept),
    // Başka bir moderatör aynı isteği yanıtlamış olabilir: hata da olsa listeyi tazele
    onSettled: invalidate,
  });
}

export function useSetJoinPolicy(clubId: string) {
  const invalidate = useInvalidateClubs();
  return useMutation({ mutationFn: (policy: JoinPolicy) => setJoinPolicy(clubId, policy), onSuccess: invalidate });
}

export function useSetModerator(clubId: string) {
  const invalidate = useInvalidateClubs();
  return useMutation({
    mutationFn: ({ userId, moderator }: { userId: string; moderator: boolean }) => setModerator(clubId, userId, moderator),
    onSuccess: invalidate,
  });
}
