import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

import { formatClock, MONTHS } from '@/lib/dates';

/**
 * Profilde gösterilen sürüm: "Kafadar 1.1.0", uzaktan güncellemeyle "Kafadar 1.1.0 · 30 Ekim 21:15
 * güncellemesi". Test edenler hangi sürümde olduklarını buradan söyler.
 */
export function appVersionLabel(): string {
  const version = `Kafadar ${Constants.expoConfig?.version ?? ''}`.trim();
  if (__DEV__) return `${version} · geliştirme`;
  const publishedAt = Updates.isEnabled && !Updates.isEmbeddedLaunch ? Updates.createdAt : null;
  if (!publishedAt) return version;
  return `${version} · ${publishedAt.getDate()} ${MONTHS[publishedAt.getMonth()]} ${formatClock(publishedAt.getTime())} güncellemesi`;
}
