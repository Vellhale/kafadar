# Kafadar

Beğeni eşleşmeli film kulübü: filmi kendi zamanında izle, sohbeti zevkine yakın 4–6 kişilik kulübünle planlı oturumlarda yap.

Bu depo **Faz 1** (geliştirme / doğrulama prototipi) kodudur ve Android hedeflidir. Mimari, veri modeli ve Faz 2 sınırları için: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Kurulum

### 1. Bağımlılıklar

```bash
npm install
```

### 2. Supabase projesi

1. [supabase.com](https://supabase.com) üzerinde yeni bir proje aç.
2. Şemayı ve onboarding başlık havuzunu yükle (veritabanı şifresi sorulur):

   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npm run db:push
   ```

   Alternatif: `supabase/migrations/` altındaki iki SQL dosyasını sırayla Dashboard → SQL Editor'da çalıştır.
3. Geliştirme kolaylığı için Dashboard → Authentication → Sign In / Providers → Email altında **Confirm email** seçeneğini kapat. Açık kalırsa kayıttan sonra e-posta doğrulaması gerekir ve ücretsiz planda e-posta gönderimi saatlik sınırlıdır.

### 3. Ortam değişkenleri

```bash
cp .env.example .env
```

`.env` dosyasına Dashboard → Project Settings → API sayfasındaki proje URL'sini ve publishable (veya anon) anahtarı yaz. `service_role` anahtarını asla buraya koyma.

### 4. Çalıştır

```bash
npm start
```

Android telefonda Expo Go ile QR kodunu okut ya da emülatör açıksa terminalde `a` tuşuna bas.

> LiveKit (sesli oturum) eklendiğinde Expo Go yetmeyecek; development build gerekecek: `npx expo run:android` veya `npx eas-cli@latest build --profile development`.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm start` | Geliştirme sunucusu |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run lint` | ESLint |
| `npm test` | Birim testleri (CSV ayrıştırıcı, onboarding adımları) |
| `npm run db:test` | Şema ve eşleştirme testleri. Supabase'i PGlite üzerinde taklit eder, Docker gerekmez |
| `npm run db:migrate:local` | Yeni migration'ları çalışan yerel Supabase'e uygular |
| `npm run db:seed:local` | Yerel veritabanına 15 demo kullanıcı yükler (eşleştirmeyi denemek için) |
| `npm run db:match:local` | Yerel veritabanında eşleştirmeyi bir kez çalıştırır |
| `npm run db:push` | Migration'ları bağlı Supabase projesine uygular |
| `npm run db:types` | Şemadan `src/types/database.types.ts` dosyasını yeniden üretir |

## Onboarding'i denemek

- **Yaş doğrulama** Faz 1'de simüle edilir: "18 yaşından büyüğüm" butonu yeterli.
- **Letterboxd:** letterboxd.com → Settings → Import & Export → *Export your data* → zip içindeki `ratings.csv`.
- **Netflix:** netflix.com → Hesap → Profil → İzleme etkinliği → *Tümünü indir* → `NetflixViewingHistory.csv`.
- CSV dosyasını telefona e-posta veya bulut sürücüsüyle aktarabilirsin; emülatöre sürükleyip bırakmak da olur.
- **Manuel:** 48 başlıklık havuzdan en az 10 tanesini puanla. Yıldızlara dokun ya da parmağını sürükle; yıldızın sol yarısı yarım puan verir.

## Eşleştirmeyi denemek (yerel)

Tek başına eşleşemeyeceğin için önce demo kullanıcıları yükle:

```bash
npm run db:seed:local
```

Telefonda onboarding'i tamamladıktan sonra eşleştirmeyi çalıştır:

```bash
npm run db:match:local
```

Ana ekranda en geç bir dakika içinde (ya da "Tekrar kontrol et"e dokununca) kulübün, uyum düzeyi ve üyeleri görünür. Algoritmanın ayrıntıları: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#eşleştirme-servisi)
