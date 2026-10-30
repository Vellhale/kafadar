// .env.livekit içindeki LiveKit adresini ve anahtarlarını Supabase Vault'una yazar.
//   yerel (varsayılan): Docker'daki yerel Supabase, psql'e standart girişten
//   --linked: bağlı bulut projesi, `supabase db query --linked` ile (önce `supabase link`)
// Değerler ekrana basılmaz ve komut satırında görünmez.
// Kullanım: .env.livekit.example → .env.livekit olarak kopyala, doldur,
//   `npm run voice:configure:local` ya da `npm run voice:configure:cloud`
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ENV_FILE = new URL('../.env.livekit', import.meta.url);
const CONTAINER = 'supabase_db_kafadar';
const LINKED = process.argv.includes('--linked');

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

// Yalnızca harf, rakam ve URL karakterleri: tırnak vb. SQL'e sızamaz, değerler tırnak içinde güvenle yazılır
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
  `delete from vault.secrets where name in (${Object.keys(settings)
    .map((name) => `'${name}'`)
    .join(', ')});`,
  ...Object.entries(settings).map(([name, value]) => `select vault.create_secret('${value}', '${name}');`),
].join('\n');

const result = LINKED ? runLinked(sql) : runLocal(sql);

if (result.status !== 0) {
  // Hata metni sorguyu (dolayısıyla anahtarları) içerebilir: ekrana basmadan önce gizle
  const message = Object.values(settings).reduce(
    (text, value) => text.split(value).join('***'),
    (result.stderr || result.stdout || result.error?.message || 'bilinmeyen hata').trim(),
  );
  console.error(
    `Vault'a yazılamadı (${LINKED ? 'proje bağlı ve `supabase login` yapılmış mı?' : 'yerel Supabase çalışıyor mu?'}): ${message}`,
  );
  process.exit(1);
}

console.log(
  LINKED ? "LiveKit ayarları bağlı Supabase projesinin Vault'una yazıldı." : "LiveKit ayarları yerel Supabase Vault'una yazıldı.",
);

function runLocal(query) {
  return spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-o', '/dev/null'],
    { input: query, encoding: 'utf8' },
  );
}

// Sorgu yalnızca sahibinin okuyabildiği geçici bir dosyadan gider ve hemen silinir
function runLinked(query) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kafadar-voice-'));
  const file = path.join(dir, 'vault.sql');
  try {
    writeFileSync(file, query, { mode: 0o600 });
    return spawnSync('npx', ['supabase', 'db', 'query', '--linked', '-f', file], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
