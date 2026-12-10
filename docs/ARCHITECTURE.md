# Kafadar — Mimari

Bu belge Faz 1 (geliştirme / doğrulama prototipi) için kurulan yapıyı ve proje büyürken uyulacak kuralları anlatır.

## Teknoloji yığını

| Katman | Seçim | Not |
|---|---|---|
| Mobil | Expo SDK 58 · React Native 0.88 · React 19.3 | Android hedefli, React Compiler açık |
| Navigasyon | Expo Router (dosya tabanlı, tipli rotalar) | Oturum/onboarding yönlendirmesi `Stack.Protected` ile |
| Sunucu durumu | TanStack Query v5 | Önbellek, optimistik puanlama |
| Doğrulama | Zod 4 | Formlar ve RPC yanıtları |
| Backend | Supabase: Auth, Postgres 17, RLS, Realtime, Storage, pgvector | İş kuralları veritabanında da uygulanır |
| Sesli oturum | LiveKit (açık kaynak) | Önce LiveKit Cloud'un ücretsiz planı, büyüyünce kendi sunucumuz; erişim kodu veritabanında imzalanır, istemci SDK'sı development build ister |
| Derleme | EAS Build | `development`: Metro'ya bağlanan geliştirme sürümü; `preview`: bulut projesine bağlı "Kafadar Test" APK'sı (bkz. [Ortamlar ve dağıtım](#ortamlar-ve-dağıtım)) |
| Uzaktan güncelleme | EAS Update | Test sürümü `preview` kanalını izler; JavaScript değişiklikleri yeni APK olmadan gider |
| Bildirim | expo-notifications · Expo push servisi (FCM V1) | Sunucu `pg_cron` + `pg_net` ile gönderir (bkz. [Oturum bildirimleri](#oturum-bildirimleri)) |
| Profil fotoğrafı | Supabase Storage · expo-image-picker · expo-image-manipulator · expo-image | Telefonda kareye kırpılıp 512 px JPEG'e küçültülür (bkz. [Profil fotoğrafı](#profil-fotoğrafı)) |

## Tema ve görünüm

- **İki palet:** `src/theme/colors.ts` içinde `darkColors` ve `lightColors`. Arayüz nötrdür, renk içerikten gelir (kulüp kapakları, avatarlar); kartları kenarlık ve gölge değil ton farkı ayırır.
- **Renkler temaya bağlıdır:** bileşenler rengi `useColors()` ile, stilleri dosya sonundaki `const useStyles = makeStyles((colors) => ({ ... }))` ile alır. Modül düzeyinde `colors` yoktur; renge bağlı olmayan stil sayfaları `StyleSheet.create` ile kalabilir.
- **Vurgu iki tondur:** `accent` dolgu içindir (ana buton, seçili hap; üstündeki yazı `onAccent`), `accentText` zemin üstündeki yazı ve simge içindir. Açık temada parlak kehribar beyazda okunmadığı için `accentText` koyudur.
- **Makara:** uygulamanın ikonu konuşma balonu biçiminde bir film makarasıdır (altı delik, kulübün altı üyesi). Aynı makara yükleniyor göstergesidir (`components/ui/Reel.tsx`, `ActivityIndicator` kullanılmaz), açılışta yerel açılış ekranının yerini alıp döner (`LaunchOverlay`) ve aşağı çekip yenilemede sistemin halkası yerine görünür (`RefreshableScrollView`: çekme hareketi `react-native-gesture-handler` ile izlenir, makara parmakla iner; `RefreshControl` kullanılmaz). İkon, bildirim simgesi ve açılış görseli `assets/images` altındadır; bunlar yalnızca yeni APK ile değişir.
- **Tercih:** Profil → Görünüm (Sistem / Açık / Koyu), `AppThemeProvider` cihazda saklar ve anında uygular. "Sistem" telefonun görünümünü izler; `app.json`'da `userInterfaceStyle: automatic` bunu yerel tarafta açar, bu yüzden 1.2.0 ve önceki APK'larda "Sistem" koyu kalır.
- **İçerik renkleri pasteldir ve kendi yazı tonunu taşır:** `pastels` (`src/theme/index.ts`) kulüp kapaklarının, avatarların ve afişsiz film kartlarının zeminidir; her rengin aynı aileden koyu bir `ink` tonu vardır. Kapağın üstündeki yazı beyaz değil bu tondur: `ClubCover` tonu `InkContext` ile verir, içindeki `AppText tone="ink"` ve `Chip tone="onMedia"` onu kullanır. Karartma katmanı gerekmez.
- **Sekme çubuğu yüzer:** sekme ekranları altta `useTabBarInset()` kadar boşluk bırakır (çubuğun yüksekliği + telefonun gezinme çubuğu payı).
- **İki temada da aynı olanlar** `src/theme/index.ts`'te: boşluk, yarıçap, yazı ölçeği, yay ayarları, pastel palet.

## Klasör yapısı

```
kafadar/
├── src/
│   ├── app/                      # YALNIZCA rotalar (Expo Router). İnce: ekranı çağırır, navigasyonu bağlar.
│   │   ├── _layout.tsx           # Sağlayıcılar + kök yönlendirici (auth / onboarding / app korumaları)
│   │   ├── (auth)/               # Oturum yok: welcome, sign-in
│   │   ├── onboarding/           # Oturum var, onboarding bitmedi: index (yönlendirici) + 6 adım
│   │   └── (app)/                # Onboarding tamam: (tabs)/ Keşfet · Kulüplerim · Profil + kulüp, sohbet, kişi, profil düzenleme, premium
│   ├── features/                 # Özellik modülleri — iş mantığı burada yaşar
│   │   ├── auth/                 # Oturum bağlamı, giriş / kayıt, şifre sıfırlama, hesap silme
│   │   ├── age-verification/     # Sağlayıcı arayüzü + e-Devlet mock'u
│   │   ├── profile/              # Profil sorguları, form şeması, profil sekmesi, profil fotoğrafı
│   │   ├── taste/                # Zevk profili: CSV içe aktarma, manuel puanlama, uyum yüzdesi
│   │   ├── onboarding/           # Adım çözümleyici, ilerleme başlığı, tamamlama
│   │   ├── discover/             # Keşfet akışı: sana benzeyen kafadarlar + önerilen kulüpler
│   │   ├── clubs/                # Açık kulüpler: kur, katıl, ayrıl; kulüp sayfası, Kulüplerim
│   │   ├── chat/                 # Kulüp sohbeti: Realtime, iyimser gönderim, sayfalama, silme
│   │   ├── sessions/             # Oturum planlama, oturumun filmi ve LiveKit sesli oda
│   │   ├── notifications/        # Oturum bildirimleri: izin, push kodu kaydı, bildirime dokununca yönlendirme
│   │   ├── app-update/           # Uzaktan güncelleme: "yeni sürüm hazır" sorusu, sürüm etiketi
│   │   ├── feedback/             # Uygulama içi geri bildirim formu (Profil → Geri bildirim gönder)
│   │   ├── premium/              # Plus / VIP, kulüp yükseltmesi, özel kulüpler, reklam ödülü (Faz 1: ödeme simülasyonu)
│   │   ├── moderation/           # Raporla / engelle (Faz 1: yalnızca kayıt)
│   │   └── people/               # Benzer kişiler ve herkese açık kişi sayfası
│   ├── components/ui/            # Tasarım sistemi: ActionSheet, AppText, Avatar, Button, Chip, Screen, TextField…
│   ├── lib/                      # Altyapı: supabase istemcisi, env doğrulama, query client, hata çevirisi, fotoğraf adresleri
│   ├── theme/                    # Renk, boşluk, tipografi belirteçleri (tek koyu tema)
│   └── types/database.types.ts   # Şemadan üretilen tipler (`npm run db:types`)
├── supabase/
│   ├── config.toml
│   ├── migrations/               # Şema + referans veri; her değişiklik yeni bir dosya
│   └── seed.sql                  # Demo: 15 kullanıcı ve 5 kulüp (yerelde db:seed:local, bulutta --include-seed)
├── tests/db/                     # Şema, uyum, kulüp kuralı, oturumun filmi, bildirim, ölçüm, profil fotoğrafı, reklam ödülü ve hesap silme testleri (PGlite + node:test) — `npm run db:test`
├── scripts/configure-voice.mjs   # LiveKit anahtarlarını yerel ya da bulut Vault'una yazar
├── scripts/publish-update.mjs    # Test sürümüne denetlenmiş uzaktan güncelleme gönderir
├── scripts/metrics.mjs           # Doğrulama hunisi ve haftalık hareket raporu (`npm run metrics`)
├── tools/dashboard/              # Masaüstü ölçüm paneli (`npm run dashboard`): yerel sunucu + tek sayfa
├── app.config.js                 # Test sürümü varyantı (APP_VARIANT=preview): ayrı ad ve paket adı
├── eas.json                      # EAS profilleri: development, preview (bulut), production
└── docs/ARCHITECTURE.md
```

Yeni modüller de aynı kalıba oturur. Uyum hesabı, kulüp kuralları ve sohbet izinleri istemcide değil veritabanında çalışır (aşağıda).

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
                           ├─< club_members >── clubs ─┬─< club_sessions   (45–60 dk, LiveKit odası; girişler: session_attendance)
                           │                           └─< chat_messages   (Realtime)
                           ├─< user_blocks
                           ├─< reports
                           ├─< push_tokens                 (Expo push kodları, cihaz başına)
                           ├─< feedback                    (uygulama içi geri bildirim)
                           └─1:1─ ad_rewards               (reklam ödülü: +1 kulüp hakkı)
```

| Tablo | Karşılığı | Notlar |
|---|---|---|
| `profiles` | Kullanıcılar | `auth.users` kaydında tetikleyiciyle açılır. Yaş için yalnızca `age_verified_at` + yöntem tutulur; doğum tarihi/TCKN saklanmaz. `avatar_path`: Storage'daki profil fotoğrafının yolu (`<kullanıcı>/<ad>.jpg`), yalnızca `set_avatar` yazar (bkz. [Profil fotoğrafı](#profil-fotoğrafı)). |
| `titles` | Film/dizi kataloğu | `search_keys`: başlık, orijinal ad ve alternatif adların normalize hali (CSV eşleştirmesi). `onboarding_rank`: manuel puanlama havuzu (48 başlık). `wikidata_id`: katalog aktarımıyla gelen ya da eşleşen filmlerin Wikidata kimliği (bkz. [Film kataloğu](#film-kataloğu)). |
| `ratings` | Beğeniler / film puanları | 0,5–5 yarım yıldız. `rating = null` → "izlendi" (Netflix). Kaynak: `manual` / `letterboxd` / `netflix`. |
| `taste_vectors` | Uyum girdisi | Taban çizgisinden sapma vektörü + HNSW kosinüs indeksi. Puan eklenince, değişince ya da silinince tetikleyiciyle yenilenir. İstemci erişemez. |
| `taste_anchors` | Vektör boyutları | Boyut → başlık. İlk 48'i onboarding havuzu; boşlar popüler başlıklarla dolar, mevcutlar yeniden sıralanmaz. |
| `clubs` + `club_members` | Kulüpler (4–6 kişi) | Herkes kurabilir (`created_by` kurucudur) ve katılabilir. Durum üye sayısından türetilir, en fazla 6 aktif üye tetikleyiciyle garanti (bkz. [Kulüp kuralları](#kulüp-kuralları)). Ayrılanlar `left_at` ile tutulur, yeniden katılabilir. |
| `club_sessions` | Planlı oturumlar | Süre 45–60 dk (CHECK), `livekit_room`, isteğe bağlı film (`title_id`, bkz. [Oturum planlama](#oturum-planlama)). `announced_at` / `reminded_at`: hangi bildirimin gittiği. |
| `chat_messages` | Sohbet mesajları | Gönderen `auth.uid()` varsayılanıyla atanır (istemci yazamaz), kimliği istemci üretebilir (iyimser gönderim), Realtime yayını, mesajın oturumu aynı kulübe ait olmalı (bileşik FK). Silinen mesajın metni sunucuda boşaltılır; engellediğin kişinin mesajları sana gelmez (bkz. [Kulüp sohbeti](#kulüp-sohbeti)). |
| `user_blocks`, `reports` | Moderasyon kayıtları | Engel tek yönlü gizler: engelleyen, engellenenin mesajlarını görmez. Engelli çiftler aynı kulübe katılamaz; öneri ve benzer kişi listeleri engellenenleri göstermez. Raporlar Faz 1'de yalnızca kayda geçer. |
| `session_attendance` | Sesli odaya girişler | Ölçüm için: `join_session` erişim kodu verdiğinde yazar, aynı oturuma yeniden girişler tek satırda sayılır (`join_count`). İstemci erişemez (bkz. [Doğrulama ölçümü](#doğrulama-ölçümü)). |
| `membership_events`, `research_ids` | Üyelik olay günlüğü | Ölçüm için: katılma, ayrılma, yeniden katılma ve hesap silme ayrı satırlarda, olaydan sonraki üye sayısıyla. Kişi yerine rastgele araştırma kimliği yazılır; eşleme hesap silinince silinir, olaylar kalır. Yalnızca tetikleyiciler yazar, istemci erişemez (bkz. [Doğrulama ölçümü](#doğrulama-ölçümü)). |
| `compat_snapshots`, `compat_snapshot_members`, `compat_snapshot_pairs` | Uyum anlık görüntüleri | Ölçüm için: her üyelik olayında ve oturum başlangıcında kulübün o anki üyelerinin kulübe uyum skoru, ikili skorlar ve ortak başlık sayıları. Araştırma kimliğiyle yazılır, istemci erişemez (bkz. [Doğrulama ölçümü](#doğrulama-ölçümü)). |
| `club_join_requests` | Katılma istekleri | Onaylı kulüplere katılmak isteyenin isteği ve isteğe bağlı notu (≤ 200). Kişi başına kulüp başına tek bekleyen istek; reddedilen kişi bir hafta yeniden isteyemez. İstemci tabloya erişemez; `request_to_join`, `cancel_join_request`, `get_join_requests`, `respond_join_request` üzerinden. |
| `room_stays` | Sesli odada kalışlar | Ölçüm için: LiveKit webhook'larından bağlantı başına bir satır (giriş ve çıkış anı). Araştırma kimliğiyle yazılır; yalnızca `record_room_event` yazar, istemci erişemez (bkz. [Doğrulama ölçümü](#doğrulama-ölçümü)). |
| `acquaintance_answers`, `acquaintance_known`, `perceived_similarity`, `question_reminders` | Uygulama içi araştırma soruları | Ölçüm için: önceden tanışıklık ve algılanan zevk benzerliği yanıtları. Yanıtlar araştırma kimliğiyle yazılır ve hesap silinince kalır; hatırlatma kaydı hesapla silinir. İstemci erişemez, yalnızca `get_club_questions`, `answer_acquaintance` ve `answer_similarity` üzerinden (bkz. [Doğrulama ölçümü](#doğrulama-ölçümü)). |
| `feedback` | Geri bildirimler | Hata / öneri / diğer; metin 3–1000 karakter (`FEEDBACK_MAX_LENGTH` ↔ CHECK), uygulama sürümü ve platformla. Kişi başı 10 dakikada en fazla 5. İstemci okuyamaz, `send_feedback` ile yazar; ölçüm panelinde kimliksiz görünür. |
| `push_tokens` | Cihazların push kodları | Birincil anahtar koddur: aynı cihazda başka hesaba geçilince kod taşınır. İstemci tabloya erişmez; `register_push_token` / `unregister_push_token` ile yazar (bkz. [Oturum bildirimleri](#oturum-bildirimleri)). |
| `ad_rewards` | Reklam ödülü | Kişi başı tek satır (birincil anahtar `user_id`): ödüllü reklamla kazanılan +1 kulüp hakkı. Faz 1'de kaynak `ad_mock`. İstemci yalnızca kendi satırını okur; yazma `claim_ad_reward` ile (bkz. [Premium ve reklam ödülü](#premium-ve-reklam-ödülü)). |

### Güvenlik modeli

- Tüm tablolarda RLS açık; `anon` rolü hiçbir tabloya erişemez.
- **Kolon yetkileri:** istemci `profiles` içinde yalnızca `username`, `display_name`, `bio` alanlarını güncelleyebilir. `age_verified_at`, `onboarding_completed_at` ve `avatar_path` yalnızca RPC'lerle değişir.
- **RPC'ler** (`SECURITY DEFINER`, `search_path = ''`): `submit_age_verification` (Faz 1 mock), `import_ratings`, `complete_onboarding`; kulüpler için `create_club`, `join_club`, `leave_club`, `get_club_recommendations`, `get_my_clubs`, `get_club`; kişiler için `get_similar_people`, `person_compatibility`; oturumlar için `schedule_session`, `cancel_session`, `join_session`, `get_session_watchers`; katalog için `search_titles`, `add_title`; reklam ödülü için `claim_ad_reward` (Faz 1 mock); hesap için `delete_my_account`; bildirimler için `register_push_token`, `unregister_push_token` (gönderen `send_session_notifications`'ı yalnızca `pg_cron` çalıştırır); geri bildirim için `send_feedback`; profil fotoğrafı için `set_avatar`. Kural ihlalinde hata anahtarı fırlatırlar (`MIN_RATINGS_REQUIRED`, `CLUB_FULL` vb.); istemci bunları `src/lib/errors.ts` ile Türkçeye çevirir.
- **Görünürlük:** Keşfet akışı için onboarding'i bitmiş profiller, arşivlenmemiş kulüpler ve aktif üyelikler oturum açmış herkese görünür. Puanlar ve zevk vektörleri yalnızca sahibine açıktır; kullanıcı başkalarının puanını değil, yalnızca kendisiyle olan uyumu RPC'lerden alır. Kulüp sohbetini yalnızca aktif üyeler okur ve yazar. Oturumun filmini kimin izlediği (puanı değil) kulüp üyelerine görünür.
- RLS yardımcı fonksiyonları API'ye kapalı `private` şemasındadır.
- **Storage:** `avatars` kovası herkese açıktır (fotoğraf adresiyle okunur) ve yalnızca 1 MB'a kadar JPEG kabul eder. Herkes yalnızca kendi klasörüne (`<kullanıcı kimliği>/`) yükler, kendi dosyalarını listeler ve siler.
- Hesap silindiğinde puanlar, mesajlar ve kullanıcının açtığı raporlar silinir; kullanıcı hakkındaki raporlar anonim olarak kalır. Kullanıcı hesabını uygulamadan şifresiyle siler (bkz. [Hesap işlemleri](#hesap-işlemleri)).

Bu davranışların tamamı `tests/db/` altındaki testlerde (şema, uyum ve kulüpler, bildirimler, ölçüm, geri bildirim, profil fotoğrafı, reklam ödülü) uçtan uca test edilir (`npm run db:test`). `tests/db/harness.mjs`, Supabase'in rollerini, `auth.uid()` fonksiyonunu, varsayılan yetkilerini, realtime yayınını ve Storage tablolarını (`storage.buckets`, `storage.objects`, `storage.foldername`) PGlite (WASM içinde Postgres 17 + pgvector) üzerinde taklit eder. Storage'ın yalnızca tabloları ve kuralları vardır, dosya yükleme API'si yoktur; Docker veya yerel Supabase gerekmez. Testler senaryo biçimindedir: bloklar sırayla çalışır ve öncekilerin verisini kullanır. Taklit, Supabase'in kendisi değildir; önemli değişikliklerden sonra şemayı gerçek bir projede de denemek gerekir.

## Uyum ve öneriler

Kulübe otomatik yerleştirme yoktur: herkes istediği kulübe katılır ya da kendi kulübünü kurar. Zevk uyumu yalnızca **öneri ve sıralama** için kullanılır. Hesap veritabanında çalışır (`20261028100000_matching.sql`, `20261028140000_open_clubs.sql`); istemci yalnızca RPC çağırır ve aynı mantık `npm run db:test` ile test edilir.

1. **Zevk vektörü (pgvector):** 256 boyut; her boyut bir çapa başlık (`taste_anchors`). Değer = puan − kullanıcının taban çizgisi; puanlanmayan boyut 0. Puanlar değişince deyim düzeyindeki tetikleyiciler vektörü yeniler (500 satırlık bir CSV parçası için tek hesap).
   - **Taban çizgisi:** ortalama puan, 3 puanlık 5 sanal oyla sönümlenmiş. Düz ortalama, her filme aynı puanı veren kullanıcıda (ör. on filme 5 yıldız) bütün sapmaları sıfırlar ve kişi kimseyle uyuşamazdı. Sönümlemeyle bu kişi "bu filmleri sevenlerle" uyuşur.
2. **Kesin uyum skoru (`taste_similarity`):** ortak puanlanan başlıklarda sapmaların kosinüs benzerliği (Pearson korelasyonunun kullanıcı taban çizgisiyle merkezlenmiş türevi) × n / (n + 10). 3'ten az ortak başlıkta skor tanımsızdır.
3. **Arayüzdeki yüzde:** `50 + 50 · tanh(3 · skor)` (`features/taste/compatibility.ts`); skor tanımsızsa "Yeni" yazar.
4. **Kulübe uyum:** kullanıcının kulübün aktif üyeleriyle kesin skorlarının ortalaması; tanımsız skorlar sayılmaz.

| RPC | Ne döner |
|---|---|
| `get_club_recommendations` | Dolu olmayan, üyesi olmadığın, engellediğin ya da seni engelleyen birinin bulunmadığı kulüpler. Önce uyum, sonra üye sayısı, sonra yenilik. |
| `get_my_clubs`, `get_club` | Aynı kart biçimi (`club_card`): ad, açıklama, durum, üye sayısı, üye olup olmadığın, uyum ve üyeler (önce kurucu). |
| `get_similar_people` | Vektörce en yakın 40 kişi kesin skorla yeniden sıralanır; yalnızca uyumu pozitif olanlar, engellenenler hariç. |
| `person_compatibility` | Bir kişiyle kesin skorun (kişi sayfası). |

Onboarding havuzundaki 48 başlık bu yüzden hem popüler hem "kutuplaştırıcı" seçildi: manuel puanlayan kullanıcılar arasında ortak başlık sayısını artırır ve zevkleri ayrıştırır.

### Kulüp kuralları

| Kural | İstemci (deneyim) | Veritabanı (güvenlik) |
|---|---|---|
| En fazla 6 üye | `MAX_CLUB_MEMBERS` | `club_members_enforce_capacity` tetikleyicisi → `CLUB_FULL` |
| 4 üyede aktifleşir | `MIN_ACTIVE_MEMBERS` | `sync_club_status` tetikleyicisi |
| Kişi başı 3 aktif kulüp, reklam ödülüyle 4 | `BASE_CLUB_LIMIT` + `AD_REWARD_CLUB_BONUS` | `private.max_active_clubs(kullanıcı)` → `CLUB_LIMIT_REACHED` |
| Ad 3–60, açıklama en fazla 280 karakter | `createClubSchema` | CHECK kısıtları |
| Engellenen biriyle aynı kulüp olmaz | Öneriler zaten göstermez | `join_club` → `CLUB_HAS_BLOCKED_MEMBER` |

- **Durum üye sayısından türetilir:** 1–3 üye `forming` ("3 kişi daha"), 4–6 üye `active`, son üye ayrılınca `archived` (listelerden kalkar, katılınamaz).
- Kurucu ilk üyedir; ayrılırsa kulüp kalan üyelerle sürer.
- `join_club` kulüp satırını kilitler; aynı anda katılan iki kişi 6 sınırını aşamaz.

### Bakım ve demo

- **Vektör boyutları:** `public.rebuild_taste_space()` boş boyutları popüler başlıklarla doldurur, boyut eklendiyse bütün vektörleri yeniden hesaplar. Ağır bir iştir; yalnızca `service_role` çağırabilir. Bulutta Dashboard → Database → Extensions'tan `pg_cron`'u açıp SQL Editor'da bir kez:
  ```sql
  select cron.schedule('kafadar-taste-space', '0 4 * * *', 'select public.rebuild_taste_space()');
  ```
- **Demo:** `npm run db:seed:local` üç zevk profilinden (gişe & bilimkurgu, sanat sineması, yerli komedi & dram) 10'ar demo kullanıcı ve doluluğu farklı 10 demo kulüp yükler (biri dolu); aktif kulüplerin filmi seçilmiş bir yaklaşan oturumu ve birkaç sohbet mesajı vardır. Tekrar çalıştırmak var olanı değiştirmez, yalnızca süresi geçmiş demo oturumlarını ileri alır; buluta `npm run db:seed:cloud` ile yüklenir. Kendi hesabınla onboarding'i tamamlayınca Keşfet'te bu kulüpler sana uyumuna göre sıralanır. Bulut projesine aynı veri `npx supabase db push --linked --include-seed` ile yüklenir; Faz 1 testleri için şu an yüklüdür. Demo verisini silmek için (bulutta SQL Editor'da):
  ```sql
  delete from public.clubs where created_by in (select id from auth.users where email like 'demo.%@kafadar.test');
  delete from auth.users where email like 'demo.%@kafadar.test';
  ```

**Ölçek notu:** öneriler istek anında hesaplanır; listelenebilecek her kulüp için en fazla 5 üyeyle kesin skor. Doğrulama prototipi ölçeğinde (yüzlerce kulüp) bu yeterlidir. Çok daha büyük ölçekte kulüplerin ortalama vektörüyle ön eleme ya da periyodik doldurulan bir öneri tablosu eklenir.

## Kulüp sohbeti

Kulüp sayfasındaki "Kulüp sohbeti" kartı yalnızca üyelere görünür (`club/[id]/chat`). Okuma ve yazma izni RLS'tedir; istemcideki kontroller yalnızca deneyim içindir.

- **Canlı akış:** Supabase Realtime (Postgres Changes) ile kulübün INSERT ve UPDATE olayları dinlenir. Realtime RLS'e uyar: kullanıcı yalnızca okuyabildiği mesajları alır. Bağlantı koptuktan sonra yeniden abone olununca liste tazelenir, arada kaçan mesajlar da gelir.
- **İyimser gönderim:** mesaj kimliği istemcide üretilir (`expo-crypto`). Mesaj listede hemen "Gönderiliyor…" olarak görünür; sunucu yanıtı ve Realtime olayı aynı kimlikle tek satıra iner. Gönderilemezse mesaj listeden kalkar, yazılan metin kutuya geri döner.
- **Sayfalama:** önce en yeni 30 mesaj gelir, yukarı kaydırdıkça daha eskiler (`created_at`, eşitlikte kimlik sırası). Aynı kişinin 5 dakika içindeki mesajları tek balon grubunda, her gün bir ayırıcıyla gösterilir (`features/chat/timeline.ts`).
- **Silme:** kullanıcı kendi mesajını siler; metni ve silinme zamanını sunucu yazar ("Bu mesaj silindi."). Silinmiş mesaj düzenlenemez, geri alınamaz (`20261028180000_club_chat.sql`).
- **Raporla / engelle:** başkasının mesajına basılı tutunca ya da kişi sayfasındaki "Güvenlik" bölümünden. Rapor nedenleri `report_reason` ile aynıdır ve rapor yalnızca kayda geçer. Engel tek yönlüdür: engelleyen, engellenenin eski ve yeni mesajlarını görmez (sorgu ve Realtime); engel kişi sayfasından kaldırılabilir. Android'deki `Alert` en fazla üç buton gösterdiği ve web'de çalışmadığı için seçenekler `ActionSheet` ile sorulur.
- **Klavye:** Android'de uygulama kenardan kenara (edge-to-edge) çizildiği için pencere klavyeyle küçülmez; `KeyboardAvoidingView` da konumunu üst bileşene göre hesapladığından başlıklı ekranlarda eksik kalır. `KeyboardAvoidingContainer` (`components/ui`) klavye açıldığı anda kabın penceredeki yerini ölçer ve klavyeyle örtüşen kısım kadar alta boşluk ekler; `Screen` ve sohbet ekranı bunu kullanır. `react-native-keyboard-controller` Expo Go'da olmadığı için kullanılmadı.
- **Sınır:** mesaj 1–2000 karakter (`MESSAGE_MAX_LENGTH` ↔ CHECK kısıtı).

## Oturum planlama

- Aktif (4–6 üyeli) kulübün üyeleri, kulüp sayfasındaki "Sıradaki oturum" kartından 45 ya da 60 dakikalık sesli oturum planlar (`club/[id]/schedule`). Başlangıç en erken 15 dakika, en geç 30 gün sonra; kulübün aynı anda tek bir yaklaşan oturumu olur (`schedule_session`, kulüp satırını kilitler).
- Oturumu yalnızca planlayan, başlamadan iptal eder (`cancel_session`). Oturumları yalnızca kulüp üyeleri görür (RLS); istemci tabloya doğrudan yazamaz.
- "Başlamak üzere" (10 dakika kala), "sürüyor" ve "bitti" durumları zamandan türetilir (`features/sessions/format.ts`). Oda adı (`livekit_room`) oturumla birlikte üretilir; odaya katılma: [Sesli oda](#sesli-oda-livekit).
- Kurallar iki yerde: istemcide `features/sessions/constants.ts`, veritabanında `private.session_rules()` ve CHECK kısıtları (`20261028200000_session_scheduling.sql`).
- **Oturumun filmi:** planlarken isteğe bağlı olarak kulübün oturumdan önce izleyeceği film seçilir (`20261029120000_session_films.sql`). Önce popüler filmler (onboarding havuzu) listelenir. Arama Türkçe karakter, aksan ve noktalamadan bağımsızdır (`search_titles`); istemcideki `normalizeTitle`, sunucudaki `private.normalize_title` ile aynıdır. Film katalogda yoksa adıyla eklenir (`add_title`; aynı ad ve yıl ikinci kez eklenmez). Yazılan adla başlayan bir film varsa ekleme önerilmez.
- **Kim izledi:** "izledi" bilgisi `ratings` tablosundan gelir. O filme puan veren ya da "izlendi" kaydı olan üye (Letterboxd / Netflix içe aktarımı dahil) kendiliğinden izlemiş sayılır. Oturum kartındaki "İzledim" filmi isteğe bağlı puanla `ratings`'e yazar; puan zevk profiline ve uyuma katılır. `get_session_watchers` yalnızca kulüp üyelerine ve yalnızca kullanıcı kimliklerini döner: kimin izlediği görünür, puanlar gizli kalır. Film adı sesli odanın başlığında da görünür.

## Sesli oda (LiveKit)

- **Erişim kodu veritabanında:** üye, oturum penceresinde (başlamadan 10 dk önce → bitiş) `join_session` ile LiveKit adresini ve odaya özel bir erişim kodu alır. Kod HS256 imzalı bir JWT'dir ve pgcrypto ile veritabanında imzalanır (`20261028210000_session_voice_access.sql`). Ayrı bir Edge Function gerekmez; yerelde ~400 MB'lık Edge Runtime imajını indirmek de gerekmez. Kod yalnızca o oturumun odasına girer, yalnızca mikrofon yayınlar (`canPublishSources: microphone`), oturum bitişinden 5 dk sonra geçersizleşir; kimlik kullanıcı kimliği, görünen ad profildeki addır.
- **Anahtarlar Vault'ta:** `livekit_url`, `livekit_api_key`, `livekit_api_secret` Supabase Vault'ta şifreli durur; istemci rolleri okuyamaz. Yerelde `npm run voice:configure:local` `.env.livekit` dosyasından yazar (değerleri ekrana basmaz). Bulutta `npm run voice:configure:cloud` aynısını bağlı projeye `supabase db query --linked` ile yazar; sorgu yalnızca sahibinin okuyabildiği geçici bir dosyadan gider ve hemen silinir.
- **Maliyet planı:** LiveKit Cloud'un ücretsiz planı (ayda 5.000 dakika, kart istemez) prototipe yeter; 6 kişilik 60 dakikalık oturum yaklaşık 360 dakikadır. Büyüyünce açık kaynak LiveKit sunucusu kendi sunucumuzda çalışır (ör. aylık ~6 €'luk bir sunucu); yalnızca Vault'taki üç değer değişir, uygulama güncellenmez.
- **Oda ekranı (`club/[id]/room`):** LiveKit React Native SDK'sı (`features/sessions/components/VoiceRoom.tsx`) yalnızca odaya girilirken tembel yüklenir; Expo Go'da yerel WebRTC modülü olmadığı, web'de de SDK çalışmadığı için orada "geliştirme sürümü gerekir" açıklaması gösterilir. Mikrofon izni istenir (reddedilirse dinleyici olarak girilir), ses hoparlörden gelir, konuşanın avatarı yeşil halkayla vurgulanır, kalan süre görünür ve oturum bitince oda kapanır.
- **Geliştirme sürümü:** SDK Expo Go'da çalışmadığı için `eas.json`'daki `development` profiliyle EAS'ta derlenir. Uygulamanın JavaScript'i yine Metro'dan gelir; yeni bir yerel paket eklenmedikçe yeniden derleme gerekmez.
- **Sürüm derlemesi (R8):** test ve mağaza sürümlerinde R8 kodu küçültür; geliştirme sürümünde çalışmaz. LiveKit'in WebRTC kütüphanesi, kendi içinde olmayan bir sınıfı (`livekit.org.jni_zero.JniZeroJni`) yalnızca kullanılmayan bir metotta andığı için R8 derlemeyi durdurur. `app.json`'daki `expo-build-properties` → `extraProguardRules` bu uyarıyı kapatır ve native koddan JNI ile çağrılan WebRTC sınıflarını korur. Kütüphanenin kendi kuralları da bu sınıfları korur; uygulama tarafındaki tekrar, bu sınıflar silinirse uygulamanın açılışta çökmesine karşı bir güvencedir.

## Oturum bildirimleri

- **Ne zaman:** oturum planlanınca, planlayan dışındaki aktif üyelere "Yeni oturum: Cuma, 6 Kasım 21:00 · Film" gider. Sesli oda açılınca (başlamadan 10 dk önce, `private.session_join_early()`) bütün aktif üyelere "Oturum 10 dakika sonra başlıyor, sesli oda açıldı" gider. İptal edilen ya da bitmiş oturum için bildirim gitmez. Bildirime dokununca kulüp sayfası açılır (`data.url`, `useNotificationTaps`).
- **Gönderim veritabanında:** `send_session_notifications()` her dakika `pg_cron`'la çalışır (`20261030180000_session_notifications.sql`).
  - Bildirimi gelen oturumları `for update skip locked` ile kilitleyip `announced_at` / `reminded_at` ile işaretler; üst üste binen iki çalışma aynı bildirimi göndermez.
  - Mesajlar `pg_net` ile Expo'nun push servisine 100'lük gruplarla gider; istek, işlem kaydedildikten sonra çıkar.
  - Expo'nun API'si anahtar istemez ve Android'e FCM V1 üzerinden ulaşır; FCM servis hesabı anahtarı expo.dev'de durur. Ayrı bir Edge Function gerekmez.
  - Hatırlatmanın `ttl`'i 15 dakikadır: zamanında teslim edilemeyen hatırlatma düşer.
- **Push kodları:** uygulama, izin varsa açılışta ve izin yeni verildiğinde cihazın Expo push kodunu `register_push_token` ile kaydeder (`features/notifications`). Kod birincil anahtardır; aynı cihazda başka hesaba geçilince kod yeni hesaba taşınır. Çıkış yapılırken `unregister_push_token` ile silinir; hesap silinince yabancı anahtarla gider.
- **İzin:**
  - Android 13+ izni kulüp sayfasındaki karttan (`NotificationPrompt`) sorulur. İzin penceresi ancak bildirim kanalı ("oturumlar", sunucudaki `channelId` ile aynı) oluşturulduktan sonra açılır.
  - İki kez reddedilen izin yalnızca telefonun ayarlarından açılabildiği için kart o durumda ayarlara götürür.
  - Uygulama açıkken gelen bildirim de gösterilir.
- **Test:** PGlite'ta `pg_cron` ve `pg_net` yoktur; migration uzantıları yalnızca bulunduklarında kurar. `tests/db/notifications.test.mjs`, `net.http_post`'un sahtesiyle kime hangi bildirimin gittiğini, tekrar gönderilmediğini ve gruplamayı denetler.
- **Henüz yok:**
  - Expo'nun makbuzları (`DeviceNotRegistered` vb.) okunmuyor. Uygulamayı silen cihazın kodu, cihaz başka bir hesaba geçene ya da hesap silinene kadar tabloda kalır.
  - Bildirim tercihleri ve sohbet bildirimleri.

## Premium ve reklam ödülü

Ödemeler Faz 2 özelliğidir: Faz 1'de ekranlar ve akış tamdır ama ödeme alınmaz, ücretli ayrıcalıklar açılmaz. Yalnızca ücretsiz reklam ödülü gerçekten işler.

| Paket | Ne verir | Örnek fiyat |
|---|---|---|
| Ücretsiz | 3 kulüp; ödüllü reklam izleyerek kişi başı bir kez +1 kulüp hakkı | — |
| Kafadar Plus | 5 kulüp | ₺39,99/ay · ₺299,99/yıl |
| Kafadar VIP | Sınırsız kulüp, ayrıntılı uyum raporu, Keşfet'te öne çıkma | ₺79,99/ay · ₺599,99/yıl |
| Premium kulüp | Kulüp başına: 90 dakikalık oturumlar, Keşfet'te öne çıkan kulüp; bütün üyeler yararlanır | ₺149,99/ay |
| Özel kulüpler | Konuklu ya da moderatörlü kulüplere ücretli katılım (Faz 1'de iki örnek) | ₺49,99–59,99/ay |

- **Katalog:** paketler, ayrıcalıklar, fiyatlar ve örnek özel kulüpler `features/premium/catalog.ts` içindedir; fiyatlar örnektir.
- **Ödeme simülasyonu:** `paymentProvider` (`provider.ts`) Faz 1'de `createMockPaymentProvider()`'dır: ödeme almadan ~1,2 sn sonra "tamamlandı" döner. Ödeme ekranı Google Play ya da kart (iyzico) seçtirir ama kart bilgisi istemez; ekranlar "Simülasyon · Faz 1" notunu taşır. Simüle satın almalar yalnızca o cihazda, kullanıcıya göre saklanır (`storage.ts`, AsyncStorage). Profilde rozet görünür, "Üyeliğin" ekranında yenileme açılıp kapatılır ve simülasyon sıfırlanır.
- **Reklam ödülü:** 15 saniyelik simüle reklam (`MockRewardedAd`) bitince `claim_ad_reward()` `ad_rewards` satırını yazar ve kulüp sınırı 3'ten 4'e çıkar (`20261029090000_ad_rewards.sql`). `create_club` ve `join_club` sınırı `private.max_active_clubs(kullanıcı)` ile hesaplar; ödül kişi başı bir kezdir.
- **Sınır uyarısı:** kulüp sınırına gelinince Kulüplerim, kulüp kurma, Keşfet ve kulüp sayfası aynı uyarıyı gösterir (`ClubLimitNotice`): reklam izle ya da Plus / VIP'e bak.
- **Giriş noktaları:** Profil sekmesindeki premium kartı, sınır uyarısı, kulüp sayfasındaki "Kulübü premium'a yükselt" kartı (üyelere) ve Keşfet'teki "Özel kulüpler" bölümü.
- **Rotalar:** `premium` (planlar), `premium/checkout` (ürün rota parametresiyle taşınır, `items.ts`), `premium/manage`, `premium/reward`, `premium/club/[id]`, `premium/private/[id]`. Ödeme bitince `router.dismiss(2)` ile akışın başladığı sayfaya dönülür.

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

## Profil fotoğrafı

- **Yükleme:** Profil düzenleme ekranında ve onboarding'in profil adımında "Fotoğraf ekle". Galeriden seçilen fotoğraf Android'in kırpma ekranında kareye kırpılır (web'de ortadan kırpılır), 512 × 512 px JPEG'e küçültülür (`features/profile/avatarImage.ts`) ve Storage'daki `avatars` kovasına, kişinin klasörüne benzersiz bir adla yüklenir (`<kullanıcı kimliği>/<zaman>.jpg`). Fotoğraf seçilince hemen yüklenir; formun Kaydet'ini beklemez.
- **Profile işleme:** `set_avatar(p_path)` yalnızca kişinin kendi klasöründe gerçekten yüklenmiş bir dosyayı kabul eder ve önceki yolu döner; istemci eski dosyayı siler. Parametresiz çağrı fotoğrafı kaldırır. `avatar_path` istemciye kapalı olduğu için profile başkasının fotoğrafı ya da dış bir adres yazılamaz (`20261101140000_avatars.sql`).
- **Gösterim:** Veritabanı yalnızca dosyanın yolunu tutar; tam adresi istemci kurar (`src/lib/avatars.ts`), böylece aynı değer yerelde ve bulutta çalışır. `Avatar` fotoğrafı baş harflerin üstüne çizer: fotoğraf yoksa ya da yüklenemezse baş harfler görünür. Fotoğraf profilde, Keşfet'te, kulüp kartlarında ve sayfasında, sohbette, kişi sayfasında, oturumun filminde ve sesli odada görünür. Kulüp üyeleri (`get_club` vb.) ve benzer kişiler (`get_similar_people`) fotoğraf yoluyla döner. Sohbette üyelerin fotoğrafı güncel kulüp bilgisinden, kulüpten ayrılanlarınki mesajla gelen profilden alınır.
- **Önbellek:** Her fotoğraf yeni bir adla yüklendiği için değişince adresi de değişir; `expo-image` eski fotoğrafı önbellekten göstermez.
- **Hesap silme:** Supabase, Storage dosyalarının SQL ile silinmesini engeller. Bu yüzden istemci, hesap silindikten hemen sonra, oturum kodu hâlâ geçerliyken kişinin klasörünü boşaltır.
- **Yerel modül:** `expo-image-picker` ve `expo-image-manipulator` yerel kod içerdiği için uygulama 1.2.0 sürümüne geçti; fotoğraf özelliği yeni APK'larla gelir. Kamera izni istenmez (`cameraPermission: false`).
- **Denetim:** Fotoğraflar Faz 1'de otomatik denetlenmez; raporla / engelle yeterlidir (bkz. [Faz 1 / Faz 2 sınırı](#faz-1--faz-2-sınırı)).

## Hesap işlemleri

- **Şifre sıfırlama (kodla):** giriş ekranındaki "Şifremi unuttum" `resetPasswordForEmail` ile e-postaya 6 haneli kod gönderir (şablon `supabase/templates/recovery.html`, `otp_length` ↔ `RECOVERY_CODE_LENGTH`). Kod `verifyOtp({ type: 'recovery' })` ile doğrulanır, yeni şifre `updateUser` ile kaydedilir. Bağlantı yerine kod kullanılır: derin bağlantı gerekmez, yerel Supabase'in `127.0.0.1` adresli bağlantıları telefonda açılmaz sorunu da olmaz. Kayıtlı olmayan adres için de hata verilmez; hangi adreslerin kayıtlı olduğu anlaşılmaz.
- **Kurtarma oturumu:** kod doğrulanınca Supabase oturum açar ve `PASSWORD_RECOVERY` olayını yayar. `AuthProvider.passwordRecovery` bu durumda kullanıcıyı yeni şifre kaydedilene (`USER_UPDATED`) kadar giriş ekranlarında tutar (`src/app/_layout.tsx`). Yeni şifre reddedilirse kod yeniden istenmez, yalnızca şifre tekrar denenir; "Vazgeç" kurtarma oturumunu kapatır.
- **Hesap silme:** Profil sekmesinin altındaki "Hesabı sil". Şifre yeniden istenir ve sunucuda doğrulanır: `delete_my_account(p_password)` şifreyi `auth.users`'taki bcrypt özetiyle karşılaştırır, sonra kullanıcıyı siler (`20261029171500_delete_account.sql`). Böylece çalınmış bir oturumla hesap silinemez. Geri kalanını yabancı anahtarlar yapar: profil, puanlar, üyelikler, mesajlar, kendi raporları, geri bildirimleri ve reklam ödülü silinir; hakkındaki raporlar ile üyelik olay günlüğündeki, uyum anlık görüntülerindeki ve odada kalış kayıtlarındaki satırları anonim kalır (bkz. [Doğrulama ölçümü](#doğrulama-ölçümü)); kurduğu kulüpler ve planladığı oturumlar sürer, tek üyesi olduğu kulüp kapanır. İstemci Storage'daki profil fotoğraflarını, bu cihazdaki simüle premium kayıtlarını ve yerel oturumu da temizler.
- **Bulut:** Supabase'in yerleşik e-postası yalnızca proje ekibinin adreslerine ve saatte birkaç e-posta gönderir. Ekip dışındaki bir adres için Auth `email_address_not_authorized` döner ve uygulama bunu açıklayan bir mesaj gösterir. Yeni ücretsiz projelerde e-posta şablonu, kendi SMTP sağlayıcısı (Auth → SMTP Settings) bağlanmadan düzenlenemiyor. SMTP bağlanınca `recovery.html`, Authentication → Email Templates → Reset Password'a yazılır.

## Film kataloğu

- **Kaynak:** film bilgisi (ad, özgün ad, yıl) Wikidata'dan aktarılır (`scripts/catalog.mjs`, `npm run catalog:local` / `catalog:cloud`). Wikidata'nın yapılandırılmış verisi CC0'dır; atıf zorunlu değildir, Profil'in altında yine de anılır. TMDB kullanılmaz: ticari kullanımda yazılı anlaşma ister.
- **Afiş yok:** afişler CC0 değildir (stüdyolara aittir, Wikimedia Commons'taki görsellerin de kendi lisansları vardır). `poster_url` boş kalır ve `Poster` bileşeni başlığı kendi pastel kapağıyla gösterir.
- **Hangi filmler:** en az 30 dildeki Vikipedi'de maddesi olan filmler (yaklaşık 4.400; animasyon, anime ve televizyon filmleri dahil, kısa filmler hariç). Bu eşikte filmlerin yaklaşık %88'inin Türkçe adı vardır; eşik düştükçe oran hızla düşer (15-20 dilde dörtte bir), bu yüzden `--min` 30'un altına indirilmeden önce ölçülmelidir. Türk filmlerinde eşik 3 dildir ve Türkçe madde şarttır (yaklaşık 750 film): az dilde yer alırlar ama burada çok izlenirler.
- **Adlar:** Türkçe ad önce Türkçe Vikipedi'deki madde adından ("(film, 1997)" gibi ayrım ekleri atılır), yoksa Wikidata'nın Türkçe etiketinden gelir. Türkçe adı olmayan film uluslararası adıyla girer. Türkçe çekilmiş filmlerde İngilizce ad özgün ad sayılmaz, yalnızca aramada bulunması için `alt_titles`'a yazılır.
- **Yazma (`20261203100000_catalog_import.sql`):** betik satırları `private.import_catalog`'a verir. Wikidata kimliği katalogda olan film atlanır (elle düzeltilen ad ezilmez); aynı yılın, adı ya da özgün adı tutan kimliksiz başlığı varsa kimlik ona yazılır ve adı değişmez (tanışma havuzu ve kullanıcıların ekledikleri böyle eşleşir); yoksa yeni başlık eklenir. Betik tekrar çalıştırılabilir.
- **Sıralama (`20261203160000_title_ranking.sql`):** `rank_score` filmleri en popülerden en aza dizer. Kullanıcı puanı yokken yalnızca ilgi verisine bakar: %80 filmin Türkçe Vikipedi maddesinin son 60 gündeki okunması (`tr_views`; ani sıçramalar kırpılır, bir gün filmin sakin günlerinin iki katından fazla sayılmaz), %20 kaç dilde maddesi olduğu (`popularity`); ikisi de logaritmik. Puanlar geldikçe Kafadar puanı ağırlık kazanır (n kişi puanladıysa ağırlık `n / (n + 20) / 2`, en çok yarım). `private.refresh_title_ranks()` her gece `pg_cron` ile ve katalog betiğinin sonunda çalışır. Okunma sayıları yalnızca betik çalışınca tazelenir.
- **Kafadar puanı:** `kafadar_score`, kullanıcıların verdiği puanların ortalamasıdır; en az 5 kişi puanlamadan ne gösterilir ne sıralamaya katılır (puanlar kişiye özeldir, RLS), demo hesaplar sayılmaz. Puanlama satırında ortalama ve kişi sayısı yazar.
- **Arama (`20261203180000_fuzzy_title_search.sql`):** `search_titles` başlığın bütün adlarının arama biçiminde (`search_forms`) arar. Noktalama, boşluk ve kelime sırası önemsizdir ("gora" → G.O.R.A.), Romen rakamı rakamla aynıdır ("baba 2" → Baba II), harf hatası hoş görülür ("matriks" → Matrix; `pg_trgm` ve `fuzzystrmatch`). Sıra: adın tamamı, böyle başlayan, içinde böyle başlayan kelime geçen, kelimeleri geçen, yazılışı yakın; her basamakta popüler olan önde. Dört harften kısa aramada yakın eşleşme aranmaz. 2026-12-03'te katalogdan üretilen yaklaşık 1.000 aramada (noktasız, bitişik, harf hatalı, ters sıralı) film %99-100 ilk 10'daydı.
- **Puanlama listesi:** puanlama ekranı (`RateTitlesScreen`) bütün kataloğu 40'ar başlıkla sayfalayarak listeler ve arama kutusu taşır. Sıralamayı kullanıcı seçer: "Popüler" (`rank_score`), "Kafadar puanı" (en az `MIN_SCORED_TITLES` = 20 filmin puanı oluşunca görünür) ya da "Ada göre" (`dedupe_key`, yani sadeleştirilmiş ad; Ç, Ş, İ sona atılmaz). Puanlar listeyle birlikte değil ayrı çekilir (`useMyRatings`: başlık kimliği → puan). IMDb ve TMDB puanı kullanılmaz: ikisi de yalnızca ticari olmayan kullanıma açıktır.
- **En az 10 puan yalnızca tanışmada:** tanışma akışında eşleşme için `MIN_RATINGS` aranır (`complete_onboarding`). Uygulama içindeki "Puanlarım"da eşik ve "x / 10" sayacı yoktur; yalnızca kaç film puanlandığı yazar.
- **Wikimedia kuralları:** betik kendini `User-Agent` ile tanıtır (iletişim adresi git'e girmeyen `.env.catalog` dosyasındaki `WIKIDATA_CONTACT`'tan gelir), istekler arasında bekler ve 429 yanıtında sunucunun söylediği kadar durur.

## Katılma istekleri ve moderatörler

`20261208140000_join_requests.sql`. Kulübün katılım biçimi (`clubs.join_policy`):

- **open:** yer olduğu sürece herkes `join_club` ile doğrudan katılır. Sütunun varsayılanı budur; var olan kulüpler ve eski uygulama sürümleri etkilenmez.
- **approval:** `join_club` `JOIN_REQUIRES_APPROVAL` fırlatır; katılmak isteyen `request_to_join` ile istek gönderir. Uygulama yeni kulüpleri varsayılan olarak bu biçimde kurar.

Roller:

- **Yönetici (owner):** kurucu kulüpteyse kurucu, ayrıldıysa en eski aktif üye (`private.club_owner`). Katılım biçimini değiştirir (`set_club_join_policy`) ve moderatör atar (`set_club_moderator`). Kulüp sayfasında yöneticiye üyeye dokununca moderatörlük seçenekleri çıkar.
- **Moderatör:** `club_members.role = 'moderator'`. Yöneticiyle birlikte istekleri yanıtlar (`private.can_moderate`). Kulüpten ayrılınca rol düşer.

Bildirimler `private.push_to_users` ile gider: yeni istekte yöneticiye ve moderatörlere, kabulde isteyene. Ret bildirilmez; isteyen kulüp sayfasında görür. Kabul edilen istek normal bir katılım gibi üyelik olay günlüğüne ve uyum anlık görüntülerine yazılır.

Araştırma açısından: onaylı kulüplerde üyeliği yalnızca isteyen değil, onaylayan da seçer. Analizde kulübün katılım biçimi ve üyeliğin istekle mi doğrudan mı başladığı (`club_join_requests.status = 'accepted'`) denetim değişkeni olarak kullanılabilir.

## Doğrulama ölçümü

- **Soru:** insanlar kulübe katılıp oturumlara geliyor mu? `npm run metrics` (`scripts/metrics.mjs`) bağlı projede iki sunucu fonksiyonunu çağırır (`20261031100000_validation_metrics.sql`):
  - `private.validation_funnel()`: kayıttan "iki ayrı oturuma girdi"ye sekiz adımlı huni. 5. adım bugünkü durumu sayar (kulübü şu an aktif olan üyeler), 6. adım üyelik sırasında planlanan oturumları.
  - `private.weekly_activity(hafta)`: Türkiye saatiyle Pazartesi başlayan haftalar için kayıt, kulübe katılım, planlanan ve yapılan oturum, odaya giren kişi, mesaj ve aktif kullanıcı sayısı.
- **Kim sayılır:** demo hesaplar (`demo.*@kafadar.test`, `supabase/seed.sql`) dışında herkes. Geliştiricinin test hesapları da sayılır.
- **Odaya giriş:** `join_session` erişim kodunu verirken girişi `session_attendance`'a yazar. Kod LiveKit'e bağlanmadan hemen önce alındığı için bu "girdi" sayılır; gerçekten bağlanıp bağlanmadığını ve ne kadar kaldığını `room_stays` gösterir.
- **Odada kalma süresi (`20261128170000_room_stays.sql`, `supabase/functions/livekit-webhook`):** LiveKit, katılımcı odaya bağlanınca (`participant_joined`), ayrılınca (`participant_left`) ve oda kapanınca (`room_finished`) webhook gönderir.
  - **Akış:** Edge Function isteği yorumlamaz; ham gövdeyi ve `Authorization` başlığını `record_room_event`'e verir. Gövde bayt bayt aynı kalmalıdır, bu yüzden metin olarak iletilir.
  - **Doğrulama veritabanında:** başlıktaki kod LiveKit API anahtarıyla imzalı bir HS256 JWT'dir (`iss` = API anahtarı, 5 dakika geçerli) ve gövdenin SHA-256 özetini base64 olarak taşır (`sha256`). Anahtar zaten Vault'tadır; Edge Function'da ayrıca saklanmaz. Fonksiyon `verify_jwt = false` ile herkese açıktır, ama imzası ya da özeti tutmayan istek `INVALID_WEBHOOK` ile reddedilir.
  - **Kayıt:** bağlantı başına bir satır (`participant_sid` benzersiz). Tekrar gelen olay ikinci kez yazılmaz; ayrılma katılmadan önce gelirse süre olayın taşıdığı katılma anından hesaplanır; oda kapanınca açık kalışlar kapanır. LiveKit teslimatı garanti etmez: ayrılma olayı hiç gelmezse `left_at` boş kalır.
  - **Kim sayılır:** kimliği bir hesaba karşılık gelen, uygulamadan bağlanan katılımcılar. Kayıt, SIP ve ajan türleri ile bilinmeyen odalar yok sayılır.
  - **Kurulum (bir kez):** `npx supabase functions deploy livekit-webhook`, sonra LiveKit Cloud → Settings → Webhooks'ta adres `https://<proje>.supabase.co/functions/v1/livekit-webhook` ve imza anahtarı olarak Vault'taki API anahtarı.
- **Üyelik olay günlüğü (`20261128100000_membership_events.sql`):** `club_members` yalnızca son durumu tutar (yeniden katılınca `joined_at` ve `left_at`'in üzerine yazılır, hesap silinince satır gider). `membership_events` her olayı ayrı satırda saklar: `joined`, `left`, `rejoined`, `account_deleted`.
  - **Kim yazar:** `club_members` üzerindeki `club_members_log_event` tetikleyicisi ve profil silinmeden önce çalışan `profiles_log_account_deletion`. RPC'ler değişmedi.
  - **Kimlik:** olaylarda hesap kimliği yoktur; `research_ids` hesabı rastgele bir araştırma kimliğine bağlar. Hesap silinince eşleme silinir, olaylar kalır ve artık bir hesaba bağlanamaz. Hesap silme ekranı bunu söyler.
  - **Eski üyelikler:** günlükten önceki üyelikler `backfilled` satırlara çevrildi (katılma, varsa ayrılma). Aradaki ayrılıp yeniden katılmalar ve `members_after` bu satırlarda yoktur.
- **Uygulama içi sorular (`20261208100000_research_questions.sql`, `src/features/research`):** kayıtları iki kısa soru tamamlar; ikisi de kulüp sayfasında "Kısa bir soru" kartında çıkar (`get_club_questions` sıradakini döner).
  - **Önceden tanışıklık:** kulübe katılan üyeye, kendisinden önce katılmış ve hâlâ kulüpte olan üyelerden hangilerini önceden tanıdığı sorulur. Kurucuya sorulmaz; tanışıklık karşılıklı sayıldığı için analizde iki yönden okunur. Ayrılıp yeniden katılan üyeye yeniden sorulmaz.
  - **Algılanan zevk benzerliği:** üye kulüpte ilk kez bir oturuma girdikten ve o oturum bittikten sonra "Bu kulüptekilerin film zevki benimkine ne kadar benziyor?" sorusunu 1–7 ölçeğinde yanıtlar (`SIMILARITY_SCALE`, veritabanındaki CHECK ile aynı). Kulüp başına tek yanıt; değiştirilemez.
  - **Hatırlatma:** benzerlik sorusu bir gün yanıtsız kalırsa `send_question_reminders()` (pg_cron, saatte bir) kulüp başına bir kez bildirim gönderir.
- **Uyum anlık görüntüleri (`20261128140000_compat_snapshots.sql`):** uyum skoru o anki puanlardan hesaplandığı ve puanlar değişebildiği için geçmişteki bir skor sonradan yeniden hesaplanamaz. Görüntü, skoru sonuçtan (oturuma katılım, kulüpte kalma) önce sabitler.
  - **Ne zaman:** her üyelik olayında (`membership_events_snapshot` tetikleyicisi; geriye dönük olaylar hariç) ve oturum başladığında (`private.snapshot_started_sessions()`, pg_cron her dakika). Zamanlayıcı bir oturumun tamamı boyunca çalışmazsa o oturumun görüntüsü alınmaz; `taken_at` gecikmeyi gösterir.
  - **Ne yazılır:** üye başına kulübe uyum (`club_fit`: diğer üyelerle tanımlı ikili skorların ortalaması, `private.club_fit` ile aynı), tanımlı ikili sayısı, puanlı ve içe aktarılmış başlık sayısı; çift başına skor ve ortak başlık sayısı. Hesabı silinmekte olan kişi görüntüye girmez; son üye ayrılınca görüntü alınmaz.
  - **Formül:** `private.taste_pair_stats` skoru `private.taste_similarity` ile aynı formülle hesaplar ve ortak başlık sayısını da döner. Biri değişirse diğeri de değişmeli; `tests/db/compat-snapshots.test.mjs` ikisini karşılaştırır.
- **Erişim:** fonksiyonlar `private` şemasında, tablo RLS'li ve istemci rollerine kapalı; yalnızca sunucu (CLI) okur. Uygulamada ölçüm ekranı yoktur, bu yüzden uygulama güncellemesi gerekmez.
- **Masaüstü paneli (`tools/dashboard`):**
  - **Veri:** Node'un yerleşik HTTP sunucusu yalnızca 127.0.0.1'de çalışır. `private.metrics_dashboard()`'ı Supabase CLI ile tek sorguda okur: huni, haftalar, toplamlar, kulüpler, son oturumlar ve son 50 geri bildirim (`20261031120000_metrics_dashboard.sql`, geri bildirimler `20261101100000_feedback.sql`). Kimlik bilgisi dönmez; kulüp ve film adları, sayılar ve geri bildirim metinleri gelir.
  - **Pencere:** sayfa Edge'in uygulama penceresinde açılır. Pencere 15 saniyede bir sunucuya haber verir; haber kesilince sunucu kapanır.
  - **Sayfa:** bağımlılık ve derleme adımı yok; grafikler SVG. Kullanıcıdan gelen adlar DOM'a yalnızca `textContent` ile yazılır.
  - **Renk:** veri rengi tek seri mavisi (`#3987e5`), koyu kart yüzeyinde (`#17161D`) doğrulandı. 8 adımlı huni için sıralı renk rampası denendi; adımlar arasındaki açıklık farkı yetersiz olduğundan bütün çubuklar tek renkte, sıra etiketlerle okunur. Kehribar yalnızca arayüz vurgusu.

## Ortamlar ve dağıtım

| | Geliştirme sürümü | Test sürümü |
|---|---|---|
| EAS profili | `development` | `preview` |
| Uygulama | Kafadar · `com.kafadar.app` | Kafadar Test · `com.kafadar.app.preview` |
| JavaScript | Bilgisayardaki Metro'dan | APK'nın içinde; değişiklikler uzaktan güncellemeyle (`preview` kanalı) |
| Supabase | `.env`'deki proje (genelde Docker'daki yerel Supabase) | Bulut projesi (`eas.json` → `preview.env`) |

- **Varyant:** `app.config.js`, `APP_VARIANT=preview` olunca `app.json`'daki adı, paket adını ve bağlantı şemasını değiştirir. İki sürüm aynı telefona yan yana kurulur ve ayrı imza anahtarlarıyla imzalanır. APK küçük kalsın diye test sürümü yalnızca `armeabi-v7a` ve `arm64-v8a` için, geliştirme sürümü yalnızca `arm64-v8a` için derlenir.
- **Uzaktan güncelleme (EAS Update):**
  - `npm run update:preview`, paketi `preview` profilinin değerleriyle ve yerel `.env` yüklenmeden üretir, içinde bulut adresi olduğunu denetler, sonra `preview` kanalına yayınlar (`scripts/publish-update.mjs`). Bunun nedeni, `eas update`'in derleme profilinin `env` alanını okumaması.
  - `runtimeVersion` politikası `appVersion`: yeni bir yerel paket eklenince `app.json`'daki `version` artırılır ve yeni APK derlenir. Böylece güncelleme, içinde gereken yerel kod olmayan eski APK'lara gitmez. 1.1.0 bildirimler ve uzaktan güncellemeyle, 1.2.0 profil fotoğrafıyla, 1.3.0 titreşim ve telefonun görünümünü izleyen temayla geldi.
  - Uygulama öne gelince de en fazla 15 dakikada bir güncellemeye bakar ve inen güncelleme için yeniden başlatmayı sorar (`features/app-update`); sesli odada sormaz.
- **Bulut projesi:** Supabase, Frankfurt (eu-central-1), Postgres 17. Şema yalnızca migration'lardan kurulur (`npm run db:push`); Dashboard'dan elle şema değişikliği yapılmaz. Faz 1 testleri için demo verisi de yüklüdür; gerçek kullanıcılardan önce silinir (bkz. [Bakım ve demo](#bakım-ve-demo)).
- **Anahtarlar:** istemciye yalnızca publishable anahtar girer. Yetkiyi RLS ve RPC'ler sınırladığı için `eas.json`'da durması güvenlidir; `service_role` / secret anahtar hiçbir dosyaya yazılmaz. LiveKit anahtarları Vault'tadır.
- **Auth:** e-posta doğrulaması kapalıdır, çünkü Supabase'in yerleşik e-postası yalnızca proje ekibine gider. Şifre sıfırlama kodu için kendi SMTP sağlayıcısı gerekir (bkz. [Hesap işlemleri](#hesap-işlemleri)).
- **Güvenlik danışmanı:** `npx supabase db advisors --linked` yalnızca uyarı verir. `authenticated` rolünün `SECURITY DEFINER` RPC'leri çağırabilmesi bilinçlidir, çünkü iş kuralları bu RPC'lerdedir.

## Faz 1 / Faz 2 sınırı

| Özellik | Faz 1'deki durum | Faz 2'de değişecek yer |
|---|---|---|
| Yaş doğrulama (e-Devlet) | `createMockEDevletProvider()` ~1,2 sn sonra `isOver18: true` döner. Ekran "Simülasyon · Faz 1" rozetiyle "18 yaşından büyüğüm" butonu gösterir. Sunucu yalnızca `edevlet_mock` yöntemini kabul eder. | `src/features/age-verification/provider.ts` (tek satır). `submit_age_verification` kaldırılıp e-Devlet yanıtını sunucuda doğrulayan bir Edge Function eklenir. |
| Ödeme (iyzico / Google Play) | `createMockPaymentProvider()` ödeme almadan ~1,2 sn sonra "tamamlandı" döner; kart bilgisi istenmez, ekranlar "Simülasyon · Faz 1" notunu taşır. Satın almalar yalnızca cihazda saklanır ve ayrıcalık açmaz; özel kulüpler örnektir. | `src/features/premium/provider.ts` (tek satır): abonelikler Google Play Billing, kartla ödemeler iyzico. Makbuz sunucuda doğrulanıp yetki (entitlement) tablosuna yazılır; `private.max_active_clubs()` Plus / VIP'i de sayar, premium kulüpte oturum 90 dakikaya çıkar. `storage.ts` kalkar. |
| Ödüllü reklam (AdMob) | 15 saniyelik simüle reklam; `claim_ad_reward()` reklamın izlendiğini doğrulamadan ödülü `ad_mock` kaynağıyla yazar. | AdMob ödüllü reklamı (`react-native-google-mobile-ads`, yeni geliştirme sürümü derlemesi ister) ve sunucu taraflı doğrulama (SSV): imzalı geri çağrıyı doğrulayan bir Edge Function ödülü `admob` kaynağıyla yazar, `claim_ad_reward` kaldırılır. |
| Moderasyon | Sohbette mesaja basılı tutunca ve kişi sayfasında tek dokunuşla raporla / engelle. Raporlar yalnızca kayda geçer; engel, o kişinin mesajlarını gizler ve aynı kulübe katılmayı engeller. | Metin ve profil fotoğrafı sınıflandırma, inceleme paneli; rapor anında mesaj metninin kopyalanması (gönderen sonradan silse de kanıt kalsın) |

Reddedilme (18 yaş altı) ekranını denemek için `provider.ts` içinde `createMockEDevletProvider({ outcome: 'minor' })` kullanın.
