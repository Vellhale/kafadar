// Sesli odada kalma süresi: LiveKit webhook'ları (katılımcı girdi / çıktı, oda kapandı) imzası
// doğrulanarak room_stays'e yazılır. Kendi veritabanıyla çalışır; bloklar sırayla çalışır ve
// öncekilerin bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

const API_KEY = 'APItestkey';
const API_SECRET = 'gizli-anahtar';
const T0 = 1_800_000_000; // olay saatleri (saniye)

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

/** LiveKit'in yaptığı gibi imzalar: HS256, iss = API anahtarı, sha256 = gövde özetinin base64'ü */
async function sign(body, { secret = API_SECRET, issuer = API_KEY, expiresIn = 300, hashOf = body } = {}) {
  const { token } = await one(
    `select private.sign_jwt_hs256(
              jsonb_build_object(
                'iss', $2::text,
                'nbf', extract(epoch from now())::bigint,
                'exp', extract(epoch from now())::bigint + $3::int,
                'sha256', encode(extensions.digest(convert_to($4, 'UTF8'), 'sha256'), 'base64')
              ),
              $1
            ) as token`,
    [secret, issuer, expiresIn, hashOf],
  );
  return token;
}

/** Edge Function'ın yaptığı çağrı: ham gövde + Authorization başlığı */
const deliver = async (body, authorization) =>
  (await one('select public.record_room_event($1, $2) as result', [body, authorization])).result;

/** protobuf JSON'ı: int64 alanlar metin, varsayılan enum değerleri yazılmaz */
const event = (name, { room, identity, sid, at, joinedAt, kind } = {}) =>
  JSON.stringify({
    event: name,
    id: `EV_${name}_${sid ?? room}_${at}`,
    createdAt: String(at),
    room: { sid: 'RM_test', name: room },
    ...(sid && {
      participant: {
        sid,
        identity,
        name: 'Görünen Ad',
        ...(joinedAt !== undefined && { joinedAt: String(joinedAt), joinedAtMs: String(joinedAt * 1000 + 250) }),
        ...(kind && { kind }),
      },
    }),
  });

const send = async (name, fields) => {
  const body = event(name, fields);
  return deliver(body, await sign(body));
};

const stays = async (session) =>
  rows(
    `select r.user_id, s.participant_sid as sid,
            extract(epoch from s.joined_at)::float8 as joined,
            extract(epoch from s.left_at)::float8 as left
       from public.room_stays s
       left join public.research_ids r on r.research_id = s.research_id
      where s.session_id = $1 order by s.joined_at, s.id`,
    [session],
  );

describe('sesli odada kalma süresi', () => {
  const user = {};
  let session;
  const ROOM = 'kafadar-kalma-1';

  it('imzalı katılma olayı bir kalış satırı açar; kişi yerine araştırma kimliği yazılır', async () => {
    for (const name of ['ada', 'bora']) user[name] = await createMember(`kalma.${name}`);
    const club = await as(user.ada, async () => (await one(`select public.create_club('Kalma Kulübü') as id`)).id);
    await as(user.bora, () => rows('select public.join_club($1)', [club]));
    await rows(
      `insert into vault.decrypted_secrets (name, decrypted_secret)
       values ('livekit_url', 'wss://kafadar-test.livekit.cloud'), ('livekit_api_key', $1), ('livekit_api_secret', $2)`,
      [API_KEY, API_SECRET],
    );
    session = (
      await one(
        `insert into public.club_sessions (club_id, starts_at, duration_minutes, livekit_room, created_by)
         values ($1, now() - interval '5 minutes', 60, $3, $2) returning id`,
        [club, user.ada, ROOM],
      )
    ).id;

    assert.equal(await send('participant_joined', { room: ROOM, identity: user.ada, sid: 'PA_ada1', at: T0 + 2, joinedAt: T0 }), 'joined');
    assert.deepEqual(await stays(session), [{ user_id: user.ada, sid: 'PA_ada1', joined: T0 + 0.25, left: null }]);
    const columns = await rows(
      `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'room_stays'`,
    );
    assert.ok(!columns.some((c) => c.column_name === 'user_id'));
  });

  it('aynı olay yeniden gelirse ikinci satır yazılmaz', async () => {
    assert.equal(await send('participant_joined', { room: ROOM, identity: user.ada, sid: 'PA_ada1', at: T0 + 2, joinedAt: T0 }), 'joined');
    assert.equal((await stays(session)).length, 1);
  });

  it('ayrılma olayı kalışı kapatır; yeniden gelirse süre değişmez', async () => {
    assert.equal(await send('participant_left', { room: ROOM, identity: user.ada, sid: 'PA_ada1', at: T0 + 600, joinedAt: T0 }), 'left');
    assert.equal(await send('participant_left', { room: ROOM, identity: user.ada, sid: 'PA_ada1', at: T0 + 900, joinedAt: T0 }), 'left');
    assert.deepEqual(await stays(session), [{ user_id: user.ada, sid: 'PA_ada1', joined: T0 + 0.25, left: T0 + 600 }]);
  });

  it('çıkıp yeniden giren kişi için ayrı satır açılır', async () => {
    await send('participant_joined', { room: ROOM, identity: user.ada, sid: 'PA_ada2', at: T0 + 700, joinedAt: T0 + 700 });
    assert.deepEqual(
      (await stays(session)).map((s) => s.sid),
      ['PA_ada1', 'PA_ada2'],
    );
  });

  it('katılma olayı gelmeden ayrılma gelirse süre olayın taşıdığı katılma anından hesaplanır; geç gelen katılma satırı bozmaz', async () => {
    assert.equal(await send('participant_left', { room: ROOM, identity: user.bora, sid: 'PA_bora1', at: T0 + 500, joinedAt: T0 + 100 }), 'left');
    assert.equal(await send('participant_joined', { room: ROOM, identity: user.bora, sid: 'PA_bora1', at: T0 + 101, joinedAt: T0 + 100 }), 'joined');
    const bora = (await stays(session)).filter((s) => s.user_id === user.bora);
    assert.deepEqual(bora, [{ user_id: user.bora, sid: 'PA_bora1', joined: T0 + 100.25, left: T0 + 500 }]);
  });

  it('oda kapanınca açık kalışlar kapanır, kapalı olanlar değişmez', async () => {
    assert.equal(await send('room_finished', { room: ROOM, at: T0 + 3600 }), 'room_finished');
    assert.deepEqual(
      (await stays(session)).map((s) => [s.sid, s.left]),
      [
        ['PA_ada1', T0 + 600],
        ['PA_bora1', T0 + 500],
        ['PA_ada2', T0 + 3600],
      ],
    );
  });

  it('başka olaylar, bilinmeyen odalar, uygulama dışı katılımcılar ve silinmiş hesaplar yok sayılır', async () => {
    const before = (await stays(session)).length;
    assert.equal(await send('track_published', { room: ROOM, identity: user.ada, sid: 'PA_x1', at: T0 + 10 }), 'ignored');
    assert.equal(await send('participant_joined', { room: 'baska-oda', identity: user.ada, sid: 'PA_x2', at: T0 + 10, joinedAt: T0 }), 'ignored');
    assert.equal(await send('participant_joined', { room: ROOM, identity: 'kayit-botu', sid: 'PA_x3', at: T0 + 10, joinedAt: T0 }), 'ignored');
    assert.equal(
      await send('participant_joined', { room: ROOM, identity: user.ada, sid: 'PA_x4', at: T0 + 10, joinedAt: T0, kind: 'EGRESS' }),
      'ignored',
    );
    assert.equal(
      await send('participant_joined', { room: ROOM, identity: '00000000-0000-4000-8000-000000000000', sid: 'PA_x5', at: T0 + 10, joinedAt: T0 }),
      'ignored',
    );
    assert.equal((await stays(session)).length, before);
  });

  it('imzası, anahtarı, özeti ya da süresi tutmayan istek reddedilir', async () => {
    const body = event('participant_joined', { room: ROOM, identity: user.bora, sid: 'PA_sahte', at: T0 + 20, joinedAt: T0 + 20 });
    const good = await sign(body);
    const cases = {
      'başlık yok': null,
      'kod değil': 'merhaba',
      'yanlış anahtarla imzalı': await sign(body, { secret: 'baska-anahtar' }),
      'başka API anahtarı': await sign(body, { issuer: 'APIbaska' }),
      'süresi dolmuş': await sign(body, { expiresIn: -60 }),
      'başka gövdenin özeti': await sign(body, { hashOf: `${body} ` }),
      'imzası değiştirilmiş': `${good.slice(0, -2)}${good.endsWith('AA') ? 'BB' : 'AA'}`,
    };
    for (const [label, authorization] of Object.entries(cases)) {
      await assert.rejects(deliver(body, authorization), /INVALID_WEBHOOK/, label);
    }
    // İmzalandıktan sonra değiştirilen gövde
    await assert.rejects(deliver(body.replace('PA_sahte', 'PA_baska'), good), /INVALID_WEBHOOK/);
    assert.ok(!(await stays(session)).some((s) => s.sid.startsWith('PA_sahte') || s.sid === 'PA_baska'));

    // Aynı gövde doğru imzayla kabul edilir; "Bearer " öneki de olabilir
    assert.equal(await deliver(body, `Bearer ${good}`), 'joined');
  });

  it('hesap silinince kalışlar kalır, kimlik eşlemesi gider', async () => {
    await rows('delete from auth.users where id = $1', [user.bora]);
    const bora = (await stays(session)).filter((s) => s.sid.startsWith('PA_bora') || s.sid === 'PA_sahte');
    assert.equal(bora.length, 2);
    assert.ok(bora.every((s) => s.user_id === null));
    // Hesabı silinen kişinin açık kalışı sonradan gelen ayrılma olayıyla yine kapanır
    assert.equal(await send('participant_left', { room: ROOM, identity: user.bora, sid: 'PA_sahte', at: T0 + 80, joinedAt: T0 + 20 }), 'left');
    assert.equal((await stays(session)).find((s) => s.sid === 'PA_sahte').left, T0 + 80);
  });

  it('istemci rolleri tabloya erişemez ve olay kaydedemez', async () => {
    const body = event('participant_joined', { room: ROOM, identity: user.ada, sid: 'PA_istemci', at: T0 + 30, joinedAt: T0 + 30 });
    const authorization = await sign(body);
    for (const who of ['anon', user.ada]) {
      await as(who, async () => {
        await assert.rejects(rows('select * from public.room_stays'), /permission denied/);
        await assert.rejects(rows('delete from public.room_stays'), /permission denied/);
        await assert.rejects(rows('select public.record_room_event($1, $2)', [body, authorization]), /permission denied/);
      });
    }
  });

  it('ses ayarlanmamışsa olay kaydedilmez', async () => {
    const body = event('room_finished', { room: ROOM, at: T0 + 4000 });
    const authorization = await sign(body);
    await rows(`delete from vault.decrypted_secrets where name = 'livekit_api_secret'`);
    await assert.rejects(deliver(body, authorization), /VOICE_NOT_CONFIGURED/);
  });
});
