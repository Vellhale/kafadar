import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

import type { ProfileFormValues } from './schema';

export type Profile = Tables<'profiles'>;

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error) throw error;
  return data;
}

// Yalnızca istemciye açık kolonlar güncellenir; yaş doğrulama ve onboarding
// alanları veritabanında kolon yetkisiyle kapalıdır (yalnızca RPC'ler yazar).
export async function updateProfile(userId: string, values: ProfileFormValues): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      username: values.username,
      display_name: values.displayName,
      bio: values.bio || null,
    })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
