// Katalog aktarımı (private.import_catalog): yeni film eklenir, katalogdaki film kimliğiyle eşleşir,
// ikinci çalıştırma bir şey değiştirmez. Kendi veritabanıyla çalışır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

const importRows = async (list) => {
  const result = await one('select * from private.import_catalog($1::jsonb)', [JSON.stringify(list)]);
  return { inserted: result.inserted, linked: result.linked, skipped: result.skipped };
};
const byWikidata = (id) => one('select * from public.titles where wikidata_id = $1', [id]);

describe('katalog aktarımı', () => {
  it('yeni filmi adı, özgün adı, diğer adları ve yılıyla ekler', async () => {
    const result = await importRows([
      {
        wikidata_id: 'Q900001',
        title: '  Deneme Filmi  ',
        original_title: 'The Test Picture',
        alt_titles: ['Test Picture', 'Deneme Filmi', 'The Test Picture', '  '],
        release_year: 1999,
      },
    ]);
    assert.deepEqual(result, { inserted: 1, linked: 0, skipped: 0 });

    const title = await byWikidata('Q900001');
    assert.equal(title.kind, 'movie');
    assert.equal(title.title, 'Deneme Filmi');
    assert.equal(title.original_title, 'The Test Picture');
    // Asıl adı ve özgün adı diğer adlarda tekrar etmez
    assert.deepEqual(title.alt_titles, ['Test Picture']);
    assert.equal(title.release_year, 1999);
    assert.equal(title.onboarding_rank, null);
    assert.ok(title.search_keys.includes('test picture'));
  });

  it('ikinci çalıştırma aynı filmi yeniden eklemez ve adını değiştirmez', async () => {
    await rows(`update public.titles set title = 'Elle Düzeltilmiş Ad' where wikidata_id = 'Q900001'`);
    const result = await importRows([
      { wikidata_id: 'Q900001', title: 'Deneme Filmi', original_title: 'The Test Picture', release_year: 1999 },
    ]);
    assert.deepEqual(result, { inserted: 0, linked: 0, skipped: 1 });
    assert.equal((await byWikidata('Q900001')).title, 'Elle Düzeltilmiş Ad');
    assert.equal((await one(`select count(*)::int as n from public.titles where wikidata_id = 'Q900001'`)).n, 1);
  });

  it('tanışma havuzundaki film kimliğiyle eşleşir: adı ve sırası değişmez, puanlar kalır', async () => {
    const pool = await one('select * from public.titles where onboarding_rank = 1');
    const before = (await one('select count(*)::int as n from public.titles')).n;
    const userId = await db.createUser('katalog.puan@kafadar.test');
    await rows('insert into public.ratings (user_id, title_id, rating) values ($1, $2, 4.5)', [userId, pool.id]);

    // Wikidata'daki ad farklı yazılmış olabilir; özgün ad ve yıl tutuyorsa aynı filmdir
    const result = await importRows([
      {
        wikidata_id: 'Q900002',
        title: 'Bambaşka Bir Çeviri',
        original_title: pool.original_title ?? pool.title,
        alt_titles: ['Üçüncü Ad'],
        release_year: pool.release_year,
      },
    ]);
    assert.deepEqual(result, { inserted: 0, linked: 1, skipped: 0 });

    const linked = await byWikidata('Q900002');
    assert.equal(linked.id, pool.id);
    assert.equal(linked.title, pool.title);
    assert.equal(linked.onboarding_rank, 1);
    assert.ok(linked.alt_titles.includes('Bambaşka Bir Çeviri'));
    assert.ok(linked.alt_titles.includes('Üçüncü Ad'));
    assert.equal((await one('select count(*)::int as n from public.titles')).n, before);
    assert.equal((await one('select count(*)::int as n from public.ratings where title_id = $1', [pool.id])).n, 1);
  });

  it('yılı farklı olan aynı adlı film ayrı eklenir', async () => {
    const pool = await one('select * from public.titles where onboarding_rank = 2');
    const result = await importRows([
      { wikidata_id: 'Q900003', title: pool.title, original_title: pool.original_title, release_year: pool.release_year - 30 },
    ]);
    assert.deepEqual(result, { inserted: 1, linked: 0, skipped: 0 });
    assert.notEqual((await byWikidata('Q900003')).id, pool.id);
  });

  it('aynı ad ve yılda ikinci bir film atlanır', async () => {
    const result = await importRows([
      { wikidata_id: 'Q900010', title: 'İkiz Film', release_year: 2001 },
      { wikidata_id: 'Q900011', title: 'ikiz film', release_year: 2001 },
    ]);
    // İkincisi birincinin kimliksiz olmadığı için eşleşmez, aynı ad ve yıl olduğu için de eklenmez
    assert.deepEqual(result, { inserted: 1, linked: 0, skipped: 1 });
    assert.equal(await byWikidata('Q900011'), undefined);
  });

  it('bozuk satırlar atlanır, aralık dışı yıl boş bırakılır', async () => {
    const result = await importRows([
      { wikidata_id: 'P12', title: 'Kimliği Bozuk' },
      { wikidata_id: 'Q900020', title: '   ' },
      { wikidata_id: 'Q900021', title: '!!!' },
      { title: 'Kimliksiz' },
      { wikidata_id: 'Q900022', title: 'Yılı Tuhaf', release_year: 1200 },
    ]);
    assert.deepEqual(result, { inserted: 1, linked: 0, skipped: 4 });
    assert.equal((await byWikidata('Q900022')).release_year, null);
  });

  it('popülerliği yazar; katalogdaki filmde adı ezmeden yalnızca popülerliği günceller', async () => {
    await importRows([{ wikidata_id: 'Q900030', title: 'Popüler Film', release_year: 2010, popularity: 42 }]);
    assert.equal((await byWikidata('Q900030')).popularity, 42);

    const result = await importRows([{ wikidata_id: 'Q900030', title: 'Başka Ad', release_year: 2010, popularity: 57 }]);
    assert.deepEqual(result, { inserted: 0, linked: 0, skipped: 1 });
    const title = await byWikidata('Q900030');
    assert.equal(title.popularity, 57);
    assert.equal(title.title, 'Popüler Film');

    // Popülerliği gelmeyen ya da bozuk gelen satır eski değeri silmez
    await importRows([{ wikidata_id: 'Q900030', title: 'Popüler Film', popularity: -3 }]);
    assert.equal((await byWikidata('Q900030')).popularity, 57);
  });

  it('eşleşen havuz filmine popülerlik yazılır', async () => {
    const pool = await one('select * from public.titles where onboarding_rank = 3');
    await importRows([
      { wikidata_id: 'Q900031', title: pool.title, original_title: pool.original_title, release_year: pool.release_year, popularity: 88 },
    ]);
    assert.equal((await one('select popularity from public.titles where id = $1', [pool.id])).popularity, 88);
  });

  it('aktarılan film aramada bulunur', async () => {
    const userId = await db.createUser('katalog.arama@kafadar.test');
    const found = await as(userId, () => rows(`select title from public.search_titles('test picture')`));
    assert.ok(found.some((row) => row.title === 'Elle Düzeltilmiş Ad'));
  });

  it('istemci çağıramaz', async () => {
    const userId = await db.createUser('katalog.yetki@kafadar.test');
    await as(userId, () => assert.rejects(rows(`select * from private.import_catalog('[]'::jsonb)`), /permission denied/));
    await as('anon', () => assert.rejects(rows(`select * from private.import_catalog('[]'::jsonb)`), /permission denied/));
  });
});
