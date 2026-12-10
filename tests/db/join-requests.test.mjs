// Katılma istekleri ve moderatörler: onaylı kulübe istekle katılınır, kurucu ya da atadığı
// moderatör kabul eder. Bloklar sırayla çalışır ve öncekilerin bıraktığı veriyi kullanır.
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
  await as(id, () => rows(`select public.register_push_token($1, 'android')`, [`ExponentPushToken[${username.replace('.', '-')}]`]));
  return id;
}

const card = (userId, club) => as(userId, () => one('select * from public.get_club($1)', [club]));
const requests = (userId, club) => as(userId, () => rows('select * from public.get_join_requests($1)', [club]));
const request = (userId, club, note = null) => as(userId, () => rows('select public.request_to_join($1, $2)', [club, note]));
const respond = (userId, requestId, accept) =>
  as(userId, () => rows('select public.respond_join_request($1, $2)', [requestId, accept]));
const isMember = async (userId, club) =>
  (await one('select count(*)::int as n from public.club_members where club_id = $1 and user_id = $2 and left_at is null', [club, userId])).n === 1;

/** Son çalışmadan beri gönderilen bildirimlerin alıcıları ve metinleri */
let lastPush = 0;
async function pushes() {
  const sent = await rows('select id, body from net.sent where id > $1 order by id', [lastPush]);
  if (sent.length) lastPush = sent.at(-1).id;
  return sent.flatMap((row) => row.body).map((message) => [message.to, message.body]);
}

describe('katılma istekleri', () => {
  const user = {};
  let club;
  let openClub;

  it('kulüp varsayılan olarak herkese açık kurulur; onaylı kurulabilir', async () => {
    for (const name of ['ada', 'bora', 'cem', 'deniz', 'ece', 'filiz']) user[name] = await createMember(`istek.${name}`);
    openClub = await as(user.ada, async () => (await one(`select public.create_club('Açık Kulüp') as id`)).id);
    club = await as(user.ada, async () => (await one(`select public.create_club('Onaylı Kulüp', null, 'approval') as id`)).id);

    assert.equal((await card(user.bora, openClub)).join_policy, 'open');
    const view = await card(user.bora, club);
    assert.equal(view.join_policy, 'approval');
    assert.equal(view.my_role, null);
    assert.equal(view.my_request, null);
    assert.equal((await card(user.ada, club)).my_role, 'owner');

    // Açık kulübe istek doğrudan üyelik olur
    await request(user.bora, openClub);
    assert.ok(await isMember(user.bora, openClub));
  });

  it('onaylı kulübe doğrudan katılınamaz; istek gönderilir ve yöneten bildirim alır', async () => {
    await pushes();
    await assert.rejects(as(user.bora, () => rows('select public.join_club($1)', [club])), /JOIN_REQUIRES_APPROVAL/);

    await request(user.bora, club, '  Nolan filmlerini çok severim  ');
    // Aynı istek ikinci kez gönderilirse yeni satır açılmaz
    await request(user.bora, club, 'tekrar');
    assert.equal((await one('select count(*)::int as n from public.club_join_requests where club_id = $1', [club])).n, 1);

    assert.equal((await card(user.bora, club)).my_request, 'pending');
    assert.ok(!(await isMember(user.bora, club)));
    assert.deepEqual(await pushes(), [['ExponentPushToken[istek-ada]', 'istek.bora kulübe katılmak istiyor']]);

    const pending = await requests(user.ada, club);
    assert.deepEqual(
      pending.map((row) => [row.username, row.note]),
      [['istek.bora', 'Nolan filmlerini çok severim']],
    );
    assert.equal((await card(user.ada, club)).pending_requests, 1);
  });

  it('not 200 karakteri geçemez', async () => {
    await assert.rejects(request(user.cem, club, 'a'.repeat(201)), /INVALID_JOIN_NOTE/);
  });

  it('istekleri üye olmayan ve sıradan üye göremez, yanıtlayamaz', async () => {
    const [{ request_id: id }] = await requests(user.ada, club);
    assert.deepEqual(await requests(user.cem, club), []);
    await assert.rejects(respond(user.cem, id, true), /NOT_CLUB_MODERATOR/);
    assert.equal((await card(user.cem, club)).pending_requests, 0);
    await assert.rejects(as('anon', () => rows('select * from public.get_join_requests($1)', [club])), /permission denied/);
    await assert.rejects(as(user.ada, () => rows('select * from public.club_join_requests')), /permission denied/);
  });

  it('kabul edilen istek üyelik olur, olay günlüğüne yazılır ve isteyen bildirim alır', async () => {
    const [{ request_id: id }] = await requests(user.ada, club);
    await respond(user.ada, id, true);

    assert.ok(await isMember(user.bora, club));
    const view = await card(user.bora, club);
    assert.equal(view.my_role, 'member');
    assert.equal(view.my_request, null);
    assert.equal((await one(`select count(*)::int as n from public.membership_events where club_id = $1 and event = 'joined'`, [club])).n, 2);
    assert.deepEqual(await pushes(), [['ExponentPushToken[istek-bora]', 'Katılma isteğin kabul edildi, artık kulüptesin']]);
    await assert.rejects(respond(user.ada, id, true), /JOIN_REQUEST_NOT_FOUND/);
  });

  it('yöneten moderatör atar; moderatör istekleri yanıtlar ve bildirim alır', async () => {
    await assert.rejects(as(user.bora, () => rows('select public.set_club_moderator($1, $2, true)', [club, user.bora])), /NOT_CLUB_OWNER/);
    await assert.rejects(as(user.ada, () => rows('select public.set_club_moderator($1, $2, true)', [club, user.ada])), /INVALID_MODERATOR/);
    await assert.rejects(as(user.ada, () => rows('select public.set_club_moderator($1, $2, true)', [club, user.cem])), /INVALID_MODERATOR/);

    await as(user.ada, () => rows('select public.set_club_moderator($1, $2, true)', [club, user.bora]));
    const view = await card(user.bora, club);
    assert.equal(view.my_role, 'moderator');
    assert.deepEqual(view.members.map((member) => member.role), ['owner', 'moderator']);

    await pushes();
    await request(user.cem, club);
    assert.deepEqual((await pushes()).map(([to]) => to).sort(), ['ExponentPushToken[istek-ada]', 'ExponentPushToken[istek-bora]']);

    const [{ request_id: id }] = await requests(user.bora, club);
    await respond(user.bora, id, false);
    assert.ok(!(await isMember(user.cem, club)));
    // Ret bildirilmez; isteyen kulüp sayfasında görür
    assert.deepEqual(await pushes(), []);
    assert.equal((await card(user.cem, club)).my_request, 'declined');
  });

  it('reddedilen kişi bir hafta yeniden istek gönderemez; sonra gönderebilir', async () => {
    await assert.rejects(request(user.cem, club), /JOIN_REQUEST_DECLINED/);
    await rows(`update public.club_join_requests set decided_at = now() - interval '8 days' where club_id = $1 and user_id = $2`, [club, user.cem]);
    assert.equal((await card(user.cem, club)).my_request, null);
    await request(user.cem, club);
    assert.equal((await card(user.cem, club)).my_request, 'pending');
  });

  it('istek geri çekilebilir', async () => {
    await as(user.cem, () => rows('select public.cancel_join_request($1)', [club]));
    assert.equal((await card(user.cem, club)).my_request, null);
    assert.deepEqual(await requests(user.ada, club), []);
  });

  it('kulüpte engellenen biri varsa istek gönderilemez, gönderilmişse kabul edilemez', async () => {
    await as(user.bora, () => rows('insert into public.user_blocks (blocked_id) values ($1)', [user.deniz]));
    await assert.rejects(request(user.deniz, club), /CLUB_HAS_BLOCKED_MEMBER/);

    await request(user.ece, club);
    const [{ request_id: id }] = await requests(user.ada, club);
    await as(user.ece, () => rows('insert into public.user_blocks (blocked_id) values ($1)', [user.ada]));
    // Engelleyen kişinin isteği yöneten tarafından görülmez
    assert.deepEqual(await requests(user.ada, club), []);
    await assert.rejects(respond(user.bora, id, true), /JOIN_REQUEST_CANNOT_BE_ACCEPTED/);
    await as(user.ece, () => rows('delete from public.user_blocks where blocked_id = $1', [user.ada]));
    await as(user.ece, () => rows('select public.cancel_join_request($1)', [club]));
  });

  it('yöneten katılım biçimini değiştirir; açılınca bekleyen kişi doğrudan katılır', async () => {
    await request(user.filiz, club);
    await assert.rejects(as(user.bora, () => rows(`select public.set_club_join_policy($1, 'open')`, [club])), /NOT_CLUB_OWNER/);
    await as(user.ada, () => rows(`select public.set_club_join_policy($1, 'open')`, [club]));
    await as(user.filiz, () => rows('select public.join_club($1)', [club]));
    assert.ok(await isMember(user.filiz, club));
    assert.equal(
      (await one(`select status from public.club_join_requests where club_id = $1 and user_id = $2`, [club, user.filiz])).status,
      'accepted',
    );
    await as(user.ada, () => rows(`select public.set_club_join_policy($1, 'approval')`, [club]));
  });

  it('kurucu ayrılınca yönetim en eski üyeye geçer; ayrılan moderatörün rolü düşer', async () => {
    await as(user.bora, () => rows('select public.leave_club($1)', [club]));
    await as(user.ada, () => rows('select public.leave_club($1)', [club]));
    // Kalanlar: Filiz. En eski üye olarak yönetir
    assert.equal((await card(user.filiz, club)).my_role, 'owner');

    await request(user.bora, club);
    const [{ request_id: id }] = await requests(user.filiz, club);
    await respond(user.filiz, id, true);
    assert.equal((await card(user.bora, club)).my_role, 'member');
  });

  it('dolu kulübe istek gönderilemez ve dolu kulüpte istek kabul edilemez', async () => {
    const full = await as(user.cem, async () => (await one(`select public.create_club('Dolu Kulüp', null, 'approval') as id`)).id);
    const extra = [];
    for (const name of ['g1', 'g2', 'g3', 'g4', 'g5', 'g6']) extra.push(await createMember(`istek.${name}`));
    await request(extra[5], full);
    for (const id of extra.slice(0, 5)) {
      await request(id, full);
    }
    const pending = await requests(user.cem, full);
    // İlk beşi kabul edilir; kulüp 6/6 olur
    for (const row of pending.filter((row) => row.user_id !== extra[5])) await respond(user.cem, row.request_id, true);
    const last = pending.find((row) => row.user_id === extra[5]);
    await assert.rejects(respond(user.cem, last.request_id, true), /CLUB_FULL/);
    await assert.rejects(request(user.deniz, full), /CLUB_FULL/);
  });
});
