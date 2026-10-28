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
│   │   └── clubs/                # Eşleşilen kulüp, uyum düzeyi ve üyeler
│   ├── components/ui/            # Tasarım sistemi: AppText, Button, Screen, TextField, ProgressBar…
│   ├── lib/                      # Altyapı: supabase istemcisi, env doğrulama, query client, hata çevirisi
│   ├── theme/                    # Renk, boşluk, tipografi belirteçleri (tek koyu tema)
│   └── types/database.types.ts   # Şemadan üretilen tipler (`npm run db:types`)
├── supabase/
│   ├── config.toml
│   ├── migrations/               # Şema + referans veri; her değişiklik yeni bir dosya
│   └── seed.sql                  # Yalnızca yerel: eşleştirmeyi denemek için 15 demo kullanıcı
├── tests/db/                     # Şema ve eşleştirme testleri (PGlite + node:test) — `npm run db:test`
└── docs/ARCHITECTURE.md
```

Sonraki görevlerde eklenecek modüller aynı kalıba oturur: `features/chat`, `features/voice`, `features/premium`, `features/moderation`. Eşleştirme istemcide değil veritabanında çalışır (aşağıda).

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
auth.users ─1:1─ profiles ─┬─< ratings >── titles ──< taste_anchors   (vektör boyutları)
                           ├─1:1─ taste_vectors            (pgvector, 256 boyut)
                           ├─< club_members >── clubs ─┬─< club_sessions   (45–60 dk, LiveKit odası)
                           │                           ├─< chat_messages   (Realtime)
                           │                           └── matching_runs   (kulübü kuran tur)
                           ├─< user_blocks
                           └─< reports
```

| Tablo | Karşılığı | Notlar |
|---|---|---|
| `profiles` | Kullanıcılar | `auth.users` kaydında tetikleyiciyle açılır. Yaş için yalnızca `age_verified_at` + yöntem tutulur; doğum tarihi/TCKN saklanmaz. |
| `titles` | Film/dizi kataloğu | `search_keys`: başlık, orijinal ad ve alternatif adların normalize hali (CSV eşleştirmesi). `onboarding_rank`: manuel puanlama havuzu (48 başlık). |
| `ratings` | Beğeniler / film puanları | 0,5–5 yarım yıldız. `rating = null` → "izlendi" (Netflix). Kaynak: `manual` / `letterboxd` / `netflix`. |
| `taste_vectors` | Eşleştirme girdisi | Taban çizgisinden sapma vektörü + HNSW kosinüs indeksi. İstemci erişemez. |
| `taste_anchors` | Vektör boyutları | Boyut → başlık. İlk 48'i onboarding havuzu; boşlar popüler başlıklarla dolar, mevcutlar yeniden sıralanmaz. |
| `matching_runs` | Eşleştirme kaydı | Her turun aday sayısı, kurulan kulüp, eşleşen kişi ve parametreleri. Kulüpler `matching_run_id` ile bağlanır. |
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

## Eşleştirme servisi

Tamamı veritabanında çalışır: `public.run_matching()` (`supabase/migrations/20261028100000_matching.sql`). Böylece pg_cron ile zamanlanabilir, ayrı bir sunucu gerekmez ve aynı mantık `npm run db:test` ile test edilir.

1. **Havuz:** onboarding'i tamamlamış, aktif bir kulübü olmayan kullanıcılar.
2. **Zevk vektörü (pgvector):** 256 boyut; her boyut bir çapa başlık (`taste_anchors`). Değer = puan − kullanıcının taban çizgisi; puanlanmayan boyut 0.
   - **Taban çizgisi:** ortalama puan, 3 puanlık 5 sanal oyla sönümlenmiş. Düz ortalama, her filme aynı puanı veren kullanıcıda (ör. on filme 5 yıldız) bütün sapmaları sıfırlar ve kişi hiç eşleşemezdi. Sönümlemeyle bu kişi "bu filmleri sevenlerle" eşleşir.
3. **Kesin uyum skoru:** ortak puanlanan başlıklarda sapmaların kosinüs benzerliği (Pearson korelasyonunun kullanıcı taban çizgisiyle merkezlenmiş türevi) × n / (n + 10). 3'ten az ortak başlıkta skor tanımsızdır, nötr (0) sayılır.
4. **Kısıtlı kümeleme:**
   - *Komşuluk gücü:* her kullanıcının vektörce en yakın 20 kişisiyle kesin skorlarından en iyi 3'ünün ortalaması.
   - *Çekirdek (4 kişi):* komşuluğu en güçlü kişiden başlanır; gruba ortalama uyumu en yüksek aday eklenir. Aday, buradaki uyumu kendi komşuluk gücünün %60'ından azsa alınmaz — başka bir grupta çok daha iyi uyacak kişi "kapılmaz".
   - *Ekleme (5–6 kişi):* artan kişiler, ortalama vektörü kendilerine en yakın 3 gruptan en iyi uydukları gruba eklenir (uyum ≥ 0,15).
   - Her aşamada birbirini engelleyenler aynı gruba girmez, uyumu negatif aday alınmaz; yerleşemeyen bir sonraki turu bekler. Bu sayede ör. 8 benzer kişi "6 + 2 bekleyen" yerine 4 + 4 kulübe ayrılır.
5. **Kulüp:** adı, üyelerin en az 3'ünün ortak olarak en yüksek puanladığı filmden gelir ("Kara Şövalye Kulübü"). Her tur `matching_runs` tablosuna, parametreleriyle birlikte kaydedilir.

İstemci (`features/clubs`) kullanıcı kulüpsüzken dakikada bir yeniden bakar; kulüp kurulunca ana ekranda adı, uyum düzeyi ("Çok yüksek uyum" vb.) ve üyeler görünür.

Onboarding havuzundaki 48 başlık bu yüzden hem popüler hem "kutuplaştırıcı" seçildi: manuel puanlayan kullanıcılar arasında ortak başlık sayısını artırır ve zevkleri ayrıştırır.

### Çalıştırma

- **Yerel:** `npm run db:match:local` (sonucu JSON olarak yazar: aday, kurulan kulüp, bekleyen sayısı).
- **Bulut, periyodik:** Dashboard → Database → Extensions'tan `pg_cron`'u açıp SQL Editor'da bir kez:
  ```sql
  select cron.schedule('kafadar-matching', '*/15 * * * *', 'select public.run_matching()');
  ```
  Aynı anda iki tur çalışmaz (advisory lock); çakışan çağrı `{"skipped": true}` döner.
- **Demo:** `npm run db:seed:local` üç zevk profilinden (gişe & bilimkurgu, sanat sineması, yerli komedi & dram) 5'er demo kullanıcı yükler. Kendi hesabınla onboarding'i tamamlayıp eşleştirmeyi çalıştırınca puanlarına en yakın profilin kulübüne yerleşirsin. Demo hesapları silmek için: `delete from auth.users where email like 'demo.%@kafadar.test';`

**Ölçek notu:** kesin skorlar yalnızca vektörce yakın kişiler arasında hesaplanır ve tur içinde önbelleğe alınır; doğrulama prototipi ölçeğinde (binlerce kullanıcı) tek bir SQL çağrısı yeterlidir. Çok daha büyük havuzda aynı adımlar bir Edge Function'a ya da toplu işe taşınabilir.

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
