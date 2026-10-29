import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Geçerli bir e-posta adresi gir.')),
  password: z.string().min(8, 'Şifre en az 8 karakter olmalı.'),
});

export type Credentials = z.infer<typeof credentialsSchema>;

/** Şifre sıfırlama kodunun uzunluğu (supabase/config.toml: auth.email.otp_length) */
export const RECOVERY_CODE_LENGTH = 6;

export const passwordResetSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${RECOVERY_CODE_LENGTH}}$`), `E-postadaki ${RECOVERY_CODE_LENGTH} haneli kodu gir.`),
  password: credentialsSchema.shape.password,
});

export type PasswordReset = z.infer<typeof passwordResetSchema>;
