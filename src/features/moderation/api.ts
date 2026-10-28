import { supabase } from '@/lib/supabase';
import type { Enums } from '@/types/database.types';

/** RLS kullanıcıya yalnızca kendi engellerini gösterir. */
export async function fetchIsBlocked(personId: string): Promise<boolean> {
  const { data, error } = await supabase.from('user_blocks').select('blocked_id').eq('blocked_id', personId).maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function blockUser(personId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').insert({ blocked_id: personId });
  // 23505: zaten engelli
  if (error && error.code !== '23505') throw error;
}

export async function unblockUser(personId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').delete().eq('blocked_id', personId);
  if (error) throw error;
}

export type ReportInput = {
  reportedUserId: string;
  reason: Enums<'report_reason'>;
  /** Mesaj raporlanıyorsa mesaj ve kulübü */
  messageId?: string;
  clubId?: string;
};

/** Faz 1: rapor yalnızca kayda geçer; otomatik sınıflandırma ve inceleme Faz 2'de. */
export async function submitReport({ reportedUserId, reason, messageId, clubId }: ReportInput): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    reported_user_id: reportedUserId,
    reason,
    message_id: messageId ?? null,
    club_id: clubId ?? null,
  });
  if (error) throw error;
}
