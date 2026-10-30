import { unregisterThisDevice } from '@/features/notifications/api';
import { supabase } from '@/lib/supabase';

export async function signInWithEmail(email: string, password: string): Promise<string> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user.id;
}

export type SignUpResult = { needsEmailConfirmation: false; userId: string } | { needsEmailConfirmation: true };

export async function signUpWithEmail(email: string, password: string): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  // Supabase'de "Confirm email" açıksa oturum, e-posta doğrulanana kadar oluşmaz.
  if (!data.session || !data.user) return { needsEmailConfirmation: true };
  return { needsEmailConfirmation: false, userId: data.user.id };
}

export async function signOut(): Promise<void> {
  // Oturum kapanmadan önce: bu cihaz artık hesabın bildirimlerini almasın
  await unregisterThisDevice();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Sunucuda artık geçersiz olan oturumu (ör. hesap silindikten sonra) yalnızca bu cihazdan siler. */
export async function signOutLocally(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

/**
 * Şifre sıfırlama kodunu e-postayla gönderir (şablon: supabase/templates/recovery.html).
 * Adresle kayıtlı hesap yoksa da hata vermez; böylece hangi adreslerin kayıtlı olduğu anlaşılmaz.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

/** E-postadaki kodu doğrular; doğruysa kurtarma oturumu açılır (PASSWORD_RECOVERY olayı). */
export async function verifyRecoveryCode(email: string, code: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
  if (error) throw error;
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Hesabı ve bağlı verileri kalıcı olarak siler; şifre sunucuda doğrulanır (`delete_my_account`). */
export async function deleteAccount(password: string): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account', { p_password: password });
  if (error) throw error;
}
