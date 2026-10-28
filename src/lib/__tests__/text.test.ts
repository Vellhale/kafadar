import { firstName, initials } from '../text';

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

describe('firstName', () => {
  it.each([
    ['Arda (demo)', 'demo.arda', 'Arda'],
    ['Abdullah Coşar', 'vipionix', 'Abdullah'],
    [null, 'vipionix', 'vipionix'],
    [null, null, 'Kafadar'],
  ])('%p / %p → %s', (displayName, username, expected) => {
    expect(firstName(displayName, username)).toBe(expected);
  });
});
