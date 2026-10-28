// Baş harf çıkarırken atlanan bağlaçlar ("Babam ve Oğlum" → "BO", "The Lord of the Rings" → "LR")
const SKIPPED_WORDS = new Set(['ve', 'ile', 'the', 'of', 'and', 'a', 'an']);

/** "Kış Uykusu" → "KU", "Arda (demo)" → "A". Türkçe "i" büyük harfte "İ" olur. */
export function initials(name: string, max = 2): string {
  return name
    .split(/\s+/)
    .filter((word) => !word.startsWith('(') && !SKIPPED_WORDS.has(word.toLowerCase()))
    .map((word) => word.replace(/^[^0-9A-Za-zÇĞİÖŞÜçğıöşü]+/, '').charAt(0))
    .filter(Boolean)
    .slice(0, max)
    .map((char) => (char === 'i' ? 'İ' : char.toUpperCase()))
    .join('');
}

/** "Arda (demo)" → "Arda", "Abdullah Coşar" → "Abdullah": hikâye balonları gibi dar alanlar için */
export function firstName(displayName: string | null, username: string | null): string {
  const name = displayName?.replace(/\s*\(.*\)\s*$/, '').trim() || username || 'Kafadar';
  return name.split(/\s+/)[0];
}
