import { formatTitleDetails, normalizeTitle, titleStartsWith } from '../format';

describe('başlık ayrıntıları', () => {
  it('dizi ise tür, yıl ve farklıysa orijinal ad', () => {
    expect(formatTitleDetails({ kind: 'movie', title: 'Kış Uykusu', original_title: 'Winter Sleep', release_year: 2014 })).toBe(
      '2014 · Winter Sleep',
    );
    expect(formatTitleDetails({ kind: 'series', title: 'Leyla ile Mecnun', original_title: null, release_year: 2011 })).toBe(
      'Dizi · 2011',
    );
    expect(formatTitleDetails({ kind: 'movie', title: 'Tenet', original_title: 'Tenet', release_year: null })).toBe('');
  });
});

describe('titleStartsWith', () => {
  it('noktalama ve boşluk önemsizdir', () => {
    expect(titleStartsWith('G.O.R.A.', 'Gora')).toBe(true);
    expect(titleStartsWith('X-Men: Apocalypse', 'xmen')).toBe(true);
    expect(titleStartsWith('Agora', 'Gora')).toBe(false);
    expect(titleStartsWith('', 'Gora')).toBe(false);
  });
});

describe('normalizeTitle (sunucudaki private.normalize_title ile aynı)', () => {
  it.each([
    ['Kış Uykusu', 'kis uykusu'],
    ['G.O.R.A.', 'g o r a'],
    ['İnsanlar ÇĞÖŞÜ', 'insanlar cgosu'],
    ['  Amélie  ', 'amelie'],
    ['  !? ', ''],
  ])('%s → "%s"', (value, expected) => {
    expect(normalizeTitle(value)).toBe(expected);
  });
});
