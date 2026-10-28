import { resolveDevServiceUrl } from '../devHost';

describe('resolveDevServiceUrl', () => {
  it('localhost ve 127.0.0.1, telefonun Metro’ya ulaştığı makineyle değişir; port korunur', () => {
    expect(resolveDevServiceUrl('http://127.0.0.1:54321', '192.168.43.17:8081')).toBe('http://192.168.43.17:54321');
    expect(resolveDevServiceUrl('http://localhost:54321', '192.168.1.20:8081')).toBe('http://192.168.1.20:54321');
    expect(resolveDevServiceUrl('http://localhost', '192.168.1.20')).toBe('http://192.168.1.20');
  });

  it('bulut adresi ve localhost ile başlayan başka alan adları olduğu gibi kalır', () => {
    expect(resolveDevServiceUrl('https://abc.supabase.co', '192.168.43.17:8081')).toBe('https://abc.supabase.co');
    expect(resolveDevServiceUrl('http://localhost.example.com:54321', '192.168.43.17:8081')).toBe(
      'http://localhost.example.com:54321',
    );
  });

  it('Metro adresi yoksa (üretim sürümü) adres değişmez', () => {
    expect(resolveDevServiceUrl('http://127.0.0.1:54321', undefined)).toBe('http://127.0.0.1:54321');
    expect(resolveDevServiceUrl('http://127.0.0.1:54321', null)).toBe('http://127.0.0.1:54321');
  });
});
