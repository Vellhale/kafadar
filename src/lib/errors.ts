// Supabase (Auth, PostgREST, RPC) hatalarını kullanıcıya gösterilecek Türkçe metne çevirir.
// RPC'ler hata anahtarlarını `raise exception '<ANAHTAR>'` ile fırlatır (supabase/migrations).
const MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: 'Oturumun sona ermiş, lütfen yeniden giriş yap.',
  AGE_VERIFICATION_REQUIRED: 'Devam etmek için yaşını doğrulamalısın.',
  INVALID_ASSERTION: 'Yaş doğrulaması tamamlanamadı, tekrar dene.',
  UNSUPPORTED_VERIFICATION_METHOD: 'Bu doğrulama yöntemi henüz desteklenmiyor.',
  PROFILE_INCOMPLETE: 'Önce profilini tamamla.',
  MIN_RATINGS_REQUIRED: 'Eşleşebilmen için en az 10 başlık puanlamalısın.',
  IMPORT_BATCH_TOO_LARGE: 'Dosya parçası çok büyük, lütfen tekrar dene.',
  INVALID_IMPORT_PAYLOAD: 'Dosya içeriği okunamadı.',
  ONBOARDING_REQUIRED: 'Önce profilini tamamlamalısın.',
  CLUB_FULL: 'Bu kulüp dolu (6/6).',
  CLUB_LIMIT_REACHED: 'En fazla 3 kulübe üye olabilirsin; önce birinden ayrıl.',
  CLUB_NOT_FOUND: 'Kulüp bulunamadı ya da kapanmış.',
  CLUB_HAS_BLOCKED_MEMBER: 'Bu kulüpte engellediğin ya da seni engelleyen biri var.',
  MESSAGE_DELETED: 'Bu mesaj silinmiş.',
  // Supabase Auth hata kodları
  invalid_credentials: 'E-posta veya şifre hatalı.',
  user_already_exists: 'Bu e-postayla kayıtlı bir hesap zaten var.',
  email_exists: 'Bu e-postayla kayıtlı bir hesap zaten var.',
  email_not_confirmed: 'Giriş yapmadan önce e-posta adresini doğrulamalısın.',
  weak_password: 'Şifre çok zayıf; en az 8 karakter kullan.',
  validation_failed: 'Girdiğin bilgileri kontrol et.',
  over_email_send_rate_limit: 'Çok fazla deneme yapıldı, biraz sonra tekrar dene.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı, biraz sonra tekrar dene.',
};

export function toUserMessage(error: unknown, fallback = 'Bir şeyler ters gitti, tekrar dene.'): string {
  if (!error || typeof error !== 'object') return fallback;

  const { message, code } = error as { message?: unknown; code?: unknown };
  const text = typeof message === 'string' ? message : '';
  const errorCode = typeof code === 'string' ? code : '';

  const known = MESSAGES[text] ?? MESSAGES[errorCode];
  if (known) return known;

  // 23505: unique_violation
  if (errorCode === '23505' && text.includes('username')) {
    return 'Bu kullanıcı adı alınmış, başka bir tane dene.';
  }
  // 42501: RLS ya da yetki (ör. kulüpten ayrıldıktan sonra sohbete yazmak)
  if (errorCode === '42501') {
    return 'Bunu yapmaya yetkin yok.';
  }
  if (text.includes('Network request failed') || text.includes('Failed to fetch')) {
    return 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.';
  }
  return fallback;
}
