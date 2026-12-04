import { Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { CelebrationHost, ErrorView, LaunchOverlay } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { useMyProfile } from '@/features/profile/queries';
import { toUserMessage } from '@/lib/errors';
import { queryClient } from '@/lib/queryClient';
import { AppThemeProvider, navigationThemeFor, useColors, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <AppThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ThemedApp />
          </AuthProvider>
        </QueryClientProvider>
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}

/** Gezinme teması, durum çubuğu ve pencere zemini seçili görünümü izler */
function ThemedApp() {
  const { scheme, colors } = useTheme();
  // Başlık yazı tipi; yüklenemezse (ör. bozuk önbellek) uygulama sistem yazı tipiyle açılır
  const [fontsLoaded, fontError] = useFonts({ Nunito_800ExtraBold, Nunito_900Black });
  const navigationTheme = useMemo(() => navigationThemeFor(scheme, colors), [scheme, colors]);

  // Ekranlar arası geçişte ve klavye açılırken arkadan görünen pencere zemini
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  // Yerel açılış ekranı, dönen makaralı açılış katmanı çizilince kalkar; katman ilk ekran hazır olana
  // kadar üstte durur. Yazı tipi gelmeden gezinme kurulmaz: başlıklar bir an sistem yazı tipiyle görünmesin
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const hideNativeSplash = useCallback(() => void SplashScreen.hideAsync(), []);

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {fontsLoaded || fontError ? <RootNavigator onReady={onReady} /> : null}
      <CelebrationHost />
      <LaunchOverlay ready={ready} onShown={hideNativeSplash} />
    </ThemeProvider>
  );
}

/**
 * Yönlendirme kuralları (Stack.Protected):
 *   oturum yok (ya da şifre sıfırlanıyor) → (auth)      /welcome, /sign-in, /forgot-password
 *   oturum var, onboarding tamamlanmadı   → onboarding  /onboarding/*
 *   oturum var, onboarding tamamlandı     → (app)       /
 * Erişilemeyen bir rotaya gidilirse kullanıcı `home` adresine yönlendirilir.
 */
function RootNavigator({ onReady }: { onReady: () => void }) {
  const colors = useColors();
  const { session, isLoading, passwordRecovery } = useAuth();
  const profile = useMyProfile();
  const [bootstrapped, setBootstrapped] = useState(false);

  const hasSession = session !== null;
  // Giriş yapıldıktan sonra profil yüklenene kadar kullanıcı (auth) ekranında kalır; şifre sıfırlanırken
  // açılan kurtarma oturumunda da yeni şifre kaydedilene kadar orada kalır.
  const isSignedIn = hasSession && profile.data !== undefined && !passwordRecovery;
  const isOnboarded = Boolean(profile.data?.onboarding_completed_at);

  // Navigator yalnızca ilk durum bilindiğinde kurulur ve bir daha sökülmez
  // (sonraki giriş/çıkışlarda yönlendirmeyi korumalı rotalar yapar).
  if (!bootstrapped && !isLoading && (!hasSession || profile.data !== undefined)) {
    setBootstrapped(true);
  }

  useEffect(() => {
    if (bootstrapped || profile.isError) onReady();
  }, [bootstrapped, profile.isError, onReady]);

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

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
