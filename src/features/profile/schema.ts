import { z } from 'zod';

// Kurallar veritabanındaki CHECK kısıtlarıyla aynıdır (profiles tablosu).
export const profileFormSchema = z.object({
  displayName: z.string().trim().min(1, 'Görünen adını yaz.').max(40, 'En fazla 40 karakter olabilir.'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._]{3,20}$/, '3–20 karakter; küçük harf, rakam, nokta veya alt çizgi kullan.'),
  bio: z.string().trim().max(160, 'En fazla 160 karakter olabilir.'),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
