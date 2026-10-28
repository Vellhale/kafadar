// Eşleştirme servisinin davranış testi: zevk vektörü, ikili uyum skoru, kısıtlı
// kümeleme (4–6 kişi, engel, negatif uyum), demo verisi, çapalar ve yetkiler.
// Senaryo testidir: bloklar yazıldıkları sırayla çalışır ve öncekilerin
// bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

const SEED_SQL = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8');

// seed.sql'deki profillerle aynı: onboarding havuzundaki sıra → temel puan
const GISE = { 1: 5, 4: 5, 9: 5, 14: 5, 27: 4.5, 21: 4.5, 35: 4.5, 12: 4.5, 17: 4.5, 31: 4, 43: 4, 46: 4, 3: 3.5, 6: 3.5, 23: 3, 34: 3, 7: 2.5, 38: 2.5, 13: 1.5, 8: 1.5, 22: 1.5, 32: 1 };
const SANAT = { 8: 5, 22: 5, 6: 5, 39: 4.5, 45: 4.5, 10: 4.5, 40: 4.5, 44: 4.5, 48: 4.5, 16: 4.5, 20: 4, 33: 4, 2: 4, 26: 4, 28: 4, 32: 4, 19: 3.5, 34: 2, 21: 1.5, 36: 1.5, 13: 1, 5: 1 };

/** Profilden deterministik bir kullanıcı türetir: küçük sapmalar, ~%75 kapsama (seed.sql ile aynı formül). */
function variant(pattern, n) {
  const ratings = {};
  for (const [rank, base] of Object.entries(pattern)) {
    const r = Number(rank);
    if ((n + r) % 4 === 0) continue;
    ratings[r] = Math.min(5, Math.max(0.5, base + (((n * 7 + r * 13) % 3) - 1) * 0.5));
  }
  return ratings;
}

const invert = (ratings) => Object.fromEntries(Object.entries(ratings).map(([rank, value]) => [rank, 5.5 - value]));

/** Havuz sırasına göre puan verir. `onboarded` kullanıcı eşleştirme havuzuna girer; daha uzun bekleyen önce tohum olur. */
async function createRater(username, ratingsByRank, { onboarded = true, waitingMinutes = 0 } = {}) {
  const id = await db.createUser(`${username}@kafadar.test`);
  await rows(
    `update public.profiles
        set username = $2, display_name = $2,
            age_verified_at = now(), age_verification_method = 'edevlet_mock',
            onboarding_completed_at = case when $3 then now() - make_interval(mins => $4) end
      where id = $1`,
    [id, username, onboarded, waitingMinutes],
  );
  for (const [rank, rating] of Object.entries(ratingsByRank)) {
    await rows(
      'insert into public.ratings (user_id, title_id, rating) select $1, id, $3 from public.titles where onboarding_rank = $2',
      [id, Number(rank), rating],
    );
  }
  return id;
}

const similarity = async (a, b) => (await one('select private.taste_similarity($1, $2)::float8 as s', [a, b])).s;
const runMatching = async () => (await one('select public.run_matching() as result')).result;
const clubOf = async (userId) =>
  (await one(
    `select c.id from public.clubs c join public.club_members m on m.club_id = c.id
      where m.user_id = $1 and m.left_at is null`,
    [userId],
  ))?.id ?? null;
const membersOf = async (clubId) =>
  (await rows('select user_id from public.club_members where club_id = $1 and left_at is null', [clubId])).map((row) => row.user_id);

// Onboarding'i tamamlamamış "ölçüm" kullanıcıları: eşleştirme havuzuna girmezler.
const VARIED = { 1: 5, 2: 5, 3: 5, 4: 5, 5: 4, 6: 4, 7: 2, 8: 2, 9: 1, 10: 1 };
const probe = {
  varied: await createRater('p.varied', VARIED, { onboarded: false }),
  twin: await createRater('p.twin', VARIED, { onboarded: false }),
  opposite: await createRater('p.opposite', invert(VARIED), { onboarded: false }),
  allFive: await createRater('p.allfive', { 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5 }, { onboarded: false }),
  allOne: await createRater('p.allone', { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, { onboarded: false }),
  sparse: await createRater('p.sparse', { 1: 5, 2: 1 }, { onboarded: false }),
  neutral: await createRater('p.neutral', { 1: 3, 2: 3, 3: 3, 4: 3 }, { onboarded: false }),
};

describe('zevk vektörü ve uyum skoru', () => {
  it('taban çizgisi ortalamayı 3 puana doğru 5 sanal oyla sönümler', async () => {
    const { baseline } = await one('select private.taste_baseline($1) as baseline', [probe.varied]);
    assert.ok(Math.abs(baseline - 49 / 15) < 1e-9, String(baseline));
  });

  it('aynı puanlar: kosinüs 1, 10 ortak başlık cezasıyla 0.5', async () => {
    assert.ok(Math.abs((await similarity(probe.varied, probe.twin)) - 0.5) < 1e-6);
  });

  it('zıt puanlar negatif uyum verir', async () => {
    assert.ok((await similarity(probe.varied, probe.opposite)) < -0.45);
  });

  it('her filme 5 veren kullanıcı, o filmleri sevenlerle uyumlu, sevmeyenlerle uyumsuz çıkar', async () => {
    assert.ok((await similarity(probe.allFive, probe.varied)) > 0.3);
    assert.ok((await similarity(probe.allOne, probe.varied)) < -0.3);
  });

  it('3’ten az ortak başlıkta skor tanımsızdır (null)', async () => {
    assert.equal(await similarity(probe.sparse, probe.varied), null);
  });

  it('vektör: çapa boyutlarında taban çizgisinden sapma, diğer boyutlar 0', async () => {
    const { v } = await one('select private.compute_taste_vector($1)::real[] as v', [probe.allFive]);
    assert.equal(v.length, 256);
    for (let dim = 0; dim < 6; dim++) assert.ok(Math.abs(v[dim] - (5 - 45 / 11)) < 1e-5, `boyut ${dim}: ${v[dim]}`);
    assert.ok(v.slice(6).every((value) => value === 0));
  });

  it('sinyal olmayan (hepsi taban çizgisinde) kullanıcının vektörü tutulmaz', async () => {
    assert.equal((await one('select private.refresh_taste_vector($1) as ok', [probe.neutral])).ok, false);
    assert.equal((await rows('select 1 from public.taste_vectors where user_id = $1', [probe.neutral])).length, 0);
    assert.equal((await one('select private.refresh_taste_vector($1) as ok', [probe.allFive])).ok, true);
  });
});

describe('demo verisiyle eşleştirme (supabase/seed.sql)', () => {
  const ARCHETYPE = {
    arda: 'gise', selin: 'gise', kaan: 'gise', ece: 'gise', mert: 'gise',
    defne: 'sanat', bora: 'sanat', zeynep: 'sanat', can: 'sanat', ilgaz: 'sanat',
    burak: 'yerli', ceren: 'yerli', emre: 'yerli', nazli: 'yerli', onur: 'yerli',
  };

  it('15 demo kullanıcı yüklenir ve tekrar çalıştırmak bir şey değiştirmez', async () => {
    await db.exec(SEED_SQL);
    const first = await one(`select count(*)::int as users, (select count(*)::int from public.ratings) as ratings
                               from public.profiles where username like 'demo.%' and onboarding_completed_at is not null`);
    await db.exec(SEED_SQL);
    const second = await one(`select count(*)::int as users, (select count(*)::int from public.ratings) as ratings
                                from public.profiles where username like 'demo.%' and onboarding_completed_at is not null`);
    assert.equal(first.users, 15);
    assert.deepEqual(second, first);
  });

  it('her zevk profili kendi kulübünü kurar', async () => {
    const result = await runMatching();
    assert.equal(result.eligible, 15);
    assert.equal(result.clubs_created, 3);
    assert.equal(result.waiting, 0);

    const clubs = await rows(`
      select c.name, c.similarity_score::float8 as score, array_agg(p.username order by p.username) as members
        from public.clubs c
        join public.club_members m on m.club_id = c.id
        join public.profiles p on p.id = m.user_id
       group by c.id`);
    for (const club of clubs) {
      const archetypes = new Set(club.members.map((username) => ARCHETYPE[username.split('.')[1]]));
      assert.equal(archetypes.size, 1, `${club.name}: ${club.members.join(', ')}`);
      assert.equal(club.members.length, 5);
      assert.match(club.name, / Kulübü$/);
      assert.ok(club.score > 0.2, `${club.name} uyumu ${club.score}`);
    }
  });

  it('ikinci çalıştırma yeni kulüp kurmaz; her çalıştırma kaydedilir', async () => {
    const result = await runMatching();
    assert.equal(result.eligible, 0);
    assert.equal(result.clubs_created, 0);
    const runs = await rows('select clubs_created from public.matching_runs order by started_at, clubs_created desc');
    assert.deepEqual(
      runs.map((run) => run.clubs_created),
      [3, 0],
    );
  });
});

describe('kümeleme kuralları', () => {
  it('4 kişiye ulaşamayan grup bekler, dördüncü gelince kulüp kurulur', async () => {
    const early = [];
    for (const n of [11, 12, 13]) early.push(await createRater(`g.${n}`, variant(GISE, n), { waitingMinutes: 60 - n }));
    let result = await runMatching();
    assert.equal(result.clubs_created, 0);
    assert.equal(result.waiting, 3);

    const fourth = await createRater('g.14', variant(GISE, 14));
    result = await runMatching();
    assert.equal(result.clubs_created, 1);
    const club = await clubOf(fourth);
    assert.deepEqual((await membersOf(club)).sort(), [...early, fourth].sort());
  });

  it('uyumu negatif olan aday gruba alınmaz', async () => {
    const users = [];
    for (const n of [15, 16, 17]) users.push(await createRater(`s.${n}`, variant(SANAT, n), { waitingMinutes: 30 }));
    users.push(await createRater('s.anti', invert(variant(SANAT, 18)), { waitingMinutes: 30 }));
    const result = await runMatching();
    assert.equal(result.clubs_created, 0);
    assert.equal(result.waiting, 4);
    await rows('delete from auth.users where id = any($1::uuid[])', [users]);
  });

  it('birbirini engelleyen iki kişi aynı kulübe girmez', async () => {
    const users = [];
    for (const n of [21, 22, 23, 24, 25]) users.push(await createRater(`b.${n}`, variant(SANAT, n), { waitingMinutes: 100 - n }));
    const [blocker, blocked] = users;
    await rows('insert into public.user_blocks (blocker_id, blocked_id) values ($1, $2)', [blocker, blocked]);

    const result = await runMatching();
    assert.equal(result.clubs_created, 1);
    assert.equal(result.waiting, 1);
    const [blockerClub, blockedClub] = [await clubOf(blocker), await clubOf(blocked)];
    assert.notEqual(blockerClub, blockedClub);
    const club = blockerClub ?? blockedClub;
    assert.equal((await membersOf(club)).length, 4);
    // Bekleyen kişi sonraki testin havuzuna karışmasın
    await rows('delete from auth.users where id = any($1::uuid[])', [users]);
  });

  const clubSizes = async (users) =>
    (
      await rows(
        `select count(*)::int as size from public.club_members
          where user_id = any($1::uuid[]) and left_at is null
          group by club_id order by size desc`,
        [users],
      )
    ).map((row) => row.size);

  it('8 benzer kişi "6 + 2 bekleyen" yerine 4 + 4 olarak eşleşir', async () => {
    const users = [];
    for (const n of [41, 42, 43, 44, 45, 46, 47, 48]) users.push(await createRater(`e.${n}`, variant(GISE, n)));
    const result = await runMatching();
    assert.equal(result.clubs_created, 2);
    assert.equal(result.waiting, 0);
    assert.deepEqual(await clubSizes(users), [4, 4]);
  });

  it('kulüp en fazla 6 kişi olur, artan bekler', async () => {
    const users = [];
    for (const n of [31, 32, 33, 34, 35, 36, 37]) users.push(await createRater(`m.${n}`, variant(GISE, n)));
    const result = await runMatching();
    assert.equal(result.clubs_created, 1);
    assert.equal(result.waiting, 1);
    assert.deepEqual(await clubSizes(users), [6]);
  });

  it('kapasite tetikleyicisi eşleştirme dışındaki eklemelerde de 6 sınırını korur', async () => {
    const { club_id: club } = await one(`
      select club_id from public.club_members where left_at is null
       group by club_id having count(*) = 6 limit 1`);
    const extra = await createRater('m.extra', variant(GISE, 39), { onboarded: false });
    await assert.rejects(rows('insert into public.club_members (club_id, user_id) values ($1, $2)', [club, extra]), /CLUB_FULL/);
  });
});

describe('çapa başlıklar', () => {
  it('havuz dışında en az 3 kişinin puanladığı başlık boş bir boyuta eklenir', async () => {
    const { id } = await one(`insert into public.titles (title, release_year) values ('Test Filmi', 2020) returning id`);
    for (const userId of [probe.varied, probe.twin, probe.opposite]) {
      await rows('insert into public.ratings (user_id, title_id, rating) values ($1, $2, 4)', [userId, id]);
    }
    const before = (await one('select count(*)::int as n from public.taste_anchors')).n;
    assert.equal((await one('select private.refresh_taste_anchors() as added')).added, 1);
    const anchor = await one('select dim from public.taste_anchors where title_id = $1', [id]);
    assert.equal(anchor.dim, before);
  });
});

describe('yetkiler', () => {
  const demoId = async (name) => (await one(`select md5($1)::uuid as id`, [`demo.${name}@kafadar.test`])).id;

  it('istemci eşleştirmeyi tetikleyemez, iç tabloları okuyamaz', async () => {
    const arda = await demoId('arda');
    await as(arda, async () => {
      await assert.rejects(rows('select public.run_matching()'), /permission denied/);
      await assert.rejects(rows('select 1 from public.taste_anchors'), /permission denied/);
      await assert.rejects(rows('select 1 from public.matching_runs'), /permission denied/);
      await assert.rejects(rows(`select private.taste_similarity($1, $1)`, [arda]), /permission denied/);
    });
  });

  it('üye kendi kulübünü, kulüp arkadaşlarını ve profillerini görür; dışarıdaki göremez', async () => {
    const arda = await demoId('arda');
    await as(arda, async () => {
      const clubs = await rows('select name from public.clubs');
      assert.equal(clubs.length, 1);
      assert.equal((await rows('select 1 from public.club_members')).length, 5);
      assert.equal((await rows('select 1 from public.profiles')).length, 5);
    });
    await as(probe.varied, async () => {
      assert.deepEqual(await rows('select 1 from public.clubs'), []);
    });
  });
});
