// Doğrulama ölçümü: sesli odaya girişlerin kaydı, doğrulama hunisi ve haftalık hareket.
// Demo hesaplar (demo.*@kafadar.test) sayılmaz. Bloklar sırayla çalışır ve öncekilerin
// bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

/** Onboarding'i bitmiş, kulüp kurup katılabilen bir kullanıcı */
async function createMember(email, username) {
  const id = await db.createUser(email);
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

/** Oturumu 5 dakika önce başlamış hâle getirir (planlama kuralları atlanır) */
const liveSession = async (club, createdBy, room, status = 'scheduled') =>
  (
    await one(
      `insert into public.club_sessions (club_id, starts_at, duration_minutes, livekit_room, created_by, status)
       values ($1, now() - interval '5 minutes', 60, $3, $2, $4) returning id`,
      [club, createdBy, room, status],
    )
  ).id;

const joinRoom = (userId, session) => as(userId, () => one('select room_name from public.join_session($1)', [session]));
const funnel = async () =>
  Object.fromEntries((await rows('select step, users from private.validation_funnel()')).map((row) => [row.step, Number(row.users)]));

describe('doğrulama ölçümü', () => {
  const user = {};
  let club;
  let session;

  it('sesli odaya girişler kaydedilir; aynı oturuma yeniden giriş tek satırda sayılır', async () => {
    user.ada = await createMember('olcum.ada@kafadar.test', 'olcum.ada');
    for (const name of ['bora', 'cem', 'deniz']) user[name] = await createMember(`olcum.${name}@kafadar.test`, `olcum.${name}`);
    user.demo = await createMember('demo.olcum@kafadar.test', 'olcum.demo');
    club = await as(user.ada, async () => (await one(`select public.create_club('Ölçüm Kulübü') as id`)).id);
    for (const name of ['bora', 'cem', 'deniz', 'demo']) await as(user[name], () => rows('select public.join_club($1)', [club]));
    await rows(
      `insert into vault.decrypted_secrets (name, decrypted_secret)
       values ('livekit_url', 'wss://kafadar-test.livekit.cloud'), ('livekit_api_key', 'APItestkey'), ('livekit_api_secret', 'gizli')`,
    );
    session = await liveSession(club, user.ada, 'kafadar-olcum-1');

    await joinRoom(user.ada, session);
    await joinRoom(user.ada, session);
    await joinRoom(user.bora, session);
    await joinRoom(user.demo, session);

    const ada = await one('select join_count, last_joined_at >= first_joined_at as ordered from public.session_attendance where user_id = $1', [
      user.ada,
    ]);
    assert.deepEqual(ada, { join_count: 2, ordered: true });
    assert.equal((await one('select count(*)::int as n from public.session_attendance where session_id = $1', [session])).n, 3);
  });

  it('istemci girişleri okuyamaz, ölçüm fonksiyonlarını çağıramaz', async () => {
    await as(user.ada, async () => {
      await assert.rejects(rows('select * from public.session_attendance'), /permission denied/);
      await assert.rejects(rows('select * from private.validation_funnel()'), /permission denied/);
      await assert.rejects(rows('select * from private.weekly_activity()'), /permission denied/);
    });
  });

  it('huni, demo hesapları saymadan her adıma ulaşan kişiyi verir', async () => {
    // Eda yalnızca yaşını doğruladı, Fatih yalnızca kayıt oldu
    user.eda = await db.createUser('olcum.eda@kafadar.test');
    await rows(`update public.profiles set age_verified_at = now(), age_verification_method = 'edevlet_mock' where id = $1`, [user.eda]);
    user.fatih = await db.createUser('olcum.fatih@kafadar.test');

    assert.deepEqual(await funnel(), { 1: 6, 2: 5, 3: 4, 4: 4, 5: 4, 6: 4, 7: 2, 8: 0 });

    // Ada ikinci bir oturuma da girince "iki ayrı oturuma girdi" adımına geçer
    await joinRoom(user.ada, await liveSession(club, user.bora, 'kafadar-olcum-2'));
    assert.equal((await funnel())[8], 1);
  });

  it('haftalık hareket bu haftayı sayar; iptal edilen oturum planlanmış, tek kişilik oturum gerçekleşmiş sayılmaz', async () => {
    await liveSession(club, user.ada, 'kafadar-olcum-iptal', 'cancelled');
    await rows(
      `insert into public.chat_messages (club_id, sender_id, body)
       values ($1, $2, 'Selam'), ($1, $3, 'Merhaba'), ($1, $2, 'Film nasıldı?'), ($1, $4, 'Demo mesajı')`,
      [club, user.ada, user.bora, user.demo],
    );

    const weeks = await rows('select * from private.weekly_activity(2)');
    assert.equal(weeks.length, 2);
    const [previous, current] = weeks.map((week) =>
      Object.fromEntries(Object.entries(week).map(([key, value]) => [key, key === 'week_start' ? value : Number(value)])),
    );
    assert.equal(
      new Date(current.week_start).getTime() - new Date(previous.week_start).getTime(),
      7 * 24 * 60 * 60 * 1000,
    );
    assert.deepEqual(
      { ...current, week_start: undefined },
      {
        week_start: undefined,
        signups: 6,
        onboarded: 4,
        club_joins: 4,
        sessions_planned: 2,
        sessions_held: 1,
        attendees: 2,
        chat_messages: 3,
        active_users: 4,
      },
    );
    assert.equal(previous.signups + previous.active_users, 0);
  });

  it('panel verisi tek sorguda gelir: yalnızca gerçek üyeli kulüpler, son oturumlar; kişi bilgisi yok', async () => {
    // Yalnızca demo hesabın üye olduğu kulüp panelde görünmez
    await as(user.demo, () => rows(`select public.create_club('Demo Kulübü')`));
    const { data } = await one('select private.metrics_dashboard(4) as data');

    assert.deepEqual(Object.keys(data).sort(), [
      'clubs',
      'feedback',
      'feedback_counts',
      'funnel',
      'generated_at',
      'sessions',
      'totals',
      'weeks',
    ]);
    assert.equal(data.funnel.length, 8);
    assert.equal(data.weeks.length, 4);
    assert.deepEqual(data.totals, {
      users: 6,
      sessions_planned: 2,
      sessions_held: 1,
      attendees: 2,
      visits: 3,
      repeat_attendees: 1,
      messages: 3,
    });

    assert.deepEqual(
      data.clubs.map(({ name, status, members, real_members, sessions_planned, sessions_held, attendees, messages }) => ({
        name,
        status,
        members,
        real_members,
        sessions_planned,
        sessions_held,
        attendees,
        messages,
      })),
      [
        {
          name: 'Ölçüm Kulübü',
          status: 'active',
          members: 5,
          real_members: 4,
          sessions_planned: 2,
          sessions_held: 1,
          attendees: 2,
          messages: 3,
        },
      ],
    );
    assert.ok(data.clubs[0].last_activity);

    // İptal edilen dahil üç oturum, en yeni başlangıç önce; demo hesabın girişi sayılmaz
    assert.equal(data.sessions.length, 3);
    assert.deepEqual(data.sessions.map((session) => session.attendees).sort(), [0, 1, 2]);
    assert.ok(new Date(data.sessions[0].starts_at) >= new Date(data.sessions[2].starts_at));

    const text = JSON.stringify(data);
    assert.ok(!text.includes('@'));
    for (const id of Object.values(user)) assert.ok(!text.includes(id));
  });
});
