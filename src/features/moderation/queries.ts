import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { chatKeys } from '@/features/chat/queries';
import { clubKeys } from '@/features/clubs/queries';
import { peopleKeys } from '@/features/people/queries';

import { blockUser, fetchIsBlocked, submitReport, unblockUser } from './api';

export const moderationKeys = {
  all: (userId: string) => ['moderation', userId] as const,
  blocked: (userId: string, personId: string) => ['moderation', userId, 'blocked', personId] as const,
};

export function useIsBlocked(personId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: moderationKeys.blocked(userId ?? '', personId),
    queryFn: userId ? () => fetchIsBlocked(personId) : skipToken,
  });
}

/** Engel sohbeti (mesajlar gizlenir), kulüp önerilerini ve benzer kişiler listesini değiştirir. */
function useInvalidateAfterBlockChange() {
  const userId = useUserId() ?? '';
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: moderationKeys.all(userId) }),
      queryClient.invalidateQueries({ queryKey: chatKeys.all(userId) }),
      queryClient.invalidateQueries({ queryKey: clubKeys.all(userId) }),
      queryClient.invalidateQueries({ queryKey: peopleKeys.similar(userId) }),
    ]);
}

export function useBlockUser() {
  const invalidate = useInvalidateAfterBlockChange();
  return useMutation({ mutationFn: blockUser, onSuccess: invalidate });
}

export function useUnblockUser() {
  const invalidate = useInvalidateAfterBlockChange();
  return useMutation({ mutationFn: unblockUser, onSuccess: invalidate });
}

export function useReport() {
  return useMutation({ mutationFn: submitReport });
}
