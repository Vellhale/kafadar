import { supabase } from '@/lib/supabase';

import type { VerifiedAgeResult } from './types';

// Faz 1: sonucu `submit_age_verification` RPC'si profile işler (yalnızca 'edevlet_mock' kabul eder).
// Faz 2: belirteç, e-Devlet yanıtını sunucuda doğrulayan bir Edge Function'a gönderilecek.
export async function submitAgeVerification(result: VerifiedAgeResult): Promise<string> {
  const { data, error } = await supabase.rpc('submit_age_verification', {
    p_method: result.method,
    p_assertion: result.assertion,
  });
  if (error) throw error;
  return data;
}
