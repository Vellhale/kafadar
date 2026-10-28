/**
 * Uyum skorunu (−1…1, az ortak filmde cezalı; private.taste_similarity) kullanıcıya
 * gösterilecek yüzdeye çevirir. Ham skor tipik eşleşmelerde 0.2–0.5 olduğu için
 * yanıltıcı derecede düşük görünürdü; eğri 0'ı %50'ye, 0.3'ü %86'ya, 0.5'i %95'e taşır.
 * Skor yoksa (ortak film az) null.
 */
export function compatibilityPercent(score: number | null): number | null {
  if (score === null) return null;
  return Math.round(50 + 50 * Math.tanh(score * 3));
}

export function compatibilityLabel(score: number | null): string {
  const percent = compatibilityPercent(score);
  return percent === null ? 'Yeni' : `%${percent} uyum`;
}
