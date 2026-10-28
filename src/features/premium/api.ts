import { supabase } from '@/lib/supabase';

/** Kullanıcının reklam ödülü (RLS yalnızca kendi satırını döner); yoksa null. */
export async function fetchAdReward(): Promise<{ claimedAt: string } | null> {
  const { data, error } = await supabase.from('ad_rewards').select('created_at').maybeSingle();
  if (error) throw error;
  return data ? { claimedAt: data.created_at } : null;
}

/**
 * Faz 1: reklam istemcide simüle edilir; ödülü `claim_ad_reward` RPC'si işler ve yeni kulüp sınırını döner.
 * Faz 2: ödülü AdMob'un sunucu taraflı doğrulaması (SSV) bir Edge Function üzerinden yazar; bu çağrı kalkar.
 */
export async function claimAdReward(): Promise<number> {
  const { data, error } = await supabase.rpc('claim_ad_reward');
  if (error) throw error;
  return data;
}
