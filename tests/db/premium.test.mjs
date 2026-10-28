// Reklam ödülü (Faz 1 mock) ve kişiye göre kulüp sınırı. Kendi veritabanıyla çalışır;
// bloklar sırayla çalışır ve öncekilerin bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

/** Onboarding'i bitmiş, kulüp kurup katılabilen bir kullanıcı */
async function createMember(username) {
  const id = await db.createUser(`${username}@kafadar.test`);
  await rows(
    `update public.profiles
        set username = $2, display_name = $2,
            age_verified_at = now(), age_verification_method = 'edevlet_mock',
            onboarding_completed_at = now()
      where id = $1`,
    [id, username],
  );
  return id;
}

async function createClubs(names) {
  for (const name of names) await rows('select public.create_club($1)', [name]);
}

describe('reklam ödülü (Faz 1 mock)', () => {
  let viewer;
  let host;

  it('ödül kulüp sınırını 3’ten 4’e çıkarır ve kişi başı bir kez alınır', async () => {
    viewer = await createMember('reklam.izleyen');
    await as(viewer, async () => {
      await createClubs(['Birinci Kulüp', 'İkinci Kulüp', 'Üçüncü Kulüp']);
      await assert.rejects(rows(`select public.create_club('Dördüncü Kulüp')`), /CLUB_LIMIT_REACHED/);

      assert.equal((await one('select public.claim_ad_reward() as max_clubs')).max_clubs, 4);
      await rows(`select public.create_club('Dördüncü Kulüp')`);
      await assert.rejects(rows(`select public.create_club('Beşinci Kulüp')`), /CLUB_LIMIT_REACHED/);
      await assert.rejects(rows('select public.claim_ad_reward()'), /AD_REWARD_ALREADY_CLAIMED/);
    });
  });

  it('katılırken de aynı sınır geçerli', async () => {
    host = await createMember('kulup.kuran');
    const open = await as(host, async () => (await one(`select public.create_club('Açık Kapı') as id`)).id);
    const joiner = await createMember('katilan');
    await as(joiner, async () => {
      await createClubs(['Bir', 'İki', 'Üç'].map((name) => `${name} Numara`));
      await assert.rejects(rows('select public.join_club($1)', [open]), /CLUB_LIMIT_REACHED/);
      await rows('select public.claim_ad_reward()');
      await rows('select public.join_club($1)', [open]);
      assert.equal((await rows('select club_id from public.get_my_clubs()')).length, 4);
    });
  });

  it('kullanıcı yalnızca kendi ödülünü görür; tabloya ve sınır fonksiyonuna doğrudan erişemez', async () => {
    await as(host, async () => {
      assert.deepEqual(await rows('select user_id from public.ad_rewards'), []);
      await assert.rejects(
        rows(`insert into public.ad_rewards (user_id, source) values ($1, 'admob')`, [host]),
        /permission denied/,
      );
      await assert.rejects(rows('select private.max_active_clubs($1)', [host]), /permission denied/);
    });
    await as(viewer, async () => {
      assert.deepEqual(await rows('select source::text as source from public.ad_rewards'), [{ source: 'ad_mock' }]);
      await assert.rejects(rows(`update public.ad_rewards set source = 'admob'`), /permission denied/);
      await assert.rejects(rows('delete from public.ad_rewards'), /permission denied/);
    });
  });

  it('onboarding’i bitmemiş kullanıcı ve anon ödül alamaz', async () => {
    const newcomer = await db.createUser('yeni.gelen@kafadar.test');
    await as(newcomer, () => assert.rejects(rows('select public.claim_ad_reward()'), /ONBOARDING_REQUIRED/));
    await as('anon', () => assert.rejects(rows('select public.claim_ad_reward()'), /permission denied/));
  });

  it('hesap silinince ödül de silinir', async () => {
    await rows('delete from auth.users where id = $1', [viewer]);
    assert.equal((await one('select count(*)::int as count from public.ad_rewards where user_id = $1', [viewer])).count, 0);
  });
});
