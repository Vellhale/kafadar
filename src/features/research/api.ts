import { z } from 'zod';

import { supabase } from '@/lib/supabase';

export type QuestionMember = {
  userId: string;
  username: string | null;
  displayName: string | null;
  /** Profil fotoğrafının Storage yolu; adrese `avatarUrl` çevirir */
  avatarPath: string | null;
};

/** Kulüp sayfasında sıradaki araştırma sorusu; yoksa null */
export type ClubQuestion = { kind: 'acquaintance'; members: QuestionMember[] } | { kind: 'similarity' } | null;

const QuestionSchema = z.object({
  question: z.enum(['acquaintance', 'similarity']).nullable(),
  members: z
    .array(
      z.object({
        user_id: z.string(),
        username: z.string().nullable(),
        display_name: z.string().nullable(),
        avatar_path: z.string().nullable(),
      }),
    )
    .optional(),
});

export async function fetchClubQuestion(clubId: string): Promise<ClubQuestion> {
  const { data, error } = await supabase.rpc('get_club_questions', { p_club_id: clubId });
  if (error) throw error;
  const parsed = QuestionSchema.parse(data);
  if (parsed.question === 'similarity') return { kind: 'similarity' };
  if (parsed.question === 'acquaintance') {
    return {
      kind: 'acquaintance',
      members: (parsed.members ?? []).map((member) => ({
        userId: member.user_id,
        username: member.username,
        displayName: member.display_name,
        avatarPath: member.avatar_path,
      })),
    };
  }
  return null;
}

/** Önceden tanınan üyeler; kimse tanınmıyorsa boş dizi */
export async function answerAcquaintance(clubId: string, knownUserIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('answer_acquaintance', { p_club_id: clubId, p_known: knownUserIds });
  if (error) throw error;
}

export async function answerSimilarity(clubId: string, score: number): Promise<void> {
  const { error } = await supabase.rpc('answer_similarity', { p_club_id: clubId, p_score: score });
  if (error) throw error;
}
