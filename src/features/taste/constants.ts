/** Eşleşme için gereken asgari puan sayısı. `complete_onboarding()` RPC'si de aynı kuralı uygular. */
export const MIN_RATINGS = 10;

/** `import_ratings()` tek çağrıda en fazla 1000 kayıt kabul eder; istemci daha küçük parçalarla gönderir. */
export const IMPORT_CHUNK_SIZE = 500;

/** Puanlama ekranında, içe aktarılmış ama puanlanmamış en fazla kaç başlık gösterilir. */
export const IMPORTED_UNRATED_LIMIT = 40;

/** Seçilebilecek en büyük CSV dosyası (Letterboxd diary.csv bile genellikle 1 MB'ın altındadır). */
export const MAX_CSV_BYTES = 10 * 1024 * 1024;

/** Katalog araması bu kadar harften sonra başlar; `search_titles()` en fazla 50 sonuç döner. */
export const TITLE_SEARCH_MIN_LENGTH = 2;
export const TITLE_SEARCH_LIMIT = 20;

/** Puanlama ekranındaki katalog listesi bu kadar başlıkla sayfalanır. */
export const CATALOG_PAGE_SIZE = 40;

/** "Kafadar puanı" sıralaması en az bu kadar filmin puanı oluşunca seçeneklerde görünür. */
export const MIN_SCORED_TITLES = 20;

/** Kullanıcının puanları bu büyüklükte sayfalarla çekilir (PostgREST'in yanıt sınırı). */
export const RATINGS_PAGE_SIZE = 1000;
