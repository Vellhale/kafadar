/**
 * Kulübün uyum skorunu kullanıcıya gösterilecek etikete çevirir. Skor, az ortak
 * filmde cezalandırıldığı için tipik kulüplerde 0.2–0.5 aralığındadır; ham sayı
 * ("%27") yanıltıcı derecede düşük görüneceği için yüzde gösterilmez.
 */
export function describeCompatibility(score: number | null): string {
  if (score === null) return 'Yeni kulüp';
  if (score >= 0.35) return 'Çok yüksek uyum';
  if (score >= 0.2) return 'Yüksek uyum';
  if (score >= 0.08) return 'İyi uyum';
  return 'Keşif kulübü';
}
