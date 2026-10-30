import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { pushSupported } from './push';

/**
 * Bildirime dokunulunca, uygulama kapalıyken açılmış olsa da, bildirimdeki uygulama içi adresi
 * (`data.url`, ör. /club/<id>) açar. `onOpen` sabit bir fonksiyon olmalı.
 */
export function useNotificationTaps(onOpen: (url: string) => void) {
  useEffect(() => {
    if (!pushSupported) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url: unknown = response?.notification.request.content.data?.url;
      if (typeof url !== 'string' || !url.startsWith('/')) return;
      onOpen(url);
      void Notifications.clearLastNotificationResponseAsync();
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [onOpen]);
}
