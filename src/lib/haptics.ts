import { Platform } from 'react-native';

// Dokunma titreşimi. expo-haptics yerel bir modüldür: onu içermeyen eski kurulumlarda (1.2.0 ve
// öncesi) ve web'de modül yüklenemez. O durumda işlevler sessizce hiçbir şey yapmaz; uygulama
// titreşimsiz de aynı çalışır.
type HapticsModule = typeof import('expo-haptics');

let cached: HapticsModule | null | undefined;

function load(): HapticsModule | null {
  if (cached !== undefined) return cached;
  if (Platform.OS === 'web') {
    cached = null;
    return cached;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-haptics') as HapticsModule;
  } catch {
    cached = null;
  }
  return cached;
}

function run(play: (haptics: HapticsModule) => Promise<void>): void {
  const haptics = load();
  if (!haptics) return;
  try {
    void play(haptics).catch(() => {});
  } catch {
    // Yerel taraf yoksa çağrı eşzamanlı da hata verebilir
  }
}

/** Düğmeye basma */
export function hapticTap(): void {
  run((haptics) => haptics.impactAsync(haptics.ImpactFeedbackStyle.Light));
}

/** Seçim değişti: sekme, seçenek hapı */
export function hapticSelection(): void {
  run((haptics) => haptics.selectionAsync());
}

/** Bir şey başarıyla tamamlandı: kulübe katılma gibi */
export function hapticSuccess(): void {
  run((haptics) => haptics.notificationAsync(haptics.NotificationFeedbackType.Success));
}
