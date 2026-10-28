import type { InfiniteData } from '@tanstack/react-query';

import { parseTimestamp } from '@/lib/dates';

import type { ChatMessage } from './api';

/** Sohbet önbelleği: sayfalar en yeniden eskiye, sayfa parametresi bir önceki sayfanın en eski mesajının zamanı */
export type MessagePages = InfiniteData<ChatMessage[], string | null>;

function newestFirst(a: ChatMessage, b: ChatMessage): number {
  return parseTimestamp(b.createdAt) - parseTimestamp(a.createdAt) || b.id.localeCompare(a.id);
}

/**
 * Mesajı önbellekte kimliğiyle günceller. Yoksa ve `insertIfMissing` ise en yeni
 * sayfaya ekler: iyimser gönderim, sunucu yanıtı ve Realtime olayı aynı mesajı
 * tek satıra indirir. Yüklenmemiş eski bir mesajın değişikliği yok sayılır.
 */
export function upsertMessage(
  data: MessagePages | undefined,
  message: ChatMessage,
  { insertIfMissing }: { insertIfMissing: boolean },
): MessagePages | undefined {
  if (!data || data.pages.length === 0) return data;

  let found = false;
  const pages = data.pages.map((page) => {
    if (!page.some((current) => current.id === message.id)) return page;
    found = true;
    return page
      .map((current) =>
        // Realtime satırında gönderen bilgisi yok; sorgudan geleni koru
        current.id === message.id ? { ...message, sender: message.sender ?? current.sender } : current,
      )
      .sort(newestFirst);
  });

  if (found) return { ...data, pages };
  if (!insertIfMissing) return data;

  const [newest, ...older] = data.pages;
  return { ...data, pages: [[message, ...newest].sort(newestFirst), ...older] };
}

export function removeMessage(data: MessagePages | undefined, messageId: string): MessagePages | undefined {
  if (!data) return data;
  return { ...data, pages: data.pages.map((page) => page.filter((message) => message.id !== messageId)) };
}

/** Silinen mesajı sunucu onayından önce "silindi" olarak gösterir */
export function markMessageDeleted(data: MessagePages | undefined, messageId: string): MessagePages | undefined {
  if (!data) return data;
  const deletedAt = new Date().toISOString();
  return {
    ...data,
    pages: data.pages.map((page) =>
      page.map((message) => (message.id === messageId ? { ...message, body: '', deletedAt } : message)),
    ),
  };
}
