import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

import { getPushToken } from './push';

// Bu uygulama oturumunda kaydedilen kod: çıkış yapılırken sunucudan silinir
let registeredToken: string | null = null;

/** Bu cihazın push kodunu oturumdaki hesaba kaydeder (cihazda başka hesap varsa kod taşınır); kodu döner */
export async function registerThisDevice(): Promise<string> {
  const token = await getPushToken();
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
  });
  if (error) throw error;
  registeredToken = token;
  return token;
}

/** Çıkıştan önce: bu cihaz artık hesabın bildirimlerini almaz */
export async function unregisterThisDevice(): Promise<void> {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;
  // Hata (ör. çevrimdışı) çıkışı engellemez; kod sunucuda kalırsa bildirimler bu cihaza gitmeyi sürdürür
  await supabase.rpc('unregister_push_token', { p_token: token });
}
