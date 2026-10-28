import { z } from 'zod';

import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

import { IMPORT_CHUNK_SIZE, IMPORTED_UNRATED_LIMIT, TITLE_SEARCH_LIMIT } from './constants';
import type { ImportItem, ImportSource } from './csv/types';

export type Title = Tables<'titles'>;

export type RatingCandidate = {
  title: Title;
  rating: number | null;
  /** CSV'den "izlendi" olarak gelmiş, henüz puanlanmamış başlık */
  imported: boolean;
};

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

/**
 * Puanlama ekranındaki liste: önce CSV'den gelen puansız başlıklar (kullanıcı bunları
 * izlemiş), ardından onboarding havuzu (kullanıcının mevcut puanıyla birlikte).
 */
export async function fetchRatingCandidates(userId: string): Promise<RatingCandidate[]> {
  const [imported, pool] = await Promise.all([
    supabase
      .from('ratings')
      .select('titles(*)')
      .eq('user_id', userId)
      .is('rating', null)
      .order('watched_on', { ascending: false, nullsFirst: false })
      .limit(IMPORTED_UNRATED_LIMIT),
    supabase
      .from('titles')
      .select('*, ratings(rating)')
      .eq('ratings.user_id', userId)
      .not('onboarding_rank', 'is', null)
      .order('onboarding_rank'),
  ]);
  if (imported.error) throw imported.error;
  if (pool.error) throw pool.error;

  const seen = new Set<number>();
  const candidates: RatingCandidate[] = [];

  for (const { titles: title } of imported.data) {
    if (seen.has(title.id)) continue;
    seen.add(title.id);
    candidates.push({ title, rating: null, imported: true });
  }
  for (const { ratings, ...title } of pool.data) {
    if (seen.has(title.id)) continue;
    seen.add(title.id);
    candidates.push({ title, rating: ratings[0]?.rating ?? null, imported: false });
  }
  return candidates;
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

/** Katalogda arama: Türkçe karakter ve aksan duyarsız, tam eşleşme önce (`search_titles`). */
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
