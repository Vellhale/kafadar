// .env.livekit içindeki LiveKit adresini ve anahtarlarını yerel Supabase'in Vault'una yazar.
// Değerler ekrana basılmaz ve komut satırında görünmez: psql'e standart girişten gider.
// Kullanım: .env.livekit.example → .env.livekit olarak kopyala, doldur, `npm run voice:configure:local`
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const ENV_FILE = new URL('../.env.livekit', import.meta.url);
const CONTAINER = 'supabase_db_kafadar';

if (!existsSync(ENV_FILE)) {
  console.error('.env.livekit bulunamadı. .env.livekit.example dosyasını .env.livekit olarak kopyalayıp doldur.');
  process.exit(1);
}

const values = Object.fromEntries(
  readFileSync(ENV_FILE, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);

// Vault'taki adlar (supabase/migrations/20261028210000_session_voice_access.sql)
const settings = {
  livekit_url: values.LIVEKIT_URL,
  livekit_api_key: values.LIVEKIT_API_KEY,
  livekit_api_secret: values.LIVEKIT_API_SECRET,
};

// Yalnızca harf, rakam ve URL karakterleri: tırnak vb. SQL'e sızamaz
const invalid = Object.entries(settings)
  .filter(([, value]) => !value || !/^[\w:/.-]+$/.test(value))
  .map(([name]) => name);
if (invalid.length > 0) {
  console.error(`.env.livekit içinde eksik ya da geçersiz değer: ${invalid.join(', ')}`);
  process.exit(1);
}
if (!/^wss?:\/\//.test(settings.livekit_url)) {
  console.error('LIVEKIT_URL wss:// ile başlamalı (LiveKit Cloud proje adresi).');
  process.exit(1);
}

const sql = [
  ...Object.entries(settings).map(([name, value]) => `\\set ${name} '${value}'`),
  `delete from vault.secrets where name in (${Object.keys(settings)
    .map((name) => `'${name}'`)
    .join(', ')});`,
  ...Object.keys(settings).map((name) => `select vault.create_secret(:'${name}', '${name}');`),
].join('\n');

const result = spawnSync(
  'docker',
  ['exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-o', '/dev/null'],
  { input: sql, encoding: 'utf8' },
);

if (result.status !== 0) {
  // Hata metni sorguyu (dolayısıyla anahtarları) içerebilir: ekrana basmadan önce gizle
  const message = Object.values(settings).reduce(
    (text, value) => text.split(value).join('***'),
    (result.stderr || result.error?.message || 'bilinmeyen hata').trim(),
  );
  console.error(`Vault'a yazılamadı (yerel Supabase çalışıyor mu?): ${message}`);
  process.exit(1);
}

console.log("LiveKit ayarları yerel Supabase Vault'una yazıldı.");
