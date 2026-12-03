// Film aramasında yakın eşleşme (search_titles): yazım hatası filmi gizlemez, aynen eşleşenler önde kalır,
// anlamsız arama sonuç getirmez.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, as } = db;
after(() => db.close());

describe('yakın eşleşmeli film araması', () => {
  let userId;
  const search = (query, limit = 20) =>
    as(userId, async () => (await rows('select title from public.search_titles($1, $2)', [query, limit])).map((row) => row.title));

  before(async () => {
    userId = await db.createUser('yakin.arama@kafadar.test');
    await rows(`insert into public.titles (title, original_title, release_year, rank_score) values
      ('Gladyatör Deneme', 'Gladiator Trial', 2000, 0.6),
      ('Sessiz Vadi', 'The Quiet Valley', 1990, 0.1),
      ('Sessiz Vadi Dönüş', 'The Quiet Valley Returns', 1995, 0.7),
      ('Kumdan Kaleler Bir', null, 1980, 0.1),
      ('Kumdan Kaleler İki', null, 1985, 0.7),
      ('K.O.Z.A.', null, 2004, 0.1),
      ('Pekozam', null, 2009, 0.8),
      ('Çelik Kapı II', null, 1974, 0.3),
      ('Çelik Kapı', null, 1972, 0.6),
      ('Tøri Ořišky', null, 1973, 0.2),
      ('Uzak Yıldızlar', 'Interstellarum', 2014, 0.5)`);
  });

  it('eksik, fazla ya da yanlış harfle yazılan film bulunur', async () => {
    for (const typo of ['gladyatr deneme', 'gladyatörr deneme', 'glatyator deneme']) {
      assert.equal((await search(typo))[0], 'Gladyatör Deneme', typo);
    }
  });

  it('özgün adın yanlış yazılışı da filmi bulur', async () => {
    assert.equal((await search('intersteler'))[0], 'Uzak Yıldızlar');
  });

  it('bitişik yazılan ad bulunur', async () => {
    assert.ok((await search('sessizvadi')).includes('Sessiz Vadi'));
  });

  it('noktalama ve boşluk önemsizdir: kısaltma, aynı harfleri içeren popüler filmin önünde gelir', async () => {
    for (const query of ['koza', 'KOZA', 'k.o.z.a', 'K.O.Z.A.', 'k o z a']) {
      assert.equal((await search(query))[0], 'K.O.Z.A.', query);
    }
    // Tanışma havuzundaki gerçek örnek
    assert.equal((await search('gora'))[0], 'G.O.R.A.');
  });

  it('Romen rakamı yerine rakam yazılabilir', async () => {
    assert.equal((await search('çelik kapı 2'))[0], 'Çelik Kapı II');
    assert.equal((await search('celik kapi ii'))[0], 'Çelik Kapı II');
    assert.equal((await search('çelik kapı'))[0], 'Çelik Kapı');
  });

  it('kelime sırası önemsizdir', async () => {
    assert.ok((await search('dönüş vadi sessiz')).includes('Sessiz Vadi Dönüş'));
  });

  it('Türkçede olmayan aksanlı harfler sade yazılabilir', async () => {
    assert.equal((await search('tori orisky'))[0], 'Tøri Ořišky');
  });

  it('tam eşleşen, daha popüler bir filmin altında kalmaz', async () => {
    assert.deepEqual((await search('sessiz vadi')).slice(0, 2), ['Sessiz Vadi', 'Sessiz Vadi Dönüş']);
  });

  it('yakınlığı benzer olanlarda popüler olan önce gelir', async () => {
    assert.deepEqual(await search('kumdn kaleler'), ['Kumdan Kaleler İki', 'Kumdan Kaleler Bir']);
  });

  it('anlamsız, çok kısa ve boş aramada yakın sonuç gelmez', async () => {
    assert.deepEqual(await search('qwxzjkv'), []);
    assert.deepEqual(await search('gxd'), []);
    assert.deepEqual(await search('  !! '), []);
  });

  it('sonuç sayısı sınırı geçerlidir', async () => {
    assert.equal((await search('sesiz vadi', 1)).length, 1);
  });
});
