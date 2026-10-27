import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Geçerli bir e-posta adresi gir.')),
  password: z.string().min(8, 'Şifre en az 8 karakter olmalı.'),
});

export type Credentials = z.infer<typeof credentialsSchema>;
