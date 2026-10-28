import { compatibilityLabel, compatibilityPercent } from '../compatibility';

describe('compatibilityPercent', () => {
  it.each([
    [null, null],
    [0, 50],
    [0.3, 86],
    [0.5, 95],
    [-0.2, 23],
  ])('%p → %p', (score, percent) => {
    expect(compatibilityPercent(score)).toBe(percent);
  });

  it('etiketi Türkçe yüzde biçiminde verir', () => {
    expect(compatibilityLabel(0.3)).toBe('%86 uyum');
    expect(compatibilityLabel(null)).toBe('Yeni');
  });
});
