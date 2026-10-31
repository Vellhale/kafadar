// Kafadar ölçüm paneli: doğrulama hunisi, haftalık hareket, kulüpler ve son oturumlar ayrı bir
// pencerede. Veri Supabase CLI ile private.metrics_dashboard() fonksiyonundan okunur
// (supabase/migrations/20261031120000_metrics_dashboard.sql) ve bu bilgisayardan dışarı çıkmaz:
// sunucu yalnızca 127.0.0.1'i dinler.
// Kullanım: npm run dashboard   (bulut verisi için önce `supabase login` ve `supabase link`)
//   --no-open: pencereyi açmaz, yalnızca adresi yazar
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const PORT = 4783;
const URL_BASE = `http://${HOST}:${PORT}/`;
const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const FAVICON = fileURLToPath(new URL('../../assets/images/favicon.png', import.meta.url));
const QUERY_TIMEOUT_MS = 60_000;
// Pencere 15 sn'de bir haber verir; bu süre boyunca ses gelmezse pencere kapanmış sayılır
const HEARTBEAT_TIMEOUT_MS = 45_000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
};

let lastHeartbeat = 0;

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', URL_BASE);
  try {
    if (url.pathname === '/api/dashboard') {
      const source = url.searchParams.get('source') === 'local' ? 'local' : 'cloud';
      const weeks = Math.min(Math.max(Number.parseInt(url.searchParams.get('weeks') ?? '', 10) || 8, 4), 26);
      sendJson(response, 200, await loadDashboard(source, weeks));
      return;
    }
    if (url.pathname === '/api/heartbeat') {
      lastHeartbeat = Date.now();
      response.writeHead(204).end();
      return;
    }
    if (url.pathname === '/favicon.png') {
      await sendFile(response, FAVICON);
      return;
    }
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    // Yalnızca public/ içindeki düz dosya adları: üst klasörlere çıkılamaz
    if (!/^[\w-]+\.(html|css|js)$/.test(name)) {
      response.writeHead(404).end();
      return;
    }
    await sendFile(response, path.join(PUBLIC_DIR, name));
  } catch (error) {
    sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    // Panel zaten açık: yeni sunucu yerine mevcut olanın penceresini aç
    console.log(`Kafadar Paneli zaten çalışıyor: ${URL_BASE}`);
    if (!process.argv.includes('--no-open')) openWindow(URL_BASE);
    return;
  }
  throw error;
});

server.listen(PORT, HOST, () => {
  console.log(`Kafadar Paneli: ${URL_BASE}  (kapatmak için pencereyi kapat ya da Ctrl+C)`);
  if (!process.argv.includes('--no-open')) openWindow(URL_BASE);
});

setInterval(() => {
  if (lastHeartbeat > 0 && Date.now() - lastHeartbeat > HEARTBEAT_TIMEOUT_MS) {
    console.log('Panel penceresi kapandı, sunucu kapatılıyor.');
    process.exit(0);
  }
}, 15_000).unref();

async function loadDashboard(source, weeks) {
  const sql = `select private.metrics_dashboard(${weeks}) as data`;
  const flag = source === 'local' ? '--local' : '--linked';
  const output = await run(`npx supabase db query ${flag} --agent no -o json "${sql}"`);
  const start = output.indexOf('[');
  if (start === -1) throw new Error('Supabase CLI beklenmeyen bir yanıt döndü.');
  const [row] = JSON.parse(output.slice(start));
  if (!row) throw new Error('Ölçüm fonksiyonu sonuç döndürmedi.');
  return { source, weeks, ...(typeof row.data === 'string' ? JSON.parse(row.data) : row.data) };
}

// Komut satırı sabit metinden kurulur (kullanıcıdan gelen değer yalnızca 4–26 arası bir sayı)
function run(commandLine) {
  return new Promise((resolve, reject) => {
    const child = spawn(commandLine, { shell: true, windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Sorgu 60 saniyede tamamlanmadı.'));
    }, QUERY_TIMEOUT_MS);
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(lastLines(stderr || stdout) || `Supabase CLI ${code} koduyla çıktı.`));
    });
  });
}

function lastLines(text, count = 4) {
  return text.trim().split(/\r?\n/).slice(-count).join('\n');
}

function openWindow(url) {
  const commandLine =
    process.platform === 'win32'
      ? // Edge'in uygulama penceresi: adres çubuğu yok, görev çubuğunda kendi simgesi var
        `start "" msedge --app=${url} --window-size=1440,940`
      : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  spawn(commandLine, { shell: true, detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

async function sendFile(response, file) {
  const body = await readFile(file);
  response.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}
