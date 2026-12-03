import { skipToken, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';

import {
  deleteMessage,
  fetchMessages,
  newMessageId,
  sendMessage,
  subscribeToClubMessages,
  type SendMessageInput,
} from './api';
import { markMessageDeleted, removeMessage, upsertMessage, type MessagePages } from './cache';
import { MESSAGE_PAGE_SIZE } from './constants';
import { fetchUnreadCounts, markClubRead } from './unread';

export const chatKeys = {
  all: (userId: string) => ['chat', userId] as const,
  messages: (userId: string, clubId: string) => ['chat', userId, clubId, 'messages'] as const,
  unread: (userId: string, clubIds: string[]) => ['chat', userId, 'unread', clubIds] as const,
};

/** Kulüp başına okunmamış mesaj sayısı (bu cihazda); kulüp listesi gelene kadar beklenir */
export function useUnreadCounts(clubIds: string[] | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: chatKeys.unread(userId ?? '', clubIds ?? []),
    queryFn: userId && clubIds && clubIds.length > 0 ? () => fetchUnreadCounts(userId, clubIds) : skipToken,
    refetchInterval: 45_000,
  });
}

/** Sohbet ekranı açıkken çağrılır: kulübü okundu sayar ve rozetleri tazeler */
export function useMarkClubRead(clubId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useCallback(() => {
    if (!userId) return;
    void markClubRead(userId, clubId)
      .then(() => queryClient.invalidateQueries({ queryKey: [...chatKeys.all(userId), 'unread'] }))
      .catch(() => {});
  }, [userId, clubId, queryClient]);
}

/** Sohbet geçmişi; `fetchNextPage` daha eski mesajları yükler. */
export function useClubMessages(clubId: string) {
  const userId = useUserId();
  return useInfiniteQuery({
    queryKey: chatKeys.messages(userId ?? '', clubId),
    queryFn: userId ? ({ pageParam }) => fetchMessages(clubId, pageParam) : skipToken,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.length < MESSAGE_PAGE_SIZE ? undefined : lastPage[lastPage.length - 1]?.createdAt,
  });
}

/** Ekran açıkken yeni ve değişen mesajları Realtime'dan önbelleğe işler. */
export function useLiveClubMessages(clubId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return undefined;
    const queryKey = chatKeys.messages(userId, clubId);
    return subscribeToClubMessages(clubId, {
      onMessage: (message, { isNew }) =>
        queryClient.setQueryData<MessagePages>(queryKey, (data) =>
          upsertMessage(data, message, { insertIfMissing: isNew }),
        ),
      onReconnect: () => void queryClient.invalidateQueries({ queryKey }),
    });
  }, [clubId, userId, queryClient]);
}

/** Mesaj listede hemen görünür; sunucu reddederse geri alınır. */
export function useSendMessage(clubId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  const queryKey = chatKeys.messages(userId ?? '', clubId);

  const mutation = useMutation({
    mutationFn: sendMessage,
    onMutate: async (input: SendMessageInput) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MessagePages>(queryKey, (data) =>
        upsertMessage(
          data,
          {
            id: input.id,
            clubId,
            senderId: userId ?? null,
            kind: 'text',
            body: input.body,
            createdAt: new Date().toISOString(),
            deletedAt: null,
            sender: null,
            pending: true,
          },
          { insertIfMissing: true },
        ),
      );
    },
    onSuccess: (message) =>
      queryClient.setQueryData<MessagePages>(queryKey, (data) => upsertMessage(data, message, { insertIfMissing: true })),
    onError: (_error, input) => queryClient.setQueryData<MessagePages>(queryKey, (data) => removeMessage(data, input.id)),
  });

  return {
    send: (body: string, options?: { onError?: () => void }) =>
      mutation.mutate({ id: newMessageId(), clubId, body }, { onError: options?.onError }),
    error: mutation.error,
    reset: mutation.reset,
  };
}

export function useDeleteMessage(clubId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  const queryKey = chatKeys.messages(userId ?? '', clubId);

  return useMutation({
    mutationFn: deleteMessage,
    onMutate: (messageId: string) => {
      queryClient.setQueryData<MessagePages>(queryKey, (data) => markMessageDeleted(data, messageId));
    },
    // Silinemediyse (ör. bağlantı) sunucudaki gerçek durumu geri getir
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });
}
