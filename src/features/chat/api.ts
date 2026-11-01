import * as Crypto from 'expo-crypto';

import { supabase } from '@/lib/supabase';
import type { Enums, Tables } from '@/types/database.types';

import { MESSAGE_PAGE_SIZE } from './constants';

export type ChatMessage = {
  id: string;
  clubId: string;
  senderId: string | null;
  kind: Enums<'message_kind'>;
  body: string;
  createdAt: string;
  deletedAt: string | null;
  /** Sorguyla gelen gönderen bilgisi; Realtime satırlarında yoktur, kulüp üye listesinden tamamlanır */
  sender: { username: string | null; displayName: string | null; avatarPath: string | null } | null;
  /** İyimser gönderim: sunucu henüz onaylamadı */
  pending: boolean;
};

const MESSAGE_COLUMNS =
  'id, club_id, sender_id, kind, body, created_at, deleted_at, sender:profiles(username, display_name, avatar_path)';

type MessageRow = Pick<Tables<'chat_messages'>, 'id' | 'club_id' | 'sender_id' | 'kind' | 'body' | 'created_at' | 'deleted_at'> & {
  sender?: { username: string | null; display_name: string | null; avatar_path: string | null } | null;
};

function toChatMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    clubId: row.club_id,
    senderId: row.sender_id,
    kind: row.kind,
    body: row.body,
    createdAt: row.created_at,
    deletedAt: row.deleted_at,
    sender: row.sender
      ? { username: row.sender.username, displayName: row.sender.display_name, avatarPath: row.sender.avatar_path }
      : null,
    pending: false,
  };
}

/** Sohbetin bir sayfası, en yeniden eskiye; `before` verilirse o andan eski mesajlar. */
export async function fetchMessages(clubId: string, before: string | null): Promise<ChatMessage[]> {
  let query = supabase
    .from('chat_messages')
    .select(MESSAGE_COLUMNS)
    .eq('club_id', clubId)
    // Aynı zaman damgalı mesajlarda istemcideki sıralamayla (cache.ts) aynı sonuç için kimlik ikinci ölçüt
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(MESSAGE_PAGE_SIZE);
  if (before) query = query.lt('created_at', before);

  const { data, error } = await query;
  if (error) throw error;
  return data.map(toChatMessage);
}

/** Kimlik istemcide üretilir: iyimser mesaj, sunucu yanıtı ve Realtime olayı aynı kimlikle eşleşir. */
export function newMessageId(): string {
  return Crypto.randomUUID();
}

export type SendMessageInput = { id: string; clubId: string; body: string };

export async function sendMessage({ id, clubId, body }: SendMessageInput): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({ id, club_id: clubId, body })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) throw error;
  return toChatMessage(data);
}

/** Mesajı siler; metni ve silinme zamanını sunucu yazar (20261028180000_club_chat.sql). */
export async function deleteMessage(messageId: string): Promise<void> {
  const { error } = await supabase
    .from('chat_messages')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', messageId);
  if (error) throw error;
}

type MessageListener = {
  /** `isNew`: yeni gönderilen mesaj (INSERT); değilse var olan mesaj değişti (ör. silindi) */
  onMessage: (message: ChatMessage, change: { isNew: boolean }) => void;
  /** Bağlantı koptuktan sonra yeniden abone olundu; arada kaçan mesajlar için liste tazelenmeli */
  onReconnect: () => void;
};

let channelSequence = 0;

/**
 * Kulüp sohbetini Realtime (Postgres Changes) ile dinler. RLS'e uyar: kullanıcı
 * yalnızca okuyabildiği mesajları alır. Aboneliği kapatan fonksiyonu döner.
 */
export function subscribeToClubMessages(clubId: string, { onMessage, onReconnect }: MessageListener): () => void {
  const filter = `club_id=eq.${clubId}`;
  let subscribed = false;

  // Aynı adlı kanal yeniden kullanılır; kapatılmakta olan bir kanala bağlanmamak için ad her abonelikte farklı
  const channel = supabase
    .channel(`club-chat:${clubId}:${++channelSequence}`)
    .on<Tables<'chat_messages'>>(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'chat_messages', filter },
      (payload) => onMessage(toChatMessage(payload.new), { isNew: true }),
    )
    .on<Tables<'chat_messages'>>(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter },
      (payload) => onMessage(toChatMessage(payload.new), { isNew: false }),
    )
    .subscribe((status) => {
      if (status !== 'SUBSCRIBED') return;
      if (subscribed) onReconnect();
      subscribed = true;
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
