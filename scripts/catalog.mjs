// Kendi film kataloğumuz: popüler filmlerin adını, özgün adını ve yılını Wikidata'dan aktarır.
// Wikidata'nın yapılandırılmış verisi CC0'dır; afiş aktarılmaz (afişler CC0 değildir).
// Sıralama için Türkçe Vikipedi maddelerinin son 60 gündeki okunmasını da alır (Wikimedia, CC0).
// Yazma veritabanında: private.import_catalog(), set_title_views() ve refresh_title_ranks()
// (supabase/migrations/20261203100000_catalog_import.sql, 20261203160000_title_ranking.sql).
// Tekrar çalıştırılabilir: katalogdaki filmler yeniden eklenmez.
//
// Kullanım: npm run catalog:local              Docker'daki yerel Supabase
//           npm run catalog:cloud              bağlı bulut projesi (önce `supabase link`)
//           npm run catalog:local -- --dry     yalnızca Wikidata'yı sorgular, bir şey yazmaz
//           npm run catalog:local -- --min 40  popülerlik eşiği (varsayılan 30)
//
// Hangi filmler: en az 30 dildeki Vikipedi'de maddesi olanlar (yaklaşık 4.400; eşik düştükçe Türkçe adı olan
// filmlerin oranı hızla azalır) ve Türkçe maddesi olan, en az 3 dilde yer alan Türk filmleri (yaklaşık 750).
//
// Wikimedia otomatik istemcilerden kendini tanıtmasını ister: iletişim adresi (site ya da e-posta)
// git'e girmeyen .env.catalog dosyasında WIKIDATA_CONTACT olarak durur ve User-Agent başlığına eklenir.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const LINKED = process.argv.includes('--linked');
const DRY = process.argv.includes('--dry');
const MIN_LINKS = numberFlag('--min', 30);
const CONTAINER = 'supabase_db_kafadar';
const ENDPOINT = 'https://query.wikidata.org/sparql';
if (existsSync('.env.catalog')) process.loadEnvFile('.env.catalog');
const CONTACT = process.env.WIKIDATA_CONTACT?.trim();
const USER_AGENT = `film-catalog-import/1.0 (${CONTACT || 'no contact given'}) node-fetch`;
const CHUNK = 500;
const BATCH = 250;
const PAUSE_MS = 1500;
const TURKISH_MIN_LINKS = 3;
const WIKIPEDIA = 'https://tr.wikipedia.org/w/api.php';
// Kendini tanıtan istemciye dakikada 200 istek: https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits
const VIEWS_PAUSE_MS = 350;
const VIEWS_BATCH = 50;
// Film, animasyon filmi, uzun metraj animasyon, anime filmi, televizyon filmi (kısa filmler alınmaz)
const FILM_TYPES = ['Q11424', 'Q202866', 'Q29168811', 'Q20650540', 'Q506240'];

if (!Number.isInteger(MIN_LINKS) || MIN_LINKS < 10) {
  console.error('--min en az 10 olmalı: daha düşük eşikte sorgular zaman aşımına uğrar ve Türkçe adlar seyrekleşir.');
  process.exit(1);
}

const films = await fetchFilms();
const rows = films.map(toRow).filter(Boolean);
const withTurkish = rows.filter((row) => row.turkish).length;
console.log(
  `\nWikidata: ${films.length} film (en az ${MIN_LINKS} dilde maddesi olanlar ve Türk filmleri), ${rows.length} tanesi aktarılabilir.` +
    `\nTürkçe adı olan: ${withTurkish} (%${Math.round((withTurkish / Math.max(rows.length, 1)) * 100)}); kalanı özgün adıyla girer.`,
);

if (DRY) {
  console.log('\n--dry: veritabanına yazılmadı. Örnekler:');
  for (const row of rows.slice(0, 12)) {
    console.log(`  ${row.title}${row.original_title ? ` (${row.original_title})` : ''} · ${row.release_year ?? 'yıl yok'}`);
  }
  process.exit(0);
}

const totals = { inserted: 0, linked: 0, skipped: 0 };
for (let start = 0; start < rows.length; start += CHUNK) {
  const chunk = rows.slice(start, start + CHUNK).map(({ turkish, ...row }) => row);
  const [inserted, linked, skipped] = callWithJson('select inserted, linked, skipped from private.import_catalog', chunk);
  totals.inserted += inserted;
  totals.linked += linked;
  totals.skipped += skipped;
  process.stdout.write(`\r  yazılıyor: ${Math.min(start + CHUNK, rows.length)}/${rows.length}`);
}
console.log(
  `\n\n${LINKED ? 'Bulut' : 'Yerel'} katalog: ${totals.inserted} film eklendi, ${totals.linked} film katalogdakiyle eşleşti, ` +
    `${totals.skipped} satır atlandı (zaten vardı ya da aynı ad ve yılda başka film var).`,
);

const views = await fetchViews(films.filter((film) => film.trWiki));
for (let start = 0; start < views.length; start += CHUNK) {
  callWithJson('select private.set_title_views', views.slice(start, start + CHUNK));
}
const [ranked] = runSql('select private.refresh_title_ranks();');
console.log(`Okunma sayısı: ${views.length} film. Sıralaması değişen: ${ranked} film.\n`);

// ── Wikidata ────────────────────────────────────────────────────────────────

/**
 * İki adım: önce eşiği geçen filmlerin kimlikleri (tek sorgu), sonra ayrıntılar 250'şer kimlikle.
 * Tek sorguda hepsini istemek sorgu servisinde zaman aşımına uğruyor.
 */
async function fetchFilms() {
  process.stdout.write('  Wikidata: popüler filmler listeleniyor…');
  const listed = await sparql(`
SELECT DISTINCT ?film ?links WHERE {
  VALUES ?type { ${FILM_TYPES.map((id) => `wd:${id}`).join(' ')} }
  ?film wdt:P31 ?type ; wikibase:sitelinks ?links . FILTER(?links >= ${MIN_LINKS})
}`);
  // Türk filmleri az dilde yer alır ama burada çok izlenir: onlar için eşik düşük, Türkçe madde şarttır
  await sleep(PAUSE_MS);
  const turkishFilms = await sparql(`
SELECT DISTINCT ?film ?links WHERE {
  VALUES ?type { ${FILM_TYPES.map((id) => `wd:${id}`).join(' ')} }
  { ?film wdt:P364 wd:Q256 } UNION { ?film wdt:P495 wd:Q43 }
  ?film wdt:P31 ?type ; wikibase:sitelinks ?links . FILTER(?links >= ${TURKISH_MIN_LINKS})
  ?page schema:about ?film ; schema:isPartOf <https://tr.wikipedia.org/> .
}`);
  const links = new Map([...listed, ...turkishFilms].map(([film, count]) => [entityId(film), Number(count)]));
  const ids = [...links.keys()];

  // Türkçe çekilmiş filmde İngilizce ad özgün ad değildir. Ayrı sorgu: ayrıntı sorgusuna eklenince zaman aşımına uğruyor
  await sleep(PAUSE_MS);
  const turkishMade = new Set(
    (await sparql('SELECT DISTINCT ?film WHERE { ?film wdt:P364 wd:Q256 ; wikibase:sitelinks ?links . FILTER(?links >= ' + TURKISH_MIN_LINKS + ') }')).map(
      ([film]) => entityId(film),
    ),
  );

  const films = [];
  for (let start = 0; start < ids.length; start += BATCH) {
    process.stdout.write(`\r  Wikidata: adlar alınıyor ${Math.min(start + BATCH, ids.length)}/${ids.length}…      `);
    await sleep(PAUSE_MS);
    const batch = ids.slice(start, start + BATCH);
    const details = await sparql(`
SELECT ?film (MIN(YEAR(?date)) AS ?year) (SAMPLE(?trLabel) AS ?tr) (SAMPLE(?mulLabel) AS ?mul)
       (SAMPLE(?enLabel) AS ?en) (SAMPLE(?trArticle) AS ?trWiki)
WHERE {
  VALUES ?film { ${batch.map((id) => `wd:${id}`).join(' ')} }
  OPTIONAL { ?film wdt:P577 ?date }
  OPTIONAL { ?film rdfs:label ?trLabel FILTER(LANG(?trLabel) = "tr") }
  OPTIONAL { ?film rdfs:label ?mulLabel FILTER(LANG(?mulLabel) = "mul") }
  OPTIONAL { ?film rdfs:label ?enLabel FILTER(LANG(?enLabel) = "en") }
  OPTIONAL { ?page schema:about ?film ; schema:isPartOf <https://tr.wikipedia.org/> ; schema:name ?trArticle }
}
GROUP BY ?film`);
    for (const [film, year, tr, mul, en, trWiki] of details) {
      const id = entityId(film);
      films.push({ id, links: links.get(id) ?? 0, year: year ? Number(year) : null, tr, mul, en, trWiki, turkish: turkishMade.has(id) });
    }
  }
  process.stdout.write('\r' + ' '.repeat(70) + '\r');
  return films.sort((a, b) => b.links - a.links);
}

/** Türkçe Vikipedi maddelerinin son 60 gündeki okunması; yanıt parça parça gelir (`continue`) */
async function fetchViews(films) {
  const byArticle = new Map(films.map((film) => [film.trWiki, { wikidata_id: film.id, tr_views: null }]));
  const articles = [...byArticle.keys()];
  for (let start = 0; start < articles.length; start += VIEWS_BATCH) {
    process.stdout.write(`\r  Vikipedi: okunma sayıları ${Math.min(start + VIEWS_BATCH, articles.length)}/${articles.length}…   `);
    const titles = articles.slice(start, start + VIEWS_BATCH).join('|');
    let next = {};
    while (next) {
      const url = `${WIKIPEDIA}?${new URLSearchParams({ action: 'query', prop: 'pageviews', pvipdays: '60', titles, format: 'json', formatversion: '2', ...next })}`;
      const body = await request(url, {}, (response) => response.json());
      if (body.error) throw new Error(`Vikipedi: ${body.error.info}`);
      for (const page of body.query?.pages ?? []) {
        const days = Object.values(page.pageviews ?? {});
        const row = byArticle.get(page.title);
        if (row && days.length > 0) row.tr_views = steadyViews(days.map((count) => count ?? 0));
      }
      next = body.continue;
      await sleep(VIEWS_PAUSE_MS);
    }
  }
  process.stdout.write('\r' + ' '.repeat(70) + '\r');
  return [...byArticle.values()].filter((row) => row.tr_views !== null);
}

/**
 * Günlük okunmaların toplamı, ani sıçramalar kırpılarak: bir gün, filmin sakin günlerinin (alt çeyrek) iki
 * katından fazla sayılmaz. Yoksa iki günlük bir haber, 1964 yapımı bir filmi listenin başına taşıyordu.
 */
function steadyViews(days) {
  const quiet = [...days].sort((a, b) => a - b)[Math.floor(days.length / 4)];
  const cap = Math.max(10, quiet * 2);
  return days.reduce((sum, count) => sum + Math.min(count, cap), 0);
}

/** Sorguyu çalıştırır; satırları sütun dizileri olarak döner (boş hücre `undefined`) */
async function sparql(query) {
  // TSV, JSON'un dörtte biri kadar yer tutar: büyük yanıtlar yolda kesilmez
  const headers = { Accept: 'text/tab-separated-values', 'Content-Type': 'application/x-www-form-urlencoded' };
  return request(ENDPOINT, { method: 'POST', headers, body: new URLSearchParams({ query }) }, async (response) => {
    const [header, ...lines] = (await response.text()).split('\n').filter((line) => line.length > 0);
    const columns = header.split('\t').length;
    const rows = lines.map((line) => line.split('\t'));
    // Sorgu yarıda zaman aşımına uğrarsa servis 200 ile yarım liste ve hata metni döner: yeniden denenir
    if (rows.some((row) => row.length !== columns || !row[0].startsWith('<http'))) throw new Error('yanıt yarım kaldı');
    return rows.map((row) => row.map(tsvValue));
  });
}

/** Kimliğini bildirerek istek atar; hata ya da 429 gelirse bekleyip yeniden dener */
async function request(url, { headers, ...options }, read) {
  for (let attempt = 1; ; attempt += 1) {
    let failure;
    let wait = 5000 * attempt;
    try {
      const response = await fetch(url, {
        ...options,
        headers: { 'User-Agent': USER_AGENT, 'Accept-Encoding': 'gzip, deflate', ...headers },
      });
      if (response.ok) return await read(response);
      failure = new Error(`HTTP ${response.status}`);
      // Çok istek: sunucunun söylediği kadar bekle
      if (response.status === 429) wait = (Number(response.headers.get('retry-after')) || 30) * 1000;
    } catch (error) {
      failure = error;
    }
    if (attempt >= 5) throw new Error(`${new URL(url).host} yanıt vermedi: ${failure.message}`, { cause: failure });
    await sleep(wait);
  }
}

/** TSV hücresi: `"Baba"@tr`, `1972`, `<http://www.wikidata.org/entity/Q47703>` */
function tsvValue(cell) {
  if (cell === '') return undefined;
  if (cell.startsWith('<') && cell.endsWith('>')) return cell.slice(1, -1);
  if (!cell.startsWith('"')) return cell;
  const end = cell.lastIndexOf('"');
  return cell
    .slice(1, end)
    .replace(/\\(["\\tn])/g, (_, char) => (char === 't' ? '\t' : char === 'n' ? ' ' : char));
}

function entityId(uri) {
  return uri.split('/').pop();
}

// ── Adlar ───────────────────────────────────────────────────────────────────

/** Vikipedi madde adındaki ayrım ekini atar: "Baba (film)", "Titanik (film, 1997)", "Tutku, 1969 filmi" */
function cleanName(name) {
  if (!name) return undefined;
  const cleaned = name
    .replace(/\s*\((?:[^()]*\bfilm[^()]*|\d{4})\)\s*$/iu, '')
    .replace(/,\s*\d{4}\s+filmi\s*$/iu, '')
    .trim();
  return cleaned || undefined;
}

function same(a, b) {
  return (a ?? '').toLocaleLowerCase('tr') === (b ?? '').toLocaleLowerCase('tr');
}

function toRow(film) {
  const turkish = cleanName(film.trWiki) ?? cleanName(film.tr);
  // Uluslararası ad: Wikidata'nın çok dilli varsayılan adı, yoksa İngilizcesi
  const international = cleanName(film.mul) ?? cleanName(film.en);
  const title = turkish ?? international;
  if (!title) return null;

  const differs = international && !same(international, title);
  return {
    wikidata_id: film.id,
    title,
    // Türkçe çekilmiş filmin özgün adı Türkçesidir; uluslararası adı yalnızca aramada işe yarar
    original_title: differs && !film.turkish ? international : null,
    alt_titles: differs && film.turkish ? [international] : [],
    release_year: film.year,
    // Kaç dildeki Vikipedi'de maddesi var: sıralamanın küçük parçası
    popularity: film.links,
    turkish: Boolean(turkish),
  };
}

// ── Veritabanı ──────────────────────────────────────────────────────────────

/** `fonksiyon(satırlar)` çağırır; ilk satırın sütunlarını sayı olarak döner */
function callWithJson(call, rows) {
  const json = JSON.stringify(rows);
  const tag = '$kafadar_catalog$';
  if (json.includes(tag)) throw new Error('Satırlarda beklenmeyen ayraç var');
  return runSql(`${call}(${tag}${json}${tag}::jsonb);`);
}

function runSql(sql) {
  const result = LINKED ? runLinked(sql) : runLocal(sql);
  const output = (result.stdout ?? '').trim();
  const values = LINKED ? parseLinked(output) : output.split(',').map(Number);
  if (result.status !== 0 || output === '' || !values?.every(Number.isInteger)) {
    const hint = LINKED ? 'proje bağlı ve `supabase login` yapılmış mı?' : 'yerel Supabase çalışıyor mu, migration uygulandı mı?';
    console.error(`\nKataloğa yazılamadı (${hint}): ${(result.stderr || output || result.error?.message || '').trim().slice(0, 500)}`);
    process.exit(1);
  }
  return values;
}

function runLocal(sql) {
  return spawnSync('docker', ['exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-F', ','], {
    input: sql,
    encoding: 'utf8',
  });
}

function runLinked(sql) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kafadar-catalog-'));
  const file = path.join(dir, 'catalog.sql');
  try {
    writeFileSync(file, sql);
    return spawnSync('npx', ['supabase', 'db', 'query', '--linked', '--agent', 'no', '-o', 'json', '-f', `"${file}"`], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function parseLinked(output) {
  try {
    const [row] = JSON.parse(output.slice(output.indexOf('[')));
    return Object.values(row).map(Number);
  } catch {
    return null;
  }
}

function numberFlag(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
