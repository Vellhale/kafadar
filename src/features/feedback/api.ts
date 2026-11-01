import { Platform } from 'react-native';

import { appVersionLabel } from '@/features/app-update/version';
import { supabase } from '@/lib/supabase';

import type { FeedbackValues } from './schema';

const PLATFORMS = ['android', 'ios', 'web'] as const;

/** Geri bildirimi uygulamanın sürümü ve platformla birlikte kaydeder (hesaba bağlı) */
export async function sendFeedback({ category, body }: FeedbackValues): Promise<void> {
  const { error } = await supabase.rpc('send_feedback', {
    p_category: category,
    p_body: body,
    p_app_version: appVersionLabel(),
    p_platform: PLATFORMS.find((platform) => platform === Platform.OS),
  });
  if (error) throw error;
}
