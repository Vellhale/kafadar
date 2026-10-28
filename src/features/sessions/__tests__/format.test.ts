import { formatRemaining, formatSessionCountdown, formatSessionDay, formatTimeRange, sessionPhase } from '../format';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute).getTime();

describe('sessionPhase', () => {
  const start = at(28, 21);

  it('katılım başlamadan 10 dakika önce açılır, süre bitince oturum biter', () => {
    expect(sessionPhase(start, 60, at(28, 20, 49))).toBe('upcoming');
    expect(sessionPhase(start, 60, at(28, 20, 50))).toBe('soon');
    expect(sessionPhase(start, 60, at(28, 21, 30))).toBe('live');
    expect(sessionPhase(start, 60, at(28, 22, 0))).toBe('ended');
    expect(sessionPhase(start, 45, at(28, 21, 45))).toBe('ended');
  });
});

describe('oturum etiketleri', () => {
  const now = at(28, 20, 30);

  it('gün: bugün, yarın, sonra gün adı ve tarih', () => {
    expect(formatSessionDay(at(28, 23), now)).toBe('Bugün');
    expect(formatSessionDay(at(29, 21), now)).toBe('Yarın');
    expect(formatSessionDay(at(31, 21), now)).toBe('Cumartesi, 31 Ekim');
  });

  it('saat aralığı süreyle hesaplanır', () => {
    expect(formatTimeRange(at(28, 21), 60)).toBe('21:00–22:00');
    expect(formatTimeRange(at(28, 23, 30), 45)).toBe('23:30–00:15');
  });

  it('odada kalan süre dakika:saniye, bir saati aşınca saat:dakika:saniye', () => {
    const end = at(28, 22);
    expect(formatRemaining(end, end - (42 * 60 + 7) * 1000)).toBe('42:07');
    expect(formatRemaining(end, end - (62 * 60 + 7) * 1000)).toBe('1:02:07');
    expect(formatRemaining(end, end + 5000)).toBe('0:00');
  });

  it('geri sayım dakika, saat ve gün olarak kısalır', () => {
    expect(formatSessionCountdown(at(28, 20, 38), 60, now)).toBe('Başlamasına 8 dk');
    expect(formatSessionCountdown(at(29, 1, 30), 60, now)).toBe('5 saat sonra');
    expect(formatSessionCountdown(at(31, 21), 60, now)).toBe('3 gün sonra');
    expect(formatSessionCountdown(at(28, 20), 60, now)).toBe('Şimdi sürüyor');
  });
});
