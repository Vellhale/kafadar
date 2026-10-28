// Türkçe tarih ve saat yardımcıları. Saatler cihazın saat dilimiyle gösterilir.

export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const WEEKDAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Sunucu zaman damgasını milisaniyeye çevirir. ECMAScript yalnızca 3 haneli
 * milisaniyeli ISO biçimini garanti eder; Postgres ve Realtime ise mikro saniye,
 * "T" yerine boşluk ve "+00" biçiminde saat dilimi döndürebilir.
 */
export function parseTimestamp(value: string): number {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(value.trim());
  if (!match) return Date.parse(value);

  const [, date, time, fraction = '', zone = 'Z'] = match;
  const millis = `${fraction}000`.slice(0, 3);
  return Date.parse(`${date}T${time}.${millis}${normalizeZone(zone)}`);
}

/** "Z", "+03", "+0300" ya da "+03:00" → "Z" ya da "+03:00" */
function normalizeZone(zone: string): string {
  if (zone === 'Z') return 'Z';
  const digits = zone.slice(1).replace(':', '');
  return `${zone[0]}${digits.slice(0, 2)}:${digits.slice(2, 4).padEnd(2, '0')}`;
}

/** "14:05" */
export function formatClock(timestamp: number): string {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Takvimde `days` gün sonrası (yaz saati geçişlerinde de gün başı korunur) */
export function addDays(timestamp: number, days: number): number {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

/** `from` gününden `to` gününe kaç takvim günü var (aynı gün: 0, ertesi gün: 1) */
export function calendarDayDiff(from: number, to: number): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);
}
