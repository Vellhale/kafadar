import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

type AuthState = {
  session: Session | null;
  /** Kayıtlı oturum henüz okunmadı (uygulama açılışı). */
  isLoading: boolean;
  /**
   * Şifre sıfırlama kodu doğrulandı ama yeni şifre henüz kaydedilmedi. Kurtarma oturumu açıktır;
   * kullanıcı yeni şifreyi kaydedene kadar giriş ekranlarında kalır (src/app/_layout.tsx).
   */
  passwordRecovery: boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, isLoading: true, passwordRecovery: false });

  useEffect(() => {
    // Abone olunduğu anda kayıtlı oturumla birlikte INITIAL_SESSION olayı da gelir.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        // Sonraki kullanıcı, öncekinin önbellekteki verisini görmesin.
        queryClient.clear();
      }
      setState((current) => ({
        session,
        isLoading: false,
        passwordRecovery:
          event === 'PASSWORD_RECOVERY'
            ? true
            : event === 'USER_UPDATED' || event === 'SIGNED_OUT'
              ? false
              : current.passwordRecovery,
      }));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const context = use(AuthContext);
  if (!context) {
    throw new Error('useAuth, AuthProvider içinde kullanılmalı.');
  }
  return context;
}

export function useUserId(): string | undefined {
  return useAuth().session?.user.id;
}
