import type { Enums } from '@/types/database.types';

export type AgeVerificationMethod = Enums<'age_verification_method'>;

export type VerifiedAgeResult = {
  status: 'verified';
  isOver18: true;
  method: AgeVerificationMethod;
  /** Sunucuya iletilen doğrulama belirteci. Faz 2'de e-Devlet'in imzalı yanıtından gelir. */
  assertion: string;
};

export type AgeVerificationResult =
  | VerifiedAgeResult
  | { status: 'rejected'; isOver18: false; method: AgeVerificationMethod }
  | { status: 'cancelled' };

/**
 * Yaş doğrulama sağlayıcısı sözleşmesi. Ekranlar yalnızca bu arayüzü bilir.
 *
 * Faz 1: `createMockEDevletProvider` — ağ çağrısı yok, sonucu simüle eder.
 * Faz 2: Gerçek e-Devlet akışı — tarayıcıda e-Devlet girişi (expo-web-browser),
 *        uygulamaya dönüş, yanıtın bir Edge Function'da doğrulanması. Yalnızca
 *        "18 yaşından büyük mü" bilgisi alınır; doğum tarihi/TCKN saklanmaz.
 */
export interface AgeVerificationProvider {
  readonly method: AgeVerificationMethod;
  /** true ise ekran "simülasyon" uyarısını gösterir. */
  readonly isSimulated: boolean;
  verify(): Promise<AgeVerificationResult>;
}
