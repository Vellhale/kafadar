import { addDays, formatClock, startOfDay, WEEKDAYS_SHORT } from '@/lib/dates';

import {
  SESSION_DAYS_SHOWN,
  SESSION_FIRST_SLOT_MINUTES,
  SESSION_LAST_SLOT_MINUTES,
  SESSION_MIN_LEAD_MINUTES,
  SESSION_SLOT_STEP_MINUTES,
} from './constants';

export type DayOption = { key: string; label: string; dayStart: number };
export type TimeOption = { key: string; label: string; startsAt: number; disabled: boolean };

/** Bir günün saat seçenekleri; en az 15 dakika sonrası olmayanlar seçilemez (sunucu da reddeder). */
export function buildTimeOptions(dayStart: number, now: number): TimeOption[] {
  const earliest = now + SESSION_MIN_LEAD_MINUTES * 60 * 1000;
  const options: TimeOption[] = [];
  for (let minutes = SESSION_FIRST_SLOT_MINUTES; minutes <= SESSION_LAST_SLOT_MINUTES; minutes += SESSION_SLOT_STEP_MINUTES) {
    const date = new Date(dayStart);
    date.setHours(0, minutes, 0, 0);
    const startsAt = date.getTime();
    options.push({ key: String(minutes), label: formatClock(startsAt), startsAt, disabled: startsAt < earliest });
  }
  return options;
}

/** Önümüzdeki günler: "Bugün" (seçilebilir saat kaldıysa), "Yarın", "Cmt 1"… */
export function buildDayOptions(now: number, count = SESSION_DAYS_SHOWN): DayOption[] {
  const today = startOfDay(now);
  const days: DayOption[] = [];

  for (let offset = 0; days.length < count; offset++) {
    const dayStart = addDays(today, offset);
    if (offset === 0 && buildTimeOptions(dayStart, now).every((option) => option.disabled)) continue;

    const date = new Date(dayStart);
    const label = offset === 0 ? 'Bugün' : offset === 1 ? 'Yarın' : `${WEEKDAYS_SHORT[date.getDay()]} ${date.getDate()}`;
    days.push({ key: String(dayStart), label, dayStart });
  }
  return days;
}
