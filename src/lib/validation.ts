import type { z } from 'zod';

/** Zod hatasını form alanı başına ilk mesaja indirger: { email: '...', password: '...' } */
export function fieldErrors<TKey extends string>(error: z.ZodError): Partial<Record<TKey, string>> {
  const result: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '');
    if (field && !result[field]) result[field] = issue.message;
  }
  return result as Partial<Record<TKey, string>>;
}
