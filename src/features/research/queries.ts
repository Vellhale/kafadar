import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';

import { answerAcquaintance, answerSimilarity, fetchClubQuestion } from './api';

export const researchKeys = {
  clubQuestion: (userId: string, clubId: string) => ['research', userId, 'club-question', clubId] as const,
};

/** Üyenin bu kulüpte yanıtlaması beklenen soru (üye değilse ya da soru yoksa null) */
export function useClubQuestion(clubId: string, enabled: boolean) {
  const userId = useUserId();
  return useQuery({
    queryKey: researchKeys.clubQuestion(userId ?? '', clubId),
    queryFn: userId && enabled ? () => fetchClubQuestion(clubId) : skipToken,
  });
}

function useInvalidateClubQuestion(clubId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: researchKeys.clubQuestion(userId ?? '', clubId) });
}

export function useAnswerAcquaintance(clubId: string) {
  const invalidate = useInvalidateClubQuestion(clubId);
  return useMutation({
    mutationFn: (knownUserIds: string[]) => answerAcquaintance(clubId, knownUserIds),
    // Yanıt başka bir cihazdan verilmiş olabilir: hata da olsa soruyu yeniden sor
    onSettled: invalidate,
  });
}

export function useAnswerSimilarity(clubId: string) {
  const invalidate = useInvalidateClubQuestion(clubId);
  return useMutation({
    mutationFn: (score: number) => answerSimilarity(clubId, score),
    onSettled: invalidate,
  });
}
