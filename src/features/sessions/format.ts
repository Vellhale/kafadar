import { calendarDayDiff, formatClock, MONTHS, WEEKDAYS } from '@/lib/dates';

import { SESSION_JOIN_EARLY_MINUTES } from './constants';

const MINUTE_MS = 60 * 1000;

/** upcoming: henüz erken · soon: katılım açık, başlamak üzere · live: sürüyor · ended: bitti */
export type SessionPhase = 'upcoming' | 'soon' | 'live' | 'ended';

export function sessionEnd(startsAt: number, durationMinutes: number): number {
  return startsAt + durationMinutes * MINUTE_MS;
}

export function sessionPhase(startsAt: number, durationMinutes: number, now: number): SessionPhase {
  if (now >= sessionEnd(startsAt, durationMinutes)) return 'ended';
  if (now >= startsAt) return 'live';
  if (startsAt - now <= SESSION_JOIN_EARLY_MINUTES * MINUTE_MS) return 'soon';
  return 'upcoming';
}

/** "Bugün", "Yarın", "Cumartesi, 2 Kasım" */
export function formatSessionDay(startsAt: number, now: number): string {
  const days = calendarDayDiff(now, startsAt);
  if (days === 0) return 'Bugün';
  if (days === 1) return 'Yarın';
  const date = new Date(startsAt);
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "21:00–22:00" */
export function formatTimeRange(startsAt: number, durationMinutes: number): string {
  return `${formatClock(startsAt)}–${formatClock(sessionEnd(startsAt, durationMinutes))}`;
}

/** Odada kalan süre: "42:07"; bir saati aşarsa "1:02:07" */
export function formatRemaining(endsAt: number, now: number): string {
  const total = Math.max(0, Math.floor((endsAt - now) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/** Kısa durum etiketi: "Başlamasına 8 dk", "5 saat sonra", "3 gün sonra", "Şimdi sürüyor" */
export function formatSessionCountdown(startsAt: number, durationMinutes: number, now: number): string {
  const phase = sessionPhase(startsAt, durationMinutes, now);
  if (phase === 'ended') return 'Bitti';
  if (phase === 'live') return 'Şimdi sürüyor';

  const minutes = Math.ceil((startsAt - now) / MINUTE_MS);
  if (minutes < 60) return `Başlamasına ${minutes} dk`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} saat sonra`;
  return `${calendarDayDiff(now, startsAt)} gün sonra`;
}
