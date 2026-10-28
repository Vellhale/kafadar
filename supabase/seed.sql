-- =============================================================================
-- Yerel geliştirme verisi: 15 demo kullanıcı ve 5 açık kulüp
-- =============================================================================
-- Üç zevk profili × 5 kişi: "gişe & bilimkurgu", "sanat sineması",
-- "yerli komedi & dram". Her demo kullanıcı profilindeki filmlerin ~%75'ini,
-- küçük sapmalarla puanlamıştır (deterministik, her çalıştırmada aynı).
-- Demo kullanıcıların kurduğu kulüpler farklı doluluktadır (1–5 üye), böylece
-- keşfet akışında uyum sıralaması, "toplanıyor"/"aktif" durumu ve boş yerler görünür.
--
-- `supabase db reset` sırasında otomatik yüklenir. Çalışan yerel veritabanına:
--   npm run db:seed:local
-- Demo hesaplarla giriş yapılamaz (şifreleri yok). Hepsini silmek için:
--   delete from auth.users where email like 'demo.%@kafadar.test';
-- `supabase db push` bu dosyayı bulut projesine GÖNDERMEZ.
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
  ('demo.onur@kafadar.test',   'demo.onur',   'Onur (demo)',   'yerli', 5);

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
   array['demo.nazli', 'demo.onur']);

insert into public.clubs (id, name, description, created_by)
select md5('demo-club:' || dc.slug)::uuid, dc.name, dc.description, md5(dc.members[1] || '@kafadar.test')::uuid
from demo_clubs dc
on conflict (id) do nothing;

insert into public.club_members (club_id, user_id)
select md5('demo-club:' || dc.slug)::uuid, md5(m.username || '@kafadar.test')::uuid
from demo_clubs dc
cross join lateral unnest(dc.members) as m(username)
on conflict (club_id, user_id) do nothing;

drop table demo_users, demo_taste, demo_clubs;
