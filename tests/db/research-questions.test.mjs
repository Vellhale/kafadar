// Uygulama içi iki araştırma sorusu: önceden tanışıklık (kulübe katılınca) ve algılanan zevk
// benzerliği (ilk oturumdan sonra). Yanıtlar araştırma kimliğiyle saklanır ve hesap silinince kalır.
// Bloklar sırayla çalışır ve öncekilerin bıraktığı veriyi kullanır.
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

const question = (userId, club) =>
  as(userId, async () => (await one('select public.get_club_questions($1) as q', [club])).q);
const researchId = async (userId) => (await one('select research_id from public.research_ids where user_id = $1', [userId])).research_id;

describe('uygulama içi araştırma soruları', () => {
  const user = {};
  let club;
  let session;

  it('kurucuya tanışıklık sorulmaz; katılana kendisinden önce katılanlar listelenir', async () => {
    for (const name of ['ada', 'bora', 'cem', 'deniz']) user[name] = await createMember(`soru.${name}`);
    club = await as(user.ada, async () => (await one(`select public.create_club('Soru Kulübü') as id`)).id);
    assert.deepEqual(await question(user.ada, club), { question: null });

    await as(user.bora, () => rows('select public.join_club($1)', [club]));
    await as(user.cem, () => rows('select public.join_club($1)', [club]));

    const bora = await question(user.bora, club);
    assert.equal(bora.question, 'acquaintance');
    assert.deepEqual(bora.members.map((member) => member.username), ['soru.ada']);
    const cem = await question(user.cem, club);
    assert.deepEqual(cem.members.map((member) => member.username), ['soru.ada', 'soru.bora']);
    // Sonradan biri katıldı diye kurucuya soru çıkmaz
    assert.deepEqual(await question(user.ada, club), { question: null });
  });

  it('üye olmayan soru görmez ve yanıt veremez', async () => {
    assert.deepEqual(await question(user.deniz, club), { question: null });
    await assert.rejects(as(user.deniz, () => rows('select public.answer_acquaintance($1, $2)', [club, []])), /NOT_CLUB_MEMBER/);
    await assert.rejects(as(user.deniz, () => rows('select public.answer_similarity($1, 4)', [club])), /NOT_CLUB_MEMBER/);
    await assert.rejects(as('anon', () => rows('select public.get_club_questions($1)', [club])), /permission denied/);
  });

  it('tanışıklık yanıtı araştırma kimlikleriyle kaydedilir; listede olmayan kişi kabul edilmez', async () => {
    // Bora kendisinden sonra katılan Cem'i işaretleyemez
    await assert.rejects(
      as(user.bora, () => rows('select public.answer_acquaintance($1, $2)', [club, [user.cem]])),
      /INVALID_ANSWER/,
    );
    await as(user.bora, () => rows('select public.answer_acquaintance($1, $2)', [club, []]));
    await as(user.cem, () => rows('select public.answer_acquaintance($1, $2)', [club, [user.bora]]));

    const answers = await rows('select research_id, members_asked from public.acquaintance_answers where club_id = $1', [club]);
    assert.deepEqual(
      answers.map((row) => [row.research_id, row.members_asked]).sort(),
      [
        [await researchId(user.bora), 1],
        [await researchId(user.cem), 2],
      ].sort(),
    );
    assert.deepEqual(await rows('select research_id, known_research_id from public.acquaintance_known where club_id = $1', [club]), [
      { research_id: await researchId(user.cem), known_research_id: await researchId(user.bora) },
    ]);

    await assert.rejects(as(user.cem, () => rows('select public.answer_acquaintance($1, $2)', [club, []])), /ALREADY_ANSWERED/);
    await assert.rejects(as(user.ada, () => rows('select public.answer_acquaintance($1, $2)', [club, []])), /QUESTION_NOT_DUE/);
    assert.deepEqual(await question(user.cem, club), { question: null });
  });

  it('benzerlik sorusu ilk oturuma girilip oturum bitince sorulur', async () => {
    await assert.rejects(as(user.bora, () => rows('select public.answer_similarity($1, 5)', [club])), /QUESTION_NOT_DUE/);

    session = (
      await one(
        `insert into public.club_sessions (club_id, starts_at, duration_minutes, livekit_room, created_by)
         values ($1, now() - interval '5 minutes', 60, 'kafadar-soru-1', $2) returning id`,
        [club, user.ada],
      )
    ).id;
    await rows('insert into public.session_attendance (session_id, user_id) values ($1, $2), ($1, $3)', [session, user.ada, user.bora]);

    // Oturum sürerken sorulmaz
    assert.deepEqual(await question(user.bora, club), { question: null });

    await rows(`update public.club_sessions set starts_at = now() - interval '2 hours' where id = $1`, [session]);
    assert.deepEqual(await question(user.bora, club), { question: 'similarity' });
    assert.deepEqual(await question(user.ada, club), { question: 'similarity' });
    // Oturuma girmeyene sorulmaz
    assert.deepEqual(await question(user.cem, club), { question: null });
  });

  it('benzerlik yanıtı 1–7 arasıdır ve kulüp başına bir kez verilir', async () => {
    for (const score of [0, 8, null]) {
      await assert.rejects(as(user.bora, () => rows('select public.answer_similarity($1, $2)', [club, score])), /INVALID_ANSWER/);
    }
    await as(user.bora, () => rows('select public.answer_similarity($1, 6)', [club]));
    assert.deepEqual(await rows('select research_id, score, first_session_id from public.perceived_similarity where club_id = $1', [club]), [
      { research_id: await researchId(user.bora), score: 6, first_session_id: session },
    ]);
    await assert.rejects(as(user.bora, () => rows('select public.answer_similarity($1, 2)', [club])), /ALREADY_ANSWERED/);
    assert.deepEqual(await question(user.bora, club), { question: null });
  });

  it('yanıtsız kalan benzerlik sorusu için bir gün sonra tek hatırlatma gider', async () => {
    await as(user.ada, () => rows(`select public.register_push_token('ExponentPushToken[soru-ada]', 'android')`));
    await as(user.bora, () => rows(`select public.register_push_token('ExponentPushToken[soru-bora]', 'android')`));

    // Oturum iki saat önce bitti: henüz erken
    assert.equal((await one('select public.send_question_reminders() as n')).n, 0);

    await rows(`update public.club_sessions set starts_at = now() - interval '2 days' where id = $1`, [session]);
    assert.equal((await one('select public.send_question_reminders() as n')).n, 1);
    const [request] = await rows('select url, body from net.sent order by id desc limit 1');
    assert.equal(request.url, 'https://exp.host/--/api/v2/push/send');
    // Yanıtlamış olan Bora'ya gitmez
    assert.deepEqual(request.body.map((message) => [message.to, message.data.url]), [['ExponentPushToken[soru-ada]', `/club/${club}`]]);

    assert.equal((await one('select public.send_question_reminders() as n')).n, 0);
  });

  it('istemci rolleri tabloları okuyamaz ve hatırlatmayı tetikleyemez', async () => {
    for (const table of ['acquaintance_answers', 'acquaintance_known', 'perceived_similarity', 'question_reminders']) {
      await assert.rejects(as(user.ada, () => rows(`select * from public.${table}`)), /permission denied/, table);
      await assert.rejects(as('anon', () => rows(`select * from public.${table}`)), /permission denied/, table);
    }
    await assert.rejects(as(user.ada, () => rows('select public.send_question_reminders()')), /permission denied/);
  });

  it('hesap silinince yanıtlar kalır, hesapla bağı kopar', async () => {
    const boraResearch = await researchId(user.bora);
    await rows('delete from auth.users where id = $1', [user.bora]);

    assert.equal((await one('select count(*)::int as n from public.research_ids where research_id = $1', [boraResearch])).n, 0);
    assert.equal((await one('select score from public.perceived_similarity where research_id = $1', [boraResearch])).score, 6);
    assert.equal((await one('select count(*)::int as n from public.acquaintance_answers where research_id = $1', [boraResearch])).n, 1);
    // Cem'in "Bora'yı tanıyorum" yanıtı da kalır
    assert.equal((await one('select count(*)::int as n from public.acquaintance_known where known_research_id = $1', [boraResearch])).n, 1);
  });
});
