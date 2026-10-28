/** Aynı tohum (ör. kullanıcı ya da kulüp kimliği) her yerde aynı öğeyi seçsin diye kararlı seçim. */
export function pickBySeed<T>(items: readonly T[], seed: string): T {
  let hash = 0;
  for (let index = 0; index < seed.length; index++) hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  return items[Math.abs(hash) % items.length];
}
