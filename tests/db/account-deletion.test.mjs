// Uygulama içinden hesap silme: şifre sunucuda doğrulanır, veriler yabancı anahtarlarla gider.
// Kendi veritabanıyla çalışır; bloklar sırayla çalışır ve öncekilerin bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

const PASSWORD = 'dogru-sifre-123';

/** Onboarding'i bitmiş, şifresi Supabase Auth gibi bcrypt ile saklanan kullanıcı */
async function createMember(username) {
  const id = await db.createUser(`${username}@kafadar.test`);
  await rows(`update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')) where id = $1`, [
    id,
    PASSWORD,
  ]);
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

const clubStatus = async (name) =>
  one(
    `select c.status::text as status, c.created_by,
            (select count(*)::int from public.club_members m where m.club_id = c.id and m.left_at is null) as members
       from public.clubs c where c.name = $1`,
    [name],
  );

describe('hesap silme (uygulama içinden)', () => {
  let leaving;
  let host;

  it('yanlış şifreyle hesap silinmez', async () => {
    leaving = await createMember('ayrilan');
    host = await createMember('kalan');
    await as(leaving, async () => {
      await rows(`select public.create_club('Tek Başına')`);
      await rows(
        `insert into public.ratings (user_id, title_id, rating) select $1, id, 4 from public.titles where onboarding_rank = 1`,
        [leaving],
      );
    });
    const shared = await as(host, async () => (await one(`select public.create_club('Kalabalık Kulüp') as id`)).id);
    await as(leaving, () => rows('select public.join_club($1)', [shared]));

    await as(leaving, async () => {
      await assert.rejects(rows(`select public.delete_my_account('yanlis-sifre')`), /INVALID_PASSWORD/);
      await assert.rejects(rows('select public.delete_my_account(null)'), /INVALID_PASSWORD/);
    });
    assert.equal((await one('select count(*)::int as count from auth.users where id = $1', [leaving])).count, 1);
  });

  it('doğru şifreyle hesap ve verileri silinir; tek üyesi olduğu kulüp kapanır, diğeri sürer', async () => {
    await as(leaving, () => rows('select public.delete_my_account($1)', [PASSWORD]));

    const left = await one(
      `select
         (select count(*) from auth.users where id = $1)::int as users,
         (select count(*) from public.profiles where id = $1)::int as profiles,
         (select count(*) from public.ratings where user_id = $1)::int as ratings,
         (select count(*) from public.club_members where user_id = $1)::int as memberships`,
      [leaving],
    );
    assert.deepEqual(left, { users: 0, profiles: 0, ratings: 0, memberships: 0 });
    assert.deepEqual(await clubStatus('Tek Başına'), { status: 'archived', created_by: null, members: 0 });
    assert.deepEqual(await clubStatus('Kalabalık Kulüp'), { status: 'forming', created_by: host, members: 1 });
  });

  it('anon hesap silme fonksiyonunu çağıramaz; şifresiz hesap bu yolla silinmez', async () => {
    await as('anon', () => assert.rejects(rows('select public.delete_my_account($1)', [PASSWORD]), /permission denied/));
    await rows(`update auth.users set encrypted_password = '' where id = $1`, [host]);
    await as(host, () => assert.rejects(rows('select public.delete_my_account($1)', ['']), /INVALID_PASSWORD/));
  });
});
