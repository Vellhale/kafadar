import { z } from 'zod';

// Veritabanındaki kurallarla aynı (20261101100000_feedback.sql: feedback.body CHECK ve send_feedback)
export const FEEDBACK_MIN_LENGTH = 3;
export const FEEDBACK_MAX_LENGTH = 1000;

export const FEEDBACK_CATEGORIES = [
  { value: 'bug', label: 'Hata', placeholder: 'Ne oldu? Hangi ekrandaydın, ne yapınca oldu?' },
  { value: 'idea', label: 'Öneri', placeholder: 'Neyi değiştirelim ya da ekleyelim?' },
  { value: 'other', label: 'Diğer', placeholder: 'Aklındakini yaz…' },
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]['value'];

export const feedbackSchema = z.object({
  category: z.enum(['bug', 'idea', 'other'], { error: 'Ne hakkında olduğunu seç.' }),
  body: z
    .string()
    .trim()
    .min(FEEDBACK_MIN_LENGTH, `En az ${FEEDBACK_MIN_LENGTH} karakter yaz.`)
    .max(FEEDBACK_MAX_LENGTH, `En fazla ${FEEDBACK_MAX_LENGTH} karakter olabilir.`),
});

export type FeedbackValues = z.infer<typeof feedbackSchema>;
