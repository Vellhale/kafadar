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
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
