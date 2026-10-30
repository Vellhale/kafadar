import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

// Cihaz tarafı: bildirim izni, Android bildirim kanalı ve Expo push kodu.

/** Sunucunun bildirimlerde kullandığı kanal (send_session_notifications) */
export const SESSION_CHANNEL_ID = 'oturumlar';

/**
 * Push yalnızca telefondaki derlenmiş uygulamada çalışır: web'de yok, Expo Go da Android'de
 * uzaktan bildirimi SDK 53'ten beri desteklemiyor.
 */
export const pushSupported =
  Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/** granted: açık · ask: sorulabilir · blocked: yalnızca telefonun ayarlarından açılır */
export type PushPermission = 'granted' | 'ask' | 'blocked';

if (pushSupported) {
  // Uygulama açıkken gelen bildirim de görünsün
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Android 13+: izin penceresi en az bir bildirim kanalı varken açılır
async function ensureSessionChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(SESSION_CHANNEL_ID, {
    name: 'Oturum hatırlatmaları',
    description: 'Kulübünde yeni oturum planlandığında ve sesli oda açıldığında',
    importance: AndroidImportance.HIGH,
  });
}

function toPermission({ granted, canAskAgain }: Notifications.NotificationPermissionsStatus): PushPermission {
  if (granted) return 'granted';
  return canAskAgain ? 'ask' : 'blocked';
}

export async function getPushPermission(): Promise<PushPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function requestPushPermission(): Promise<PushPermission> {
  await ensureSessionChannel();
  return toPermission(await Notifications.requestPermissionsAsync());
}

/** Bu cihazın Expo push kodu (ağ isteği yapar) */
export async function getPushToken(): Promise<string> {
  await ensureSessionChannel();
  const { data } = await Notifications.getExpoPushTokenAsync();
  return data;
}
