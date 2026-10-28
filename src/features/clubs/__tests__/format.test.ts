import { clubStatusLabel } from '../format';

describe('clubStatusLabel', () => {
  it.each([
    [1, '3 kişi daha'],
    [3, '1 kişi daha'],
    [4, 'Aktif'],
    [5, 'Aktif'],
    [6, 'Dolu'],
  ])('%i üye → %s', (members, label) => {
    expect(clubStatusLabel(members)).toBe(label);
  });
});
