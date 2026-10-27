import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { ErrorView } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { useMyProfile } from '@/features/profile/queries';
import { toUserMessage } from '@/lib/errors';
import { queryClient } from '@/lib/queryClient';
import { colors, navigationTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <RootNavigator />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

/**
 * Yönlendirme kuralları (Stack.Protected):
 *   oturum yok                           → (auth)      /welcome, /sign-in
 *   oturum var, onboarding tamamlanmadı  → onboarding  /onboarding/*
 *   oturum var, onboarding tamamlandı    → (app)       /
 * Erişilemeyen bir rotaya gidilirse kullanıcı `home` adresine yönlendirilir.
 */
function RootNavigator() {
  const { session, isLoading } = useAuth();
  const profile = useMyProfile();
  const [bootstrapped, setBootstrapped] = useState(false);

  const hasSession = session !== null;
  // Giriş yapıldıktan sonra profil yüklenene kadar kullanıcı (auth) ekranında kalır.
  const isSignedIn = hasSession && profile.data !== undefined;
  const isOnboarded = Boolean(profile.data?.onboarding_completed_at);

  // Navigator yalnızca ilk durum bilindiğinde kurulur ve bir daha sökülmez
  // (sonraki giriş/çıkışlarda yönlendirmeyi korumalı rotalar yapar).
  if (!bootstrapped && !isLoading && (!hasSession || profile.data !== undefined)) {
    setBootstrapped(true);
  }

  useEffect(() => {
    if (bootstrapped || profile.isError) void SplashScreen.hideAsync();
  }, [bootstrapped, profile.isError]);

  if (!bootstrapped) {
    if (hasSession && profile.isError) {
      return (
        <ErrorView
          message={toUserMessage(profile.error)}
          onRetry={() => void profile.refetch()}
          secondaryAction={{ label: 'Çıkış yap', onPress: () => void signOut() }}
        />
      );
    }
    return null;
  }

  const home = !isSignedIn ? '/welcome' : isOnboarded ? '/' : '/onboarding';

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!isSignedIn} redirectTo={home}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={isSignedIn && !isOnboarded} redirectTo={home}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={isSignedIn && isOnboarded} redirectTo={home}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}
