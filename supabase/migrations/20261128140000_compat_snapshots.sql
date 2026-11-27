-- =============================================================================
-- Kafadar · Uyum anlık görüntüleri
-- =============================================================================
-- Uyum skoru o anki puanlardan hesaplanır; puanlar sonradan değişebildiği için
-- geçmişteki bir andaki skor yeniden hesaplanamaz. Saha çalışmasında skor,
-- sonucu (oturuma katılım, kulüpte kalma) ölçmeden önce kaydedilmiş olmalı.
-- Bu yüzden iki anda kulübün o anki üyeleri için görüntü alınır:
--   * her üyelik olayında (membership_events'e satır yazıldığında),
--   * her oturum başladığında (pg_cron her dakika bakar).
--
-- Bir görüntüde:
--   * compat_snapshot_members  üye başına kulübe uyum skoru (diğer üyelerle
--     tanımlı ikili skorların ortalaması), tanımlı ikili sayısı, puan sayıları
--   * compat_snapshot_pairs    her üye çifti için ikili skor ve ortak başlık sayısı
--
-- Üyelik olay günlüğü gibi kişi yerine araştırma kimliği yazılır ve istemci
-- rolleri tablolara erişemez. Hesap silinince görüntüler kalır, kimlik eşlemesi
-- gider.
-- =============================================================================

create type public.compat_snapshot_reason as enum ('membership_event', 'session_start');

create table public.compat_snapshots (
  id bigint generated always as identity primary key,
  club_id uuid not null references public.clubs (id) on delete cascade,
  reason public.compat_snapshot_reason not null,
  membership_event_id bigint references public.membership_events (id) on delete cascade,
  session_id uuid references public.club_sessions (id) on delete cascade,
  taken_at timestamptz not null default now(),
  member_count integer not null check (member_count between 1 and 6),
  constraint compat_snapshots_source check (
    (reason = 'membership_event' and membership_event_id is not null and session_id is null)
    or (reason = 'session_start' and session_id is not null and membership_event_id is null)
  )
);

-- Olay ve oturum başına tek görüntü: üst üste binen iki çalışma ikinci kez yazamaz
create unique index compat_snapshots_event_idx on public.compat_snapshots (membership_event_id)
  where membership_event_id is not null;
create unique index compat_snapshots_session_idx on public.compat_snapshots (session_id)
  where session_id is not null;
create index compat_snapshots_club_idx on public.compat_snapshots (club_id, taken_at);

create table public.compat_snapshot_members (
  snapshot_id bigint not null references public.compat_snapshots (id) on delete cascade,
  research_id uuid not null,
  -- Diğer üyelerle tanımlı ikili skorların ortalaması; hiçbiri tanımlı değilse null
  club_fit real check (club_fit between -1 and 1),
  defined_pairs integer not null check (defined_pairs between 0 and 5),
  -- Puanlı başlık sayısı ve bunların içe aktarılanları (Letterboxd / Netflix)
  rated_count integer not null check (rated_count >= 0),
  imported_count integer not null check (imported_count >= 0),
  primary key (snapshot_id, research_id)
);

create index compat_snapshot_members_research_idx on public.compat_snapshot_members (research_id);

create table public.compat_snapshot_pairs (
  snapshot_id bigint not null references public.compat_snapshots (id) on delete cascade,
  research_a uuid not null,
  research_b uuid not null,
  -- 3'ten az ortak başlıkta ya da sapmasız puanlarda tanımsız (null)
  score real check (score between -1 and 1),
  shared_titles integer not null check (shared_titles >= 0),
  primary key (snapshot_id, research_a, research_b),
  constraint compat_snapshot_pairs_ordered check (research_a < research_b)
);

alter table public.compat_snapshots enable row level security;
alter table public.compat_snapshot_members enable row level security;
alter table public.compat_snapshot_pairs enable row level security;
revoke all on public.compat_snapshots, public.compat_snapshot_members, public.compat_snapshot_pairs from anon, authenticated;
revoke all on sequence public.compat_snapshots_id_seq from anon, authenticated;

-- -----------------------------------------------------------------------------
-- İkili skor ve ortak başlık sayısı
-- -----------------------------------------------------------------------------
-- Skor private.taste_similarity ile aynı formüldür (20261028100000_matching.sql):
-- taban çizgisinden sapmaların kosinüs benzerliği × n / (n + 10); 3'ten az ortak
-- başlıkta tanımsız. Ortak başlık sayısı skor tanımsızken de döner.
create function private.taste_pair_stats(p_a uuid, p_b uuid, out score real, out shared_titles integer)
language sql
stable
set search_path = ''
as $$
  with base as (
    select private.taste_baseline(p_a) as a, private.taste_baseline(p_b) as b
  ), pairs as (
    select ra.rating::double precision - base.a as x,
           rb.rating::double precision - base.b as y
    from public.ratings ra
    join public.ratings rb on rb.title_id = ra.title_id and rb.user_id = p_b and rb.rating is not null
    cross join base
    where ra.user_id = p_a and ra.rating is not null
  )
  select case
           when count(*) < 3 or sum(x * x) = 0 or sum(y * y) = 0 then null
           else (sum(x * y) / sqrt(sum(x * x) * sum(y * y)) * count(*) / (count(*) + 10.0))::real
         end,
         count(*)::integer
  from pairs;
$$;

-- -----------------------------------------------------------------------------
-- Görüntü alma
-- -----------------------------------------------------------------------------
-- Kulübün o anki aktif üyeleri için görüntü yazar. p_exclude_user: hesabı
-- silinmekte olan, üyelik satırı henüz duran kişi. Aktif üye yoksa ya da aynı
-- olay / oturum için görüntü zaten varsa bir şey yazmaz.
create function private.take_compat_snapshot(
  p_club_id uuid,
  p_reason public.compat_snapshot_reason,
  p_membership_event_id bigint default null,
  p_session_id uuid default null,
  p_exclude_user uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_members uuid[];
  v_snapshot_id bigint;
begin
  select coalesce(array_agg(m.user_id order by m.user_id), '{}')
    into v_members
    from public.club_members m
   where m.club_id = p_club_id and m.left_at is null and m.user_id is distinct from p_exclude_user;

  if cardinality(v_members) = 0 then
    return null;
  end if;

  insert into public.compat_snapshots (club_id, reason, membership_event_id, session_id, member_count)
  values (p_club_id, p_reason, p_membership_event_id, p_session_id, cardinality(v_members))
  on conflict do nothing
  returning id into v_snapshot_id;

  if v_snapshot_id is null then
    return null;
  end if;

  with people as (
    select u.user_id, private.research_id_for(u.user_id) as research_id
      from unnest(v_members) as u (user_id)
  ), pairs as (
    select a.user_id as user_a, b.user_id as user_b,
           a.research_id as research_a, b.research_id as research_b,
           s.score, s.shared_titles
      from people a
      join people b on a.user_id < b.user_id
      cross join lateral private.taste_pair_stats(a.user_id, b.user_id) as s
  ), written as (
    insert into public.compat_snapshot_pairs (snapshot_id, research_a, research_b, score, shared_titles)
    select v_snapshot_id,
           least(p.research_a, p.research_b),
           greatest(p.research_a, p.research_b),
           p.score,
           p.shared_titles
      from pairs p
  )
  insert into public.compat_snapshot_members (snapshot_id, research_id, club_fit, defined_pairs, rated_count, imported_count)
  select v_snapshot_id,
         pe.research_id,
         (select avg(p.score)::real from pairs p where pe.user_id in (p.user_a, p.user_b)),
         (select count(p.score)::integer from pairs p where pe.user_id in (p.user_a, p.user_b)),
         (select count(*)::integer from public.ratings r where r.user_id = pe.user_id and r.rating is not null),
         (select count(*)::integer from public.ratings r
           where r.user_id = pe.user_id and r.rating is not null and r.source <> 'manual')
    from people pe;

  return v_snapshot_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Üyelik olayında
-- -----------------------------------------------------------------------------
create function private.snapshot_on_membership_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exclude uuid;
begin
  if new.backfilled then
    return null;
  end if;

  -- Hesap silme olayı profil silinmeden önce yazılır: üyelik satırı hâlâ durur
  if new.event = 'account_deleted' then
    select user_id into v_exclude from public.research_ids where research_id = new.research_id;
  end if;

  perform private.take_compat_snapshot(new.club_id, 'membership_event', new.id, null, v_exclude);
  return null;
end;
$$;

create trigger membership_events_snapshot
  after insert on public.membership_events
  for each row execute function private.snapshot_on_membership_event();

-- -----------------------------------------------------------------------------
-- Oturum başlangıcında
-- -----------------------------------------------------------------------------
-- Başlamış ve henüz bitmemiş, iptal edilmemiş, görüntüsü alınmamış oturumlar.
-- pg_cron her dakika çalıştırır; alınan görüntü sayısını döner. Zamanlayıcı
-- oturumun tamamı boyunca çalışmazsa o oturumun görüntüsü alınmaz (taken_at
-- gecikmeyi gösterir).
create function private.snapshot_started_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session record;
  v_taken integer := 0;
begin
  for v_session in
    select s.id, s.club_id
      from public.club_sessions s
     where s.status <> 'cancelled'
       and s.starts_at <= now()
       and s.starts_at + make_interval(mins => s.duration_minutes) > now()
       and not exists (select 1 from public.compat_snapshots c where c.session_id = s.id)
     order by s.starts_at
       for update of s skip locked
  loop
    if private.take_compat_snapshot(v_session.club_id, 'session_start', null, v_session.id) is not null then
      v_taken := v_taken + 1;
    end if;
  end loop;
  return v_taken;
end;
$$;

revoke all on function
  private.taste_pair_stats(uuid, uuid),
  private.take_compat_snapshot(uuid, public.compat_snapshot_reason, bigint, uuid, uuid),
  private.snapshot_on_membership_event(),
  private.snapshot_started_sessions()
from public;

-- pg_cron yalnızca Supabase'te vardır (PGlite testlerinde yok; fonksiyon doğrudan çağrılır)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Aynı adla yeniden zamanlamak işi günceller
    perform cron.schedule('kafadar-session-snapshots', '* * * * *', 'select private.snapshot_started_sessions()');
  end if;
end;
$$;
