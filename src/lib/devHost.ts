const LOOPBACK = /^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/;

/**
 * Geliştirmede telefon, bilgisayardaki yerel sunucuya (Supabase) "localhost" ile ulaşamaz.
 * Adres localhost'u gösteriyorsa, uygulamanın bağlandığı Metro'nun makinesiyle değiştirilir.
 * `hostUri` telefonun Metro'ya ulaştığı adrestir (ör. "192.168.43.17:8081"); hotspot bilgisayarın
 * IP'sini değiştirdiğinde `.env`'i düzeltmek gerekmez. Başka adresler (bulut projesi) olduğu gibi kalır.
 */
export function resolveDevServiceUrl(url: string, hostUri: string | null | undefined): string {
  const host = hostUri?.replace(/:\d+$/, '');
  if (!host) return url;
  return url.replace(LOOPBACK, `$1${host}`);
}
