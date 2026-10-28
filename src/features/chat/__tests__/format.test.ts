import { formatDayLabel } from '../format';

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
