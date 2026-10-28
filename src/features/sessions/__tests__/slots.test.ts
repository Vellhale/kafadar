import { buildDayOptions, buildTimeOptions } from '../slots';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute).getTime();
const today = new Date(2026, 9, 28).getTime();

describe('buildTimeOptions', () => {
  it('10:00–23:30 arası yarım saatte bir; en az 15 dakika sonrası seçilebilir', () => {
    const options = buildTimeOptions(today, at(28, 20, 50));
    expect(options).toHaveLength(28);
    expect(options[0].label).toBe('10:00');
    expect(options[options.length - 1].label).toBe('23:30');
    expect(options.filter((option) => !option.disabled).map((option) => option.label)).toEqual([
      '21:30',
      '22:00',
      '22:30',
      '23:00',
      '23:30',
    ]);
  });
});

describe('buildDayOptions', () => {
  it('bugünden başlayıp 7 gün sunar', () => {
    expect(buildDayOptions(at(28, 12)).map((day) => day.label)).toEqual([
      'Bugün',
      'Yarın',
      'Cum 30',
      'Cmt 31',
      'Paz 1',
      'Pzt 2',
      'Sal 3',
    ]);
  });

  it('bugün seçilebilir saat kalmadıysa yarından başlar', () => {
    const days = buildDayOptions(at(28, 23, 20));
    expect(days[0].label).toBe('Yarın');
    expect(days).toHaveLength(7);
  });
});
