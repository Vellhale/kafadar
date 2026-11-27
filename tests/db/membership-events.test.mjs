// Üyelik olay günlüğü: katılma, ayrılma, yeniden katılma ve hesap silme ayrı satırlarda tutulur.
// Kişi yerine rastgele bir araştırma kimliği yazılır; hesap silinince eşleme gider, olaylar kalır.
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

const researchId = async (userId) => (await one('select research_id from public.research_ids where user_id = $1', [userId]))?.research_id;

/** Bir kulübün olayları, oluş sırasıyla: [olay, olaydan sonraki üye sayısı] */
const events = async (club, research) =>
  (
    await rows(
      `select event::text as event, members_after from public.membership_events
        where club_id = $1 and ($2::uuid is null or research_id = $2) order by id`,
      [club, research ?? null],
    )
  ).map((row) => [row.event, row.members_after]);

describe('üyelik olay günlüğü', () => {
  const user = {};
  const research = {};
  let club;

  it('kulübü kurmak ve kulübe katılmak "joined" olayı yazar', async () => {
    for (const name of ['ada', 'bora', 'cem']) user[name] = await createMember(`gunluk.${name}`);
    club = await as(user.ada, async () => (await one(`select public.create_club('Günlük Kulübü') as id`)).id);
    await as(user.bora, () => rows('select public.join_club($1)', [club]));
    await as(user.cem, () => rows('select public.join_club($1)', [club]));

    assert.deepEqual(await events(club), [
      ['joined', 1],
      ['joined', 2],
      ['joined', 3],
    ]);
    for (const name of ['ada', 'bora', 'cem']) research[name] = await researchId(user[name]);
    assert.equal(new Set(Object.values(research)).size, 3);
    assert.ok(!Object.values(user).includes(research.ada), 'araştırma kimliği hesap kimliği olmamalı');
  });

  it('zaten üyeyken yeniden katılma isteği olay yazmaz', async () => {
    await as(user.bora, () => rows('select public.join_club($1)', [club]));
    assert.deepEqual(await events(club, research.bora), [['joined', 2]]);
  });

  it('ayrılma ve yeniden katılma ayrı satırlarda, aynı araştırma kimliğiyle tutulur', async () => {
    await as(user.bora, () => rows('select public.leave_club($1)', [club]));
    await as(user.bora, () => rows('select public.leave_club($1)', [club]));
    await as(user.bora, () => rows('select public.join_club($1)', [club]));

    assert.deepEqual(await events(club, research.bora), [
      ['joined', 2],
      ['left', 2],
      ['rejoined', 3],
    ]);
    const ordered = await one(
      `select bool_and(occurred_at >= previous) as ordered
         from (select occurred_at, lag(occurred_at) over (order by id) as previous
                 from public.membership_events where club_id = $1) t
        where previous is not null`,
      [club],
    );
    assert.equal(ordered.ordered, true);
  });

  it('hesap silinince süren üyelikler için olay yazılır, eşleme silinir, olaylar kalır', async () => {
    const other = await as(user.cem, async () => (await one(`select public.create_club('Cem''in Kulübü') as id`)).id);
    await as(user.cem, () => rows('select public.delete_my_account($1)', [PASSWORD]));

    assert.deepEqual(await events(club, research.cem), [
      ['joined', 3],
      ['account_deleted', 2],
    ]);
    assert.deepEqual(await events(other, research.cem), [
      ['joined', 1],
      ['account_deleted', 0],
    ]);
    assert.equal(await researchId(user.cem), undefined);
    assert.equal((await one('select count(*)::int as n from public.club_members where user_id = $1', [user.cem])).n, 0);
  });

  it('ayrılmış üyenin hesabı silinince yeni olay yazılmaz', async () => {
    await as(user.bora, () => rows('select public.leave_club($1)', [club]));
    await as(user.bora, () => rows('select public.delete_my_account($1)', [PASSWORD]));

    assert.deepEqual(await events(club, research.bora), [
      ['joined', 2],
      ['left', 2],
      ['rejoined', 3],
      ['left', 1],
    ]);
    assert.equal(await researchId(user.bora), undefined);
  });

  it('hiç kulübe katılmamış hesap silinebilir', async () => {
    const loner = await createMember('gunluk.yalniz');
    await as(loner, () => rows('select public.delete_my_account($1)', [PASSWORD]));
    assert.equal((await one('select count(*)::int as n from public.profiles where id = $1', [loner])).n, 0);
  });

  it('istemci rolleri günlüğü ve kimlik eşlemesini okuyamaz, yazamaz', async () => {
    for (const who of ['anon', user.ada]) {
      await as(who, async () => {
        await assert.rejects(rows('select * from public.membership_events'), /permission denied/);
        await assert.rejects(rows('select * from public.research_ids'), /permission denied/);
        await assert.rejects(
          rows(`insert into public.membership_events (club_id, research_id, event) values ($1, gen_random_uuid(), 'left')`, [club]),
          /permission denied/,
        );
        await assert.rejects(rows('delete from public.membership_events'), /permission denied/);
        await assert.rejects(rows('select private.research_id_for($1)', [user.ada]), /permission denied/);
      });
    }
  });
});

describe('günlükten önceki üyelikler', () => {
  it('mevcut üyelikler geriye dönük olaylara çevrilir', async () => {
    const old = await createTestDatabase({ stopBefore: '20261128100000' });
    try {
      const ids = [];
      for (const name of ['eski.ada', 'eski.bora']) {
        const id = await old.createUser(`${name}@kafadar.test`);
        await old.rows(
          `update public.profiles
              set username = $2, display_name = $2,
                  age_verified_at = now(), age_verification_method = 'edevlet_mock',
                  onboarding_completed_at = now()
            where id = $1`,
          [id, name],
        );
        ids.push(id);
      }
      const club = await old.as(ids[0], async () => (await old.one(`select public.create_club('Eski Kulüp') as id`)).id);
      await old.as(ids[1], () => old.rows('select public.join_club($1)', [club]));
      await old.as(ids[1], () => old.rows('select public.leave_club($1)', [club]));

      await old.migrate();

      const backfilled = await old.rows(
        `select e.event::text as event, e.members_after, e.backfilled, r.user_id,
                e.occurred_at = case e.event when 'left' then m.left_at else m.joined_at end as timed
           from public.membership_events e
           join public.research_ids r on r.research_id = e.research_id
           join public.club_members m on m.club_id = e.club_id and m.user_id = r.user_id
          where e.club_id = $1 order by e.occurred_at, e.id`,
        [club],
      );
      assert.deepEqual(
        backfilled.map((row) => [row.event, row.user_id, row.members_after, row.backfilled, row.timed]),
        [
          ['joined', ids[0], null, true, true],
          ['joined', ids[1], null, true, true],
          ['left', ids[1], null, true, true],
        ],
      );

      // Günlük kurulduktan sonraki olaylar tetikleyiciden gelir
      await old.as(ids[1], () => old.rows('select public.join_club($1)', [club]));
      const last = await old.one(
        `select event::text as event, members_after, backfilled from public.membership_events where club_id = $1 order by id desc limit 1`,
        [club],
      );
      assert.deepEqual(last, { event: 'rejoined', members_after: 2, backfilled: false });
    } finally {
      await old.close();
    }
  });
});
