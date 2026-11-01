import { z } from 'zod';

import { supabase } from '@/lib/supabase';
import type { Database, Enums } from '@/types/database.types';

import type { CreateClubValues } from './schema';

export type ClubMemberPreview = {
  userId: string;
  username: string | null;
  displayName: string | null;
  /** Profil fotoğrafının Storage yolu; adrese `avatarUrl` çevirir */
  avatarPath: string | null;
};

export type ClubCard = {
  id: string;
  name: string;
  description: string | null;
  status: Enums<'club_status'>;
  createdBy: string | null;
  createdAt: string;
  memberCount: number;
  isMember: boolean;
  /** Oturumdaki kullanıcının üyelerle ortalama uyumu (−1…1); ortak film yoksa null */
  compatibility: number | null;
  /** Önce kurucu, sonra katılım sırası */
  members: ClubMemberPreview[];
};

type ClubCardRow = Database['public']['CompositeTypes']['club_card'];

const MembersSchema = z.array(
  z.object({
    user_id: z.string(),
    username: z.string().nullable(),
    display_name: z.string().nullable(),
    avatar_path: z.string().nullable().optional(),
  }),
);

function toClubCard(row: ClubCardRow): ClubCard {
  return {
    id: row.club_id ?? '',
    name: row.name ?? '',
    description: row.description,
    status: row.status ?? 'forming',
    createdBy: row.created_by,
    createdAt: row.created_at ?? '',
    memberCount: row.member_count ?? 0,
    isMember: row.is_member ?? false,
    compatibility: row.compatibility,
    members: MembersSchema.parse(row.members ?? []).map((member) => ({
      userId: member.user_id,
      username: member.username,
      displayName: member.display_name,
      avatarPath: member.avatar_path ?? null,
    })),
  };
}

/** Katılabileceğin kulüpler, önce en uyumlular (dolu, üyesi olunan ve engelli kulüpler hariç). */
export async function fetchClubRecommendations(): Promise<ClubCard[]> {
  const { data, error } = await supabase.rpc('get_club_recommendations', { p_limit: 30 });
  if (error) throw error;
  return data.map(toClubCard);
}

export async function fetchMyClubs(): Promise<ClubCard[]> {
  const { data, error } = await supabase.rpc('get_my_clubs');
  if (error) throw error;
  return data.map(toClubCard);
}

export async function fetchClub(clubId: string): Promise<ClubCard | null> {
  const { data, error } = await supabase.rpc('get_club', { p_club_id: clubId });
  if (error) throw error;
  return data[0] ? toClubCard(data[0]) : null;
}

/** Kulübü kurar ve kurucuyu ilk üye yapar; kulübün kimliğini döner. */
export async function createClub(values: CreateClubValues): Promise<string> {
  const { data, error } = await supabase.rpc('create_club', {
    p_name: values.name,
    p_description: values.description || undefined,
  });
  if (error) throw error;
  return data;
}

export async function joinClub(clubId: string): Promise<void> {
  const { error } = await supabase.rpc('join_club', { p_club_id: clubId });
  if (error) throw error;
}

export async function leaveClub(clubId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_club', { p_club_id: clubId });
  if (error) throw error;
}
