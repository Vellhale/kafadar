// Zevk uyumu ve açık kulüpler: vektör, ikili uyum skoru, öneriler, kulüp kurma /
// katılma / ayrılma kuralları ve yetkiler. Senaryo testidir: bloklar yazıldıkları
// sırayla çalışır ve öncekilerin bıraktığı veriyi kullanır.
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

/** Havuz sırasına göre puan verir; `onboarded` ise kulüplere katılabilir ve keşfette görünür. */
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

const similarity = async (a, b) => (await one('select private.taste_similarity($1, $2)::float8 as s', [a, b])).s;
const clubIdByName = async (name) => (await one('select id from public.clubs where name = $1', [name])).id;
const clubStatus = async (clubId) =>
  one(
    `select status, (select count(*)::int from public.club_members where club_id = $1 and left_at is null) as members
       from public.clubs where id = $1`,
    [clubId],
  );
const demoId = async (name) => (await one('select md5($1)::uuid as id', [`demo.${name}@kafadar.test`])).id;

// Onboarding'i tamamlamamış "ölçüm" kullanıcıları: kulüplere katılamaz, keşfette görünmez.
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

  it('puanlar değişince vektör kendiliğinden güncellenir; sinyal yoksa tutulmaz', async () => {
    const vectorOf = async (id) => (await rows('select 1 from public.taste_vectors where user_id = $1', [id])).length;
    assert.equal(await vectorOf(probe.allFive), 1);
    assert.equal(await vectorOf(probe.neutral), 0);

    const id = await createRater('p.auto', { 1: 5, 2: 4, 3: 2 }, { onboarded: false });
    assert.equal(await vectorOf(id), 1);
    await rows('delete from public.ratings where user_id = $1', [id]);
    assert.equal(await vectorOf(id), 0);
  });
});

describe('demo verisi ve öneriler', () => {
  let seeker;

  it('seed.sql 30 demo kullanıcı, 11 kulüp ve onaylı kulübe istekler yükler; tekrar çalıştırmak bir şey değiştirmez', async () => {
    const snapshot = () =>
      one(`select
             (select count(*)::int from public.profiles where username like 'demo.%' and onboarding_completed_at is not null) as users,
             (select count(*)::int from public.ratings) as ratings,
             (select count(*)::int from public.clubs) as clubs,
             (select count(*)::int from public.club_members) as members,
             (select count(*)::int from public.club_sessions) as sessions,
             (select count(*)::int from public.chat_messages) as messages,
             (select count(*)::int from public.club_join_requests where status = 'pending') as pending_requests`);
    await db.exec(SEED_SQL);
    const first = await snapshot();
    await db.exec(SEED_SQL);
    assert.deepEqual(await snapshot(), first);
    assert.equal(first.users, 30);
    assert.equal(first.clubs, 11);
    // Yalnızca aktif kulüplerin oturumu olur; her birinin filmi seçilidir
    assert.equal(first.sessions, 5);
    assert.equal(first.messages, 25);
    assert.equal(first.pending_requests, 3);
    const sinefil = await one(
      `select c.join_policy::text as policy,
              (select array_agg(p.username order by p.username) from public.club_members m join public.profiles p on p.id = m.user_id
                where m.club_id = c.id and m.role = 'moderator') as moderators
         from public.clubs c where c.name = 'Sinefil Odası'`,
    );
    assert.deepEqual(sinefil, { policy: 'approval', moderators: ['demo.can'] });
  });

  it('kulüp durumu üye sayısından gelir: 4+ aktif, daha azı toplanıyor', async () => {
    const statuses = Object.fromEntries(
      (
        await rows(`select c.name, c.status::text as status from public.clubs c`)
      ).map((row) => [row.name, row.status]),
    );
    assert.deepEqual(statuses, {
      'Nolan Hayranları': 'active',
      'Bilimkurgu Gecesi': 'forming',
      'Yavaş Sinema': 'active',
      'Yeşilçam Akşamları': 'forming',
      'Kahkaha Kulübü': 'forming',
      'Süper Kahraman Kuşağı': 'active',
      'Festival Günlüğü': 'active',
      'Pazar Matinesi': 'active',
      'Klasikler Kulübü': 'forming',
      'Gece Yarısı Seansı': 'forming',
      'Sinefil Odası': 'forming',
    });
  });

  it('gişe zevkli kullanıcıya önce gişe kulüpleri önerilir', async () => {
    seeker = await createRater('seeker', variant(GISE, 60));
    const recommendations = await as(seeker, () => rows('select * from public.get_club_recommendations()'));
    // 11 kulüpten biri (Süper Kahraman Kuşağı) dolu olduğu için önerilmez; onaylı kulüp de önerilir
    assert.equal(recommendations.length, 10);
    assert.deepEqual(
      recommendations.slice(0, 2).map((club) => club.name).sort(),
      ['Bilimkurgu Gecesi', 'Nolan Hayranları'],
    );
    assert.ok(recommendations[0].compatibility > 0.2, String(recommendations[0].compatibility));
    assert.ok(recommendations.every((club) => !club.is_member && club.member_count < 6));
    const nolan = recommendations.find((club) => club.name === 'Nolan Hayranları');
    assert.equal(nolan.members.length, 4);
    assert.equal(nolan.members[0].username, 'demo.arda'); // kurucu önce
  });

  it('benzer kafadarlar aynı zevk profilinden gelir', async () => {
    const people = await as(seeker, () => rows('select * from public.get_similar_people(5)'));
    assert.equal(people.length, 5);
    const giseUsers = ['arda', 'selin', 'kaan', 'ece', 'mert', 'deniz', 'elif', 'baris', 'sude', 'tolga'].map((name) => `demo.${name}`);
    assert.ok(people.every((person) => giseUsers.includes(person.username)), people.map((p) => p.username).join(', '));
  });

  it('kişiyle uyum skoru açılabilir', async () => {
    const arda = await demoId('arda');
    const { score } = await as(seeker, () => one('select public.person_compatibility($1)::float8 as score', [arda]));
    assert.ok(score > 0.2);
  });
});

describe('kulüp kurma, katılma ve ayrılma', () => {
  let seeker;
  let nolan;

  it('onboarding’i bitmemiş kullanıcı kulüp kuramaz ve katılamaz', async () => {
    seeker = (await one(`select id from public.profiles where username = 'seeker'`)).id;
    nolan = await clubIdByName('Nolan Hayranları');
    await as(probe.varied, async () => {
      await assert.rejects(rows(`select public.create_club('Deneme')`), /ONBOARDING_REQUIRED/);
      await assert.rejects(rows('select public.join_club($1)', [nolan]), /ONBOARDING_REQUIRED/);
    });
  });

  it('katılınca üye olunur; tekrar katılmak bir şey değiştirmez', async () => {
    await as(seeker, async () => {
      await rows('select public.join_club($1)', [nolan]);
      await rows('select public.join_club($1)', [nolan]);
      const [club] = await rows('select * from public.get_club($1)', [nolan]);
      assert.equal(club.is_member, true);
      assert.equal(club.member_count, 5);
      const recommendations = await rows('select club_id from public.get_club_recommendations()');
      assert.ok(!recommendations.some((club) => club.club_id === nolan));
    });
  });

  it('kurulan kulüp kurucuyla başlar ve toplanıyor durumundadır', async () => {
    const clubId = await as(seeker, async () => (await one(`select public.create_club('  Pazar Matinesi ', 'Pazar sabahı klasikler') as id`)).id);
    const club = await one('select name, description, created_by, status::text as status from public.clubs where id = $1', [clubId]);
    assert.deepEqual(club, { name: 'Pazar Matinesi', description: 'Pazar sabahı klasikler', created_by: seeker, status: 'forming' });
    // İstemcideki createClubSchema ile aynı sınır: boşluklar kırpıldıktan sonra en az 3 karakter
    await as(seeker, () => assert.rejects(rows(`select public.create_club('  ab ')`), /clubs_name_check/));
  });

  it('kişi başı en fazla 3 aktif kulüp', async () => {
    await as(seeker, async () => {
      await rows(`select public.create_club('Üçüncü Kulüp')`);
      const myClubs = await rows('select club_id from public.get_my_clubs()');
      assert.equal(myClubs.length, 3);
      await assert.rejects(rows(`select public.create_club('Dördüncü')`), /CLUB_LIMIT_REACHED/);
      await assert.rejects(rows('select public.join_club($1)', [await clubIdByName('Yavaş Sinema')]), /CLUB_LIMIT_REACHED/);
    });
  });

  it('dolu kulübe katılınamaz (en fazla 6 üye)', async () => {
    const sixth = await createRater('g.sixth', variant(GISE, 61));
    const seventh = await createRater('g.seventh', variant(GISE, 62));
    await as(sixth, () => rows('select public.join_club($1)', [nolan]));
    assert.deepEqual(await clubStatus(nolan), { status: 'active', members: 6 });
    await as(seventh, () => assert.rejects(rows('select public.join_club($1)', [nolan]), /CLUB_FULL/));
    const recommendations = await as(seventh, () => rows('select club_id from public.get_club_recommendations()'));
    assert.ok(!recommendations.some((club) => club.club_id === nolan));
  });

  it('engellediği ya da onu engelleyen biri olan kulübe katılamaz ve o kulüp önerilmez', async () => {
    const yesilcam = await clubIdByName('Yeşilçam Akşamları');
    const blocked = await createRater('y.blocked', variant(SANAT, 63));
    await rows('insert into public.user_blocks (blocker_id, blocked_id) values ($1, $2)', [await demoId('burak'), blocked]);
    await as(blocked, async () => {
      await assert.rejects(rows('select public.join_club($1)', [yesilcam]), /CLUB_HAS_BLOCKED_MEMBER/);
      const recommendations = await rows('select club_id from public.get_club_recommendations()');
      assert.ok(!recommendations.some((club) => club.club_id === yesilcam));
    });
  });

  it('4. üyeyle kulüp aktifleşir, ayrılınca tekrar toplanıyor olur; tekrar katılmak mümkündür', async () => {
    const yesilcam = await clubIdByName('Yeşilçam Akşamları');
    const fourth = await createRater('y.fourth', variant(GISE, 64));
    await as(fourth, () => rows('select public.join_club($1)', [yesilcam]));
    assert.deepEqual(await clubStatus(yesilcam), { status: 'active', members: 4 });
    await as(fourth, () => rows('select public.leave_club($1)', [yesilcam]));
    assert.deepEqual(await clubStatus(yesilcam), { status: 'forming', members: 3 });
    await as(fourth, () => rows('select public.join_club($1)', [yesilcam]));
    assert.deepEqual(await clubStatus(yesilcam), { status: 'active', members: 4 });
  });

  it('son üye ayrılınca kulüp kapanır; kapanan kulübe katılınamaz ve listelenmez', async () => {
    const bilimkurgu = await clubIdByName('Bilimkurgu Gecesi');
    await as(await demoId('mert'), () => rows('select public.leave_club($1)', [bilimkurgu]));
    assert.equal((await clubStatus(bilimkurgu)).status, 'archived');
    const latecomer = await createRater('g.late', variant(GISE, 65));
    await as(latecomer, async () => {
      await assert.rejects(rows('select public.join_club($1)', [bilimkurgu]), /CLUB_NOT_FOUND/);
      assert.deepEqual(await rows('select 1 from public.clubs where id = $1', [bilimkurgu]), []);
    });
  });
});

describe('zevk uzayını yeniden kurma', () => {
  it('havuz dışında en az 3 kişinin puanladığı başlık boş bir boyuta eklenir ve vektörler yenilenir', async () => {
    const { id } = await one(`insert into public.titles (title, release_year) values ('Test Filmi', 2020) returning id`);
    for (const userId of [probe.varied, probe.twin, probe.opposite]) {
      await rows('insert into public.ratings (user_id, title_id, rating) values ($1, $2, 5)', [userId, id]);
    }
    const before = (await one('select count(*)::int as n from public.taste_anchors')).n;
    assert.equal((await one('select public.rebuild_taste_space() as added')).added, 1);
    assert.equal((await one('select dim from public.taste_anchors where title_id = $1', [id])).dim, before);
    const { v } = await one('select embedding::real[] as v from public.taste_vectors where user_id = $1', [probe.varied]);
    assert.ok(v[before] > 0, `boyut ${before}: ${v[before]}`);
  });
});

describe('yetkiler', () => {
  it('keşfet: kulüpler, aktif üyelikler ve onboarding’i bitmiş profiller herkese açık; diğer profiller gizli', async () => {
    const seeker = (await one(`select id from public.profiles where username = 'seeker'`)).id;
    await as(seeker, async () => {
      assert.ok((await rows('select 1 from public.clubs')).length >= 4);
      assert.ok((await rows('select 1 from public.club_members where left_at is null')).length > 10);
      assert.equal((await rows('select 1 from public.profiles where id = $1', [await demoId('arda')])).length, 1);
      assert.deepEqual(await rows('select 1 from public.profiles where id = $1', [probe.varied]), []);
    });
  });

  it('istemci kulüp ve üyelik tablolarına doğrudan yazamaz; puanlar ve vektörler gizli', async () => {
    const seeker = (await one(`select id from public.profiles where username = 'seeker'`)).id;
    const kahkaha = await clubIdByName('Kahkaha Kulübü');
    await as(seeker, async () => {
      await assert.rejects(rows(`insert into public.clubs (name) values ('Sızma')`), /permission denied/);
      await assert.rejects(rows('insert into public.club_members (club_id, user_id) values ($1, $2)', [kahkaha, seeker]), /permission denied/);
      await assert.rejects(rows(`update public.clubs set name = 'x' where id = $1`, [kahkaha]), /permission denied/);
      await assert.rejects(rows('select 1 from public.taste_vectors'), /permission denied/);
      assert.deepEqual(await rows('select 1 from public.ratings where user_id = $1', [await demoId('arda')]), []);
      await assert.rejects(rows('select public.rebuild_taste_space()'), /permission denied/);
      await assert.rejects(rows('select private.club_fit($1, $2)', [seeker, kahkaha]), /permission denied/);
    });
  });

  it('anon öneri ve kulüp fonksiyonlarını çağıramaz', async () => {
    await as('anon', async () => {
      await assert.rejects(rows('select * from public.get_club_recommendations()'), /permission denied/);
      await assert.rejects(rows(`select public.create_club('x')`), /permission denied/);
    });
  });
});
