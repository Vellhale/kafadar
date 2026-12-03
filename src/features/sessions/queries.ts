import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { upsertRating } from '@/features/taste/api';
import { tasteKeys } from '@/features/taste/queries';

import {
  cancelSession,
  fetchMyNextSession,
  fetchSessionWatchers,
  fetchUpcomingSession,
  fetchVoiceAccess,
  scheduleSession,
} from './api';

export const sessionKeys = {
  all: (userId: string) => ['sessions', userId] as const,
  upcoming: (userId: string, clubId: string) => ['sessions', userId, clubId, 'upcoming'] as const,
  next: (userId: string, clubIds: string[]) => ['sessions', userId, 'next', clubIds] as const,
  watchers: (userId: string, sessionId: string) => ['sessions', userId, 'watchers', sessionId] as const,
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

/** Üyesi olunan kulüplerdeki en yakın oturum; kulüp listesi gelene kadar beklenir */
export function useMyNextSession(clubIds: string[] | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: sessionKeys.next(userId ?? '', clubIds ?? []),
    queryFn: userId && clubIds && clubIds.length > 0 ? () => fetchMyNextSession(clubIds) : skipToken,
    // Geri sayım cihaz saatinden çizilir; liste dakikada bir tazelenir (yeni planlanan oturum görünsün)
    refetchInterval: 60_000,
  });
}

/** Oturumun filmini izlemiş üyelerin kimlikleri */
export function useSessionWatchers(sessionId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: sessionKeys.watchers(userId ?? '', sessionId),
    queryFn: userId ? () => fetchSessionWatchers(sessionId) : skipToken,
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

/** "İzledim": film kullanıcının puanlarına (isteğe bağlı puanla) eklenir; izleyenler ve zevk profili tazelenir. */
export function useMarkWatched() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ titleId, rating }: { titleId: number; rating: number | null }) => {
      if (!userId) throw new Error('NOT_AUTHENTICATED');
      return upsertRating(userId, titleId, rating);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: sessionKeys.all(userId ?? '') }),
        queryClient.invalidateQueries({ queryKey: tasteKeys.user(userId ?? '') }),
      ]),
  });
}
