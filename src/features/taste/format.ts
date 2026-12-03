import type { Title } from './api';

/** "Dizi · 2014 · Winter Sleep": dizi ise tür, yıl ve farklıysa orijinal ad */
export function formatTitleDetails(title: Pick<Title, 'kind' | 'release_year' | 'original_title' | 'title'>): string {
  return [
    title.kind === 'series' ? 'Dizi' : null,
    title.release_year,
    title.original_title && title.original_title !== title.title ? title.original_title : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

const FROM = 'İIıÇĞÖŞÜÂÊÎÔÛÀÁÄÃÅÈÉËÌÍÏÒÓÕÙÚÑçğöşüâêîôûàáäãåèéëìíïòóõùúñ';
const TO = 'iiicgosuaeiouaaaaaeeeiiiooouuncgosuaeiouaaaaaeeeiiiooouun';

/** Boşluksuz karşılaştırma: "Gora" ile "G.O.R.A.", "xmen" ile "X-Men" aynı filmdir */
export function titleStartsWith(title: string, typed: string): boolean {
  const compact = (value: string) => normalizeTitle(value).replaceAll(' ', '');
  return compact(title).startsWith(compact(typed));
}

/**
 * Başlık eşleştirme anahtarı; sunucudaki private.normalize_title ile aynı:
 * "Kış Uykusu" → "kis uykusu", "G.O.R.A." → "g o r a".
 */
export function normalizeTitle(value: string): string {
  const plain = Array.from(value, (char) => {
    const index = FROM.indexOf(char);
    return index === -1 ? char : TO[index];
  }).join('');
  return plain
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
