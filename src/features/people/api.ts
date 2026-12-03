import { supabase } from '@/lib/supabase';
import type { Enums } from '@/types/database.types';

export type SimilarPerson = {
  id: string;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  /** Profil fotoğrafının Storage yolu; adrese `avatarUrl` çevirir */
  avatarPath: string | null;
  /** −1…1; yalnızca pozitif uyumlu kişiler döner */
  compatibility: number;
};

export type PersonClub = {
  id: string;
  name: string;
  status: Enums<'club_status'>;
};

export type PersonProfile = {
  id: string;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  avatarPath: string | null;
  /** Oturumdaki kullanıcıyla uyum; ortak film azsa null */
  compatibility: number | null;
  clubs: PersonClub[];
};

/** Zevki sana en çok benzeyen kafadarlar (sunucuda pgvector + kesin skorla hesaplanır). */
export async function fetchSimilarPeople(): Promise<SimilarPerson[]> {
  const { data, error } = await supabase.rpc('get_similar_people', { p_limit: 12 });
  if (error) throw error;
  return data.map((row) => ({
    id: row.user_id,
    username: row.username ?? null,
    displayName: row.display_name ?? null,
    bio: row.bio ?? null,
    avatarPath: row.avatar_path ?? null,
    compatibility: row.compatibility,
  }));
}

export async function fetchPerson(personId: string): Promise<PersonProfile | null> {
  const [profile, compatibility, memberships] = await Promise.all([
    supabase.from('profiles').select('id, username, display_name, bio, avatar_path').eq('id', personId).maybeSingle(),
    supabase.rpc('person_compatibility', { p_user_id: personId }),
    supabase.from('club_members').select('clubs(id, name, status)').eq('user_id', personId).is('left_at', null),
  ]);
  if (profile.error) throw profile.error;
  if (compatibility.error) throw compatibility.error;
  if (memberships.error) throw memberships.error;
  if (!profile.data) return null;

  return {
    id: profile.data.id,
    username: profile.data.username,
    displayName: profile.data.display_name,
    bio: profile.data.bio,
    avatarPath: profile.data.avatar_path,
    compatibility: compatibility.data ?? null,
    // Kapanmış kulüpler RLS ile gizlendiği için gömülü kayıt null gelebilir
    clubs: memberships.data.flatMap((row) => (row.clubs ? [row.clubs] : [])),
  };
}

export type SharedFavorite = {
  id: number;
  title: string;
  poster_url: string | null;
};

/** İki tarafın da 4 ve üzeri puan verdiği başlıklar; karşı tarafın puanı dönmez (get_shared_favorites) */
export async function fetchSharedFavorites(personId: string): Promise<SharedFavorite[]> {
  const { data, error } = await supabase.rpc('get_shared_favorites', { p_user_id: personId });
  if (error) throw error;
  return data.map((row) => ({ id: row.id, title: row.title, poster_url: row.poster_url }));
}
