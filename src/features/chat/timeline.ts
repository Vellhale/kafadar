import { formatClock, isSameDay, parseTimestamp } from '@/lib/dates';

import type { ChatMessage } from './api';
import { MESSAGE_GROUP_WINDOW_MS } from './constants';
import { formatDayLabel } from './format';

export type ChatRow =
  | { type: 'day'; key: string; label: string }
  | {
      type: 'message';
      key: string;
      message: ChatMessage;
      isMine: boolean;
      /** Grubun ekrandaki ilk (en eski) mesajı: gönderen adı burada yazar */
      startsGroup: boolean;
      /** Grubun son (en yeni) mesajı: avatar ve saat burada görünür */
      endsGroup: boolean;
      time: string;
    };

/**
 * En yeniden eskiye sıralı mesajları ters çevrilmiş (inverted) listenin
 * satırlarına dönüştürür: aynı kişinin art arda mesajları gruplanır, her günün
 * en eski mesajının üstüne gün ayırıcısı gelir.
 */
export function buildChatRows(messages: ChatMessage[], myId: string | null, now = Date.now()): ChatRow[] {
  const rows: ChatRow[] = [];

  messages.forEach((message, index) => {
    const newer = messages[index - 1];
    const older = messages[index + 1];
    const at = parseTimestamp(message.createdAt);

    rows.push({
      type: 'message',
      key: message.id,
      message,
      isMine: message.senderId !== null && message.senderId === myId,
      startsGroup: !older || !continuesGroup(older, message),
      endsGroup: !newer || !continuesGroup(message, newer),
      time: formatClock(at),
    });

    if (!older || !isSameDay(parseTimestamp(older.createdAt), at)) {
      rows.push({ type: 'day', key: `day-${message.id}`, label: formatDayLabel(at, now) });
    }
  });

  return rows;
}

/** `next`, hemen önceki `previous` mesajla aynı balon grubuna girer mi? */
function continuesGroup(previous: ChatMessage, next: ChatMessage): boolean {
  if (previous.kind !== 'text' || next.kind !== 'text' || previous.senderId !== next.senderId) return false;
  const a = parseTimestamp(previous.createdAt);
  const b = parseTimestamp(next.createdAt);
  return b - a <= MESSAGE_GROUP_WINDOW_MS && isSameDay(a, b);
}
