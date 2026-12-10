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
  CLUB_LIMIT_REACHED: 'Kulüp sınırına ulaştın; yeni bir kulüp için birinden ayrıl ya da sınırını artır.',
  AD_REWARD_ALREADY_CLAIMED: 'Reklam ödülünü zaten aldın.',
  CLUB_NOT_FOUND: 'Kulüp bulunamadı ya da kapanmış.',
  CLUB_HAS_BLOCKED_MEMBER: 'Bu kulüpte engellediğin ya da seni engelleyen biri var.',
  MESSAGE_DELETED: 'Bu mesaj silinmiş.',
  NOT_CLUB_MEMBER: 'Bunun için kulübün üyesi olmalısın.',
  CLUB_NOT_ACTIVE: 'Oturum planlamak için kulübün en az 4 üyesi olmalı.',
  SESSION_TOO_SOON: 'Oturum en erken 15 dakika sonrasına planlanabilir.',
  SESSION_TOO_FAR: 'Oturum en fazla 30 gün sonrasına planlanabilir.',
  SESSION_ALREADY_SCHEDULED: 'Kulübün zaten planlanmış bir oturumu var.',
  SESSION_NOT_FOUND: 'Oturum bulunamadı ya da iptal edilmiş.',
  NOT_SESSION_OWNER: 'Oturumu yalnızca planlayan kişi iptal edebilir.',
  SESSION_ALREADY_STARTED: 'Başlamış bir oturum iptal edilemez.',
  SESSION_NOT_OPEN: 'Odaya oturum başlamadan 10 dakika önce girilebilir.',
  SESSION_ENDED: 'Bu oturum sona erdi.',
  VOICE_NOT_CONFIGURED: 'Sesli oda henüz ayarlanmadı (LiveKit anahtarları eksik).',
  TITLE_NOT_FOUND: 'Film katalogda bulunamadı.',
  INVALID_TITLE: 'Film adını kontrol et.',
  INVALID_TITLE_YEAR: 'Yapım yılı geçersiz.',
  INVALID_PASSWORD: 'Şifre hatalı.',
  INVALID_PUSH_TOKEN: 'Bu telefon bildirimlere kaydedilemedi.',
  INVALID_FEEDBACK: 'Geri bildirim 3 ile 1000 karakter arasında olmalı.',
  FEEDBACK_RATE_LIMITED: 'Kısa sürede çok fazla geri bildirim gönderdin; biraz sonra tekrar dene.',
  INVALID_AVATAR: 'Fotoğraf yüklenemedi, tekrar dene.',
  JOIN_REQUIRES_APPROVAL: 'Bu kulübe katılmak için istek göndermelisin.',
  INVALID_JOIN_NOTE: 'Not en fazla 200 karakter olabilir.',
  JOIN_REQUEST_DECLINED: 'Bu kulübe bir hafta sonra yeniden istek gönderebilirsin.',
  TOO_MANY_JOIN_REQUESTS: 'Aynı anda en fazla 10 bekleyen isteğin olabilir.',
  JOIN_REQUEST_NOT_FOUND: 'Bu istek artık beklemiyor; başka biri yanıtlamış ya da geri çekilmiş olabilir.',
  NOT_CLUB_MODERATOR: 'İstekleri yalnızca kulübün yöneticisi ve moderatörleri yanıtlayabilir.',
  JOIN_REQUEST_CANNOT_BE_ACCEPTED: 'Bu istek kabul edilemiyor.',
  REQUESTER_CLUB_LIMIT: 'Bu kişinin kulüp sınırı dolu; şu an başka bir kulübe katılamıyor.',
  NOT_CLUB_OWNER: 'Bunu yalnızca kulübün yöneticisi yapabilir.',
  INVALID_MODERATOR: 'Moderatör yalnızca kulüpteki bir üye olabilir.',
  INVALID_JOIN_POLICY: 'Katılım biçimi geçersiz.',
  QUESTION_NOT_DUE: 'Bu soru şu an yanıtlanamıyor.',
  ALREADY_ANSWERED: 'Bu soruyu daha önce yanıtladın.',
  INVALID_ANSWER: 'Yanıt kaydedilemedi, tekrar dene.',
  // Supabase Auth hata kodları
  invalid_credentials: 'E-posta veya şifre hatalı.',
  user_already_exists: 'Bu e-postayla kayıtlı bir hesap zaten var.',
  email_exists: 'Bu e-postayla kayıtlı bir hesap zaten var.',
  email_not_confirmed: 'Giriş yapmadan önce e-posta adresini doğrulamalısın.',
  weak_password: 'Şifre çok zayıf; en az 8 karakter kullan.',
  otp_expired: 'Kod hatalı ya da süresi dolmuş; yeni kod isteyebilirsin.',
  // Bulut projesi Supabase'in yerleşik e-postasını kullanırken (kendi SMTP'si yokken) e-postalar yalnızca ekibe gider
  email_address_not_authorized:
    'Test sürümünde şifre sıfırlama e-postası henüz gönderilemiyor. Şifreni unuttuysan uygulamayı sana veren kişiye yaz.',
  same_password: 'Yeni şifren eskisiyle aynı olamaz.',
  validation_failed: 'Girdiğin bilgileri kontrol et.',
  over_email_send_rate_limit: 'Çok fazla deneme yapıldı, biraz sonra tekrar dene.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı, biraz sonra tekrar dene.',
};

/** Hata, RPC'nin fırlattığı bu anahtar mı (ör. 'CLUB_LIMIT_REACHED') */
export function isErrorKey(error: unknown, key: string): boolean {
  return typeof error === 'object' && error !== null && (error as { message?: unknown }).message === key;
}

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
