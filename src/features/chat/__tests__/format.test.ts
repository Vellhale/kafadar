import { formatDayLabel, formatMessageTime, isSameDay, parseTimestamp } from '../format';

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

describe('formatMessageTime', () => {
  it('saat ve dakikayı iki haneli yazar', () => {
    expect(formatMessageTime(new Date(2026, 9, 28, 9, 5).getTime())).toBe('09:05');
  });
});

describe('formatDayLabel', () => {
  const now = new Date(2026, 9, 28, 10, 0).getTime();

  it('bugün ve dün', () => {
    expect(formatDayLabel(new Date(2026, 9, 28, 0, 1).getTime(), now)).toBe('Bugün');
    expect(formatDayLabel(new Date(2026, 9, 27, 23, 59).getTime(), now)).toBe('Dün');
  });

  it('bu yıl gün ve ay, başka yıl yılıyla', () => {
    expect(formatDayLabel(new Date(2026, 9, 12, 18, 0).getTime(), now)).toBe('12 Ekim');
    expect(formatDayLabel(new Date(2025, 11, 31, 18, 0).getTime(), now)).toBe('31 Aralık 2025');
  });
});

describe('isSameDay', () => {
  it('gece yarısı günü ayırır', () => {
    expect(isSameDay(new Date(2026, 9, 28, 0, 0).getTime(), new Date(2026, 9, 28, 23, 59).getTime())).toBe(true);
    expect(isSameDay(new Date(2026, 9, 27, 23, 59).getTime(), new Date(2026, 9, 28, 0, 0).getTime())).toBe(false);
  });
});
