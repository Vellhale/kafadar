import { addDays, addMonths, calendarDayDiff, formatClock, formatDate, isSameDay, parseTimestamp } from '../dates';

describe('parseTimestamp', () => {
  const expected = Date.UTC(2026, 9, 28, 14, 32, 1, 123);

  it.each([
    '2026-10-28T14:32:01.123456+00:00',
    '2026-10-28 14:32:01.123456+00',
    '2026-10-28T14:32:01.123Z',
    '2026-10-28T17:32:01.123+03:00',
    '2026-10-28T17:32:01.1234+0300',
  ])('%s', (value) => {
    expect(parseTimestamp(value)).toBe(expected);
  });

  it('kesirsiz ve saat dilimsiz değeri UTC sayar', () => {
    expect(parseTimestamp('2026-10-28T14:32:01')).toBe(Date.UTC(2026, 9, 28, 14, 32, 1));
  });
});

describe('formatClock', () => {
  it('saat ve dakikayı iki haneli yazar', () => {
    expect(formatClock(new Date(2026, 9, 28, 9, 5).getTime())).toBe('09:05');
  });
});

describe('gün hesapları', () => {
  it('gece yarısı günü ayırır', () => {
    expect(isSameDay(new Date(2026, 9, 28, 0, 0).getTime(), new Date(2026, 9, 28, 23, 59).getTime())).toBe(true);
    expect(isSameDay(new Date(2026, 9, 27, 23, 59).getTime(), new Date(2026, 9, 28, 0, 0).getTime())).toBe(false);
  });

  it('takvim günü farkını saatten bağımsız sayar ve ay sonunu geçer', () => {
    expect(calendarDayDiff(new Date(2026, 9, 28, 23, 59).getTime(), new Date(2026, 9, 29, 0, 1).getTime())).toBe(1);
    expect(calendarDayDiff(new Date(2026, 9, 28, 8, 0).getTime(), new Date(2026, 9, 28, 22, 0).getTime())).toBe(0);
    expect(new Date(addDays(new Date(2026, 9, 30).getTime(), 3)).getDate()).toBe(2);
  });
});

describe('ay hesapları', () => {
  it('ay ekler; gün o ayda yoksa ayın son gününe çeker', () => {
    expect(new Date(addMonths(new Date(2026, 9, 29).getTime(), 1))).toEqual(new Date(2026, 10, 29));
    expect(new Date(addMonths(new Date(2026, 0, 31).getTime(), 1))).toEqual(new Date(2026, 1, 28));
    expect(new Date(addMonths(new Date(2028, 0, 31).getTime(), 1))).toEqual(new Date(2028, 1, 29));
    expect(new Date(addMonths(new Date(2026, 10, 15).getTime(), 12))).toEqual(new Date(2027, 10, 15));
  });

  it('tarihi gün, ay adı ve yılla yazar', () => {
    expect(formatDate(new Date(2026, 9, 29, 23, 0).getTime())).toBe('29 Ekim 2026');
  });
});
