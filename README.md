# Kafadar

Film zevkine göre arkadaş bulduran bir film kulübü uygulaması. Puanlarını aktarırsın, uygulama zevki sana en çok benzeyen
insanları ve 4–6 kişilik kulüpleri öne çıkarır. Kulüpte herkes filmi kendi zamanında izler, sonra planlı bir sesli oturumda
konuşur.

<p>
  <img src="docs/gorseller/kesfet.png" width="200" alt="Keşfet: zevki benzeyen kişiler ve kulüpler">
  <img src="docs/gorseller/katilma-istegi.png" width="200" alt="Kulüp sayfası ve katılma isteği">
  <img src="docs/gorseller/oturum.png" width="200" alt="Sıradaki oturum kartı">
  <img src="docs/gorseller/sohbet.png" width="200" alt="Kulüp sohbeti">
</p>

**Tanıtım videosu:** [docs/gorseller/kafadar-tanitim.mp4](docs/gorseller/kafadar-tanitim.mp4) (1,5 dakika). Ekranlardaki kişiler ve kulüpler demo verisidir.

## Dene

**Tarayıcıda:** [vellhale.github.io/kafadar](https://vellhale.github.io/kafadar/). Kurulum gerekmez; telefonda da bilgisayarda da açılır. Sesli oda web'de çalışmayabilir; onun için Android sürümünü kullan.

**Android için test sürümü:** **[Kafadar Test 1.3.0 APK'yı indir](https://github.com/Vellhale/kafadar/releases/latest/download/kafadar-test-1.3.0.apk)** (76 MB)

- Telefonda dosyayı açınca Android "bilinmeyen kaynaklardan yükleme" izni ister; bu izin, APK'yı indirdiğin uygulama (tarayıcı ya da dosya yöneticisi) için verilir.
- Uygulama, demo kulüplerin ve kişilerin olduğu test sunucusuna bağlanır. Kayıt olurken gerçek bir e-posta gerekmez, e-posta doğrulaması kapalıdır.
- Yaş doğrulaması bu sürümde taklittir: "e-Devlet ile doğrula" adımı gerçek bir sorgu yapmaz.

## İncelemek için

Kodu çalıştırmadan incelemek ya da testleri kendi bilgisayarında koşturmak için hesap, Docker ya da bulut gerekmez (Node.js 20+ yeterli):

```bash
npm ci
npm test          # 98 birim testi
npm run db:test   # 209 veritabanı testi: Postgres, PGlite ile bilgisayarın içinde çalışır
npm run typecheck
```

Nereden başlamalı:

| Konu | Nerede |
|---|---|
| Uyum (zevk benzerliği) hesabı | `private.taste_similarity` → [`supabase/migrations/20261028100000_matching.sql`](supabase/migrations/20261028100000_matching.sql) |
| Kulüp önerileri ve kulüp kuralları | [`supabase/migrations/20261028140000_open_clubs.sql`](supabase/migrations/20261028140000_open_clubs.sql) |
| Güvenlik kuralları (RLS, yetkiler) | Her migration'ın sonundaki `revoke` / `grant` ve `create policy` satırları; testleri [`tests/db/schema.test.mjs`](tests/db/schema.test.mjs) |
| Sesli oturum ve oda erişimi | [`supabase/migrations/20261028210000_session_voice_access.sql`](supabase/migrations/20261028210000_session_voice_access.sql), [`src/features/sessions`](src/features/sessions) |
| Araştırma için ölçüm | `membership_events`, `compat_snapshots`, `room_stays` ve uygulama içi sorular: [Doğrulama ölçümü](docs/ARCHITECTURE.md#doğrulama-ölçümü) |
| Uygulamanın yapısı | Her özellik `src/features/<özellik>/` altında: `api.ts` (sunucu çağrıları) → `queries.ts` → `screens/`. Rotalar `src/app/` altında ince dosyalar |
| Mimari kararlar | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |

Bu dosyanın geri kalanı uygulamayı kendi Supabase ve LiveKit hesaplarınla kurmak içindir; incelemek için gerekmez.

## Öne çıkanlar

- **Zevk eşleştirmesi:** Uyum, iki kişinin ortak izlediği filmlere verdiği puanlardan hesaplanır; kulüp önerileri kişinin üyelerle ortalama uyumuna göre sıralanır. Letterboxd ve Netflix geçmişi içe aktarılabilir.
- **Küçük kulüpler ve sesli oturumlar:** En fazla 6 kişi. Kulüp bir film ve saat seçer, oda oturumdan önce açılır, bildirim gelir. Ses LiveKit üzerinden.
- **Katılma istekleri ve moderatörler:** Kulüp herkese açık ya da onayla katılımlı olabilir.
- **Araştırma için ölçüm:** Uygulama, "zevk benzerliği küçük gruplarda katılımı ve kulüpte kalmayı öngörüyor mu?" sorusunu sahada sınamak için geliştirildi. Üyelik olayları, uyum anlık görüntüleri, odada kalma süresi ve iki kısa uygulama içi soru kaydedilir; kayıtlar hesap yerine rastgele bir araştırma kimliğiyle tutulur.
- **Güvenlik veritabanında:** Kurallar istemcide kullanıcı deneyimi için, veritabanında (RLS, CHECK, RPC) güvenlik için iki kez uygulanır. Veritabanı kuralları PGlite üzerinde çalışan 200'ü aşkın testle denenir.

**Teknoloji:** Expo (React Native), Expo Router, TanStack Query, Supabase (Postgres, RLS, pg_cron, Edge Functions), LiveKit, EAS.

**Durum:** Faz 1 prototipi, Android. e-Devlet yaş doğrulaması, ödemeler ve reklamlar bu aşamada açıkça işaretlenmiş taklitlerdir (Faz 2'de gerçeklerine geçilecek). Film kataloğu Wikidata'dan (CC0) aktarılır.

Mimari, veri modeli ve Faz 2 sınırları için: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Kurulum

### 1. Bağımlılıklar

```bash
npm install
```

### 2. Supabase projesi

1. [supabase.com](https://supabase.com) üzerinde yeni bir proje aç. Türkiye'ye en yakın bölge Frankfurt'tur (eu-central-1).
2. Şemayı ve onboarding başlık havuzunu yükle:

   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npm run db:push
   ```

   Test edenler Keşfet'i boş görmesin diye demo kullanıcıları ve kulüpleri de yüklemek istersen son komut yerine `npx supabase db push --linked --include-seed` çalıştır. Gerçek kullanıcılardan önce demo verisini sil: [Bakım ve demo](docs/ARCHITECTURE.md#bakım-ve-demo).

   Alternatif: `supabase/migrations/` altındaki SQL dosyalarını ad sırasıyla Dashboard → SQL Editor'da çalıştır.
3. Dashboard → Authentication → Sign In / Providers → Email altında **Confirm email** seçeneğini kapat. Supabase'in yerleşik e-postası yalnızca proje ekibinin adreslerine ve saatte birkaç e-posta gönderir; açık kalırsa ekip dışındaki test edenler kayıt olamaz.
4. Şifre sıfırlama e-postası bağlantı değil, uygulamaya girilen 6 haneli kod içerir. Önce Auth → SMTP Settings'ten kendi e-posta sağlayıcını bağla, sonra Authentication → Email Templates → **Reset Password** şablonuna `supabase/templates/recovery.html` içeriğini yapıştır. Yeni ücretsiz projelerde şablon, kendi SMTP'n bağlanmadan düzenlenemiyor. O zamana kadar e-posta yalnızca ekip adreslerine gider; ekip dışındaki bir adres için uygulama bunu açıklayan bir mesaj gösterir.

### 3. Ortam değişkenleri

```bash
cp .env.example .env
```

`.env` dosyasına Dashboard → Project Settings → API sayfasındaki proje URL'sini ve publishable (veya anon) anahtarı yaz. `service_role` anahtarını asla buraya koyma.

Yerel Supabase (Docker) ile çalışırken adres `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` olur. Telefondaki geliştirme sürümü bu adresi kendiliğinden Metro'nun çalıştığı bilgisayarın ağdaki adresine çevirir (`src/lib/devHost.ts`). Bilgisayarın IP'si değişirse (ör. telefonun hotspot'u yeni adres verdiyse) `.env`'e dokunma: Metro'yu yeniden başlat ve telefondan yeni QR kodla ya da yeni adresle bağlan.

### 4. Çalıştır

```bash
npm start
```

Android telefonda Expo Go ile QR kodunu okut ya da emülatör açıksa terminalde `a` tuşuna bas.

> Sesli oturumlar Expo Go'da çalışmaz; onlar için geliştirme sürümü (development build) gerekir: [Sesli oturumları ayarlamak](#sesli-oturumları-ayarlamak). Test edenlere dağıtılan sürüm: [Test sürümünü dağıtmak](#test-sürümünü-dağıtmak).

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm start` | Geliştirme sunucusu |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run lint` | ESLint |
| `npm test` | Birim testleri (CSV ayrıştırıcı, onboarding adımları, uyum yüzdesi, sohbet zaman çizelgesi, oturum saatleri, başlık eşleştirme, premium fiyat ve abonelik hesapları, tarih ve metin yardımcıları) |
| `npm run db:test` | Şema, uyum, kulüp kuralı, oturumun filmi, bildirim, ölçüm, geri bildirim, profil fotoğrafı, reklam ödülü ve hesap silme testleri. Supabase'i PGlite üzerinde taklit eder, Docker gerekmez |
| `npm run db:migrate:local` | Yeni migration'ları çalışan yerel Supabase'e uygular |
| `npm run db:seed:local` | Yerel veritabanına 30 demo kullanıcı, 11 demo kulüp (biri onayla katılımlı, bekleyen isteklerle), yaklaşan oturumlar ve sohbet mesajları yükler |
| `npm run db:seed:cloud` | Aynı demo verisini bulut projesine yükler; tekrar çalıştırmak süresi geçmiş demo oturumlarını ileri alır |
| `npm run voice:configure:local` | `.env.livekit` içindeki LiveKit adresini ve anahtarlarını yerel Supabase Vault'una yazar |
| `npm run voice:configure:cloud` | Aynı değerleri bağlı bulut projesinin Vault'una yazar (önce `npx supabase link`) |
| `npm run update:preview -- "mesaj"` | Test sürümüne uzaktan güncelleme gönderir; `--dry-run` paketi yalnızca üretip denetler |
| `npm run metrics` | Bulut projesinde doğrulama hunisini ve haftalık hareketi gösterir; `-- --local` yerel veritabanında. Demo hesaplar sayılmaz |
| `npm run dashboard` | Ölçüm panelini ayrı bir pencerede açar; `npm run dashboard:shortcut` masaüstüne kısayolunu koyar (Windows) |
| `npm run db:push` | Migration'ları bağlı Supabase projesine uygular |
| `npm run db:types` | Şemadan `src/types/database.types.ts` dosyasını yeniden üretir |
| `npm run db:types:local` | Aynısını çalışan yerel Supabase'ten yapar (bulut projesi bağlı değilken) |

## Hesap işlemlerini denemek (yerel)

- **Şifremi unuttum:** giriş ekranındaki bağlantı e-postana 6 haneli bir kod gönderir. Yerelde e-postalar gerçekten gönderilmez; http://127.0.0.1:54324 adresindeki test posta kutusunda (Mailpit) görünür. Kodu ve yeni şifreni yazınca uygulamaya girmiş olursun.
- **Hesabı sil:** Profil sekmesinin en altında. Şifreni yeniden girersin; hesabın, profil fotoğrafın ve verilerin kalıcı olarak silinir, uygulama karşılama ekranına döner.

## Onboarding'i denemek

- **Yaş doğrulama** Faz 1'de simüle edilir: "18 yaşından büyüğüm" butonu yeterli.
- **Letterboxd:** letterboxd.com → Settings → Import & Export → *Export your data* → zip içindeki `ratings.csv`.
- **Netflix:** netflix.com → Hesap → Profil → İzleme etkinliği → *Tümünü indir* → `NetflixViewingHistory.csv`.
- CSV dosyasını telefona e-posta veya bulut sürücüsüyle aktarabilirsin; emülatöre sürükleyip bırakmak da olur.
- **Manuel:** 48 başlıklık havuzdan en az 10 tanesini puanla. Yıldızlara dokun ya da parmağını sürükle; yıldızın sol yarısı yarım puan verir.

## Profil fotoğrafını denemek

- **Profil → Profili düzenle → Fotoğraf ekle.** Galeriden seçtiğin fotoğrafı kareye kırparsın; fotoğraf hemen yüklenir ve kulüplerde, sohbette, sesli odada görünür. "Kaldır" fotoğrafı siler.
- Yerelde yüklenen dosyalar Supabase Studio'da (http://127.0.0.1:54323) **Storage → avatars** altında görünür.
- Fotoğraf seçme yerel kod istediği için bu özellik **1.2.0** sürümüyle geldi. Telefonda denemek için yeni geliştirme sürümünü, test edenler için yeni Kafadar Test APK'sını kur; eski APK'lar 1.2.0 güncellemelerini almaz.

## Kulüpleri denemek (yerel)

Keşfet akışı boş kalmasın diye önce demo kullanıcıları ve kulüpleri yükle:

```bash
npm run db:seed:local
```

Telefonda onboarding'i tamamlayınca **Keşfet** sekmesinde puanlarına en çok benzeyen kafadarları ve uyumuna göre sıralanmış kulüpleri görürsün. Bir kulübe "Katıl"la girebilir, kulüp sayfasından üyelere bakabilir ya da sağ alttaki **+** ile kendi kulübünü kurabilirsin. Kulüpler 4 kişide aktifleşir, en fazla 6 kişi olur; aynı anda en fazla 3 kulüpte olabilirsin. Uyum hesabının ayrıntıları: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#uyum-ve-öneriler)

## Sohbeti denemek (yerel)

Bir kulübe katıldıktan sonra kulüp sayfasındaki **Kulüp sohbeti** kartına dokun. Demo hesaplarla giriş yapılamadığı için karşı tarafın mesajını veritabanından gönderebilirsin; mesaj telefonda anında belirir. Örneğin Bilimkurgu Gecesi'nde Mert adına:

```bash
docker exec supabase_db_kafadar psql -U postgres -c "insert into public.chat_messages (club_id, sender_id, body) values (md5('demo-club:bilimkurgu')::uuid, md5('demo.mert@kafadar.test')::uuid, 'Selam! Bu hafta ne izliyoruz?')"
```

Kendi mesajını silmek, başkasının mesajını raporlamak ya da kişiyi engellemek için mesaja basılı tut. Engeli kişi sayfasındaki **Güvenlik** bölümünden kaldırabilirsin. Ayrıntılar: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#kulüp-sohbeti)

## Oturum planlamak

Aktif (4–6 üyeli) kulübün sayfasındaki **Sıradaki oturum** kartından gün, saat ve süre seçilir. **Film seç** ile kulübün oturumdan önce izleyeceği film eklenebilir. Popüler filmlerden seçebilir ya da katalogda arayabilirsin; Türkçe karakter yazmak gerekmez ("kis uykusu" yeterli). Film katalogda yoksa adıyla eklenir.

Oturum kartında filmi kulüpten kimlerin izlediği görünür. Daha önce puanladığın ya da Letterboxd / Netflix geçmişinde olan film kendiliğinden "izlendi" sayılır. **İzledim** ile filmi istersen puanlayarak işaretlersin; puanın kulüp arkadaşlarına görünmez, uyum hesabına katılır.

## Sesli oturumları ayarlamak

1. [cloud.livekit.io](https://cloud.livekit.io)'da ücretsiz bir proje aç (kredi kartı gerekmez). Proje → Settings → API Keys'ten adresi (`wss://…livekit.cloud`), API key'i ve secret'ı al.
2. `.env.livekit.example` dosyasını `.env.livekit` adıyla kopyala ve doldur. Bu dosya git'e girmez.
3. Yerel Supabase çalışırken:

   ```bash
   npm run voice:configure:local
   ```

Bulut Supabase projesine (`npx supabase link` yapılmışken) aynı dosyadan yaz:

```bash
npm run voice:configure:cloud
```

Sesli oda Expo Go'da çalışmaz; uygulamanın geliştirme sürümü (development build) gerekir:

1. `npx eas-cli@latest login` ile Expo hesabına gir.
2. `npx eas-cli@latest build --profile development --platform android`; derleme bitince verilen bağlantıdan APK'yı telefona kur.
3. `npm start`: `expo-dev-client` kurulu olduğu için geliştirme sürümüne bağlanır (Expo Go ile denemek için terminalde `s`).

Uygulamanın JavaScript'i Metro'dan gelir; yeni bir yerel paket eklenmedikçe yeniden derlemek gerekmez.

## Premium'u denemek

Profil sekmesindeki **Kafadar Plus ve VIP** kartından planlara geçilir. Ödemeler Faz 2'de açılacak; şimdilik:

- **Satın alma simülasyonu:** plan seçip "Satın almayı simüle et"e dokununca ödeme alınmaz, kart bilgisi istenmez. Üyelik yalnızca o telefonda kaydedilir: profilde rozet görünür, kartına dokununca yenilemeyi açıp kapatabilir ya da simülasyonu sıfırlayabilirsin. Ayrıcalıklar (5 ya da sınırsız kulüp, uyum raporu, öne çıkma) henüz açılmaz.
- **Reklam ödülü gerçekten işler:** kulüp sınırına gelince çıkan uyarıdaki **Reklam izle · +1 kulüp** 15 saniyelik simüle bir reklam açar; bitince 4. kulübe katılabilirsin (kişi başı bir kez).
- **Kulüp yükseltmesi** kulüp sayfasındaki "Kulübü premium'a yükselt" kartından, **özel kulüpler** Keşfet'in en altındaki iki örnek kulüpten denenir.

Reklam ödülünü yeniden denemek için yerel veritabanındaki bütün ödülleri sil:

```bash
docker exec supabase_db_kafadar psql -U postgres -c "delete from public.ad_rewards"
```

Paketler, fiyatlar ve Faz 2'de değişecek yerler: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#premium-ve-reklam-ödülü)

## Test sürümünü dağıtmak

Test edenler, bulut Supabase projesine bağlı ayrı bir uygulama kurar: **Kafadar Test**.

```bash
npx eas-cli@latest build --profile preview --platform android
```

- `eas.json`'daki `preview` profili `APP_VARIANT=preview` ile derler. `app.config.js` bu durumda uygulamanın adını, paket adını (`com.kafadar.app.preview`) ve bağlantı şemasını değiştirir; test sürümü geliştirme sürümünün yanına ayrı bir uygulama olarak kurulur. İlk derlemede EAS bu paket adı için yeni bir imza anahtarı oluşturup saklar.
- Bulut projesinin adresi ve publishable anahtarı profilin `env` alanındadır; yerel `.env` EAS'a yüklenmez. Proje değişirse bu iki değeri `eas.json`'da güncelle.
- JavaScript APK'nın içindedir, Metro gerekmez. Kod değişiklikleri yeni APK olmadan, uzaktan güncellemeyle gider (aşağıda).
- APK küçük kalsın diye yalnızca telefon işlemcileri (ARM) için derlenir.
- Derleme bitince build sayfasındaki kurulum bağlantısını ya da QR kodunu test edenlerle paylaş; Expo hesabı gerekmez. Android, APK'yı indiren tarayıcıya bilinmeyen uygulamaları yükleme izni vermeni ister.

### Test sürümüne güncelleme göndermek

```bash
npm run update:preview -- "Sohbette mesaj silme düzeltildi"
```

- Telefon güncellemeyi uygulama açılırken indirir; uygulama arka plandan öne gelince de en fazla 15 dakikada bir bakar. Güncelleme inince uygulama "Yeni sürüm hazır" diye sorar; "Sonra" denirse bir sonraki açılışta uygulanır. Sesli odadayken sorulmaz.
- `eas update`, `eas.json`'daki derleme profilinin `env` alanını okumaz ve yerel `.env`'deki yerel Supabase adresini pakete gömebilir. Betik bu yüzden paketi `preview` profilinin değerleriyle ve `.env` yüklenmeden üretir; içinde bulut adresinin olduğunu, yerel adresin olmadığını denetledikten sonra yayınlar.
- Uzaktan güncelleme yalnızca JavaScript'i ve görselleri değiştirir. Yeni bir yerel paket eklenince `app.json`'daki `version` artırılır ve yeni APK derlenir. Güncellemeler yalnızca aynı sürümdeki APK'lara gider (`runtimeVersion: appVersion`); böylece eski APK'lar, içlerinde olmayan yerel koda ihtiyaç duyan bir güncelleme almaz.
- Profil sekmesinin altında kurulu sürüm ve son güncellemenin zamanı görünür; test edenler hangi sürümde olduklarını oradan söyler.

## Oturum bildirimleri

Kulüp üyelerine iki bildirim gider: oturum planlanınca (planlayan dışındakilere) ve sesli oda açılınca, yani başlamadan 10 dakika önce (herkese). Bildirime dokununca kulüp sayfası açılır. İzin, kulüp sayfasındaki "Oturumları kaçırma" kartından istenir. Bildirimler Expo Go'da ve web'de çalışmaz; geliştirme ya da test sürümü gerekir.

Android bildirimleri Firebase Cloud Messaging (FCM) üzerinden gider. Bir kez kurulur:

1. [console.firebase.google.com](https://console.firebase.google.com)'da bir proje aç (Google Analytics gerekmez).
2. Projeye iki Android uygulaması ekle: `com.kafadar.app` (geliştirme) ve `com.kafadar.app.preview` (test). `google-services.json`'ı indirip proje köküne koy; iki uygulamayı da içerir. Bu dosyada yalnızca herkese açık tanımlayıcılar vardır, git'e girer.
3. Firebase → Proje ayarları → Hizmet hesapları → **Yeni özel anahtar oluştur**. İnen JSON gizlidir; proje klasörüne koyma.
4. expo.dev → kafadar → Project settings → Credentials → Android → iki paket adı için de **FCM V1 service account key** olarak bu JSON'u yükle, sonra bilgisayardan sil.
5. Yeni geliştirme ve test sürümlerini derle.

Sunucu tarafı migration'la kurulur: `send_session_notifications()` her dakika `pg_cron`'la çalışır ve bildirimleri `pg_net` ile Expo'nun push servisine gönderir. Yerel Supabase'te de aynı iş çalışır; telefonun push kodu yerel veritabanına kayıtlıysa bildirim gerçekten gelir.

## Kullanımı ölçmek

```bash
npm run metrics
```

Prototipin sorusuna, yani insanların kulübe katılıp oturumlara gelip gelmediğine, cevap veren iki tablo basar. Demo hesaplar sayılmaz, kendi test hesapların sayılır.

- **Doğrulama hunisi:** kayıt oldu → yaşını doğruladı → başlangıç adımlarını bitirdi → bir kulübe katıldı → aktif (4+ üyeli) bir kulüpte → kulübünde oturum planlandı → sesli odaya girdi → iki ayrı oturuma girdi. Her adımın yanında kayıt olanların yüzde kaçının o adıma ulaştığı yazar.
- **Haftalık hareket:** son 8 hafta için kayıt, başlangıç adımlarını bitiren, kulübe katılım, planlanan ve yapılan oturum (en az iki kişinin odaya girdiği), odaya giren kişi, mesaj ve aktif kullanıcı sayısı.

Sesli odaya giriş, uygulama odaya bağlanmak için erişim kodunu aldığında kaydedilir; odada kalınan süre henüz ölçülmüyor. `npm run metrics -- --local` aynı tabloları yerel veritabanından gösterir.

Sayıların yanında test edenlerin sözü de toplanır: Profil → **Geri bildirim gönder**'den hata, öneri ya da başka bir not yazılır. Mesaj hesapla ve uygulama sürümüyle birlikte kaydedilir; ölçüm panelinde kimin yazdığı gösterilmeden okunur.

### Ölçüm paneli

Masaüstündeki **Kafadar Paneli** kısayolu ya da `npm run dashboard`, ölçümleri ayrı bir pencerede gösterir. Kısayol yoksa `npm run dashboard:shortcut` oluşturur.

- **Özet:** kayıt olan, bu hafta aktif (geçen haftaya göre), gerçekleşen oturum, sesli odaya giren ve sohbet mesajı.
- **Doğrulama hunisi:** her adımın kayıtlara ve bir önceki adıma oranı; en büyük kayıp işaretli.
- **Değerlendirme:** verinin şu an söylediklerini kısa cümlelerle yazar; kullanıcı sayısı azken oranların erken olduğunu hatırlatır.
- **Haftalık hareket:** sekiz ölçü için 4, 8 ya da 12 haftalık küçük grafikler. "Tablo" aynı sayıları tablo olarak gösterir.
- **Geri bildirimler:** uygulamadan gelen son 50 mesaj, türleri ve hangi sürümden gönderildikleriyle.
- **Kulüpler ve son oturumlar:** gerçek üyesi olmuş kulüpler ve en yeni 20 oturum.

Üstten **Bulut** ya da **Yerel** veri seçilir; panel 5 dakikada bir kendini yeniler. Veri Supabase CLI ile okunur ve bilgisayardan çıkmaz: sunucu yalnızca bu bilgisayardan (127.0.0.1) erişilebilir. Panel penceresi kapanınca sunucu da kapanır.

## Claude Code ile tarayıcı kontrolü

Proje kökündeki `.mcp.json`, Claude Code için Playwright MCP sunucusunu tanımlar (Pixel 7 görünümü, her oturumda temiz profil). Claude Code ilk açılışta bu sunucuya güvenip güvenmediğini sorar. Ekran görüntüleri ve konsol kayıtları `.playwright-mcp/` klasörüne yazılır, git'e girmez. Web sürümü ekran klavyesini ve dokunmatik hareketleri taklit edemediği için bunlar telefonda denenmelidir.
