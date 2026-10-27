import { supabase } from '@/lib/supabase';

/** Sunucu kuralları: yaş doğrulanmış, profil dolu, en az 10 puan (aksi halde hata anahtarı döner). */
export async function completeOnboarding(): Promise<string> {
  const { data, error } = await supabase.rpc('complete_onboarding');
  if (error) throw error;
  return data;
}
