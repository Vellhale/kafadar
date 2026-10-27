import { dedupeItems, normalizeRating, normalizeYear, parseFlexibleDate } from './normalize';
import type { CsvRow, ImportFormat, ImportItem, ParsedImport } from './types';

// Letterboxd → Settings → Import & Export → "Export your data" (.zip) içindeki dosyalar:
//   ratings.csv  Date,Name,Year,Letterboxd URI,Rating
//   diary.csv    Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
//   watched.csv  Date,Name,Year,Letterboxd URI
const REQUIRED_HEADERS = ['Name', 'Year', 'Letterboxd URI'];

export function isLetterboxdCsv(headers: ReadonlySet<string>): boolean {
  return REQUIRED_HEADERS.every((header) => headers.has(header));
}

export function parseLetterboxdRows(rows: CsvRow[], headers: ReadonlySet<string>): Omit<ParsedImport, 'ratedCount'> {
  const format: ImportFormat = headers.has('Watched Date')
    ? 'letterboxd-diary'
    : headers.has('Rating')
      ? 'letterboxd-ratings'
      : 'letterboxd-watched';

  const items: ImportItem[] = [];
  let skippedRows = 0;

  for (const row of rows) {
    const title = row.Name?.trim();
    if (!title) {
      skippedRows++;
      continue;
    }
    items.push({
      title,
      year: normalizeYear(row.Year),
      kind: 'movie',
      rating: normalizeRating(row.Rating),
      watchedOn: parseFlexibleDate(row['Watched Date'] || row.Date),
    });
  }

  return { source: 'letterboxd', format, items: dedupeItems(items), skippedRows };
}
