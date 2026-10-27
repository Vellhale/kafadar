# Kafadar — Mimari

Bu belge Faz 1 (geliştirme / doğrulama prototipi) için kurulan yapıyı ve proje büyürken uyulacak kuralları anlatır.

## Teknoloji yığını

| Katman | Seçim | Not |
|---|---|---|
| Mobil | Expo SDK 58 · React Native 0.88 · React 19.3 | Android hedefli, React Compiler açık |
| Navigasyon | Expo Router (dosya tabanlı, tipli rotalar) | Oturum/onboarding yönlendirmesi `Stack.Protected` ile |
| Sunucu durumu | TanStack Query v5 | Önbellek, optimistik puanlama |
| Doğrulama | Zod 4 | Formlar ve RPC yanıtları |
| Backend | Supabase: Auth, Postgres 17, RLS, Realtime, pgvector | İş kuralları veritabanında da uygulanır |
| Sesli oturum | LiveKit Cloud (geliştirici ortamı) | Sesli oturum görevinde eklenecek |

## Klasör yapısı

```
kafadar/
├── src/
│   ├── app/                      # YALNIZCA rotalar (Expo Router). İnce: ekranı çağırır, navigasyonu bağlar.
│   │   ├── _layout.tsx           # Sağlayıcılar + kök yönlendirici (auth / onboarding / app korumaları)
│   │   ├── (auth)/               # Oturum yok: welcome, sign-in
│   │   ├── onboarding/           # Oturum var, onboarding bitmedi: index (yönlendirici) + 6 adım
│   │   └── (app)/                # Onboarding tamam: ana uygulama (kulüp, sohbet, oturum rotaları buraya)
│   ├── features/                 # Özellik modülleri — iş mantığı burada yaşar
│   │   ├── auth/                 # Oturum bağlamı, giriş / kayıt
│   │   ├── age-verification/     # Sağlayıcı arayüzü + e-Devlet mock'u
│   │   ├── profile/              # Profil sorguları, form şeması
│   │   ├── taste/                # Zevk profili: CSV içe aktarma, manuel puanlama
│   │   ├── onboarding/           # Adım çözümleyici, ilerleme başlığı, tamamlama
│   │   └── clubs/                # Kulüpler (şimdilik bekleme ekranı)
│   ├── components/ui/            # Tasarım sistemi: AppText, Button, Screen, TextField, ProgressBar…
│   ├── lib/                      # Altyapı: supabase istemcisi, env doğrulama, query client, hata çevirisi
│   ├── theme/                    # Renk, boşluk, tipografi belirteçleri (tek koyu tema)
│   └── types/database.types.ts   # Şemadan üretilen tipler (`npm run db:types`)
├── supabase/
│   ├── config.toml
│   └── migrations/               # Şema + referans veri; her değişiklik yeni bir dosya
├── tests/db/                     # Şema testleri (PGlite + node:test) — `npm run db:test`
└── docs/ARCHITECTURE.md
```

Sonraki görevlerde eklenecek modüller aynı kalıba oturur: `features/matching`, `features/chat`, `features/voice`, `features/premium`, `features/moderation`.

### Bir özellik modülünün anatomisi

```
features/<özellik>/
├── api.ts         # Supabase çağrıları — saf async fonksiyonlar, React yok
├── queries.ts     # TanStack Query anahtarları ve hook'lar
├── schema.ts      # Zod şemaları (form doğrulama)
├── components/    # Yalnızca bu özelliğin bileşenleri
├── screens/       # Ekranlar — rota adlarını bilmez, `onDone` gibi geri çağrılar alır
└── __tests__/     # Saf mantığın birim testleri
```

### Kurallar

1. **Rotalar incedir.** `src/app` içindeki dosya ekranı çağırır ve navigasyonu bağlar. Örnek: `<AgeVerificationScreen onVerified={() => router.replace('/onboarding')} />`. Ekran rota bilmediği için ileride başka yerde (ör. Ayarlar) yeniden kullanılabilir.
2. **Bağımlılık yönü:** `app → features → components / lib / theme / types`. Özellikler birbirini dosya yoluyla içe aktarır (`@/features/profile/queries`); barrel (`index.ts`) eklenmez, döngüsel import riski olmaz.
3. **Veri erişimi tek yoldan:** ekran → `queries.ts` → `api.ts` → Supabase. Bileşenler `supabase` istemcisini doğrudan çağırmaz.
4. **Kurallar iki kez uygulanır:** istemcide kullanıcı deneyimi için (Zod, `MIN_RATINGS`), veritabanında güvenlik için (CHECK, RLS, RPC). Sabitler eşleşmeli: `MIN_RATINGS = 10` ↔ `complete_onboarding()`.
5. **Faz 2 sınırları işaretli:** mock'lar bir arayüzün arkasındadır ve tek bir değişim noktası vardır (bkz. aşağıda).

## Veri modeli

```
auth.users ─1:1─ profiles ─┬─< ratings >── titles
                           ├─1:1─ taste_vectors            (pgvector, 256 boyut)
                           ├─< club_members >── clubs ─┬─< club_sessions   (45–60 dk, LiveKit odası)
                           │                           └─< chat_messages   (Realtime)
                           ├─< user_blocks
                           └─< reports
```

| Tablo | Karşılığı | Notlar |
|---|---|---|
| `profiles` | Kullanıcılar | `auth.users` kaydında tetikleyiciyle açılır. Yaş için yalnızca `age_verified_at` + yöntem tutulur; doğum tarihi/TCKN saklanmaz. |
| `titles` | Film/dizi kataloğu | `search_keys`: başlık, orijinal ad ve alternatif adların normalize hali (CSV eşleştirmesi). `onboarding_rank`: manuel puanlama havuzu (48 başlık). |
| `ratings` | Beğeniler / film puanları | 0,5–5 yarım yıldız. `rating = null` → "izlendi" (Netflix). Kaynak: `manual` / `letterboxd` / `netflix`. |
| `taste_vectors` | Eşleştirme girdisi | Ortalamadan arındırılmış puan vektörü + HNSW kosinüs indeksi. İstemci erişemez. |
| `clubs` + `club_members` | Eşleşen gruplar | En fazla 6 aktif üye tetikleyiciyle garanti; alt sınır (4) eşleştirmede. Ayrılanlar `left_at` ile tutulur. |
| `club_sessions` | Planlı oturumlar | Süre 45–60 dk (CHECK), `livekit_room`. |
| `chat_messages` | Sohbet mesajları | Gönderen `auth.uid()` varsayılanıyla atanır (istemci yazamaz), soft delete, Realtime yayını, mesajın oturumu aynı kulübe ait olmalı (bileşik FK). |
| `user_blocks`, `reports` | Moderasyon kayıtları | Engellenen çiftler eşleştirmede aynı kulübe konmayacak. |

### Güvenlik modeli

- Tüm tablolarda RLS açık; `anon` rolü hiçbir tabloya erişemez.
- **Kolon yetkileri:** istemci `profiles` içinde yalnızca `username`, `display_name`, `bio`, `avatar_url` alanlarını güncelleyebilir. `age_verified_at` ve `onboarding_completed_at` yalnızca RPC'lerle değişir.
- **RPC'ler** (`SECURITY DEFINER`, `search_path = ''`): `submit_age_verification` (Faz 1 mock), `import_ratings`, `complete_onboarding`. Kural ihlalinde hata anahtarı fırlatırlar (`MIN_RATINGS_REQUIRED` vb.); istemci bunları `src/lib/errors.ts` ile Türkçeye çevirir.
- RLS yardımcı fonksiyonları API'ye kapalı `private` şemasındadır.
- Hesap silindiğinde puanlar, mesajlar ve kullanıcının açtığı raporlar silinir; kullanıcı hakkındaki raporlar anonim olarak kalır.

Bu davranışların tamamı `tests/db/schema.test.mjs` içinde uçtan uca test edilir (`npm run db:test`). `tests/db/harness.mjs`, Supabase'in rollerini, `auth.uid()` fonksiyonunu, varsayılan yetkilerini ve realtime yayınını PGlite (WASM içinde Postgres 17 + pgvector) üzerinde taklit eder; Docker veya yerel Supabase gerekmez. Testler senaryo biçimindedir: bloklar sırayla çalışır ve öncekilerin verisini kullanır. Taklit, Supabase'in kendisi değildir; önemli değişikliklerden sonra şemayı gerçek bir projede de denemek gerekir.

### Eşleştirme tasarım notu (sonraki görev)

1. **Aday bulma (pgvector):** Her kullanıcı için 256 "çapa" başlıkta, kullanıcının kendi ortalamasından sapmalarından oluşan vektör. Bu vektörler arasındaki kosinüs benzerliği, ortak başlıklardaki Pearson korelasyonuna yakınsar; HNSW indeksi en yakın K komşuyu hızla getirir.
2. **Kesin skor:** Adaylar için tüm ortak başlıklarda Pearson korelasyonu, az ortak başlığa ceza katsayısıyla (n / (n + λ)).
3. **Kısıtlı kümeleme:** 4–6 kişilik gruplar; birbirini engelleyenler aynı gruba girmez, grup içi ortalama benzerlik eşiği uygulanır.

Onboarding havuzundaki 48 başlık bu yüzden hem popüler hem "kutuplaştırıcı" seçildi: manuel puanlayan kullanıcılar arasında ortak başlık sayısını artırır ve zevkleri ayrıştırır.

## Onboarding akışı

```
welcome → sign-in ──(oturum + profil yüklendi)──▶ /onboarding  (yönlendirici)
    ├─ yaş doğrulanmamış   → age-verification   (e-Devlet mock)
    ├─ profil eksik        → profile
    ├─ ≥ 10 puan           → complete
    ├─ puansız kayıt var   → rate               (Netflix içe aktarımından sonra)
    └─ hiç kayıt yok       → taste-source ─┬─▶ import (Letterboxd / Netflix CSV) ─▶ /onboarding
                                           └─▶ rate (manuel, en az 10 puan) ─────▶ complete
complete ──complete_onboarding()──▶ (app)
```

- Sıradaki adım her zaman sunucudaki durumdan hesaplanır (`resolveOnboardingStep`). Uygulama kapanıp açılsa da, başka cihazdan girilse de kullanıcı kaldığı yerden devam eder.
- Kök yönlendirici (`src/app/_layout.tsx`) üç korumalı grup kullanır; `onboarding_completed_at` dolunca kullanıcı kendiliğinden ana ekrana geçer.
- CSV dosyası cihazda ayrıştırılır; sunucuya yalnızca başlık, yıl, puan ve izleme tarihi 500'lük parçalar halinde gider. Sunucu başlıkları katalogla eşleştirir (Türkçe karakter ve aksan duyarsız, yıl ±1), bulamadıklarını kataloğa ekler; puansız kayıt mevcut bir puanı ezmez.

## Faz 1 / Faz 2 sınırı

| Özellik | Faz 1'deki durum | Faz 2'de değişecek yer |
|---|---|---|
| Yaş doğrulama (e-Devlet) | `createMockEDevletProvider()` ~1,2 sn sonra `isOver18: true` döner. Ekran "Simülasyon · Faz 1" rozetiyle "18 yaşından büyüğüm" butonu gösterir. Sunucu yalnızca `edevlet_mock` yöntemini kabul eder. | `src/features/age-verification/provider.ts` (tek satır). `submit_age_verification` kaldırılıp e-Devlet yanıtını sunucuda doğrulayan bir Edge Function eklenir. |
| Ödeme (iyzico / uygulama içi) | Henüz eklenmedi; premium ekranları yalnızca UI olarak yapılacak. | Ödeme sağlayıcısı + yetki (entitlement) tablosu |
| Moderasyon | `user_blocks` ve `reports` tabloları hazır; "raporla / engelle" butonları sohbet göreviyle gelecek. | Metin sınıflandırma, inceleme paneli |

Reddedilme (18 yaş altı) ekranını denemek için `provider.ts` içinde `createMockEDevletProvider({ outcome: 'minor' })` kullanın.
