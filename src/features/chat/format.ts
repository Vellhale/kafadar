const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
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

/** "14:05" (cihazın saat dilimiyle) */
export function formatMessageTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Gün ayırıcısı: "Bugün", "Dün", "12 Ekim"; başka bir yıldaysa "12 Ekim 2025" */
export function formatDayLabel(timestamp: number, now = Date.now()): string {
  const days = Math.round((startOfDay(now) - startOfDay(timestamp)) / DAY_MS);
  if (days === 0) return 'Bugün';
  if (days === 1) return 'Dün';

  const date = new Date(timestamp);
  const label = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === new Date(now).getFullYear() ? label : `${label} ${date.getFullYear()}`;
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}
