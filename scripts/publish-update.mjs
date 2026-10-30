// Test sürümüne (EAS "preview" kanalı) uzaktan güncelleme gönderir: yeni JavaScript ve görseller
// telefona uygulama açılırken iner, yeni APK gerekmez (yeni bir yerel paket eklenmedikçe).
//
// `eas update`, eas.json'daki derleme profilinin env alanını okumaz; Expo CLI ise yerel .env'deki
// yerel Supabase adresini pakete gömebilir. Bu yüzden paket burada preview profilinin değerleriyle ve
// .env yüklenmeden üretilir; içinde bulut adresinin olduğu, yerel adresin olmadığı denetlenir, sonra
// hazır paket yayınlanır.
// Kullanım: npm run update:preview -- "Ne değişti"
//   --dry-run: paketi üretip denetler, yayınlamaz
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Önbellekteki EAS CLI sürümü; yeni bir sürüm mobil veride ~20 MB indirir
const EAS_CLI = 'eas-cli@27.1.0';
const OUT_DIR = 'dist';
const LOCAL_URLS = ['127.0.0.1:54321', 'localhost:54321'];

const DRY_RUN = process.argv.includes('--dry-run');
const message = process.argv
  .slice(2)
  .filter((arg) => arg !== '--dry-run')
  .join(' ')
  .replaceAll('"', "'")
  .trim();
if (!message && !DRY_RUN) {
  console.error('Güncellemeyi anlatan kısa bir mesaj yaz: npm run update:preview -- "Ne değişti"');
  process.exit(1);
}

const preview = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8')).build.preview;
const env = { ...process.env, ...preview.env, EXPO_NO_DOTENV: '1' };

// --clear: Metro önbelleğinde .env'deki adresle dönüştürülmüş dosyalar kalmasın
run('npx', ['expo', 'export', '--platform', 'android', '--output-dir', OUT_DIR, '--clear']);

// Hermes paketinde dizgeler düz metin durur
const bundleDir = path.join(OUT_DIR, '_expo', 'static', 'js', 'android');
const bundle = Buffer.concat(readdirSync(bundleDir).map((file) => readFileSync(path.join(bundleDir, file))));
const cloudHost = new URL(preview.env.EXPO_PUBLIC_SUPABASE_URL).host;
if (!bundle.includes(cloudHost) || LOCAL_URLS.some((url) => bundle.includes(url))) {
  console.error(`Paket bulut adresini (${cloudHost}) içermiyor ya da yerel adres içeriyor; güncelleme yayınlanmadı.`);
  process.exit(1);
}
console.log(`Paket denetlendi: Supabase adresi ${cloudHost}`);
if (DRY_RUN) process.exit(0);

run('npx', [
  '-y',
  EAS_CLI,
  'update',
  '--skip-bundler',
  '--input-dir',
  OUT_DIR,
  '--platform',
  'android',
  '--channel',
  preview.channel,
  '--environment',
  'preview',
  '--message',
  message,
  '--non-interactive',
]);

function run(command, args) {
  // Windows'ta npx bir .cmd dosyasıdır ve kabukla çalışır: komut satırı burada kurulur,
  // boşluk ya da kabuk karakteri içeren argüman tırnaklanır
  const result =
    process.platform === 'win32'
      ? spawnSync([command, ...args.map((arg) => (/[\s&|<>^()]/.test(arg) ? `"${arg}"` : arg))].join(' '), {
          env,
          stdio: 'inherit',
          shell: true,
        })
      : spawnSync(command, args, { env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
