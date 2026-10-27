export type ImportSource = 'letterboxd' | 'netflix';

export type ImportFormat =
  | 'letterboxd-ratings'
  | 'letterboxd-diary'
  | 'letterboxd-watched'
  | 'netflix-viewing-history';

export type ImportItem = {
  title: string;
  year: number | null;
  kind: 'movie' | 'series';
  /** 0.5–5, yarım yıldız adımlı. null = izlendi ama puanlanmadı (ör. Netflix geçmişi). */
  rating: number | null;
  /** YYYY-MM-DD */
  watchedOn: string | null;
};

export type ParsedImport = {
  source: ImportSource;
  format: ImportFormat;
  items: ImportItem[];
  ratedCount: number;
  /** Başlığı boş olduğu için atlanan satırlar */
  skippedRows: number;
};

export type CsvRow = Record<string, string | undefined>;

export class UnsupportedCsvError extends Error {
  constructor() {
    super('UNSUPPORTED_CSV');
    this.name = 'UnsupportedCsvError';
  }
}
