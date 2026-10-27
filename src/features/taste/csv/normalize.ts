import type { ImportItem } from './types';

/** "4.5", "3", "4,5" → yarım yıldıza yuvarlanmış puan; aralık dışı/boş → null */
export function normalizeRating(raw: string | undefined): number | null {
  if (!raw?.trim()) return null;
  const value = Number.parseFloat(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value < 0.5 || value > 5) return null;
  return Math.round(value * 2) / 2;
}

export function normalizeYear(raw: string | undefined): number | null {
  if (!raw?.trim()) return null;
  const year = Number.parseInt(raw, 10);
  return Number.isInteger(year) && year >= 1870 && year <= 2100 ? year : null;
}

/**
 * Netflix tarih biçimi hesabın diline göre değişir: 1/15/23, 15/01/2023, 15.01.2023, 2023-01-15.
 * Eğik çizgili biçimde varsayılan Ay/Gün/Yıl; ilk sayı 12'den büyükse Gün/Ay/Yıl kabul edilir.
 */
export function parseFlexibleDate(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;

  let year: number;
  let month: number;
  let day: number;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const dotted = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(value);
  const slashed = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(value);

  if (iso) {
    [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (dotted) {
    [day, month, year] = [Number(dotted[1]), Number(dotted[2]), Number(dotted[3])];
  } else if (slashed) {
    const [first, second] = [Number(slashed[1]), Number(slashed[2])];
    year = Number(slashed[3]);
    [month, day] = first > 12 ? [second, first] : [first, second];
  } else {
    return null;
  }

  if (year < 100) year += 2000;
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date.toISOString().slice(0, 10) : null;
}

/**
 * Aynı başlık birden çok kez geçiyorsa (tekrar izleme, dizi bölümleri) tek kayda indirir:
 * puanlı kayıt puansıza, sonra daha yeni tarihli kayıt eskisine tercih edilir.
 * (Sunucudaki `import_ratings` aynı kuralı uygular.)
 */
export function dedupeItems(items: ImportItem[]): ImportItem[] {
  const byKey = new Map<string, ImportItem>();
  for (const item of items) {
    const key = `${item.kind}|${item.title.toLowerCase()}|${item.year ?? ''}`;
    const current = byKey.get(key);
    if (!current || isPreferred(item, current)) byKey.set(key, item);
  }
  return [...byKey.values()];
}

function isPreferred(candidate: ImportItem, current: ImportItem): boolean {
  if ((candidate.rating === null) !== (current.rating === null)) return candidate.rating !== null;
  return (candidate.watchedOn ?? '') > (current.watchedOn ?? '');
}
