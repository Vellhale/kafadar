// "İkinizin de sevdiği filmler": yalnızca iki tarafın da 4 ve üzeri puan verdiği başlıklar döner,
// karşı tarafın puanı dönmez. Kendi veritabanıyla çalışır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

/** Havuz sırasına göre puan verir */
async function createRater(username, ratingsByRank, { onboarded = true } = {}) {
  const id = await db.createUser(`${username}@kafadar.test`);
  await rows(
    `update public.profiles
        set username = $2, display_name = $2,
            age_verified_at = now(), age_verification_method = 'edevlet_mock',
            onboarding_completed_at = case when $3 then now() end
      where id = $1`,
    [id, username, onboarded],
  );
  for (const [rank, rating] of Object.entries(ratingsByRank)) {
    await rows(
      'insert into public.ratings (user_id, title_id, rating) select $1, id, $3 from public.titles where onboarding_rank = $2',
      [id, Number(rank), rating],
    );
  }
  return id;
}

const ranksOf = async (viewer, other, limit) =>
  as(viewer, async () =>
    (
      await rows(
        `select t.onboarding_rank as rank from public.get_shared_favorites($1, $2) f join public.titles t on t.id = f.id`,
        [other, limit ?? 12],
      )
    ).map((row) => row.rank),
  );

describe('ikinizin de sevdiği filmler', () => {
  const user = {};

  it('yalnızca iki tarafın da 4 ve üzeri verdiği başlıklar döner, en sevilenler önce', async () => {
    user.ada = await createRater('ortak.ada', { 1: 5, 2: 4, 3: 4.5, 4: 2, 5: 5, 6: 3.5 });
    user.bora = await createRater('ortak.bora', { 1: 4, 2: 5, 3: 5, 4: 5, 5: 1, 7: 5 });

    // 1: 5+4 · 2: 4+5 · 3: 4,5+5 (en yüksek) · 4: Ada sevmedi · 5: Bora sevmedi · 6, 7: ortak değil
    assert.deepEqual(await ranksOf(user.ada, user.bora), [3, 1, 2]);
    assert.deepEqual((await ranksOf(user.bora, user.ada)).sort(), [1, 2, 3]);
    assert.deepEqual(await ranksOf(user.ada, user.bora, 1), [3]);
  });

  it('karşı tarafın puanı dönmez', async () => {
    const columns = await as(user.ada, async () => Object.keys(await one('select * from public.get_shared_favorites($1)', [user.bora])));
    assert.deepEqual(columns.sort(), ['id', 'kind', 'original_title', 'poster_url', 'release_year', 'title']);
  });

  it('kendisi, engelli çift ve onboarding’i bitmemiş kişi için boş döner', async () => {
    assert.deepEqual(await ranksOf(user.ada, user.ada), []);

    user.cem = await createRater('ortak.cem', { 1: 5, 2: 5, 3: 5 }, { onboarded: false });
    assert.deepEqual(await ranksOf(user.ada, user.cem), []);

    await as(user.bora, () => rows('insert into public.user_blocks (blocked_id) values ($1)', [user.ada]));
    assert.deepEqual(await ranksOf(user.ada, user.bora), []);
    assert.deepEqual(await ranksOf(user.bora, user.ada), []);
  });

  it('anon çağıramaz', async () => {
    await as('anon', () => assert.rejects(rows('select * from public.get_shared_favorites($1)', [user.bora]), /permission denied/));
  });
});
