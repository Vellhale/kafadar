// Uygulama içi geri bildirim: send_feedback kuralları, istemci erişimi, ölçüm panelindeki
// kimliksiz liste ve hesap silme. Bloklar sırayla çalışır ve öncekilerin verisini kullanır.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

const send = (userId, category, body, version = 'Kafadar 1.1.0', platform = 'android') =>
  as(userId, async () => (await one('select public.send_feedback($1, $2, $3, $4) as id', [category, body, version, platform])).id);

describe('geri bildirim', () => {
  const user = {};

  it('geri bildirim sürüm ve platformla kaydedilir; metin kırpılır, geçersiz platform boş kalır', async () => {
    user.ada = await db.createUser('geri.ada@kafadar.test');
    const id = await send(user.ada, 'bug', '  Sohbet ekranı donuyor  ');
    assert.deepEqual(await one('select user_id, category, body, app_version, platform from public.feedback where id = $1', [id]), {
      user_id: user.ada,
      category: 'bug',
      body: 'Sohbet ekranı donuyor',
      app_version: 'Kafadar 1.1.0',
      platform: 'android',
    });

    const other = await send(user.ada, 'idea', 'Film önerileri olsun', 'x'.repeat(120), 'symbian');
    const saved = await one('select char_length(app_version) as length, platform from public.feedback where id = $1', [other]);
    assert.deepEqual(saved, { length: 80, platform: null });
  });

  it('çok kısa, çok uzun ya da türü geçersiz geri bildirim reddedilir', async () => {
    await assert.rejects(send(user.ada, 'bug', ' a '), /INVALID_FEEDBACK/);
    await assert.rejects(send(user.ada, 'bug', 'x'.repeat(1001)), /INVALID_FEEDBACK/);
    await assert.rejects(send(user.ada, 'complaint', 'Geçerli uzunlukta metin'), /invalid input value for enum/);
  });

  it('kişi başı 10 dakikada en fazla 5 geri bildirim gönderilir', async () => {
    // Ada'nın iki kaydı var; üç tane daha gönderebilir
    for (const n of [1, 2, 3]) await send(user.ada, 'other', `Not ${n}`);
    await assert.rejects(send(user.ada, 'other', 'Altıncı not'), /FEEDBACK_RATE_LIMITED/);

    // Pencere geçince yeniden gönderilebilir
    await rows(`update public.feedback set created_at = created_at - interval '11 minutes' where user_id = $1`, [user.ada]);
    await send(user.ada, 'other', 'Pencere geçti');
  });

  it('istemci tabloyu okuyamaz; oturumsuz kullanıcı gönderemez', async () => {
    await as(user.ada, () => assert.rejects(rows('select * from public.feedback'), /permission denied/));
    await as('anon', () =>
      assert.rejects(rows(`select public.send_feedback('bug', 'Oturumsuz deneme')`), /permission denied/),
    );
  });

  it('ölçüm paneli geri bildirimleri kimliksiz, en yeni önce ve türlere göre sayarak verir; demo hesaplar sayılmaz', async () => {
    user.demo = await db.createUser('demo.geri@kafadar.test');
    await send(user.demo, 'bug', 'Demo hesabın notu');

    const { data } = await one('select private.metrics_dashboard(4) as data');
    assert.equal(data.feedback.length, 6);
    assert.equal(data.feedback[0].body, 'Pencere geçti');
    assert.deepEqual(Object.keys(data.feedback[0]).sort(), ['app_version', 'body', 'category', 'created_at', 'platform']);
    assert.deepEqual(data.feedback_counts, { bug: 1, idea: 1, other: 4, this_week: 6 });
    assert.ok(!JSON.stringify(data.feedback).includes(user.ada));
  });

  it('hesap silinince kullanıcının geri bildirimleri de silinir', async () => {
    await rows('delete from auth.users where id = $1', [user.ada]);
    assert.equal((await one('select count(*)::int as n from public.feedback where user_id = $1', [user.ada])).n, 0);
  });
});
