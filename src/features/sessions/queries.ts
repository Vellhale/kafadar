import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';

import { cancelSession, fetchUpcomingSession, fetchVoiceAccess, scheduleSession } from './api';

export const sessionKeys = {
  all: (userId: string) => ['sessions', userId] as const,
  upcoming: (userId: string, clubId: string) => ['sessions', userId, clubId, 'upcoming'] as const,
  voice: (userId: string, sessionId: string) => ['sessions', userId, 'voice', sessionId] as const,
};

/** Odaya girerken bir kez alınır; ekran açıkken yenilenmez, çıkınca atılır. */
export function useVoiceAccess(sessionId: string, { enabled = true }: { enabled?: boolean } = {}) {
  const userId = useUserId();
  return useQuery({
    queryKey: sessionKeys.voice(userId ?? '', sessionId),
    queryFn: userId && enabled ? () => fetchVoiceAccess(sessionId) : skipToken,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Oturumlar yalnızca üyelere görünür (RLS); üye olmayan için sorgu çalıştırılmaz. */
export function useUpcomingSession(clubId: string, { enabled = true }: { enabled?: boolean } = {}) {
  const userId = useUserId();
  return useQuery({
    queryKey: sessionKeys.upcoming(userId ?? '', clubId),
    queryFn: userId && enabled ? () => fetchUpcomingSession(clubId) : skipToken,
  });
}

function useInvalidateSessions() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: sessionKeys.all(userId ?? '') });
}

export function useScheduleSession() {
  const invalidate = useInvalidateSessions();
  return useMutation({ mutationFn: scheduleSession, onSuccess: invalidate });
}

export function useCancelSession() {
  const invalidate = useInvalidateSessions();
  return useMutation({ mutationFn: cancelSession, onSuccess: invalidate });
}
