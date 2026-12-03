// Film sıralaması (private.refresh_title_ranks): puan yokken ilgi verisi belirler, puanlar geldikçe
// Kafadar puanı ağırlık kazanır; 5 kişiden az puanlanan filmin ortalaması hiçbir yerde görünmez.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

let counter = 0;
const addFilm = async (title, trViews, popularity) =>
  (
    await one(
      `insert into public.titles (title, release_year, wikidata_id, tr_views, popularity)
       values ($1, 2001, $2, $3, $4) returning id`,
      [title, `Q${910000 + ++counter}`, trViews, popularity],
    )
  ).id;
const film = (id) => one('select kafadar_score::float as score, kafadar_votes as votes, rank_score as rank from public.titles where id = $1', [id]);
const refresh = () => rows('select private.refresh_title_ranks()');
const rate = async (titleId, rating, count, prefix) => {
  for (let i = 0; i < count; i += 1) {
    const userId = await db.createUser(`${prefix}.${titleId}.${i}@kafadar.test`);
    await rows('insert into public.ratings (user_id, title_id, rating) values ($1, $2, $3)', [userId, titleId, rating]);
  }
};

describe('film sıralaması', () => {
  it('puan yokken çok okunan film, çok dilde maddesi olandan önce gelir', async () => {
    const read = await addFilm('Çok Okunan', 6270, 60);
    const spread = await addFilm('Çok Dilli', 120, 135);
    const unknown = await addFilm('Bilinmeyen', null, null);
    await refresh();
    const [a, b, c] = [await film(read), await film(spread), await film(unknown)];
    assert.ok(a.rank > b.rank && b.rank > c.rank);
    assert.equal(c.rank, 0);
    assert.deepEqual([a.score, a.votes], [null, 0]);
  });

  it('5 kişiden az puanlanan filmin ortalaması görünmez ve sırası değişmez', async () => {
    const id = await addFilm('Dört Puanlı', 1000, 40);
    await refresh();
    const before = await film(id);
    await rate(id, 5, 4, 'az');
    await refresh();
    assert.deepEqual(await film(id), before);
  });

  it('5 kişiden sonra Kafadar puanı dolar; sevilen yükselir, sevilmeyen düşer', async () => {
    const loved = await addFilm('Sevilen', 1000, 40);
    const disliked = await addFilm('Sevilmeyen', 1000, 40);
    const neutral = await addFilm('Puansız', 1000, 40);
    await rate(loved, 5, 5, 'cok');
    await rate(disliked, 0.5, 5, 'cok');
    await refresh();
    const [up, down, same] = [await film(loved), await film(disliked), await film(neutral)];
    assert.deepEqual([up.score, up.votes], [5, 5]);
    assert.deepEqual([down.score, down.votes], [0.5, 5]);
    assert.ok(up.rank > same.rank && same.rank > down.rank);
  });

  it('demo hesapların ve "izledi" kayıtlarının etkisi yoktur', async () => {
    const id = await addFilm('Demo Puanlı', 1000, 40);
    await rate(id, 5, 6, 'demo');
    await rate(id, null, 6, 'izledi');
    await refresh();
    assert.deepEqual([(await film(id)).score, (await film(id)).votes], [null, 0]);
  });

  it('puanlar silinince ortalama da kalkar', async () => {
    const id = await addFilm('Geri Alınan', 1000, 40);
    await rate(id, 4, 5, 'geri');
    await refresh();
    assert.equal((await film(id)).votes, 5);
    await rows('delete from public.ratings where title_id = $1', [id]);
    await refresh();
    assert.deepEqual([(await film(id)).score, (await film(id)).votes], [null, 0]);
  });

  it('okunma sayısı Wikidata kimliğiyle yazılır; bilinmeyen ve bozuk satırlar yok sayılır', async () => {
    const id = await addFilm('Okunması Gelen', null, 40);
    const { wikidata_id } = await one('select wikidata_id from public.titles where id = $1', [id]);
    const { n } = await one('select private.set_title_views($1::jsonb) as n', [
      JSON.stringify([{ wikidata_id, tr_views: 321 }, { wikidata_id: 'Q1', tr_views: 5 }, { wikidata_id, tr_views: -4 }, { wikidata_id }]),
    ]);
    assert.equal(n, 1);
    assert.equal((await one('select tr_views from public.titles where id = $1', [id])).tr_views, 321);
  });

  it('arama aynı derecede eşleşenlerde popüler olanı öne alır', async () => {
    await addFilm('Zzz Arama Bir', 10, 30);
    await addFilm('Zzz Arama İki', 9000, 30);
    await refresh();
    const userId = await db.createUser('siralama.arama@kafadar.test');
    const found = await as(userId, () => rows(`select title from public.search_titles('zzz arama')`));
    assert.deepEqual(found.map((row) => row.title), ['Zzz Arama İki', 'Zzz Arama Bir']);
  });

  it('istemci çağıramaz ve sıralamayı değiştiremez', async () => {
    const userId = await db.createUser('siralama.yetki@kafadar.test');
    await as(userId, async () => {
      await assert.rejects(rows('select private.refresh_title_ranks()'), /permission denied/);
      await assert.rejects(rows(`select private.set_title_views('[]'::jsonb)`), /permission denied/);
      await assert.rejects(rows('update public.titles set rank_score = 1'), /permission denied/);
    });
  });
});
