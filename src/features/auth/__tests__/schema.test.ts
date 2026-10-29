import { passwordResetSchema } from '../schema';

describe('şifre sıfırlama formu', () => {
  it('6 haneli kod ve en az 8 karakterli şifre kabul edilir; kodun boşlukları kırpılır', () => {
    expect(passwordResetSchema.parse({ code: ' 123456 ', password: 'yeni-sifre' })).toEqual({
      code: '123456',
      password: 'yeni-sifre',
    });
  });

  it.each([
    ['12345', 'yeni-sifre'],
    ['12a456', 'yeni-sifre'],
    ['1234567', 'yeni-sifre'],
    ['123456', 'kisa'],
  ])('kod "%s" ve şifre "%s" reddedilir', (code, password) => {
    expect(passwordResetSchema.safeParse({ code, password }).success).toBe(false);
  });
});
