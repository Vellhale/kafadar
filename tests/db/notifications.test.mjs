// Oturum bildirimleri: push kodunun kaydı ve silinmesi, kimin hangi bildirimi aldığı,
// aynı bildirimin iki kez gitmemesi ve 100'lük gruplar. pg_net yalnızca Supabase'te
// olduğu için burada net.http_post'un sahtesi istekleri bir tabloya yazar. Bloklar
// sırayla çalışır ve öncekilerin bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

// pg_net'teki net.http_post ile aynı imza
await db.exec(`
  create schema net;
  create table net.sent (id serial primary key, url text, body jsonb, headers jsonb);
  create function net.http_post(
    url text,
    body jsonb default '{}',
    params jsonb default '{}',
    headers jsonb default '{"Content-Type": "application/json"}',
    timeout_milliseconds integer default 2000
  ) returns bigint
  language sql
  as $$ insert into net.sent (url, body, headers) values (url, body, headers) returning id $$;
`);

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

const token = (name) => `ExponentPushToken[${name}]`;
const register = (userId, name) =>
  as(userId, () => rows(`select public.register_push_token($1, 'android')`, [token(name)]));
const tokenCount = async () => (await one('select count(*)::int as n from public.push_tokens')).n;
const recipients = (messages) => messages.map((message) => message.to).sort();

/** Gönderim işini bir kez çalıştırır (pg_cron'un her dakika yaptığı gibi); o çalışmadaki istekleri döner */
async function runSender() {
  const { last } = await one('select coalesce(max(id), 0)::int as last from net.sent');
  const { count } = await one('select public.send_session_notifications() as count');
  const requests = await rows('select url, body from net.sent where id > $1 order by id', [last]);
  const messages = requests.flatMap((request) => request.body);
  assert.equal(messages.length, count);
  return { requests, messages };
}

describe('oturum bildirimleri', () => {
  const user = {};
  let club;
  let session;
  let otherClub;

  it('push kodu kaydedilir; bozuk kod ve platform reddedilir; istemci tabloya ve gönderime erişemez', async () => {
    user.ada = await createMember('bildirim.ada');
    await register(user.ada, 'ada-telefon');
    assert.deepEqual(await rows('select token, user_id, platform from public.push_tokens'), [
      { token: token('ada-telefon'), user_id: user.ada, platform: 'android' },
    ]);

    await as(user.ada, async () => {
      await assert.rejects(rows(`select public.register_push_token('abc', 'android')`), /INVALID_PUSH_TOKEN/);
      await assert.rejects(rows(`select public.register_push_token($1, 'web')`, [token('ada')]), /INVALID_PUSH_TOKEN/);
      await assert.rejects(rows('select * from public.push_tokens'), /permission denied/);
      await assert.rejects(rows('select public.send_session_notifications()'), /permission denied/);
    });
    await as('anon', () =>
      assert.rejects(rows(`select public.register_push_token($1, 'android')`, [token('anon')]), /permission denied/),
    );
  });

  it('cihazda başka hesaba geçilince kod taşınır; herkes yalnızca kendi kodunu silebilir', async () => {
    user.bora = await createMember('bildirim.bora');
    await register(user.bora, 'ada-telefon');
    assert.equal(
      (await one('select user_id from public.push_tokens where token = $1', [token('ada-telefon')])).user_id,
      user.bora,
    );

    await as(user.ada, () => rows('select public.unregister_push_token($1)', [token('ada-telefon')]));
    assert.equal(await tokenCount(), 1);
    await as(user.bora, () => rows('select public.unregister_push_token($1)', [token('ada-telefon')]));
    assert.equal(await tokenCount(), 0);
  });

  it('oturum planlanınca planlayan dışındaki üyelere bildirim gider; ikinci çalışmada tekrar gitmez', async () => {
    for (const name of ['cem', 'deniz', 'ece']) user[name] = await createMember(`bildirim.${name}`);
    club = await as(user.ada, async () => (await one(`select public.create_club('Bildirim Kulübü') as id`)).id);
    for (const name of ['bora', 'cem', 'deniz']) await as(user[name], () => rows('select public.join_club($1)', [club]));
    // Ada planlayacak; Bora'nın iki cihazı var; Cem'in kodu yok; Ece kulüpte değil
    await register(user.ada, 'ada');
    await register(user.bora, 'bora-1');
    await register(user.bora, 'bora-2');
    await register(user.deniz, 'deniz');
    await register(user.ece, 'ece');
    const film = (await one(`select id from public.titles where title = 'Kış Uykusu'`)).id;
    session = await as(user.ada, async () =>
      (await one(`select public.schedule_session($1, now() + interval '1 day', 60, null, $2) as id`, [club, film])).id,
    );

    const { requests, messages } = await runSender();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://exp.host/--/api/v2/push/send');
    assert.deepEqual(recipients(messages), [token('bora-1'), token('bora-2'), token('deniz')]);
    const [message] = messages;
    assert.equal(message.title, 'Bildirim Kulübü');
    assert.match(message.body, /^Yeni oturum: .+ · Kış Uykusu$/);
    assert.deepEqual(message.data, { url: `/club/${club}` });
    assert.equal(message.channelId, 'oturumlar');
    assert.equal(message.ttl, undefined);

    assert.deepEqual((await runSender()).messages, []);
  });

  it('başlangıç Türkiye saatiyle, uygulamadaki biçimde yazılır', async () => {
    const { text } = await one(`select private.format_session_start('2026-11-06 18:00+00') as text`);
    assert.equal(text, 'Cuma, 6 Kasım 21:00');
  });

  it('oda açılınca kulüpten ayrılan dışında herkese hatırlatma gider; ikinci çalışmada tekrar gitmez', async () => {
    await as(user.deniz, () => rows('select public.leave_club($1)', [club]));
    await rows(`update public.club_sessions set starts_at = now() + interval '9 minutes 30 seconds' where id = $1`, [
      session,
    ]);

    const { messages } = await runSender();
    assert.deepEqual(recipients(messages), [token('ada'), token('bora-1'), token('bora-2')]);
    assert.equal(messages[0].body, 'Oturum 10 dakika sonra başlıyor, sesli oda açıldı · Kış Uykusu');
    assert.equal(messages[0].ttl, 900);

    assert.deepEqual((await runSender()).messages, []);
  });

  it('iptal edilen ve bitmiş oturumlar için bildirim gitmez', async () => {
    otherClub = await as(user.bora, async () => (await one(`select public.create_club('Gece Kulübü') as id`)).id);
    for (const name of ['ada', 'cem', 'ece']) await as(user[name], () => rows('select public.join_club($1)', [otherClub]));
    const cancelled = await as(user.bora, async () =>
      (await one(`select public.schedule_session($1, now() + interval '1 day', 60) as id`, [otherClub])).id,
    );
    await as(user.bora, () => rows('select public.cancel_session($1)', [cancelled]));
    await rows(
      `insert into public.club_sessions (club_id, starts_at, duration_minutes, livekit_room, created_by)
       values ($1, now() - interval '2 hours', 60, 'kafadar-bitmis-oturum', $2)`,
      [otherClub, user.bora],
    );

    assert.deepEqual((await runSender()).messages, []);
  });

  it("100'den fazla bildirim 100'lük gruplarla gönderilir", async () => {
    await rows(
      `insert into public.push_tokens (token, user_id, platform)
       select 'ExponentPushToken[cem-' || i || ']', $1, 'android' from generate_series(1, 150) i`,
      [user.cem],
    );
    await as(user.bora, () => rows(`select public.schedule_session($1, now() + interval '2 days', 60)`, [otherClub]));

    // Ada ve Ece birer, Cem 150 cihaz; planlayan Bora almaz
    const { requests } = await runSender();
    assert.deepEqual(
      requests.map((request) => request.body.length),
      [100, 52],
    );
  });

  it('hesap silinince push kodları da silinir', async () => {
    await rows('delete from auth.users where id = $1', [user.ece]);
    assert.equal((await one('select count(*)::int as n from public.push_tokens where token = $1', [token('ece')])).n, 0);
  });
});
