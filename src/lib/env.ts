import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { z } from 'zod';

import { resolveDevServiceUrl } from './devHost';

// Expo, yalnızca `process.env.EXPO_PUBLIC_*` şeklinde statik yazılan değişkenleri
// pakete gömer; bu yüzden değerler tek tek okunuyor (dinamik erişim çalışmaz).
const EnvSchema = z.object({
  supabaseUrl: z.url(),
  supabaseKey: z.string().min(20),
});

const parsed = EnvSchema.safeParse({
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

if (!parsed.success) {
  throw new Error(
    'Supabase ayarları eksik veya hatalı. `.env.example` dosyasını `.env` olarak kopyalayıp ' +
      'EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY değerlerini doldurun, ' +
      'ardından `npx expo start -c` ile yeniden başlatın.',
  );
}

export const env = {
  ...parsed.data,
  // Yerel Supabase'e telefondan Metro'nun makinesi üzerinden ulaşılır; web'de localhost zaten bilgisayardır.
  // `hostUri` yalnızca geliştirmede (@expo/cli) dolu olur.
  supabaseUrl:
    __DEV__ && Platform.OS !== 'web'
      ? resolveDevServiceUrl(parsed.data.supabaseUrl, Constants.expoConfig?.hostUri)
      : parsed.data.supabaseUrl,
};
