import { z } from 'zod';

// Sınırlar veritabanındaki CHECK kısıtlarıyla uyumlu (clubs.name 3–60, description ≤ 280).
export const createClubSchema = z.object({
  name: z.string().trim().min(3, 'Kulüp adı en az 3 karakter olmalı.').max(60, 'En fazla 60 karakter olabilir.'),
  description: z.string().trim().max(280, 'En fazla 280 karakter olabilir.'),
  /** approval: katılmak isteyen istek gönderir, kurucu ya da moderatör kabul eder */
  joinPolicy: z.enum(['open', 'approval']),
});

export type CreateClubValues = z.infer<typeof createClubSchema>;
