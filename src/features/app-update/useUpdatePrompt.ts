import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';

// Uygulama öne geldiğinde en fazla bu sıklıkta güncellemeye bakılır
const CHECK_INTERVAL_MS = 15 * 60 * 1000;

/**
 * Uzaktan güncelleme (EAS Update): açılışta inen güncelleme normalde bir sonraki açılışta uygulanır.
 * Android'de uygulama günlerce arka planda kalabildiği için öne gelince de bakılır; güncelleme inmişse
 * kullanıcıya şimdi yeniden başlatmak isteyip istemediği sorulur. `canPrompt` false iken (ör. sesli
 * odada) sorulmaz. Geliştirme sürümünde ve web'de güncelleme yoktur.
 */
export function useUpdatePrompt(canPrompt: boolean) {
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const askedFor = useRef<string | null>(null);
  const lastCheck = useRef(0);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    lastCheck.current = Date.now();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - lastCheck.current < CHECK_INTERVAL_MS) return;
      lastCheck.current = Date.now();
      void Updates.checkForUpdateAsync()
        .then((result) => (result.isAvailable ? Updates.fetchUpdateAsync() : undefined))
        .catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);

  const updateId = downloadedUpdate?.updateId;
  useEffect(() => {
    if (!isUpdatePending || !canPrompt || !updateId || askedFor.current === updateId) return;
    askedFor.current = updateId;
    Alert.alert('Yeni sürüm hazır', 'Kafadar güncellendi. Yeni sürümü açmak için uygulamayı yeniden başlatalım mı?', [
      { text: 'Sonra', style: 'cancel' },
      { text: 'Yeniden başlat', onPress: () => void Updates.reloadAsync() },
    ]);
  }, [isUpdatePending, canPrompt, updateId]);
}
