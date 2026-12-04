// Şemanın uçtan uca davranış testi: RLS, kolon yetkileri, RPC kuralları, CSV
// eşleştirmesi, kulüp kapasitesi, pgvector ve hesap silme.
// Senaryo testidir: bloklar yazıldıkları sırayla çalışır ve öncekilerin
// bıraktığı veriyi kullanır.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, describe, it } from 'node:test';

import { createTestDatabase } from './harness.mjs';

const db = await createTestDatabase();
const { rows, one, as } = db;
after(() => db.close());

// ada: ana kullanıcı · bora: kulüp arkadaşı · cem: sonradan katılan · gul: kulüpten ayrılan · hakan: dışarıdan
const user = {};
for (const name of ['ada', 'bora', 'cem', 'deniz', 'ece', 'fikret', 'gul', 'hakan']) {
  user[name] = await db.createUser(`${name}@kafadar.test`);
}

let club;
let session;
let messageId;
// İstemcinin ürettiği kimlikle gönderilip sonra silinen mesaj
const deletedMessageId = '00000000-0000-4000-8000-000000000001';

const ratingOf = (where) =>
  one(
    `select r.rating::float8 as rating, r.source
       from public.ratings r join public.titles t on t.id = r.title_id
      where ${where}`,
  );

describe('genel güvenlik', () => {
  it('her auth.users kaydı için profil açılır', async () => {
    assert.equal((await one('select count(*)::int as n from public.profiles')).n, 8);
  });

  it('public şemasındaki tüm tablolarda RLS açık', async () => {
    const withoutRls = await rows(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    assert.deepEqual(withoutRls, []);
  });

  it('SECURITY DEFINER fonksiyonların hepsinde search_path sabit', async () => {
    const unsafe = await rows(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'private') and p.prosecdef and p.proconfig is null`);
    assert.deepEqual(unsafe, []);
  });

  it('chat_messages realtime yayınında', async () => {
    const published = await rows(`select tablename from pg_publication_tables where pubname = 'supabase_realtime'`);
    assert.ok(published.some((row) => row.tablename === 'chat_messages'));
  });
});

describe('profiller ve kolon yetkileri', () => {
  it('kendi profilini görür, onboarding’i bitmemiş başka bir profili göremez', () =>
    as(user.ada, async () => {
      assert.equal((await rows('select id from public.profiles where id = $1', [user.ada])).length, 1);
      assert.deepEqual(await rows('select id from public.profiles where id = $1', [user.bora]), []);
    }));

  it('kendi profilini günceller (PostgREST: UPDATE … RETURNING)', () =>
    as(user.ada, async () => {
      const updated = await rows(
        `update public.profiles set username = 'ada.l', display_name = 'Ada' where id = $1 returning id`,
        [user.ada],
      );
      assert.equal(updated.length, 1);
    }));

  it('yaş doğrulama ve onboarding alanlarını doğrudan yazamaz', () =>
    as(user.ada, async () => {
      await assert.rejects(
        rows('update public.profiles set age_verified_at = now() where id = $1', [user.ada]),
        /permission denied/,
      );
      await assert.rejects(
        rows('update public.profiles set onboarding_completed_at = now() where id = $1', [user.ada]),
        /permission denied/,
      );
    }));

  it('başkasının profilini güncelleyemez', () =>
    as(user.ada, async () => {
      assert.deepEqual(await rows(`update public.profiles set display_name = 'x' where id = $1 returning id`, [user.bora]), []);
    }));

  it('kullanıcı adı biçimi ve benzersizliği veritabanında da korunur', async () => {
    await as(user.ada, () =>
      assert.rejects(
        rows(`update public.profiles set username = 'Ada Lovelace' where id = $1`, [user.ada]),
        /profiles_username_check/,
      ),
    );
    await as(user.bora, () =>
      assert.rejects(rows(`update public.profiles set username = 'ada.l' where id = $1`, [user.bora]), /profiles_username_key/),
    );
  });
});

describe('yaş doğrulama (Faz 1 mock RPC)', () => {
  it('Faz 2 yöntemi henüz kabul edilmez, kısa belirteç reddedilir', () =>
    as(user.ada, async () => {
      await assert.rejects(
        rows(`select public.submit_age_verification('edevlet', 'edevlet-real-0123456789')`),
        /UNSUPPORTED_VERIFICATION_METHOD/,
      );
      await assert.rejects(rows(`select public.submit_age_verification('edevlet_mock', 'short')`), /INVALID_ASSERTION/);
    }));

  it('mock doğrulama profile işlenir', () =>
    as(user.ada, async () => {
      const { verified_at } = await one(
        `select public.submit_age_verification('edevlet_mock', 'edevlet-mock-0123456789abcdef') as verified_at`,
      );
      assert.ok(verified_at instanceof Date);
      const profile = await one('select age_verification_method from public.profiles where id = $1', [user.ada]);
      assert.equal(profile.age_verification_method, 'edevlet_mock');
    }));

  it('anon rolü RPC çağıramaz', () =>
    as('anon', () =>
      assert.rejects(
        rows(`select public.submit_age_verification('edevlet_mock', 'edevlet-mock-0123456789abcdef')`),
        /permission denied/,
      ),
    ));
});

describe('katalog ve onboarding havuzu', () => {
  it('havuzda 48 başlık var', () =>
    as(user.ada, async () => {
      assert.equal((await one('select count(*)::int as n from public.titles where onboarding_rank is not null')).n, 48);
    }));

  it('arama anahtarları Türkçe karakter ve noktalamadan arındırılır', () =>
    as(user.ada, async () => {
      const winterSleep = await one('select search_keys from public.titles where onboarding_rank = 8');
      assert.deepEqual(winterSleep.search_keys, ['kis uykusu', 'winter sleep']);
      const gora = await one('select search_keys, dedupe_key from public.titles where onboarding_rank = 11');
      assert.deepEqual(gora, { search_keys: ['g o r a'], dedupe_key: 'g o r a|2004' });
      // Latin olmayan orijinal ad (千と千尋の神隠し) anahtara girmez
      const spiritedAway = await one('select search_keys from public.titles where onboarding_rank = 10');
      assert.deepEqual(spiritedAway.search_keys, ['ruhlarin kacisi', 'spirited away']);
    }));

  it('istemci kataloğa yazamaz, anon katalogu okuyamaz', async () => {
    await as(user.ada, () => assert.rejects(rows(`insert into public.titles (title) values ('x')`), /permission denied/));
    await as('anon', () => assert.rejects(rows('select 1 from public.titles limit 1'), /permission denied/));
  });
});

describe('manuel puanlama ve onboarding kuralları', () => {
  it('supabase-js upsert biçimiyle puan kaydedilir', () =>
    as(user.ada, async () => {
      const ids = (await rows('select id from public.titles where onboarding_rank between 1 and 9 order by onboarding_rank')).map(
        (row) => row.id,
      );
      for (const [index, id] of ids.entries()) {
        // supabase-js upsert: DO UPDATE SET, gönderilen tüm kolonları içerir
        await rows(
          `insert into public.ratings (user_id, title_id, rating, source) values ($1, $2, $3, 'manual')
           on conflict (user_id, title_id) do update set user_id = excluded.user_id, title_id = excluded.title_id,
             rating = excluded.rating, source = excluded.source returning *`,
          [user.ada, id, 3 + (index % 3) * 0.5],
        );
      }
      assert.equal((await one('select count(*)::int as n from public.ratings where rating is not null')).n, 9);
    }));

  it('10 puan olmadan onboarding tamamlanamaz', () =>
    as(user.ada, () => assert.rejects(rows('select public.complete_onboarding()'), /MIN_RATINGS_REQUIRED/)));

  it('yarım yıldız dışı puan reddedilir', () =>
    as(user.ada, () =>
      assert.rejects(
        rows(
          `insert into public.ratings (user_id, title_id, rating)
           values ($1, (select id from public.titles where onboarding_rank = 30), 3.3)`,
          [user.ada],
        ),
        /ratings_rating_check/,
      ),
    ));

  it('başkası adına puan yazılamaz', () =>
    as(user.ada, () =>
      assert.rejects(
        rows(
          `insert into public.ratings (user_id, title_id, rating)
           values ($1, (select id from public.titles where onboarding_rank = 1), 4)`,
          [user.bora],
        ),
        /row-level security/,
      ),
    ));
});

describe('CSV içe aktarımı (import_ratings)', () => {
  // Supabase, PostgREST bağlantılarında safeupdate yükler: WHERE'siz UPDATE/DELETE reddedilir.
  // PGlite'ta bu koruma olmadığı için fonksiyon gövdelerini burada tarıyoruz.
  it("hiçbir fonksiyonda WHERE'siz UPDATE ya da DELETE yoktur", async () => {
    const functions = await rows(
      `select n.nspname || '.' || p.proname as name, p.prosrc as source
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private') and p.prokind = 'f'`,
    );
    const offenders = [];
    for (const { name, source } of functions) {
      const code = source.replace(/--.*$/gm, '');
      for (const match of code.matchAll(/\b(?:update\s+(?:only\s+)?[\w.]+(?:\s+(?:as\s+)?\w+)?\s+set|delete\s+from)\b[^;]*/gi)) {
        const before = code.slice(Math.max(0, match.index - 12), match.index);
        if (/\bdo\s+$/i.test(before)) continue; // on conflict ... do update
        // Alt sorgudaki WHERE sayılmaz: parantez içlerini at
        let statement = match[0];
        while (/\([^()]*\)/.test(statement)) statement = statement.replace(/\([^()]*\)/g, '');
        if (!/\bwhere\b/i.test(statement)) offenders.push(`${name}: ${match[0].trim().slice(0, 60)}`);
      }
    }
    assert.deepEqual(offenders, []);
  });

  it('Letterboxd partisini içe aktarır ve istatistik döner', () =>
    as(user.ada, async () => {
      const items = [
        { title: 'The Shawshank Redemption', year: 1994, kind: 'movie', rating: 5, watched_on: '2024-01-03' },
        { title: 'Winter Sleep', year: 2014, kind: 'movie', rating: 4.5 },
        { title: 'Kış Uykusu', year: 2014, kind: 'movie', rating: null },
        { title: 'Parasite', year: 2019, kind: 'movie', rating: 4 },
        { title: 'Amélie', year: 2001, kind: 'movie', rating: 3.5 },
        { title: 'G.O.R.A.', year: 2005, kind: 'movie', rating: 2 },
        { title: 'Spirited Away', year: 2001, kind: 'movie', rating: 4.25 },
        { title: 'Some Obscure Film', year: 1987, kind: 'movie', rating: 3 },
        { title: 'Some Obscure Film', year: 1987, kind: 'movie', rating: 3.5, watched_on: '2025-05-01' },
        { title: 'Bad Rating', year: 3000, kind: 'movie', rating: 7 },
        { title: '   ', year: 2000, kind: 'movie', rating: 4 },
      ];
      const { result } = await one(`select public.import_ratings('letterboxd', $1::jsonb) as result`, [JSON.stringify(items)]);
      assert.deepEqual(result, { received: 11, saved: 8, rated: 7, created_titles: 2 });
    }));

  it('mevcut manuel puanın üzerine Letterboxd puanı yazılır', () =>
    as(user.ada, async () => {
      assert.deepEqual(await ratingOf('t.onboarding_rank = 1'), { rating: 5, source: 'letterboxd' });
    }));

  it('alternatif adla eşleşir; puansız tekrar kayıt puanı ezmez', () =>
    as(user.ada, async () => {
      assert.equal((await ratingOf('t.onboarding_rank = 8')).rating, 4.5);
    }));

  it('yıl ±1 toleransı (G.O.R.A. 2005 → 2004)', () =>
    as(user.ada, async () => {
      assert.equal((await ratingOf('t.onboarding_rank = 11')).rating, 2);
    }));

  it('puan en yakın yarım yıldıza yuvarlanır (4.25 → 4.5)', () =>
    as(user.ada, async () => {
      assert.equal((await ratingOf('t.onboarding_rank = 10')).rating, 4.5);
    }));

  it('aksanlı ad eşleşir (Amélie → Amelie)', () =>
    as(user.ada, async () => {
      assert.equal((await ratingOf('t.onboarding_rank = 20')).rating, 3.5);
    }));

  it('tekrar izlemelerde en güncel puan seçilir', () =>
    as(user.ada, async () => {
      assert.equal((await ratingOf(`t.title = 'Some Obscure Film'`)).rating, 3.5);
    }));

  it('geçersiz yıl ve puan boşaltılır', () =>
    as(user.ada, async () => {
      assert.equal((await ratingOf(`t.title = 'Bad Rating'`)).rating, null);
      assert.equal((await one(`select release_year from public.titles where title = 'Bad Rating'`)).release_year, null);
    }));

  it('puanlı kayıt, daha yeni ama puansız tekrarına tercih edilir', () =>
    as(user.ada, async () => {
      const items = [
        { title: 'Rewatched Film', year: 2001, kind: 'movie', rating: 4, watched_on: '2020-01-01' },
        { title: 'Rewatched Film', year: 2001, kind: 'movie', rating: null, watched_on: '2024-01-01' },
      ];
      await rows(`select public.import_ratings('letterboxd', $1::jsonb)`, [JSON.stringify(items)]);
      assert.equal((await ratingOf(`t.title = 'Rewatched Film'`)).rating, 4);
    }));

  it('Netflix "izlendi" kaydı mevcut puanı ve kaynağını korur, diziyi dizi olarak ekler', () =>
    as(user.ada, async () => {
      const items = [
        { title: 'Dark', year: null, kind: 'series', rating: null },
        { title: 'Başlangıç', year: null, kind: 'movie', rating: null },
      ];
      const { result } = await one(`select public.import_ratings('netflix', $1::jsonb) as result`, [JSON.stringify(items)]);
      assert.deepEqual(result, { received: 2, saved: 2, rated: 0, created_titles: 1 });
      const inception = await ratingOf('t.onboarding_rank = 4');
      assert.equal(inception.source, 'manual');
      assert.notEqual(inception.rating, null);
      assert.equal((await one(`select kind from public.titles where title = 'Dark'`)).kind, 'series');
    }));

  it('geçersiz partiler reddedilir', () =>
    as(user.ada, async () => {
      const tooMany = JSON.stringify(Array.from({ length: 1001 }, (_, index) => ({ title: `Film ${index}` })));
      await assert.rejects(rows(`select public.import_ratings('letterboxd', $1::jsonb)`, [tooMany]), /IMPORT_BATCH_TOO_LARGE/);
      await assert.rejects(rows(`select public.import_ratings('manual', '[]'::jsonb)`), /INVALID_IMPORT_SOURCE/);
    }));

  it('kurallar sağlanınca onboarding tamamlanır; tekrar çağrı aynı zamanı döner', () =>
    as(user.ada, async () => {
      assert.deepEqual(await one('select count(*)::int as total, count(rating)::int as rated from public.ratings'), {
        total: 16,
        rated: 14,
      });
      const first = await one('select public.complete_onboarding() as completed_at');
      const second = await one('select public.complete_onboarding() as completed_at');
      assert.ok(first.completed_at instanceof Date);
      assert.equal(second.completed_at.getTime(), first.completed_at.getTime());
    }));
});

describe('diğer kullanıcının sınırları', () => {
  it('önce yaş, sonra profil şartı uygulanır', () =>
    as(user.bora, async () => {
      await assert.rejects(rows('select public.complete_onboarding()'), /AGE_VERIFICATION_REQUIRED/);
      await rows(`select public.submit_age_verification('edevlet_mock', 'edevlet-mock-bbbbbbbbbbbbbbbb')`);
      await assert.rejects(rows('select public.complete_onboarding()'), /PROFILE_INCOMPLETE/);
    }));

  it('başkasının puanlarını göremez', () =>
    as(user.bora, async () => {
      assert.deepEqual(await rows('select 1 from public.ratings where user_id = $1', [user.ada]), []);
    }));
});

describe('kulüpler, kapasite ve sohbet', () => {
  it('kulüpte en fazla 6 aktif üye olur; ayrılan olunca yer açılır', async () => {
    club = (await one(`insert into public.clubs (name, status, similarity_score) values ('Gece Yarısı Kulübü', 'active', 0.72) returning id`)).id;
    for (const member of ['ada', 'bora', 'deniz', 'ece', 'fikret', 'gul']) {
      await rows('insert into public.club_members (club_id, user_id) values ($1, $2)', [club, user[member]]);
    }
    await assert.rejects(rows('insert into public.club_members (club_id, user_id) values ($1, $2)', [club, user.cem]), /CLUB_FULL/);

    await rows('update public.club_members set left_at = now() where club_id = $1 and user_id = $2', [club, user.gul]);
    await rows('insert into public.club_members (club_id, user_id) values ($1, $2)', [club, user.cem]);
    await assert.rejects(
      rows('update public.club_members set left_at = null where club_id = $1 and user_id = $2', [club, user.gul]),
      /CLUB_FULL/,
    );
  });

  it('oturum süresi 45–60 dakika olmalı', async () => {
    session = (
      await one(
        `insert into public.club_sessions (club_id, starts_at, duration_minutes, livekit_room)
         values ($1, now() + interval '2 days', 50, $2) returning id`,
        [club, `club-${club}`],
      )
    ).id;
    await assert.rejects(
      rows('insert into public.club_sessions (club_id, starts_at, duration_minutes) values ($1, now(), 90)', [club]),
      /club_sessions_duration_minutes_check/,
    );
  });

  it('kulüpler ve aktif üye listeleri keşif için görünür; profiller onboarding bitince görünür', async () => {
    await as(user.ada, async () => {
      assert.equal((await rows('select id from public.clubs')).length, 1);
      assert.equal((await rows('select 1 from public.club_members where left_at is null')).length, 6);
    });
    await as(user.hakan, async () => {
      const visible = await rows('select id from public.profiles where id = any($1::uuid[])', [[user.ada, user.bora]]);
      assert.deepEqual(visible, [{ id: user.ada }]);
    });
  });

  it('mesaj gönderir; gönderen otomatik atanır ve sahtelenemez', () =>
    as(user.ada, async () => {
      const message = await one(
        `insert into public.chat_messages (club_id, session_id, body)
         values ($1, $2, 'Finaldeki sahneyi konuşalım mı?') returning id, sender_id, kind`,
        [club, session],
      );
      messageId = message.id;
      assert.deepEqual({ sender: message.sender_id, kind: message.kind }, { sender: user.ada, kind: 'text' });
      await assert.rejects(
        rows(`insert into public.chat_messages (club_id, sender_id, body) values ($1, $2, 'sahte')`, [club, user.bora]),
        /permission denied/,
      );
      await assert.rejects(
        rows(`insert into public.chat_messages (club_id, kind, body) values ($1, 'system', 'x')`, [club]),
        /permission denied/,
      );
    }));

  it('gönderen mesajını düzenler (edited_at dolar), başkası düzenleyemez', async () => {
    await as(user.ada, async () => {
      const edited = await one(`update public.chat_messages set body = 'Finali konuşalım!' where id = $1 returning edited_at`, [
        messageId,
      ]);
      assert.ok(edited.edited_at instanceof Date);
    });
    await as(user.bora, async () => {
      assert.equal((await rows('select id from public.chat_messages')).length, 1);
      assert.deepEqual(await rows(`update public.chat_messages set body = 'x' where id = $1 returning id`, [messageId]), []);
    });
  });

  it('istemci mesaj kimliğini kendisi verebilir (iyimser gönderim için); aynı kimlik ikinci kez kullanılamaz', () =>
    as(user.deniz, async () => {
      const message = await one(
        `insert into public.chat_messages (id, club_id, session_id, body) values ($1, $2, $3, 'Ben de varım') returning id`,
        [deletedMessageId, club, session],
      );
      assert.equal(message.id, deletedMessageId);
      await assert.rejects(
        rows(`insert into public.chat_messages (id, club_id, body) values ($1, $2, 'tekrar')`, [deletedMessageId, club]),
        /chat_messages_pkey/,
      );
    }));

  it('gönderen mesajını siler: içerik silinir, silinen mesaj düzenlenemez ve geri alınamaz', async () => {
    await as(user.deniz, async () => {
      const deleted = await one(
        `update public.chat_messages set deleted_at = '2000-01-01' where id = $1 returning body, deleted_at, edited_at`,
        [deletedMessageId],
      );
      assert.equal(deleted.body, 'Bu mesaj silindi.');
      assert.ok(deleted.deleted_at > new Date('2001-01-01'), 'silinme zamanını sunucu yazar');
      assert.equal(deleted.edited_at, null);
      await assert.rejects(
        rows(`update public.chat_messages set body = 'geri geldim' where id = $1`, [deletedMessageId]),
        /MESSAGE_DELETED/,
      );
      await assert.rejects(rows('update public.chat_messages set deleted_at = null where id = $1', [deletedMessageId]), /MESSAGE_DELETED/);
    });
    await as(user.bora, async () => {
      assert.deepEqual(await one('select body, deleted_at is not null as deleted from public.chat_messages where id = $1', [deletedMessageId]), {
        body: 'Bu mesaj silindi.',
        deleted: true,
      });
    });
  });

  for (const [name, label] of [
    ['hakan', 'üye olmayan'],
    ['gul', 'kulüpten ayrılan'],
  ]) {
    it(`${label} kullanıcı kulübü keşfette görür ama mesajları göremez ve gönderemez`, () =>
      as(user[name], async () => {
        assert.equal((await rows('select id from public.clubs')).length, 1);
        assert.deepEqual(await rows('select id from public.chat_messages'), []);
        await assert.rejects(
          rows(`insert into public.chat_messages (club_id, body) values ($1, 'selam')`, [club]),
          /row-level security/,
        );
      }));
  }

  it('mesaj başka kulübün oturumuna bağlanamaz; oturum silinince mesaj kalır', async () => {
    const otherClub = (await one(`insert into public.clubs (name) values ('Başka Kulüp') returning id`)).id;
    const otherSession = (await one('insert into public.club_sessions (club_id, starts_at) values ($1, now()) returning id', [otherClub]))
      .id;
    await assert.rejects(
      rows(`insert into public.chat_messages (club_id, session_id, sender_id, body) values ($1, $2, $3, 'x')`, [
        club,
        otherSession,
        user.ada,
      ]),
      /chat_messages_session_same_club/,
    );

    await rows('delete from public.club_sessions where id = $1', [session]);
    assert.deepEqual(await one('select session_id, club_id from public.chat_messages where id = $1', [messageId]), {
      session_id: null,
      club_id: club,
    });
    // Silme tetikleyicisi yalnızca içerik değişikliğini engeller; bu sistem güncellemesi silinmiş mesajda da çalışır
    assert.equal((await one('select session_id from public.chat_messages where id = $1', [deletedMessageId])).session_id, null);
  });
});

describe('engelle / raporla', () => {
  it('kulüp üyesi bir mesajı raporlayabilir', () =>
    as(user.bora, async () => {
      await rows(`insert into public.reports (reported_user_id, message_id, club_id, reason) values ($1, $2, $3, 'spoiler')`, [
        user.ada,
        messageId,
        club,
      ]);
    }));

  it('engel ve rapor oluşturulur; gönderen ve durum sunucuda atanır', () =>
    as(user.ada, async () => {
      await rows('insert into public.user_blocks (blocked_id) values ($1)', [user.bora]);
      const report = await one(
        `insert into public.reports (reported_user_id, club_id, reason, details)
         values ($1, $2, 'harassment', 'Test') returning reporter_id, status`,
        [user.bora, club],
      );
      assert.deepEqual(report, { reporter_id: user.ada, status: 'open' });
    }));

  it('engellenen kişinin mesajları engelleyene gelmez; diğer üyeler görür, engel kalkınca geri gelir', async () => {
    const fromBora = await as(user.bora, async () =>
      (await one(`insert into public.chat_messages (club_id, body) values ($1, 'Selam kulüp!') returning id`, [club])).id,
    );
    const seenBy = (name) =>
      as(user[name], async () => (await rows('select id from public.chat_messages where id = $1', [fromBora])).length === 1);

    assert.equal(await seenBy('ada'), false);
    assert.equal(await seenBy('deniz'), true);
    // Engel tek yönlü: bora, ada'nın mesajlarını görmeye devam eder
    await as(user.bora, async () => {
      assert.equal((await rows('select id from public.chat_messages where sender_id = $1', [user.ada])).length, 1);
    });

    await as(user.ada, () => rows('delete from public.user_blocks where blocked_id = $1', [user.bora]));
    assert.equal(await seenBy('ada'), true);
  });

  it('kendini engelleyemez, rapor durumunu değiştiremez, yalnızca kendi raporlarını görür', () =>
    as(user.ada, async () => {
      await assert.rejects(rows('insert into public.user_blocks (blocked_id) values ($1)', [user.ada]), /user_blocks_not_self/);
      await assert.rejects(rows(`update public.reports set status = 'resolved'`), /permission denied/);
      assert.equal((await rows('select 1 from public.reports')).length, 1);
    }));

  it('başkasının engel kayıtlarını göremez', () =>
    as(user.bora, async () => {
      assert.deepEqual(await rows('select 1 from public.user_blocks'), []);
    }));
});

describe('oturum planlama', () => {
  let planned;

  it('başlangıç en erken 15 dakika, en geç 30 gün sonra; süre 45–60 dakika', () =>
    as(user.ada, async () => {
      await assert.rejects(rows(`select public.schedule_session($1, now() + interval '5 minutes')`, [club]), /SESSION_TOO_SOON/);
      await assert.rejects(rows(`select public.schedule_session($1, now() + interval '40 days')`, [club]), /SESSION_TOO_FAR/);
      await assert.rejects(
        rows(`select public.schedule_session($1, now() + interval '2 days', 90)`, [club]),
        /club_sessions_duration_minutes_check/,
      );
    }));

  it('aktif kulübün üyesi oturum planlar; oda adı ve planlayan sunucuda atanır', () =>
    as(user.deniz, async () => {
      planned = (await one(`select public.schedule_session($1, now() + interval '1 day', 60, '  Tenet konuşuluyor ') as id`, [club])).id;
      assert.deepEqual(
        await one(
          'select duration_minutes, livekit_room, created_by, topic, status::text as status from public.club_sessions where id = $1',
          [planned],
        ),
        { duration_minutes: 60, livekit_room: `kafadar-${planned}`, created_by: user.deniz, topic: 'Tenet konuşuluyor', status: 'scheduled' },
      );
    }));

  it('kulübün aynı anda tek yaklaşan oturumu olur', () =>
    as(user.ada, () =>
      assert.rejects(rows(`select public.schedule_session($1, now() + interval '3 days', 45)`, [club]), /SESSION_ALREADY_SCHEDULED/),
    ));

  it('üye olmayan planlayamaz; 4 üyeye ulaşmamış kulüpte oturum planlanamaz', async () => {
    await as(user.hakan, () =>
      assert.rejects(rows(`select public.schedule_session($1, now() + interval '1 day')`, [club]), /NOT_CLUB_MEMBER/),
    );
    const forming = (await one(`insert into public.clubs (name) values ('Yeni Toplanan') returning id`)).id;
    for (const member of ['ada', 'bora']) {
      await rows('insert into public.club_members (club_id, user_id) values ($1, $2)', [forming, user[member]]);
    }
    await as(user.ada, () =>
      assert.rejects(rows(`select public.schedule_session($1, now() + interval '1 day')`, [forming]), /CLUB_NOT_ACTIVE/),
    );
  });

  it('oturumları yalnızca üyeler görür; istemci tabloya doğrudan yazamaz', async () => {
    await as(user.hakan, async () => assert.deepEqual(await rows('select id from public.club_sessions'), []));
    await as(user.ada, async () => {
      assert.deepEqual(await rows('select id from public.club_sessions where club_id = $1', [club]), [{ id: planned }]);
      await assert.rejects(
        rows(`insert into public.club_sessions (club_id, starts_at) values ($1, now() + interval '1 day')`, [club]),
        /permission denied/,
      );
    });
  });

  it('oturumu yalnızca planlayan, başlamadan iptal eder; iptalden sonra yenisi planlanır', async () => {
    await as(user.ada, () => assert.rejects(rows('select public.cancel_session($1)', [planned]), /NOT_SESSION_OWNER/));
    await as(user.deniz, async () => {
      await rows('select public.cancel_session($1)', [planned]);
      await assert.rejects(rows('select public.cancel_session($1)', [planned]), /SESSION_NOT_FOUND/);
    });
    assert.equal((await one('select status::text as status from public.club_sessions where id = $1', [planned])).status, 'cancelled');

    const next = await as(user.ada, async () =>
      (await one(`select public.schedule_session($1, now() + interval '2 days', 45) as id`, [club])).id,
    );
    // Başlamış oturum iptal edilemez
    await rows(`update public.club_sessions set starts_at = now() - interval '10 minutes' where id = $1`, [next]);
    await as(user.ada, () => assert.rejects(rows('select public.cancel_session($1)', [next]), /SESSION_ALREADY_STARTED/));
  });
});

describe('sesli odaya katılma (LiveKit erişim kodu)', () => {
  const secret = 'test-livekit-secret';
  let live;

  // Kural dışı zamanlarda oturum açmak için doğrudan (süper kullanıcıyla) eklenir
  const insertSession = async (startsIn) =>
    (
      await one(
        `with s as (select gen_random_uuid() as id)
         insert into public.club_sessions (id, club_id, starts_at, duration_minutes, livekit_room, created_by)
         select s.id, $1, now() + $2::interval, 45, 'kafadar-' || s.id, $3 from s returning id`,
        [club, startsIn, user.ada],
      )
    ).id;

  it('LiveKit ayarları Vault’ta yoksa anlaşılır bir hata verir', async () => {
    // "oturum planlama"da 10 dakika önce başlamış hâle getirilen oturum
    live = (await one(`select id from public.club_sessions where club_id = $1 and status = 'scheduled' and starts_at < now()`, [club]))
      .id;
    await as(user.ada, () => assert.rejects(rows('select * from public.join_session($1)', [live]), /VOICE_NOT_CONFIGURED/));
  });

  it('üye, oturum penceresinde odaya özel ve yalnızca mikrofon yayınlayabilen bir kod alır', async () => {
    await rows(
      `insert into vault.decrypted_secrets (name, decrypted_secret)
       values ('livekit_url', 'wss://kafadar-test.livekit.cloud'), ('livekit_api_key', 'APItestkey'), ('livekit_api_secret', $1)`,
      [secret],
    );
    const access = await as(user.ada, () => one('select * from public.join_session($1)', [live]));
    assert.equal(access.server_url, 'wss://kafadar-test.livekit.cloud');
    assert.equal(access.room_name, `kafadar-${live}`);

    const [header, payload, signature] = access.token.split('.');
    assert.equal(signature, createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url'));
    assert.ok(!/[+/=]/.test(access.token), 'base64url dolgusuz olmalı');
    assert.equal(JSON.parse(Buffer.from(header, 'base64url').toString()).alg, 'HS256');

    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    assert.equal(claims.iss, 'APItestkey');
    assert.equal(claims.sub, user.ada);
    assert.ok(typeof claims.name === 'string' && claims.name.length > 0);
    assert.deepEqual(claims.video, {
      room: `kafadar-${live}`,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: ['microphone'],
    });
    assert.ok(claims.nbf <= Date.now() / 1000);
    assert.ok(Math.abs(claims.exp - (access.ends_at.getTime() / 1000 + 300)) <= 1, 'kod oturum bitişinden 5 dk sonra dolar');
  });

  it('üye olmayana ve iptal edilmiş oturuma kod verilmez', async () => {
    await as(user.hakan, () => assert.rejects(rows('select * from public.join_session($1)', [live]), /SESSION_NOT_FOUND/));
    const cancelled = (await one(`select id from public.club_sessions where club_id = $1 and status = 'cancelled'`, [club])).id;
    await as(user.deniz, () => assert.rejects(rows('select * from public.join_session($1)', [cancelled]), /SESSION_NOT_FOUND/));
  });

  it('kod yalnızca başlamadan 10 dakika öncesinden bitişe kadar alınır', async () => {
    const later = await insertSession('2 hours');
    const finished = await insertSession('-2 hours');
    await as(user.ada, async () => {
      await assert.rejects(rows('select * from public.join_session($1)', [later]), /SESSION_NOT_OPEN/);
      await assert.rejects(rows('select * from public.join_session($1)', [finished]), /SESSION_ENDED/);
    });
  });

  it('istemci LiveKit anahtarlarını ve imzalama fonksiyonlarını okuyamaz', () =>
    as(user.ada, async () => {
      await assert.rejects(rows('select * from vault.decrypted_secrets'), /permission denied/);
      await assert.rejects(rows('select * from private.livekit_settings()'), /permission denied/);
    }));
});

describe('pgvector zevk vektörleri', () => {
  it('istemci taste_vectors tablosuna erişemez', () =>
    as(user.ada, () => assert.rejects(rows('select 1 from public.taste_vectors'), /permission denied/)));

  it('kosinüs benzerliğine göre en yakın komşuyu bulur', async () => {
    const vector = (f) => `[${Array.from({ length: 256 }, (_, i) => f(i).toFixed(4)).join(',')}]`;
    await rows(
      `insert into public.taste_vectors (user_id, embedding, rated_count) values ($1, $2, 13), ($3, $4, 20), ($5, $6, 15)
       on conflict (user_id) do update set embedding = excluded.embedding`,
      [
        user.ada,
        vector((i) => Math.sin(i)),
        user.bora,
        vector((i) => Math.sin(i) + 0.1 * Math.cos(3 * i)),
        user.cem,
        vector((i) => -Math.sin(i)),
      ],
    );
    const neighbours = await rows(
      `select user_id from public.taste_vectors where user_id <> $1
        order by embedding <=> (select embedding from public.taste_vectors where user_id = $1)`,
      [user.ada],
    );
    assert.deepEqual(
      neighbours.map((row) => row.user_id),
      [user.bora, user.cem],
    );
  });
});

describe('hesap silme (KVKK)', () => {
  it('kullanıcının puan, mesaj ve raporları silinir; hakkındaki rapor anonim kalır', async () => {
    await rows('delete from auth.users where id = $1', [user.ada]);
    const left = await one(
      `select
         (select count(*) from public.ratings where user_id = $1)::int as ratings,
         (select count(*) from public.chat_messages where sender_id = $1)::int as messages,
         (select count(*) from public.reports where reporter_id = $1)::int as reports,
         (select count(*) from public.reports where reported_user_id is null and message_id is null)::int as anonymised_reports`,
      [user.ada],
    );
    assert.deepEqual(left, { ratings: 0, messages: 0, reports: 0, anonymised_reports: 1 });
  });
});
