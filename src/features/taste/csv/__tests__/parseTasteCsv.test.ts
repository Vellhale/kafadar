import { splitNetflixTitle } from '../netflix';
import { normalizeRating, parseFlexibleDate } from '../normalize';
import { parseTasteCsv } from '../parseTasteCsv';
import { UnsupportedCsvError } from '../types';

describe('parseTasteCsv · Letterboxd', () => {
  it('ratings.csv: puanları ve yılları okur, virgül içeren adları bozmaz', () => {
    const csv = [
      'Date,Name,Year,Letterboxd URI,Rating',
      '2024-01-03,The Shawshank Redemption,1994,https://boxd.it/2aHi,5',
      '2024-02-10,"Crouching Tiger, Hidden Dragon",2000,https://boxd.it/1Xyz,3.5',
      '2024-03-01,Kış Uykusu,2014,https://boxd.it/6Abc,4.5',
    ].join('\n');

    const result = parseTasteCsv(csv);

    expect(result.source).toBe('letterboxd');
    expect(result.format).toBe('letterboxd-ratings');
    expect(result.ratedCount).toBe(3);
    expect(result.items[1]).toEqual({
      title: 'Crouching Tiger, Hidden Dragon',
      year: 2000,
      kind: 'movie',
      rating: 3.5,
      watchedOn: '2024-02-10',
    });
  });

  it('diary.csv: tekrar izlemelerde puanlı ve en güncel kaydı tutar', () => {
    const csv = [
      'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
      '2020-05-01,Inception,2010,https://boxd.it/a,3,,,2020-04-30',
      '2023-07-12,Inception,2010,https://boxd.it/b,4.5,Yes,,2023-07-11',
      '2024-01-01,Inception,2010,https://boxd.it/c,,Yes,,2023-12-31',
    ].join('\n');

    const result = parseTasteCsv(csv);

    expect(result.format).toBe('letterboxd-diary');
    expect(result.items).toEqual([
      { title: 'Inception', year: 2010, kind: 'movie', rating: 4.5, watchedOn: '2023-07-11' },
    ]);
  });

  it('watched.csv: puansız kayıtlar "izlendi" olur; BOM, boş satır ve adsız satır sorun çıkarmaz', () => {
    const csv = '﻿Date,Name,Year,Letterboxd URI\n2024-01-01,Parasite,2019,https://boxd.it/x\n\n2024-01-02,,2019,https://boxd.it/y\n';

    const result = parseTasteCsv(csv);

    expect(result.format).toBe('letterboxd-watched');
    expect(result.items).toEqual([{ title: 'Parasite', year: 2019, kind: 'movie', rating: null, watchedOn: '2024-01-01' }]);
    expect(result.skippedRows).toBe(1);
    expect(result.ratedCount).toBe(0);
  });
});

describe('parseTasteCsv · Netflix', () => {
  it('bölümleri dizi adına indirger, filmleri olduğu gibi bırakır, en son izleme tarihini tutar', () => {
    const csv = [
      'Title,Date',
      '"Breaking Bad: Season 1: Pilot","1/20/23"',
      '"Breaking Bad: Season 1: Cat\'s in the Bag...","1/21/23"',
      '"Dark: 1. Sezon: Sırlar","15.02.2023"',
      '"Mission: Impossible","3/1/23"',
      '"Inception","25/12/2022"',
    ].join('\n');

    const result = parseTasteCsv(csv);

    expect(result.source).toBe('netflix');
    expect(result.format).toBe('netflix-viewing-history');
    expect(result.items).toEqual([
      { title: 'Breaking Bad', year: null, kind: 'series', rating: null, watchedOn: '2023-01-21' },
      { title: 'Dark', year: null, kind: 'series', rating: null, watchedOn: '2023-02-15' },
      { title: 'Mission: Impossible', year: null, kind: 'movie', rating: null, watchedOn: '2023-03-01' },
      { title: 'Inception', year: null, kind: 'movie', rating: null, watchedOn: '2022-12-25' },
    ]);
  });

  it('tanınmayan dosyada UnsupportedCsvError fırlatır', () => {
    expect(() => parseTasteCsv('foo,bar\n1,2')).toThrow(UnsupportedCsvError);
  });
});

describe('splitNetflixTitle', () => {
  it.each([
    ["The Queen's Gambit: Limited Series: Openings", "The Queen's Gambit", 'series'],
    ['Money Heist: Part 1: Episode 1', 'Money Heist', 'series'],
    ['Our Planet: Season 1', 'Our Planet', 'series'],
    ['Kara Para Aşk: 1. Bölüm', 'Kara Para Aşk', 'series'],
    ['Dune: Part Two', 'Dune: Part Two', 'movie'],
    ['Harry Potter and the Deathly Hallows: Part 1', 'Harry Potter and the Deathly Hallows: Part 1', 'movie'],
  ])('%s → %s (%s)', (raw, title, kind) => {
    expect(splitNetflixTitle(raw)).toEqual({ title, kind });
  });
});

describe('normalize', () => {
  it('puanı yarım yıldıza yuvarlar, aralık dışını eler', () => {
    expect(normalizeRating('4.5')).toBe(4.5);
    expect(normalizeRating('4,25')).toBe(4.5);
    expect(normalizeRating('0')).toBeNull();
    expect(normalizeRating('7')).toBeNull();
    expect(normalizeRating('')).toBeNull();
  });

  it('farklı tarih biçimlerini ISO biçimine çevirir, geçersiz tarihleri eler', () => {
    expect(parseFlexibleDate('1/15/23')).toBe('2023-01-15');
    expect(parseFlexibleDate('15/01/2023')).toBe('2023-01-15');
    expect(parseFlexibleDate('15.01.2023')).toBe('2023-01-15');
    expect(parseFlexibleDate('2023-01-15')).toBe('2023-01-15');
    expect(parseFlexibleDate('31.02.2023')).toBeNull();
    expect(parseFlexibleDate('dün')).toBeNull();
  });
});
