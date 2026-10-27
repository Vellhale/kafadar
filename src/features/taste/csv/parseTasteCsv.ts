import Papa from 'papaparse';

import { isLetterboxdCsv, parseLetterboxdRows } from './letterboxd';
import { isNetflixHistoryCsv, parseNetflixRows } from './netflix';
import { UnsupportedCsvError, type CsvRow, type ParsedImport } from './types';

/** Dosyanın kaynağını başlık satırından tanır (Letterboxd / Netflix) ve içe aktarım kayıtlarına çevirir. */
export function parseTasteCsv(text: string): ParsedImport {
  const result = Papa.parse<CsvRow>(text.replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  });
  const headers = new Set(result.meta.fields ?? []);

  const parsed = isLetterboxdCsv(headers)
    ? parseLetterboxdRows(result.data, headers)
    : isNetflixHistoryCsv(headers)
      ? parseNetflixRows(result.data)
      : null;

  if (!parsed) throw new UnsupportedCsvError();

  return { ...parsed, ratedCount: parsed.items.filter((item) => item.rating !== null).length };
}
