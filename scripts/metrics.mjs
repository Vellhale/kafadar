// Doğrulama ölçümü: kayıttan sesli odaya huni ve haftalık hareket (demo hesaplar hariç).
// Hesaplar veritabanında: private.validation_funnel() ve private.weekly_activity()
// (supabase/migrations/20261031100000_validation_metrics.sql).
// Kullanım: npm run metrics             bağlı bulut projesi (önce `supabase link`)
//           npm run metrics -- --local  Docker'daki yerel Supabase
import { spawnSync } from 'node:child_process';

const LOCAL = process.argv.includes('--local');
const WEEKS = 8;
const COLUMNS = [
  ['signups', 'Kayıt'],
  ['onboarded', 'Başladı'],
  ['club_joins', 'Katılım'],
  ['sessions_planned', 'Planlanan'],
  ['sessions_held', 'Yapılan'],
  ['attendees', 'Odaya giren'],
  ['chat_messages', 'Mesaj'],
  ['active_users', 'Aktif'],
];

const funnel = query('select step, label, users from private.validation_funnel()');
const weeks = query(`select * from private.weekly_activity(${WEEKS})`);

const signups = Number(funnel[0]?.users ?? 0);
console.log(`\nDoğrulama hunisi · ${LOCAL ? 'yerel' : 'bulut'} · demo hesaplar hariç\n`);
for (const { label, users } of funnel) {
  const count = Number(users);
  const share = signups > 0 ? `%${Math.round((count / signups) * 100)}` : '';
  console.log(`  ${label.padEnd(30)}${String(count).padStart(6)}${share.padStart(7)}`);
}

// CLI tarihi "2026-10-26T00:00:00Z" biçiminde döner; yalnızca gün kısmı kullanılır
const weekLabel = (date) =>
  new Date(`${String(date).slice(0, 10)}T00:00:00Z`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
console.log(`\nHaftalık hareket · Pazartesi başlayan son ${WEEKS} hafta\n`);
console.log(`  ${'Hafta'.padEnd(8)}${COLUMNS.map(([, title]) => title.padStart(title.length + 2)).join('')}`);
for (const week of weeks) {
  const cells = COLUMNS.map(([key, title]) => String(Number(week[key])).padStart(title.length + 2));
  console.log(`  ${weekLabel(week.week_start).padEnd(8)}${cells.join('')}`);
}
console.log(
  '\n  Yapılan: en az iki kişinin sesli odaya girdiği oturum.' +
    '\n  Aktif: puan veren, kulübe katılan, oturum planlayan, mesaj yazan ya da odaya giren kişi.\n',
);

function query(sql) {
  const args = ['supabase', 'db', 'query', LOCAL ? '--local' : '--linked', '--agent', 'no', '-o', 'json'];
  // Windows'ta npx bir .cmd dosyasıdır ve kabukla çalışır: komut satırı burada kurulur (sorgularda çift tırnak yok)
  const result =
    process.platform === 'win32'
      ? spawnSync(['npx', ...args, `"${sql}"`].join(' '), { encoding: 'utf8', shell: true })
      : spawnSync('npx', [...args, sql], { encoding: 'utf8' });
  const output = result.stdout ?? '';
  const start = output.indexOf('[');
  if (result.status !== 0 || start === -1) {
    const hint = LOCAL ? 'yerel Supabase çalışıyor mu?' : 'proje bağlı ve `supabase login` yapılmış mı?';
    console.error(`Ölçüm sorgusu çalışmadı (${hint})\n${(result.stderr || output).trim()}`);
    process.exit(1);
  }
  return JSON.parse(output.slice(start));
}
