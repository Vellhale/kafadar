import { supabase } from '@/lib/supabase';

export type ClubMember = {
  userId: string;
  username: string | null;
  displayName: string | null;
  isMe: boolean;
};

export type MyClub = {
  id: string;
  name: string;
  /** Üyelerin ortalama ikili uyumu (−1…1); eşleştirme servisi hesaplar. */
  similarity: number | null;
  createdAt: string;
  members: ClubMember[];
};

/**
 * Kullanıcının aktif kulübü ya da (henüz eşleşmediyse) null. RLS yalnızca aktif
 * üyesi olduğu kulüpleri, o kulüplerin üye listesini ve kulüp arkadaşlarının
 * profillerini döndürür.
 */
export async function fetchMyClub(userId: string): Promise<MyClub | null> {
  const { data, error } = await supabase
    .from('clubs')
    .select('id, name, similarity_score, created_at, club_members(user_id, profiles(username, display_name))')
    .neq('status', 'archived')
    .is('club_members.left_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const members = data.club_members
    .map((member) => ({
      userId: member.user_id,
      username: member.profiles?.username ?? null,
      displayName: member.profiles?.display_name ?? null,
      isMe: member.user_id === userId,
    }))
    .sort((a, b) => Number(b.isMe) - Number(a.isMe) || (a.displayName ?? '').localeCompare(b.displayName ?? ''));

  return { id: data.id, name: data.name, similarity: data.similarity_score, createdAt: data.created_at, members };
}
