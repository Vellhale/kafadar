import { calendarDayDiff, MONTHS } from '@/lib/dates';

/** Gün ayırıcısı: "Bugün", "Dün", "12 Ekim"; başka bir yıldaysa "12 Ekim 2025" */
export function formatDayLabel(timestamp: number, now = Date.now()): string {
  const days = calendarDayDiff(timestamp, now);
  if (days === 0) return 'Bugün';
  if (days === 1) return 'Dün';

  const date = new Date(timestamp);
  const label = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === new Date(now).getFullYear() ? label : `${label} ${date.getFullYear()}`;
}
