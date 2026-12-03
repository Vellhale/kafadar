import { z } from 'zod';

import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

import { CATALOG_PAGE_SIZE, IMPORT_CHUNK_SIZE, IMPORTED_UNRATED_LIMIT, RATINGS_PAGE_SIZE, TITLE_SEARCH_LIMIT } from './constants';
import type { ImportItem, ImportSource } from './csv/types';

export type Title = Tables<'titles'>;

/** Başlık kimliği → puan; `null` izlenmiş ama puanlanmamış, kayıt yoksa hiç işaretlenmemiş */
export type RatingMap = Record<number, number | null>;

export type CatalogSort = 'popular' | 'score' | 'name';

export type RatingCounts = {
  /** Puanı olan kayıtlar (eşleştirmede kullanılır) */
  rated: number;
  /** Puanlı + yalnızca "izlendi" kayıtları */
  total: number;
};

export type ImportSummary = {
  received: number;
  saved: number;
  rated: number;
  createdTitles: number;
};

export async function fetchRatingCounts(userId: string): Promise<RatingCounts> {
  const [rated, total] = await Promise.all([
    supabase
      .from('ratings')
      .select('title_id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .not('rating', 'is', null),
    supabase.from('ratings').select('title_id', { count: 'exact', head: true }).eq('user_id', userId),
  ]);
  if (rated.error) throw rated.error;
  if (total.error) throw total.error;
  return { rated: rated.count ?? 0, total: total.count ?? 0 };
}

/** Kullanıcının puanları: başlık kimliği → puan (`null`: izledi ama puanlamadı). Listeler puanı buradan okur. */
export async function fetchMyRatings(userId: string): Promise<RatingMap> {
  const ratings: RatingMap = {};
  // PostgREST tek yanıtta en çok 1000 satır döner; CSV'den binlerce kayıt aktarmış kullanıcılar için sayfalanır
  for (let from = 0; ; from += RATINGS_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('ratings')
      .select('title_id, rating')
      .eq('user_id', userId)
      .order('title_id')
      .range(from, from + RATINGS_PAGE_SIZE - 1);
    if (error) throw error;
    for (const row of data) ratings[row.title_id] = row.rating;
    if (data.length < RATINGS_PAGE_SIZE) return ratings;
  }
}

/** CSV'den "izlendi" olarak gelmiş, henüz puanlanmamış başlıklar (en son izlenen önce). */
export async function fetchImportedUnrated(userId: string): Promise<Title[]> {
  const { data, error } = await supabase
    .from('ratings')
    .select('titles(*)')
    .eq('user_id', userId)
    .is('rating', null)
    .order('watched_on', { ascending: false, nullsFirst: false })
    .limit(IMPORTED_UNRATED_LIMIT);
  if (error) throw error;
  return data.map((row) => row.titles);
}

/**
 * Bütün katalog, sayfa sayfa.
 * - `popular`: en popülerden en aza (`rank_score`, `private.refresh_title_ranks` hesaplar).
 * - `score`: Kafadar puanına göre; puanı henüz oluşmamış filmler popülerlik sırasıyla arkadan gelir.
 * - `name`: ada göre; `dedupe_key` sadeleştirilmiş ad olduğu için Ç, Ş, İ gibi harfler sona atılmaz.
 */
export async function fetchCatalogPage(sort: CatalogSort, page: number): Promise<Title[]> {
  const from = page * CATALOG_PAGE_SIZE;
  const query = supabase.from('titles').select('*');
  if (sort === 'name') query.order('dedupe_key');
  if (sort === 'score') query.order('kafadar_score', { ascending: false, nullsFirst: false });
  if (sort !== 'name') query.order('rank_score', { ascending: false });
  const { data, error } = await query.order('id').range(from, from + CATALOG_PAGE_SIZE - 1);
  if (error) throw error;
  return data;
}

/** Kafadar puanı oluşmuş (yeterince kişinin puanladığı) film sayısı */
export async function fetchScoredTitleCount(): Promise<number> {
  const { count, error } = await supabase
    .from('titles')
    .select('id', { count: 'exact', head: true })
    .not('kafadar_score', 'is', null);
  if (error) throw error;
  return count ?? 0;
}

export type RatedTitle = {
  title: Title;
  rating: number;
};

/** Kullanıcının en yüksek puan verdiği başlıklar (profil vitrini). */
export async function fetchMyTopTitles(userId: string): Promise<RatedTitle[]> {
  const { data, error } = await supabase
    .from('ratings')
    .select('rating, titles(*)')
    .eq('user_id', userId)
    .not('rating', 'is', null)
    .order('rating', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(12);
  if (error) throw error;
  return data.flatMap(({ rating, titles }) => (rating !== null ? [{ title: titles, rating }] : []));
}

/** Onboarding havuzundaki popüler başlıklar (aramadan önce gösterilen liste). */
export async function fetchPoolTitles(): Promise<Title[]> {
  const { data, error } = await supabase.from('titles').select('*').not('onboarding_rank', 'is', null).order('onboarding_rank');
  if (error) throw error;
  return data;
}

/** Katalogda arama: Türkçe karakter ve aksan duyarsız; tam eşleşme önce, yazılışı yakın olanlar sonda (`search_titles`). */
export async function searchTitles(query: string): Promise<Title[]> {
  const { data, error } = await supabase.rpc('search_titles', { p_query: query, p_limit: TITLE_SEARCH_LIMIT });
  if (error) throw error;
  return data;
}

/** Kataloğa film ekler; aynı ad ve yıl zaten varsa onun kimliğini döner (`add_title`). */
export async function addTitle(title: string): Promise<number> {
  const { data, error } = await supabase.rpc('add_title', { p_title: title });
  if (error) throw error;
  return data;
}

/** Puan verir ya da (rating = null) puanı kaldırır; satır "izlendi" olarak kalır. */
export async function upsertRating(userId: string, titleId: number, rating: number | null): Promise<void> {
  const { error } = await supabase
    .from('ratings')
    .upsert({ user_id: userId, title_id: titleId, rating, source: 'manual' }, { onConflict: 'user_id,title_id' });
  if (error) throw error;
}

const ImportResultSchema = z.object({
  received: z.number(),
  saved: z.number(),
  rated: z.number(),
  created_titles: z.number(),
});

export async function importRatings(
  source: ImportSource,
  items: ImportItem[],
  onProgress?: (done: number, total: number) => void,
): Promise<ImportSummary> {
  const summary: ImportSummary = { received: 0, saved: 0, rated: 0, createdTitles: 0 };

  for (let start = 0; start < items.length; start += IMPORT_CHUNK_SIZE) {
    const chunk = items.slice(start, start + IMPORT_CHUNK_SIZE).map((item) => ({
      title: item.title,
      year: item.year,
      kind: item.kind,
      rating: item.rating,
      watched_on: item.watchedOn,
    }));
    const { data, error } = await supabase.rpc('import_ratings', { p_source: source, p_items: chunk });
    if (error) throw error;

    const result = ImportResultSchema.parse(data);
    summary.received += result.received;
    summary.saved += result.saved;
    summary.rated += result.rated;
    summary.createdTitles += result.created_titles;
    onProgress?.(Math.min(start + IMPORT_CHUNK_SIZE, items.length), items.length);
  }

  return summary;
}
