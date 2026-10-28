// Oturumun filmi: katalog araması, kataloğa film ekleme, filmle oturum planlama ve
// filmi kimin izlediği. Kendi veritabanıyla çalışır; bloklar sırayla çalışır ve
// öncekilerin bıraktığı veriyi kullanır.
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

const titleIdByName = async (name) => (await one('select id from public.titles where title = $1', [name])).id;
const sorted = (ids) => [...ids].sort();

describe('oturumun filmi', () => {
  const member = {};
  let club;
  let film;
  let session;

  it('katalog Türkçe karakterden ve noktalamadan bağımsız aranır; boş aramada sonuç yok', async () => {
    member.ada = await createMember('film.ada');
    await as(member.ada, async () => {
      const titles = (rows) => rows.map((row) => row.title);
      assert.ok(titles(await rows(`select title from public.search_titles('kis uyk')`)).includes('Kış Uykusu'));
      assert.ok(titles(await rows(`select title from public.search_titles('G.O.R.A')`)).includes('G.O.R.A.'));
      assert.deepEqual(await rows(`select title from public.search_titles('  !? ')`), []);
    });
  });

  it('üye kataloğa film ekler; aynı ad ve yıl ikinci kez eklenmez', async () => {
    await as(member.ada, async () => {
      const first = (await one(`select public.add_title('  Yeni Bir Film ', 2024) as id`)).id;
      const again = (await one(`select public.add_title('Yeni bir film', 2024) as id`)).id;
      assert.equal(again, first);
      assert.deepEqual(await one('select title, release_year from public.titles where id = $1', [first]), {
        title: 'Yeni Bir Film',
        release_year: 2024,
      });
      await assert.rejects(rows(`select public.add_title('  ')`), /INVALID_TITLE/);
      await assert.rejects(rows(`select public.add_title('Çok Eski', 1500)`), /INVALID_TITLE_YEAR/);
    });
    const newcomer = await db.createUser('film.yeni@kafadar.test');
    await as(newcomer, () => assert.rejects(rows(`select public.add_title('Deneme')`), /ONBOARDING_REQUIRED/));
    await as('anon', () => assert.rejects(rows(`select public.add_title('Deneme')`), /permission denied/));
  });

  it('aktif kulüpte oturum filmle planlanır; katalogda olmayan film reddedilir', async () => {
    for (const name of ['bora', 'cem', 'deniz']) member[name] = await createMember(`film.${name}`);
    club = await as(member.ada, async () => (await one(`select public.create_club('Film Gecesi') as id`)).id);
    for (const name of ['bora', 'cem', 'deniz']) await as(member[name], () => rows('select public.join_club($1)', [club]));
    film = await titleIdByName('Kış Uykusu');

    await as(member.bora, async () => {
      await assert.rejects(
        rows(`select public.schedule_session($1, now() + interval '1 day', 60, null, 999999)`, [club]),
        /TITLE_NOT_FOUND/,
      );
      session = (await one(`select public.schedule_session($1, now() + interval '1 day', 60, null, $2) as id`, [club, film])).id;
    });
    assert.equal((await one('select title_id from public.club_sessions where id = $1', [session])).title_id, film);
  });

  it('üyeler filmi kimin izlediğini görür (puan ya da "izlendi" kaydı); puanlar dönmez', async () => {
    await rows('insert into public.ratings (user_id, title_id, rating) values ($1, $2, 4.5), ($3, $2, null)', [
      member.ada,
      film,
      member.bora,
    ]);
    await as(member.cem, async () => {
      const watchers = await rows('select * from public.get_session_watchers($1)', [session]);
      assert.deepEqual(Object.keys(watchers[0]), ['user_id']);
      assert.deepEqual(sorted(watchers.map((row) => row.user_id)), sorted([member.ada, member.bora]));
    });
  });

  it('"İzledim" kullanıcının kendi ratings kaydıdır ve izleyenlere eklenir', async () => {
    await as(member.cem, async () => {
      await rows('insert into public.ratings (user_id, title_id) values ($1, $2)', [member.cem, film]);
      const watchers = await rows('select user_id from public.get_session_watchers($1)', [session]);
      assert.deepEqual(sorted(watchers.map((row) => row.user_id)), sorted([member.ada, member.bora, member.cem]));
    });
  });

  it('kulüp dışından izleyenler görülemez; ayrılan üye listeden düşer', async () => {
    const outsider = await createMember('film.disaridan');
    await as(outsider, async () => assert.deepEqual(await rows('select user_id from public.get_session_watchers($1)', [session]), []));
    await as('anon', () => assert.rejects(rows('select public.get_session_watchers($1)', [session]), /permission denied/));

    await as(member.bora, () => rows('select public.leave_club($1)', [club]));
    const watchers = await as(member.ada, () => rows('select user_id from public.get_session_watchers($1)', [session]));
    assert.deepEqual(sorted(watchers.map((row) => row.user_id)), sorted([member.ada, member.cem]));
  });
});
