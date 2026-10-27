import { z } from 'zod';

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

export const env = parsed.data;
