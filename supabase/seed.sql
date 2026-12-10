-- =============================================================================
-- Demo verisi: 30 demo kullanıcı, 10 kulüp, yaklaşan oturumlar ve sohbet
-- =============================================================================
-- Üç zevk profili × 10 kişi: "gişe & bilimkurgu", "sanat sineması",
-- "yerli komedi & dram". Her demo kullanıcı profilindeki filmlerin ~%75'ini,
-- küçük sapmalarla puanlamıştır (deterministik, her çalıştırmada aynı).
-- Demo kullanıcıların kurduğu kulüpler farklı doluluktadır (1–6 üye), böylece
-- keşfet akışında uyum sıralaması, "toplanıyor"/"aktif" durumu, boş yerler ve
-- dolu kulüp görünür. Aktif kulüplerin filmi seçilmiş bir yaklaşan oturumu ve
-- birkaç sohbet mesajı vardır; kulübe katılan test kullanıcısı boş ekran görmez.
--
-- Tekrar çalıştırılabilir: var olan satırlar değişmez. Yalnızca süresi geçmiş
-- demo oturumları ileri bir tarihe alınır (oturum kartı hep dolu kalsın).
--
-- `supabase db reset` sırasında otomatik yüklenir. Çalışan yerel veritabanına:
--   npm run db:seed:local
-- Demo hesaplarla giriş yapılamaz (şifreleri yok). Hepsini silmek için:
--   delete from auth.users where email like 'demo.%@kafadar.test';
-- `supabase db push` bu dosyayı bulut projesine GÖNDERMEZ. Buluta yüklemek için: npm run db:seed:cloud
-- =============================================================================

set client_min_messages = warning;

drop table if exists pg_temp.demo_users;
drop table if exists pg_temp.demo_taste;

create temporary table demo_users (
  email text primary key,
  username text not null,
  display_name text not null,
  archetype text not null,
  n integer not null
);

insert into demo_users values
  ('demo.arda@kafadar.test',   'demo.arda',   'Arda (demo)',   'gise',  1),
  ('demo.selin@kafadar.test',  'demo.selin',  'Selin (demo)',  'gise',  2),
  ('demo.kaan@kafadar.test',   'demo.kaan',   'Kaan (demo)',   'gise',  3),
  ('demo.ece@kafadar.test',    'demo.ece',    'Ece (demo)',    'gise',  4),
  ('demo.mert@kafadar.test',   'demo.mert',   'Mert (demo)',   'gise',  5),
  ('demo.defne@kafadar.test',  'demo.defne',  'Defne (demo)',  'sanat', 1),
  ('demo.bora@kafadar.test',   'demo.bora',   'Bora (demo)',   'sanat', 2),
  ('demo.zeynep@kafadar.test', 'demo.zeynep', 'Zeynep (demo)', 'sanat', 3),
  ('demo.can@kafadar.test',    'demo.can',    'Can (demo)',    'sanat', 4),
  ('demo.ilgaz@kafadar.test',  'demo.ilgaz',  'Ilgaz (demo)',  'sanat', 5),
  ('demo.burak@kafadar.test',  'demo.burak',  'Burak (demo)',  'yerli', 1),
  ('demo.ceren@kafadar.test',  'demo.ceren',  'Ceren (demo)',  'yerli', 2),
  ('demo.emre@kafadar.test',   'demo.emre',   'Emre (demo)',   'yerli', 3),
  ('demo.nazli@kafadar.test',  'demo.nazli',  'Nazlı (demo)',  'yerli', 4),
  ('demo.onur@kafadar.test',   'demo.onur',   'Onur (demo)',   'yerli', 5),
  ('demo.deniz@kafadar.test',  'demo.deniz',  'Deniz (demo)',  'gise',  6),
  ('demo.elif@kafadar.test',   'demo.elif',   'Elif (demo)',   'gise',  7),
  ('demo.baris@kafadar.test',  'demo.baris',  'Barış (demo)',  'gise',  8),
  ('demo.sude@kafadar.test',   'demo.sude',   'Sude (demo)',   'gise',  9),
  ('demo.tolga@kafadar.test',  'demo.tolga',  'Tolga (demo)',  'gise',  10),
  ('demo.ada@kafadar.test',    'demo.ada',    'Ada (demo)',    'sanat', 6),
  ('demo.kerem@kafadar.test',  'demo.kerem',  'Kerem (demo)',  'sanat', 7),
  ('demo.lale@kafadar.test',   'demo.lale',   'Lale (demo)',   'sanat', 8),
  ('demo.umut@kafadar.test',   'demo.umut',   'Umut (demo)',   'sanat', 9),
  ('demo.yasemin@kafadar.test','demo.yasemin','Yasemin (demo)','sanat', 10),
  ('demo.hakan@kafadar.test',  'demo.hakan',  'Hakan (demo)',  'yerli', 6),
  ('demo.gizem@kafadar.test',  'demo.gizem',  'Gizem (demo)',  'yerli', 7),
  ('demo.serkan@kafadar.test', 'demo.serkan', 'Serkan (demo)', 'yerli', 8),
  ('demo.pinar@kafadar.test',  'demo.pinar',  'Pınar (demo)',  'yerli', 9),
  ('demo.volkan@kafadar.test', 'demo.volkan', 'Volkan (demo)', 'yerli', 10);

-- Profil başına temel puanlar (onboarding havuzundaki sıra → puan)
create temporary table demo_taste (
  archetype text not null,
  onboarding_rank smallint not null,
  base numeric(2, 1) not null
);

insert into demo_taste values
  -- gişe & bilimkurgu: Kara Şövalye, Başlangıç, Yıldızlararası, Matrix… / sanat filmlerine mesafeli
  ('gise', 1, 5.0), ('gise', 4, 5.0), ('gise', 9, 5.0), ('gise', 14, 5.0),
  ('gise', 27, 4.5), ('gise', 21, 4.5), ('gise', 35, 4.5), ('gise', 12, 4.5), ('gise', 17, 4.5),
  ('gise', 31, 4.0), ('gise', 43, 4.0), ('gise', 46, 4.0),
  ('gise', 3, 3.5), ('gise', 6, 3.5), ('gise', 23, 3.0), ('gise', 34, 3.0),
  ('gise', 7, 2.5), ('gise', 38, 2.5),
  ('gise', 13, 1.5), ('gise', 8, 1.5), ('gise', 22, 1.5), ('gise', 32, 1.0),
  -- sanat sineması: Nuri Bilge Ceylan, Parazit, Ghibli… / gişe ve yerli komediye mesafeli
  ('sanat', 8, 5.0), ('sanat', 22, 5.0), ('sanat', 6, 5.0),
  ('sanat', 39, 4.5), ('sanat', 45, 4.5), ('sanat', 10, 4.5), ('sanat', 40, 4.5), ('sanat', 44, 4.5),
  ('sanat', 48, 4.5), ('sanat', 16, 4.5),
  ('sanat', 20, 4.0), ('sanat', 33, 4.0), ('sanat', 2, 4.0), ('sanat', 26, 4.0), ('sanat', 28, 4.0), ('sanat', 32, 4.0),
  ('sanat', 19, 3.5), ('sanat', 34, 2.0),
  ('sanat', 21, 1.5), ('sanat', 36, 1.5), ('sanat', 13, 1.0), ('sanat', 5, 1.0),
  -- yerli komedi & dram: G.O.R.A., Vizontele, Hababam Sınıfı… / gerilim ve sanat filmlerine mesafeli
  ('yerli', 11, 5.0), ('yerli', 29, 5.0), ('yerli', 25, 5.0), ('yerli', 18, 5.0), ('yerli', 2, 5.0),
  ('yerli', 5, 4.5), ('yerli', 42, 4.5), ('yerli', 36, 4.5), ('yerli', 15, 4.5), ('yerli', 47, 4.5),
  ('yerli', 23, 4.0), ('yerli', 46, 4.0),
  ('yerli', 7, 3.5), ('yerli', 34, 3.5), ('yerli', 13, 3.0), ('yerli', 8, 2.5),
  ('yerli', 24, 2.0), ('yerli', 44, 2.0),
  ('yerli', 19, 1.5), ('yerli', 37, 1.5), ('yerli', 40, 1.5), ('yerli', 32, 1.0);

-- Auth kullanıcıları (profil satırı tetikleyiciyle açılır). Boş token alanları,
-- Supabase Auth'un SQL ile eklenen kullanıcıları listelerken hata vermemesi için.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000', md5(d.email)::uuid, 'authenticated', 'authenticated',
       d.email, '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from demo_users d
on conflict (id) do nothing;

update public.profiles p
   set username = d.username,
       display_name = d.display_name,
       bio = 'Eşleştirmeyi denemek için oluşturulmuş demo hesap.',
       age_verified_at = coalesce(p.age_verified_at, now()),
       age_verification_method = coalesce(p.age_verification_method, 'edevlet_mock'),
       onboarding_completed_at = coalesce(p.onboarding_completed_at, now())
  from demo_users d
 where p.id = md5(d.email)::uuid;

insert into public.ratings (user_id, title_id, rating, source)
select md5(d.email)::uuid,
       t.id,
       least(5.0, greatest(0.5, dt.base + ((d.n * 7 + dt.onboarding_rank * 13) % 3 - 1) * 0.5)),
       'manual'
from demo_users d
join demo_taste dt on dt.archetype = d.archetype
join public.titles t on t.onboarding_rank = dt.onboarding_rank
where (d.n + dt.onboarding_rank) % 4 <> 0
on conflict (user_id, title_id) do nothing;

-- Demo kulüpler (kurucu dahil üyeler). Durum, üye sayısından tetikleyiciyle hesaplanır.
drop table if exists pg_temp.demo_clubs;
create temporary table demo_clubs (
  slug text primary key,
  name text not null,
  description text not null,
  members text[] not null  -- ilk kişi kurucu
);

insert into demo_clubs values
  ('nolan', 'Nolan Hayranları',
   'Zaman, rüya ve büyük fikirler. Her ay bir Nolan ya da ona yakın bir film izleyip parçalara ayırıyoruz.',
   array['demo.arda', 'demo.selin', 'demo.kaan', 'demo.ece']),
  ('bilimkurgu', 'Bilimkurgu Gecesi',
   'Uzay, yapay zekâ, distopya. Gişe filmlerini de kült klasikleri de seviyoruz.',
   array['demo.mert']),
  ('yavas', 'Yavaş Sinema',
   'Ceylan, Ghibli, festival filmleri. Uzun planlara ve sessizliklere sabrı olanlar için.',
   array['demo.defne', 'demo.bora', 'demo.zeynep', 'demo.can', 'demo.ilgaz']),
  ('yesilcam', 'Yeşilçam Akşamları',
   'Hababam''dan Vizontele''ye, güldüren ve ağlatan yerli filmler.',
   array['demo.burak', 'demo.ceren', 'demo.emre']),
  ('kahkaha', 'Kahkaha Kulübü',
   'Haftanın stresini atmak için komedi. Recep İvedik de dahil, yargı yok.',
   array['demo.nazli', 'demo.onur']),
  ('kahraman', 'Süper Kahraman Kuşağı',
   'Marvel, DC ve aradaki her şey. Jenerik sonrası sahneyi beklemeden kalkmayız.',
   array['demo.deniz', 'demo.elif', 'demo.baris', 'demo.sude', 'demo.tolga', 'demo.mert']),
  ('festival', 'Festival Günlüğü',
   'Cannes''dan Altın Portakal''a, ödül sezonunun filmleri. Her ay bir festival seçkisi.',
   array['demo.ada', 'demo.kerem', 'demo.lale', 'demo.umut', 'demo.yasemin']),
  ('matine', 'Pazar Matinesi',
   'Pazar öğleden sonraları ailece izlenecek yerli filmler ve bol çay.',
   array['demo.hakan', 'demo.gizem', 'demo.serkan', 'demo.pinar']),
  ('klasikler', 'Klasikler Kulübü',
   'Baba''dan Taksi Şoförü''ne, herkesin izlemiş gibi yaptığı filmleri gerçekten izliyoruz.',
   array['demo.kaan', 'demo.defne', 'demo.kerem']),
  ('geceyarisi', 'Gece Yarısı Seansı',
   'Gerilim, suç ve uykuyu kaçıran finaller. Işıklar kapalı izlenir.',
   array['demo.volkan', 'demo.tolga']),
  -- Onayla katılım: istek gönderilerek girilir (aşağıda bekleyen istekler var)
  ('sinefil', 'Sinefil Odası',
   'Az bilinen festival filmleri ve uzun sohbetler. Katılmak için kısaca kendinden bahset.',
   array['demo.lale', 'demo.can', 'demo.ilgaz']);

insert into public.clubs (id, name, description, created_by)
select md5('demo-club:' || dc.slug)::uuid, dc.name, dc.description, md5(dc.members[1] || '@kafadar.test')::uuid
from demo_clubs dc
on conflict (id) do nothing;

insert into public.club_members (club_id, user_id)
select md5('demo-club:' || dc.slug)::uuid, md5(m.username || '@kafadar.test')::uuid
from demo_clubs dc
cross join lateral unnest(dc.members) as m(username)
on conflict (club_id, user_id) do nothing;

-- Onaylı demo kulüp: Can moderatör; bekleyen üç istek ve bir hafta içinde reddedilmiş bir istek.
-- Yalnızca bu tohumun açtığı satırlara dokunur; yeniden çalıştırmak kabul edilmiş istekleri geri almaz.
update public.clubs set join_policy = 'approval' where id = md5('demo-club:sinefil')::uuid;
update public.club_members
   set role = 'moderator'
 where club_id = md5('demo-club:sinefil')::uuid and user_id = md5('demo.can@kafadar.test')::uuid and left_at is null;

insert into public.club_join_requests (id, club_id, user_id, note, status, created_at, decided_at, decided_by)
select md5('demo-request:sinefil:' || r.n)::uuid,
       md5('demo-club:sinefil')::uuid,
       md5(r.username || '@kafadar.test')::uuid,
       r.note,
       r.status::public.join_request_status,
       now() - make_interval(hours => r.hours_ago),
       case when r.status = 'declined' then now() - interval '2 days' end,
       case when r.status = 'declined' then md5('demo.lale@kafadar.test')::uuid end
  from (values
    (1, 'demo.umut',   'Altın Portakal''ı her yıl takip ederim, Kuru Otlar Üstüne en sevdiğim film.', 'pending', 30),
    (2, 'demo.zeynep', 'Ceylan ve Ghibli izlerim, uzun planlardan sıkılmam.', 'pending', 9),
    (3, 'demo.burak',  null, 'pending', 2),
    (4, 'demo.onur',   'Komedi severim ama festival filmlerine de açığım.', 'declined', 72)
  ) as r (n, username, note, status, hours_ago)
on conflict (id) do nothing;

-- Aktif kulüplerin yaklaşan oturumu (film, kaç gün sonra, saat UTC). Süresi geçmiş demo oturumu
-- yeniden çalıştırmada ileri alınır; gerçek kullanıcıların planladığı oturumlara dokunulmaz.
drop table if exists pg_temp.demo_sessions;
create temporary table demo_sessions (
  slug text primary key,
  onboarding_rank smallint not null,
  starts_in interval not null
);

insert into demo_sessions values
  ('festival', 6,  interval '1 day 18 hours'),          -- Parazit
  ('nolan',    4,  interval '2 days 18 hours'),         -- Başlangıç
  ('kahraman', 21, interval '3 days 17 hours 30 minutes'), -- Avengers: Endgame
  ('yavas',    22, interval '4 days 17 hours'),         -- Bir Zamanlar Anadolu'da
  ('matine',   29, interval '5 days 12 hours');         -- Vizontele

insert into public.club_sessions (id, club_id, starts_at, duration_minutes, livekit_room, created_by, title_id)
select md5('demo-session:' || ds.slug)::uuid,
       c.id,
       date_trunc('day', now()) + ds.starts_in,
       60,
       'kafadar-' || md5('demo-session:' || ds.slug)::uuid,
       c.created_by,
       t.id
  from demo_sessions ds
  join public.clubs c on c.id = md5('demo-club:' || ds.slug)::uuid
  join public.titles t on t.onboarding_rank = ds.onboarding_rank
 where c.status = 'active'
on conflict (id) do update
   set starts_at = excluded.starts_at, status = 'scheduled', ended_at = null, announced_at = null, reminded_at = null
 where public.club_sessions.starts_at + make_interval(mins => public.club_sessions.duration_minutes) < now();

-- Kulüp sohbetleri: oturumun filmini konuşan birkaç mesaj
drop table if exists pg_temp.demo_chat;
create temporary table demo_chat (
  slug text not null,
  n integer not null,
  username text not null,
  body text not null,
  minutes_ago integer not null,
  primary key (slug, n)
);

insert into demo_chat values
  ('nolan', 1, 'demo.arda',  'Bu ay Başlangıç''ı yeniden izliyoruz. Topaç düştü mü düşmedi mi, cumartesi karara bağlıyoruz.', 2900),
  ('nolan', 2, 'demo.selin', 'Düşmedi. Tartışmaya kapalıyım :)', 2880),
  ('nolan', 3, 'demo.kaan',  'Ben bu sefer yalnızca müziklere dikkat ederek izleyeceğim.', 1500),
  ('nolan', 4, 'demo.ece',   'Dün izledim, otel koridoru sahnesi hâlâ inanılmaz.', 320),
  ('nolan', 5, 'demo.arda',  'Süper. Oturumdan önce izlemeyen kalmasın.', 95),
  ('yavas', 1, 'demo.defne', 'Sıradaki film Bir Zamanlar Anadolu''da. Uzun ama her dakikasına değer.', 4300),
  ('yavas', 2, 'demo.bora',  'Elma sahnesini konuşmak için sabırsızlanıyorum.', 4100),
  ('yavas', 3, 'demo.zeynep','İlk kez izleyeceğim, sürpriz bozmayın lütfen.', 2600),
  ('yavas', 4, 'demo.can',   'Bozmuyoruz. Yalnız çayını hazırla, acele eden bir film değil.', 2550),
  ('yavas', 5, 'demo.ilgaz', 'Ben izledim. Doktorun son bakışı üzerine en az yarım saat konuşuruz.', 600),
  ('kahraman', 1, 'demo.deniz', 'Endgame gecesi geliyor. Üç saat, molasız.', 3400),
  ('kahraman', 2, 'demo.elif',  'Önce Sonsuzluk Savaşı''nı izlemek şart mı?', 3300),
  ('kahraman', 3, 'demo.baris', 'Şart değil ama izlersen final çok daha iyi oturuyor.', 3250),
  ('kahraman', 4, 'demo.sude',  'Ben hazırım. Mendilleri de aldım.', 900),
  ('kahraman', 5, 'demo.mert',  'Kulüp doldu bu arada, altı kişiyiz. Tam kadro.', 400),
  ('kahraman', 6, 'demo.tolga', 'O zaman herkes oturuma gelsin, bahane yok.', 380),
  ('festival', 1, 'demo.ada',     'Bu ayın filmi Parazit. Yarın akşam konuşuyoruz.', 2000),
  ('festival', 2, 'demo.kerem',   'Üçüncü kez izledim, merdivenleri saymaya başladım.', 1700),
  ('festival', 3, 'demo.lale',    'Yağmur sahnesinden sonra filmin tonu tamamen değişiyor, bunu konuşalım.', 1100),
  ('festival', 4, 'demo.umut',    'Gelecek ay için önerim Kuru Otlar Üstüne.', 240),
  ('festival', 5, 'demo.yasemin', 'Katılıyorum. Önce yarını atlatalım :)', 200),
  ('matine', 1, 'demo.hakan',  'Pazar günü Vizontele var. Kim geliyor?', 3000),
  ('matine', 2, 'demo.gizem',  'Ben varım. Deli Emin''siz pazar olmaz.', 2950),
  ('matine', 3, 'demo.serkan', 'Annemle izledik, ikimiz de aynı yerde güldük.', 1300),
  ('matine', 4, 'demo.pinar',  'Devamını da izleyelim mi sonraki ay?', 500);

insert into public.chat_messages (id, club_id, sender_id, body, created_at)
select md5('demo-chat:' || dc.slug || ':' || dc.n)::uuid,
       md5('demo-club:' || dc.slug)::uuid,
       md5(dc.username || '@kafadar.test')::uuid,
       dc.body,
       now() - make_interval(mins => dc.minutes_ago)
  from demo_chat dc
on conflict (id) do nothing;

drop table demo_users, demo_taste, demo_clubs, demo_sessions, demo_chat;
