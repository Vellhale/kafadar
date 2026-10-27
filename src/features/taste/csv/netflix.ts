import { dedupeItems, parseFlexibleDate } from './normalize';
import type { CsvRow, ImportItem, ParsedImport } from './types';

// Netflix → Hesap → Profil → İzleme etkinliği → "Tümünü indir" (NetflixViewingHistory.csv)
//   Title,Date
//   "Breaking Bad: Season 1: Pilot","1/15/23"
// Puan içermez: kayıtlar "izlendi" olarak aktarılır, kullanıcı ardından puanlar.

// Bölüm başlığındaki sezon/bölüm parçası: "Season 1", "1. Sezon", "Limited Series", "Kısa Dizi"…
const SERIES_SEGMENT =
  /^(?:(?:season|sezon|series|seri|episode|bölüm|chapter|volume|cilt)\s+\d+|\d+\.\s*(?:sezon|bölüm|cilt)|limited series|mini ?series|kısa dizi|mini dizi)$/iu;

export function isNetflixHistoryCsv(headers: ReadonlySet<string>): boolean {
  return headers.has('Title') && headers.has('Date') && !headers.has('Name');
}

/**
 * "Dark: 1. Sezon: Sırlar" → { title: "Dark", kind: "series" }
 * "Mission: Impossible"    → { title: "Mission: Impossible", kind: "movie" }
 * Üç ve daha fazla parçalı başlıklar neredeyse her zaman bölüm adıdır.
 */
export function splitNetflixTitle(raw: string): Pick<ImportItem, 'title' | 'kind'> {
  const segments = raw
    .split(': ')
    .map((segment) => segment.trim())
    .filter(Boolean);
  const isEpisode = segments.length >= 3 || segments.slice(1).some((segment) => SERIES_SEGMENT.test(segment));
  return isEpisode && segments[0] ? { title: segments[0], kind: 'series' } : { title: raw.trim(), kind: 'movie' };
}

export function parseNetflixRows(rows: CsvRow[]): Omit<ParsedImport, 'ratedCount'> {
  const items: ImportItem[] = [];
  let skippedRows = 0;

  for (const row of rows) {
    const raw = row.Title?.trim();
    if (!raw) {
      skippedRows++;
      continue;
    }
    items.push({ ...splitNetflixTitle(raw), year: null, rating: null, watchedOn: parseFlexibleDate(row.Date) });
  }

  return { source: 'netflix', format: 'netflix-viewing-history', items: dedupeItems(items), skippedRows };
}
