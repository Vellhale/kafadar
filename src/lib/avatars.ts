import { supabase } from './supabase';

/** Profil fotoğraflarının Storage kovası (supabase/migrations/20261101140000_avatars.sql) */
export const AVATAR_BUCKET = 'avatars';

/**
 * Profildeki fotoğraf yolundan herkese açık adres; yol yoksa null. Ağ isteği yapmaz. Adres istemcinin
 * Supabase adresinden kurulduğu için aynı yol yerelde (telefonda Metro'nun adresi) ve bulutta çalışır.
 */
export function avatarUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}
