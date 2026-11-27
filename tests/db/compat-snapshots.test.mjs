// Uyum anlık görüntüleri: her üyelik olayında ve oturum başlangıcında kulübün o anki üyeleri için
// kulübe uyum skoru, ikili skorlar ve ortak başlık sayıları kaydedilir. Puanlar sonradan değişse de
// görüntü değişmez. Kendi veritabanıyla çalışır; bloklar sırayla çalışır ve öncekilerin bıraktığı
// veriyi kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

const PASSWORD = 'dogru-sifre-123';

// Onboarding havuzundaki sıra → puan
const TASTE = { 1: 5, 2: 5, 3: 5, 4: 5, 5: 4, 6: 4, 7: 2, 8: 2, 9: 1, 10: 1 };
const OPPOSITE = Object.fromEntries(Object.entries(TASTE).map(([rank, value]) => [rank, 6 - value]));
const FEW = { 1: 5, 2: 1 };

/** Onboarding'i bitmiş, havuz sırasına göre puan vermiş kullanıcı */
async function createRater(username, ratingsByRank) {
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
  for (const [rank, rating] of Object.entries(ratingsByRank)) {
    await rows(
      'insert into public.ratings (user_id, title_id, rating) select $1, id, $3 from public.titles where onboarding_rank = $2',
      [id, Number(rank), rating],
    );
  }
  return id;
}

const researchId = async (userId) => (await one('select research_id from public.research_ids where user_id = $1', [userId])).research_id;
const similarity = async (a, b) => (await one('select private.taste_similarity($1, $2)::float8 as s', [a, b])).s;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);

/** Kulübün son görüntüsü: başlık, üyeler (araştırma kimliğine göre) ve çiftler */
async function latestSnapshot(club) {
  const head = await one(
    `select s.id, s.reason::text as reason, s.member_count, s.session_id, e.event::text as event
       from public.compat_snapshots s
       left join public.membership_events e on e.id = s.membership_event_id
      where s.club_id = $1 order by s.id desc limit 1`,
    [club],
  );
  const members = await rows(
    `select research_id, club_fit::float8 as club_fit, defined_pairs, rated_count, imported_count
       from public.compat_snapshot_members where snapshot_id = $1`,
    [head.id],
  );
  const pairs = await rows(
    `select research_a, research_b, score::float8 as score, shared_titles
       from public.compat_snapshot_pairs where snapshot_id = $1`,
    [head.id],
  );
  return { ...head, members: Object.fromEntries(members.map((m) => [m.research_id, m])), pairs };
}

const snapshotCount = async (club) =>
  (await one('select count(*)::int as n from public.compat_snapshots where club_id = $1', [club])).n;

describe('uyum anlık görüntüleri', () => {
  const user = {};
  const research = {};
  let club;

  it('kulüp kurulunca tek üyeli görüntü alınır: skor tanımsız, çift yok', async () => {
    user.ada = await createRater('goruntu.ada', TASTE);
    user.bora = await createRater('goruntu.bora', TASTE);
    user.cem = await createRater('goruntu.cem', OPPOSITE);
    user.deniz = await createRater('goruntu.deniz', FEW);
    club = await as(user.ada, async () => (await one(`select public.create_club('Görüntü Kulübü') as id`)).id);
    research.ada = await researchId(user.ada);

    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.reason, 'membership_event');
    assert.equal(snapshot.event, 'joined');
    assert.equal(snapshot.member_count, 1);
    assert.deepEqual(snapshot.pairs, []);
    assert.deepEqual(snapshot.members[research.ada], {
      research_id: research.ada,
      club_fit: null,
      defined_pairs: 0,
      rated_count: 10,
      imported_count: 0,
    });
  });

  it('katılımda ikili skor ve ortak başlık sayısı uygulamanın gösterdiği skorla aynıdır', async () => {
    await as(user.bora, () => rows('select public.join_club($1)', [club]));
    research.bora = await researchId(user.bora);

    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.member_count, 2);
    assert.equal(snapshot.pairs.length, 1);
    const [pair] = snapshot.pairs;
    assert.deepEqual([pair.research_a, pair.research_b], [research.ada, research.bora].sort());
    assert.equal(pair.shared_titles, 10);
    near(pair.score, await similarity(user.ada, user.bora));
    assert.ok(pair.score > 0.4, 'aynı puanları veren iki kişi uyumlu olmalı');
    near(snapshot.members[research.ada].club_fit, pair.score);
    near(snapshot.members[research.bora].club_fit, pair.score);
  });

  it('kulübe uyum, diğer üyelerle tanımlı ikili skorların ortalamasıdır; az ortak başlıkta skor tanımsız kalır', async () => {
    await as(user.cem, () => rows('select public.join_club($1)', [club]));
    await as(user.deniz, () => rows('select public.join_club($1)', [club]));
    for (const name of ['cem', 'deniz']) research[name] = await researchId(user[name]);

    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.member_count, 4);
    assert.equal(snapshot.pairs.length, 6);

    const adaCem = await similarity(user.ada, user.cem);
    const adaBora = await similarity(user.ada, user.bora);
    assert.ok(adaCem < 0, 'zıt puanlar veren iki kişi uyumsuz olmalı');
    near(snapshot.members[research.ada].club_fit, (adaBora + adaCem) / 2);
    assert.equal(snapshot.members[research.ada].defined_pairs, 2);
    for (const name of ['ada', 'bora', 'cem']) {
      near(
        snapshot.members[research[name]].club_fit,
        (await one('select private.club_fit($1, $2)::float8 as fit', [user[name], club])).fit,
      );
    }

    // Deniz yalnızca iki başlığa puan verdi: ortak başlık 3'ün altında
    assert.deepEqual(snapshot.members[research.deniz], {
      research_id: research.deniz,
      club_fit: null,
      defined_pairs: 0,
      rated_count: 2,
      imported_count: 0,
    });
    const denizPairs = snapshot.pairs.filter((p) => [p.research_a, p.research_b].includes(research.deniz));
    assert.equal(denizPairs.length, 3);
    for (const pair of denizPairs) assert.deepEqual([pair.score, pair.shared_titles], [null, 2]);
  });

  it('puanlar sonradan değişince eski görüntü değişmez', async () => {
    const before = await latestSnapshot(club);
    await rows('update public.ratings set rating = 6 - rating where user_id = $1', [user.bora]);
    assert.ok((await similarity(user.ada, user.bora)) < 0);
    assert.deepEqual(await latestSnapshot(club), before);
  });

  it('ayrılmada ayrılan kişi görüntüde yer almaz; yeni skorlar o anki puanlardan gelir', async () => {
    await as(user.deniz, () => rows('select public.leave_club($1)', [club]));
    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.event, 'left');
    assert.equal(snapshot.member_count, 3);
    assert.equal(snapshot.members[research.deniz], undefined);
    assert.equal(snapshot.pairs.length, 3);
    near(
      snapshot.pairs.find((p) => [research.ada, research.bora].sort().join() === [p.research_a, p.research_b].join()).score,
      await similarity(user.ada, user.bora),
    );
  });

  it('içe aktarılan puanlar ayrı sayılır', async () => {
    await rows(
      `update public.ratings set source = 'letterboxd'
        where user_id = $1 and title_id in (select id from public.titles where onboarding_rank <= 4)`,
      [user.cem],
    );
    await as(user.deniz, () => rows('select public.join_club($1)', [club]));
    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.event, 'rejoined');
    assert.deepEqual(
      [snapshot.members[research.cem].rated_count, snapshot.members[research.cem].imported_count],
      [10, 4],
    );
  });

  it('oturum başlayınca bir kez görüntü alınır; başlamamış, bitmiş ve iptal edilmiş oturumlar için alınmaz', async () => {
    const insert = (offset, status, room) =>
      one(
        `insert into public.club_sessions (club_id, starts_at, duration_minutes, livekit_room, created_by, status)
         values ($1, now() + $2::interval, 60, $4, $3, $5) returning id`,
        [club, offset, user.ada, room, status],
      );
    const started = (await insert('-5 minutes', 'scheduled', 'goruntu-basladi')).id;
    await insert('20 minutes', 'scheduled', 'goruntu-baslamadi');
    await insert('-3 hours', 'scheduled', 'goruntu-bitti');
    await insert('-5 minutes', 'cancelled', 'goruntu-iptal');

    const before = await snapshotCount(club);
    assert.equal((await one('select private.snapshot_started_sessions() as taken')).taken, 1);
    assert.equal((await one('select private.snapshot_started_sessions() as taken')).taken, 0);
    assert.equal(await snapshotCount(club), before + 1);

    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.reason, 'session_start');
    assert.equal(snapshot.session_id, started);
    assert.equal(snapshot.event, null);
    assert.equal(snapshot.member_count, 4);
    assert.equal(snapshot.pairs.length, 6);
  });

  it('hesap silinince görüntü kalan üyelerle alınır; silinen kişinin eski satırları kimliksiz kalır', async () => {
    const rowsBefore = (
      await one('select count(*)::int as n from public.compat_snapshot_members where research_id = $1', [research.cem])
    ).n;
    await as(user.cem, () => rows('select public.delete_my_account($1)', [PASSWORD]));

    const snapshot = await latestSnapshot(club);
    assert.equal(snapshot.event, 'account_deleted');
    assert.equal(snapshot.member_count, 3);
    assert.equal(snapshot.members[research.cem], undefined);
    assert.equal(snapshot.pairs.length, 3);
    assert.equal(
      (await one('select count(*)::int as n from public.compat_snapshot_members where research_id = $1', [research.cem])).n,
      rowsBefore,
    );
    assert.equal((await one('select count(*)::int as n from public.research_ids where research_id = $1', [research.cem])).n, 0);
  });

  it('her üyelik olayının bir görüntüsü vardır', async () => {
    const missing = await one(
      `select count(*)::int as n from public.membership_events e
        where e.club_id = $1 and not exists (select 1 from public.compat_snapshots s where s.membership_event_id = e.id)`,
      [club],
    );
    assert.equal(missing.n, 0);
  });

  it('son üye ayrılınca görüntü alınmaz', async () => {
    const solo = await as(user.deniz, async () => (await one(`select public.create_club('Tek Kişilik') as id`)).id);
    assert.equal(await snapshotCount(solo), 1);
    await as(user.deniz, () => rows('select public.leave_club($1)', [solo]));
    assert.equal(await snapshotCount(solo), 1);
  });

  it('istemci rolleri görüntüleri okuyamaz, yazamaz ve görüntü alma işlevlerini çağıramaz', async () => {
    for (const who of ['anon', user.ada]) {
      await as(who, async () => {
        for (const table of ['compat_snapshots', 'compat_snapshot_members', 'compat_snapshot_pairs']) {
          await assert.rejects(rows(`select * from public.${table}`), /permission denied/);
          await assert.rejects(rows(`delete from public.${table}`), /permission denied/);
        }
        await assert.rejects(rows('select private.snapshot_started_sessions()'), /permission denied/);
        await assert.rejects(rows('select * from private.taste_pair_stats($1, $1)', [user.ada]), /permission denied/);
      });
    }
  });
});

describe('günlükten önceki üyelikler', () => {
  it('geriye dönük olaylar için görüntü alınmaz', async () => {
    const old = await createTestDatabase({ stopBefore: '20261128100000' });
    try {
      const id = await old.createUser('eski.goruntu@kafadar.test');
      await old.rows(
        `update public.profiles
            set username = 'eski.goruntu', display_name = 'eski.goruntu',
                age_verified_at = now(), age_verification_method = 'edevlet_mock',
                onboarding_completed_at = now()
          where id = $1`,
        [id],
      );
      await old.as(id, () => old.rows(`select public.create_club('Eski Kulüp')`));
      await old.migrate();
      assert.equal((await old.one('select count(*)::int as n from public.membership_events where backfilled')).n, 1);
      assert.equal((await old.one('select count(*)::int as n from public.compat_snapshots')).n, 0);
    } finally {
      await old.close();
    }
  });
});
