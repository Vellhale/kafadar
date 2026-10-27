-- =============================================================================
-- Kafadar · Faz 1 · Başlangıç şeması
-- =============================================================================
-- Tablolar
--   profiles       Kullanıcı profili (auth.users ile 1-1)
--   titles         Film/dizi kataloğu (CSV içe aktarımı da buraya yazar)
--   ratings        Film puanları (0.5–5, yarım yıldız) + "izledim" kayıtları
--   taste_vectors  pgvector zevk vektörleri (yalnızca eşleştirme servisi yazar)
--   clubs          Eşleşen gruplar (4–6 kişi)
--   club_members   Kulüp üyelikleri
--   club_sessions  Planlı 45–60 dk'lık sesli oturumlar (LiveKit odası)
--   chat_messages  Kulüp sohbeti (Supabase Realtime)
--   user_blocks    Engellemeler   ┐ Faz 1: yalnızca kayıt tutulur,
--   reports        Raporlar       ┘ otomatik sınıflandırma Faz 2'de
--
-- Güvenlik modeli
--   * Tüm tablolarda RLS açık; anon rolünün hiçbir tabloya erişimi yok.
--   * İstemcinin değiştirmemesi gereken alanlar (yaş doğrulama, onboarding
--     durumu, mesajın göndereni) kolon bazlı GRANT ile kapalı. Bunları yalnızca
--     SECURITY DEFINER RPC'ler ya da service_role yazar.
--   * RLS yardımcı fonksiyonları API'ye açık olmayan `private` şemasında durur.
-- =============================================================================

create extension if not exists vector with schema extensions;

create schema if not exists private;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Enum'lar
-- -----------------------------------------------------------------------------
create type public.title_kind as enum ('movie', 'series');
create type public.rating_source as enum ('manual', 'letterboxd', 'netflix');
-- 'edevlet_mock' Faz 1 simülasyonudur; Faz 2'de yalnızca 'edevlet' kabul edilecek.
create type public.age_verification_method as enum ('edevlet', 'edevlet_mock');
create type public.club_status as enum ('forming', 'active', 'archived');
create type public.session_status as enum ('scheduled', 'live', 'ended', 'cancelled');
create type public.message_kind as enum ('text', 'system');
create type public.report_reason as enum ('harassment', 'hate_speech', 'spam', 'spoiler', 'inappropriate', 'other');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');

-- -----------------------------------------------------------------------------
-- Genel yardımcılar
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Başlık eşleştirme anahtarı: Türkçe ve aksanlı harfleri sadeleştirir,
-- noktalamayı boşluğa çevirir. "Kış Uykusu" -> "kis uykusu", "G.O.R.A." -> "g o r a".
-- unaccent yerine translate kullanıldı: IMMUTABLE olmalı (generated column'da kullanılıyor)
-- ve veritabanı yereline (locale) bağlı olmamalı.
create function private.normalize_title(p_title text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(
    btrim(regexp_replace(
      lower(translate(
        p_title,
        'İIıÇĞÖŞÜÂÊÎÔÛÀÁÄÃÅÈÉËÌÍÏÒÓÕÙÚÑçğöşüâêîôûàáäãåèéëìíïòóõùúñ',
        'iiicgosuaeiouaaaaaeeeiiiooouuncgosuaeiouaaaaaeeeiiiooouun'
      )),
      '[^a-z0-9]+', ' ', 'g'
    )),
    ''
  );
$$;

create function private.title_search_keys(p_title text, p_original_title text, p_alt_titles text[])
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(distinct k.key order by k.key), '{}')
  from unnest(array[p_title, p_original_title] || coalesce(p_alt_titles, '{}')) as t(raw)
  cross join lateral (select private.normalize_title(t.raw) as key) as k
  where k.key is not null;
$$;

-- -----------------------------------------------------------------------------
-- profiles · Kullanıcılar
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text check (char_length(display_name) between 1 and 40),
  bio text check (char_length(bio) <= 160),
  avatar_url text,
  -- Yaş doğrulama: doğum tarihi/TCKN SAKLANMAZ, yalnızca "18+ doğrulandı" bilgisi tutulur.
  age_verified_at timestamptz,
  age_verification_method public.age_verification_method,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_age_verification_pair
    check ((age_verified_at is null) = (age_verification_method is null)),
  constraint profiles_onboarding_requires_age
    check (onboarding_completed_at is null or age_verified_at is not null)
);
comment on table public.profiles is 'Kullanıcı profili. Satır, auth.users kaydında tetikleyiciyle oluşur.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- titles · Film/dizi kataloğu
-- -----------------------------------------------------------------------------
create table public.titles (
  id bigint generated always as identity primary key,
  kind public.title_kind not null default 'movie',
  title text not null check (char_length(title) between 1 and 300),
  original_title text check (char_length(original_title) between 1 and 300),
  alt_titles text[] not null default '{}',
  release_year smallint check (release_year between 1870 and 2100),
  tmdb_id integer,
  poster_url text,
  -- Onboarding'de manuel puanlama havuzundaki sıra (null = havuzda değil)
  onboarding_rank smallint unique check (onboarding_rank > 0),
  search_keys text[] not null
    generated always as (private.title_search_keys(title, original_title, alt_titles)) stored,
  dedupe_key text not null
    generated always as (coalesce(private.normalize_title(title), '') || '|' || coalesce(release_year::text, '')) stored,
  created_at timestamptz not null default now(),
  constraint titles_tmdb_unique unique (kind, tmdb_id),
  constraint titles_dedupe_unique unique (kind, dedupe_key)
);
comment on table public.titles is 'Film/dizi kataloğu. search_keys: başlık, orijinal ad ve alternatif adların normalize hali (CSV eşleştirmesi için).';

create index titles_search_keys_idx on public.titles using gin (search_keys);

-- -----------------------------------------------------------------------------
-- ratings · Beğeniler / film puanları
-- -----------------------------------------------------------------------------
create table public.ratings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  title_id bigint not null references public.titles (id) on delete cascade,
  -- null = izlendi ama puanlanmadı (ör. Netflix geçmişi)
  rating numeric(2, 1) check (rating is null or (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2))),
  source public.rating_source not null default 'manual',
  watched_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, title_id)
);
comment on table public.ratings is 'Kullanıcı puanları. Eşleştirme, ortak başlıklardaki puan korelasyonunu buradan hesaplar.';

-- Eşleştirmede "bu başlığı puanlayan diğer kullanıcılar" sorgusu için
create index ratings_title_rated_idx on public.ratings (title_id) include (user_id, rating) where rating is not null;

create trigger ratings_set_updated_at
  before update on public.ratings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- taste_vectors · pgvector zevk vektörleri
-- -----------------------------------------------------------------------------
-- Her boyut bir "çapa" (anchor) başlığa karşılık gelir; değer, kullanıcının o
-- başlığa verdiği puanın kendi ortalamasından sapmasıdır (puanlamadıysa 0).
-- Ortalamadan arındırılmış vektörlerde kosinüs benzerliği, ortak başlıklardaki
-- Pearson korelasyonuna yakınsar. HNSW indeksi aday komşuları hızlı bulur;
-- kesin korelasyon ve 4–6 kişilik kısıtlı kümeleme eşleştirme servisinde yapılır.
create table public.taste_vectors (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  embedding extensions.vector(256) not null,
  rated_count integer not null check (rated_count >= 0),
  computed_at timestamptz not null default now()
);

create index taste_vectors_embedding_idx
  on public.taste_vectors using hnsw (embedding extensions.vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- clubs · Eşleşen gruplar
-- -----------------------------------------------------------------------------
create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  status public.club_status not null default 'forming',
  -- Grubun ortalama ikili puan korelasyonu (-1..1)
  similarity_score real check (similarity_score between -1 and 1),
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (club_id, user_id)
);

create index club_members_active_user_idx on public.club_members (user_id) where left_at is null;

-- Kulüp kapasitesi: en fazla 6 aktif üye. (Alt sınır olan 4, grup kurulurken
-- eşleştirme servisinde uygulanır; üye ayrılınca kulüp 4'ün altına düşebilir.)
create function private.enforce_club_capacity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.left_at is not null then
    return new;
  end if;

  -- Aynı kulübe eşzamanlı eklemelerde sayımın tutarlı kalması için kulübü kilitle.
  perform 1 from public.clubs where id = new.club_id for update;

  if (
    select count(*) from public.club_members
    where club_id = new.club_id and left_at is null and user_id <> new.user_id
  ) >= 6 then
    raise exception 'CLUB_FULL'
      using errcode = 'check_violation',
            detail = format('Kulüp %s zaten 6 aktif üyeye sahip.', new.club_id);
  end if;

  return new;
end;
$$;

create trigger club_members_enforce_capacity
  before insert or update of left_at on public.club_members
  for each row execute function private.enforce_club_capacity();

-- -----------------------------------------------------------------------------
-- club_sessions · Planlı oturumlar
-- -----------------------------------------------------------------------------
create table public.club_sessions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  title_id bigint references public.titles (id) on delete set null,
  starts_at timestamptz not null,
  duration_minutes smallint not null default 60 check (duration_minutes between 45 and 60),
  status public.session_status not null default 'scheduled',
  -- LiveKit oda adı; katılım token'ı Edge Function'da üretilir (sesli oturum görevi)
  livekit_room text unique,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  -- chat_messages'taki bileşik FK için: mesajın oturumu aynı kulübe ait olmalı
  constraint club_sessions_id_club_unique unique (id, club_id)
);

create index club_sessions_club_starts_idx on public.club_sessions (club_id, starts_at desc);

-- -----------------------------------------------------------------------------
-- chat_messages · Kulüp sohbeti
-- -----------------------------------------------------------------------------
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  session_id uuid,
  -- İstemci bu kolonu yazamaz (GRANT yok); varsayılan olarak oturumdaki kullanıcı atanır.
  sender_id uuid default auth.uid() references public.profiles (id) on delete cascade,
  kind public.message_kind not null default 'text',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint chat_messages_sender_required check (kind = 'system' or sender_id is not null),
  constraint chat_messages_session_same_club
    foreign key (session_id, club_id) references public.club_sessions (id, club_id)
    on delete set null (session_id)
);

create index chat_messages_club_created_idx on public.chat_messages (club_id, created_at desc);

create function private.touch_chat_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end;
$$;

create trigger chat_messages_touch
  before update on public.chat_messages
  for each row execute function private.touch_chat_message();

-- Realtime (Postgres Changes) RLS'e uyar: abone yalnızca okuyabildiği satırları alır.
alter publication supabase_realtime add table public.chat_messages;

-- -----------------------------------------------------------------------------
-- user_blocks · reports (Faz 1: tek dokunuşla engelle/raporla, yalnızca kayıt)
-- -----------------------------------------------------------------------------
create table public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
comment on table public.user_blocks is 'Eşleştirme, birbirini engellemiş kullanıcıları aynı kulübe koymaz.';

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported_user_id uuid references public.profiles (id) on delete set null,
  message_id uuid references public.chat_messages (id) on delete set null,
  club_id uuid references public.clubs (id) on delete set null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now()
);

create index reports_open_idx on public.reports (created_at) where status = 'open';

-- -----------------------------------------------------------------------------
-- RLS yardımcıları (private şeması, API'den çağrılamaz)
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER: club_members politikası kendi tablosunu sorguladığında
-- RLS özyinelemesine girmemek için.
create function private.is_club_member(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = p_club_id
      and m.user_id = (select auth.uid())
      and m.left_at is null
  );
$$;

create function private.shares_club_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.club_members mine
    join public.club_members theirs on theirs.club_id = mine.club_id
    where mine.user_id = (select auth.uid()) and mine.left_at is null
      and theirs.user_id = p_user_id and theirs.left_at is null
  );
$$;

revoke all on function private.is_club_member(uuid) from public;
revoke all on function private.shares_club_with(uuid) from public;
revoke all on function private.handle_new_user() from public;
grant execute on function private.is_club_member(uuid) to authenticated;
grant execute on function private.shares_club_with(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Satır güvenliği (RLS) ve yetkiler
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.titles enable row level security;
alter table public.ratings enable row level security;
alter table public.taste_vectors enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.user_blocks enable row level security;
alter table public.reports enable row level security;

-- Supabase'in varsayılan geniş yetkilerini kaldırıp yalnızca gerekenleri veriyoruz.
revoke all on table
  public.profiles, public.titles, public.ratings, public.taste_vectors, public.clubs,
  public.club_members, public.club_sessions, public.chat_messages, public.user_blocks, public.reports
from anon, authenticated;

-- profiles: kendi profilin + aktif kulüp arkadaşların görünür.
-- Yaş doğrulama ve onboarding alanları istemciye kapalı (yalnızca RPC yazar).
grant select on public.profiles to authenticated;
grant update (username, display_name, bio, avatar_url) on public.profiles to authenticated;
create policy "profiles: read own or club mates" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_club_with(id));
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- titles: katalog herkese açık; yazma yalnızca RPC (import_ratings) ve service_role ile.
grant select on public.titles to authenticated;
create policy "titles: readable" on public.titles
  for select to authenticated
  using (true);

-- ratings: kullanıcı yalnızca kendi puanlarını yönetir.
grant select, insert, update, delete on public.ratings to authenticated;
create policy "ratings: manage own" on public.ratings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- taste_vectors: istemci erişimi yok (politika yok → yalnızca service_role).

-- clubs / club_members / club_sessions: yalnızca aktif üyeler okur; yazma eşleştirme servisinde.
grant select on public.clubs, public.club_members, public.club_sessions to authenticated;
create policy "clubs: members read" on public.clubs
  for select to authenticated
  using (private.is_club_member(id));
create policy "club_members: members read roster" on public.club_members
  for select to authenticated
  using (private.is_club_member(club_id));
create policy "club_sessions: members read" on public.club_sessions
  for select to authenticated
  using (private.is_club_member(club_id));

-- chat_messages: üyeler okur ve yazar; gönderen kendi mesajını düzenler / siler (soft delete).
grant select on public.chat_messages to authenticated;
grant insert (id, club_id, session_id, body) on public.chat_messages to authenticated;
grant update (body, deleted_at) on public.chat_messages to authenticated;
create policy "chat_messages: members read" on public.chat_messages
  for select to authenticated
  using (private.is_club_member(club_id));
create policy "chat_messages: members send" on public.chat_messages
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and kind = 'text' and private.is_club_member(club_id));
create policy "chat_messages: sender edits own" on public.chat_messages
  for update to authenticated
  using (sender_id = (select auth.uid()))
  with check (sender_id = (select auth.uid()));

-- user_blocks: kullanıcı kendi engellerini görür / ekler / kaldırır.
grant select, delete on public.user_blocks to authenticated;
grant insert (blocked_id) on public.user_blocks to authenticated;
create policy "user_blocks: manage own" on public.user_blocks
  for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));

-- reports: kullanıcı rapor oluşturur ve yalnızca kendi raporlarını görür.
grant select on public.reports to authenticated;
grant insert (reported_user_id, message_id, club_id, reason, details) on public.reports to authenticated;
create policy "reports: file own" on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy "reports: read own" on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()));

-- =============================================================================
-- Onboarding RPC'leri
-- =============================================================================

-- FAZ 1 · Yaş doğrulama (simülasyon)
-- İstemcideki mock e-Devlet sağlayıcısının sonucunu profile işler.
-- FAZ 2: Bu fonksiyon kaldırılacak. Gerçek akışta e-Devlet yanıtını sunucuda
-- doğrulayan bir Edge Function, sonucu service_role ile profiles'a yazacak.
create function public.submit_age_verification(p_method public.age_verification_method, p_assertion text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_verified_at timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_method is distinct from 'edevlet_mock' then
    raise exception 'UNSUPPORTED_VERIFICATION_METHOD' using errcode = '22023';
  end if;
  if p_assertion is null or char_length(p_assertion) < 16 then
    raise exception 'INVALID_ASSERTION' using errcode = '22023';
  end if;

  update public.profiles
     set age_verified_at = coalesce(age_verified_at, now()),
         age_verification_method = coalesce(age_verification_method, p_method)
   where id = v_uid
  returning age_verified_at into v_verified_at;

  return v_verified_at;
end;
$$;

-- CSV içe aktarımı (Letterboxd / Netflix). İstemci dosyayı ayrıştırır, en fazla
-- 1000 kayıtlık parçalar halinde gönderir. Fonksiyon başlıkları katalogla eşleştirir
-- (başlık / orijinal ad / alternatif ad + yıl ±1), bulunamayanları kataloğa ekler,
-- puanları yazar. Puanı olmayan kayıt mevcut bir puanı ezmez.
-- p_items: [{ "title": text, "year": int|null, "kind": "movie"|"series",
--             "rating": 0.5..5|null, "watched_on": "YYYY-MM-DD"|null }]
create function public.import_ratings(p_source public.rating_source, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_received integer;
  v_created_titles integer;
  v_saved integer;
  v_rated integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_source = 'manual' then
    raise exception 'INVALID_IMPORT_SOURCE' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'INVALID_IMPORT_PAYLOAD' using errcode = '22023';
  end if;

  v_received := jsonb_array_length(p_items);
  if v_received > 1000 then
    raise exception 'IMPORT_BATCH_TOO_LARGE' using errcode = '22023';
  end if;

  create temporary table import_rows (
    kind public.title_kind not null,
    title text not null,
    release_year smallint,
    search_key text not null,
    rating numeric(2, 1),
    watched_on date,
    title_id bigint
  ) on commit drop;

  -- 1) Temizle: geçersiz yıl/puanı boşalt, puanı en yakın yarım yıldıza yuvarla.
  --    Aynı başlık birden çok kez geldiyse (ör. tekrar izlemeler) puanlı olanı,
  --    sonra en güncelini tut (istemcideki dedupeItems ile aynı kural).
  insert into pg_temp.import_rows (kind, title, release_year, search_key, rating, watched_on)
  select distinct on (x.kind, x.search_key, x.release_year)
         x.kind, x.title, x.release_year, x.search_key, x.rating, x.watched_on
  from (
    select
      case when i.kind = 'series' then 'series' else 'movie' end::public.title_kind as kind,
      left(btrim(i.title), 300) as title,
      case when i.year between 1870 and 2100 then i.year::smallint end as release_year,
      private.normalize_title(left(btrim(i.title), 300)) as search_key,
      case when i.rating between 0.5 and 5 then round(i.rating * 2) / 2 end as rating,
      i.watched_on
    from jsonb_to_recordset(p_items) as i(title text, year integer, kind text, rating numeric, watched_on date)
  ) as x
  where x.search_key is not null
  order by x.kind, x.search_key, x.release_year, (x.rating is null), x.watched_on desc nulls last;

  -- 2) Katalogla eşleştir: tam yıl eşleşmesi > onboarding havuzu > en eski kayıt
  update pg_temp.import_rows r
     set title_id = (
       select t.id
         from public.titles t
        where t.kind = r.kind
          and t.search_keys @> array[r.search_key]
          and (r.release_year is null or t.release_year is null or abs(t.release_year - r.release_year) <= 1)
        order by (t.release_year = r.release_year) desc nulls last, t.onboarding_rank nulls last, t.id
        limit 1
     );

  -- 3) Katalogda olmayanları ekle (TMDB zenginleştirmesi sonraki bir görevde)
  insert into public.titles (kind, title, release_year)
  select r.kind, r.title, r.release_year
    from pg_temp.import_rows r
   where r.title_id is null
  on conflict (kind, dedupe_key) do nothing;
  get diagnostics v_created_titles = row_count;

  update pg_temp.import_rows r
     set title_id = t.id
    from public.titles t
   where r.title_id is null
     and t.kind = r.kind
     and t.dedupe_key = r.search_key || '|' || coalesce(r.release_year::text, '');

  -- 4) Puanları yaz. Farklı adlar aynı başlığa düşebilir (ör. "Kış Uykusu" ve
  --    "Winter Sleep"); ON CONFLICT aynı satırı iki kez güncelleyemeyeceği için tekilleştir.
  insert into public.ratings as cur (user_id, title_id, rating, source, watched_on)
  select distinct on (r.title_id) v_uid, r.title_id, r.rating, p_source, r.watched_on
    from pg_temp.import_rows r
   where r.title_id is not null
   order by r.title_id, r.rating desc nulls last, r.watched_on desc nulls last
  on conflict (user_id, title_id) do update
     set rating = coalesce(excluded.rating, cur.rating),
         source = case when excluded.rating is not null then excluded.source else cur.source end,
         watched_on = coalesce(excluded.watched_on, cur.watched_on);
  get diagnostics v_saved = row_count;

  select count(distinct r.title_id) into v_rated
    from pg_temp.import_rows r
   where r.title_id is not null and r.rating is not null;

  return jsonb_build_object(
    'received', v_received,
    'saved', v_saved,
    'rated', v_rated,
    'created_titles', v_created_titles
  );
end;
$$;

-- Onboarding'i tamamlar. Kuralları sunucuda da uygular: yaş doğrulanmış,
-- profil doldurulmuş ve en az 10 başlık puanlanmış olmalı.
create function public.complete_onboarding()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
  v_rated integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;

  if v_profile.onboarding_completed_at is not null then
    return v_profile.onboarding_completed_at;
  end if;
  if v_profile.age_verified_at is null then
    raise exception 'AGE_VERIFICATION_REQUIRED' using errcode = 'P0001';
  end if;
  if v_profile.username is null or v_profile.display_name is null then
    raise exception 'PROFILE_INCOMPLETE' using errcode = 'P0001';
  end if;

  select count(*) into v_rated
    from public.ratings
   where user_id = v_uid and rating is not null;

  if v_rated < 10 then
    raise exception 'MIN_RATINGS_REQUIRED'
      using errcode = 'P0001', detail = format('%s/10 başlık puanlandı.', v_rated);
  end if;

  update public.profiles
     set onboarding_completed_at = now()
   where id = v_uid
  returning onboarding_completed_at into v_profile.onboarding_completed_at;

  return v_profile.onboarding_completed_at;
end;
$$;

revoke all on function public.submit_age_verification(public.age_verification_method, text) from public, anon;
revoke all on function public.import_ratings(public.rating_source, jsonb) from public, anon;
revoke all on function public.complete_onboarding() from public, anon;
grant execute on function public.submit_age_verification(public.age_verification_method, text) to authenticated;
grant execute on function public.import_ratings(public.rating_source, jsonb) to authenticated;
grant execute on function public.complete_onboarding() to authenticated;
