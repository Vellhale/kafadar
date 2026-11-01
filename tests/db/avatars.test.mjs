// Profil fotoğrafı: Storage'da kişi başı klasör kuralları, set_avatar denetimleri, profile doğrudan
// yazma yasağı ve fotoğraf yolunun kulüp üyeleri ile benzer kişilere gitmesi. Storage'ın dosya
// sunucusu yoktur; harness yalnızca storage.objects kayıtlarını taklit eder. Bloklar sırayla çalışır.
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

/** Storage'a yüklemenin veritabanındaki izi: istemci rolüyle, RLS altında */
const upload = (userId, name, bucket = 'avatars') =>
  as(userId, () => rows('insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name]));
const setAvatar = (userId, path) => as(userId, async () => (await one('select public.set_avatar($1) as previous', [path])).previous);
const avatarOf = async (userId) => (await one('select avatar_path from public.profiles where id = $1', [userId])).avatar_path;

describe('profil fotoğrafı', () => {
  const user = {};

  it('avatars kovası herkese açık, yalnızca JPEG ve en fazla 1 MB', async () => {
    assert.deepEqual(await one(`select public, file_size_limit::int as size, allowed_mime_types from storage.buckets where id = 'avatars'`), {
      public: true,
      size: 1048576,
      allowed_mime_types: ['image/jpeg'],
    });
  });

  it('herkes yalnızca kendi klasörüne yükler, kendi dosyasını görür ve siler', async () => {
    user.ada = await createMember('foto.ada');
    user.bora = await createMember('foto.bora');

    await upload(user.ada, `${user.ada}/ilk.jpg`);
    await assert.rejects(upload(user.ada, `${user.bora}/sahte.jpg`), /row-level security/);
    await assert.rejects(upload(user.ada, `${user.ada}.jpg`), /row-level security/);
    await assert.rejects(upload(user.ada, `${user.ada}/baska.jpg`, 'baska-kova'), /row-level security|foreign key/);

    await upload(user.bora, `${user.bora}/bora.jpg`);
    await as(user.ada, async () => {
      assert.deepEqual((await rows('select name from storage.objects')).map((row) => row.name), [`${user.ada}/ilk.jpg`]);
      await rows('delete from storage.objects where name = $1', [`${user.bora}/bora.jpg`]);
    });
    assert.equal((await one('select count(*)::int as n from storage.objects where name = $1', [`${user.bora}/bora.jpg`])).n, 1);
  });

  it('set_avatar yalnızca kişinin kendi klasöründe gerçekten yüklenmiş JPEG yolunu kabul eder; önceki yolu döner', async () => {
    assert.equal(await setAvatar(user.ada, `${user.ada}/ilk.jpg`), null);
    assert.equal(await avatarOf(user.ada), `${user.ada}/ilk.jpg`);

    await assert.rejects(setAvatar(user.ada, `${user.bora}/bora.jpg`), /INVALID_AVATAR/);
    await assert.rejects(setAvatar(user.ada, `${user.ada}/yuklenmedi.jpg`), /INVALID_AVATAR/);
    await assert.rejects(setAvatar(user.ada, `${user.ada}/ilk.png`), /INVALID_AVATAR/);
    await assert.rejects(setAvatar(user.ada, `${user.ada}/../ilk.jpg`), /INVALID_AVATAR/);

    await upload(user.ada, `${user.ada}/ikinci.jpg`);
    assert.equal(await setAvatar(user.ada, `${user.ada}/ikinci.jpg`), `${user.ada}/ilk.jpg`);
    assert.equal(await setAvatar(user.ada, null), `${user.ada}/ikinci.jpg`);
    assert.equal(await avatarOf(user.ada), null);
    await setAvatar(user.ada, `${user.ada}/ikinci.jpg`);
  });

  it('istemci fotoğraf yolunu profile doğrudan yazamaz; oturumsuz kullanıcı set_avatar çağıramaz', async () => {
    await as(user.bora, () =>
      assert.rejects(
        rows('update public.profiles set avatar_path = $1 where id = $2', [`${user.bora}/bora.jpg`, user.bora]),
        /permission denied/,
      ),
    );
    await as('anon', () => assert.rejects(rows('select public.set_avatar(null)'), /permission denied/));
  });

  it('kulüp üyeleri ve benzer kişiler fotoğraf yolunu da alır', async () => {
    const club = await as(user.ada, async () => (await one(`select public.create_club('Foto Kulübü') as id`)).id);
    await as(user.bora, () => rows('select public.join_club($1)', [club]));
    const members = await as(user.bora, async () => (await one('select members from public.get_club($1)', [club])).members);
    assert.deepEqual(
      members.map((member) => [member.user_id, member.avatar_path]),
      [
        [user.ada, `${user.ada}/ikinci.jpg`],
        [user.bora, null],
      ],
    );

    const { names } = await one(
      `select proargnames as names from pg_proc where oid = 'public.get_similar_people(integer)'::regprocedure`,
    );
    assert.ok(names.includes('avatar_path'));
  });
});
