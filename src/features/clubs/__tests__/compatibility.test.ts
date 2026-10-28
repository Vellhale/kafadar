import { initials } from '@/lib/text';

import { describeCompatibility } from '../compatibility';

describe('describeCompatibility', () => {
  it.each([
    [null, 'Yeni kulüp'],
    [0.5, 'Çok yüksek uyum'],
    [0.35, 'Çok yüksek uyum'],
    [0.25, 'Yüksek uyum'],
    [0.1, 'İyi uyum'],
    [0.02, 'Keşif kulübü'],
    [-0.1, 'Keşif kulübü'],
  ])('%p → %s', (score, label) => {
    expect(describeCompatibility(score)).toBe(label);
  });
});

describe('initials', () => {
  it.each([
    ['Kış Uykusu', 'KU'],
    ['Babam ve Oğlum', 'BO'],
    ['The Lord of the Rings', 'LR'],
    ['Arda (demo)', 'A'],
    ['G.O.R.A.', 'G'],
    ['ilgaz', 'İ'],
    ['7. Koğuştaki Mucize', '7K'],
  ])('%s → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
