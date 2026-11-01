import { AVATAR_BUCKET } from '@/lib/avatars';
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

/**
 * Fotoğrafı kişinin Storage klasörüne benzersiz bir adla yükler ve `set_avatar` ile profile işler.
 * Önceki fotoğrafın dosyası silinir; adlar benzersiz olduğu için önbellekte eski fotoğraf kalmaz.
 */
export async function uploadAvatar(userId: string, fileUri: string): Promise<void> {
  const body = await fetch(fileUri).then((response) => response.arrayBuffer());
  const path = `${userId}/${Date.now()}.jpg`;
  const bucket = supabase.storage.from(AVATAR_BUCKET);

  const upload = await bucket.upload(path, body, { contentType: 'image/jpeg' });
  if (upload.error) throw upload.error;

  const { data: previous, error } = await supabase.rpc('set_avatar', { p_path: path });
  if (error) {
    await bucket.remove([path]);
    throw error;
  }
  // Eski dosyanın silinememesi (ör. bağlantı koptu) fotoğrafın değişmesini engellemez
  if (previous) await bucket.remove([previous]);
}

/** Profil fotoğrafını kaldırır ve dosyasını siler */
export async function removeAvatar(): Promise<void> {
  const { data: previous, error } = await supabase.rpc('set_avatar', {});
  if (error) throw error;
  if (previous) await supabase.storage.from(AVATAR_BUCKET).remove([previous]);
}

/**
 * Hesap silindikten sonra kişinin klasöründe kalan fotoğrafları siler. Veritabanı Storage'daki dosyayı
 * silemediği için bunu istemci yapar; oturum kodu hesap silindikten sonra da kısa süre geçerlidir.
 */
export async function removeAvatarFiles(userId: string): Promise<void> {
  const bucket = supabase.storage.from(AVATAR_BUCKET);
  const { data } = await bucket.list(userId);
  if (data && data.length > 0) await bucket.remove(data.map((file) => `${userId}/${file.name}`));
}
