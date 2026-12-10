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
  /** owner: kulübü yöneten (kurucu ya da kurucu ayrıldıysa en eski üye) */
  role: ClubRole;
};

export type ClubRole = 'owner' | 'moderator' | 'member';
export type JoinPolicy = Enums<'club_join_policy'>;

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
  joinPolicy: JoinPolicy;
  /** Üye değilse null */
  myRole: ClubRole | null;
  /** Üye değilken son isteğin: bekliyor ya da (bir hafta içinde) reddedildi */
  myRequest: 'pending' | 'declined' | null;
  /** Yalnızca yönetene ve moderatörlere; diğerlerine 0 */
  pendingRequests: number;
};

export type JoinRequest = {
  id: string;
  userId: string;
  username: string | null;
  displayName: string | null;
  avatarPath: string | null;
  note: string | null;
  /** İsteyenin kulüp üyeleriyle ortalama uyumu (−1…1); ortak film yoksa null */
  compatibility: number | null;
  createdAt: string;
};

type ClubCardRow = Database['public']['CompositeTypes']['club_card'];

const MembersSchema = z.array(
  z.object({
    user_id: z.string(),
    username: z.string().nullable(),
    display_name: z.string().nullable(),
    avatar_path: z.string().nullable().optional(),
    role: z.enum(['owner', 'moderator', 'member']).optional(),
  }),
);

const RoleSchema = z.enum(['owner', 'moderator', 'member']).nullable();
const MyRequestSchema = z.enum(['pending', 'declined']).nullable();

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
      role: member.role ?? 'member',
    })),
    joinPolicy: row.join_policy ?? 'open',
    myRole: RoleSchema.parse(row.my_role ?? null),
    myRequest: MyRequestSchema.parse(row.my_request ?? null),
    pendingRequests: row.pending_requests ?? 0,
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
    p_join_policy: values.joinPolicy,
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

/** Onaylı kulübe katılma isteği; kulüp herkese açıksa doğrudan katılır */
export async function requestToJoin(clubId: string, note: string): Promise<void> {
  const { error } = await supabase.rpc('request_to_join', { p_club_id: clubId, p_note: note.trim() || undefined });
  if (error) throw error;
}

export async function cancelJoinRequest(clubId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_join_request', { p_club_id: clubId });
  if (error) throw error;
}

/** Bekleyen istekler, önce en eski; yalnızca yöneten ve moderatörler görür */
export async function fetchJoinRequests(clubId: string): Promise<JoinRequest[]> {
  const { data, error } = await supabase.rpc('get_join_requests', { p_club_id: clubId });
  if (error) throw error;
  return data.map((row) => ({
    id: row.request_id,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarPath: row.avatar_path,
    note: row.note,
    compatibility: row.compatibility,
    createdAt: row.created_at,
  }));
}

export async function respondJoinRequest(requestId: string, accept: boolean): Promise<void> {
  const { error } = await supabase.rpc('respond_join_request', { p_request_id: requestId, p_accept: accept });
  if (error) throw error;
}

export async function setJoinPolicy(clubId: string, policy: JoinPolicy): Promise<void> {
  const { error } = await supabase.rpc('set_club_join_policy', { p_club_id: clubId, p_policy: policy });
  if (error) throw error;
}

export async function setModerator(clubId: string, userId: string, moderator: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_club_moderator', { p_club_id: clubId, p_user_id: userId, p_moderator: moderator });
  if (error) throw error;
}
