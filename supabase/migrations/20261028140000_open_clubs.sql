-- =============================================================================
-- Kafadar · Faz 1 · Açık kulüpler
-- =============================================================================
-- Kullanıcılar artık kulübe otomatik yerleştirilmez: açık kulüplere istedikleri
-- gibi katılır ya da kendi kulüplerini kurarlar. Zevk uyumu (taste_similarity)
-- öneri için kullanılır: "sana uygun kulüpler", "sana benzeyen kafadarlar".
--   * Kulüp 1–3 üyeyle 'forming', 4–6 üyeyle 'active', üyesi kalmayınca 'archived'.
--   * En fazla 6 üye (club_members_enforce_capacity), kişi başı en fazla 3 aktif kulüp.
--   * Keşfet akışı için kulüpler, aktif üyelikler ve onboarding'i bitmiş profiller
--     oturum açmış herkese görünür; puanlar ve zevk vektörleri gizli kalır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Otomatik eşleştirmeyi kaldır
-- -----------------------------------------------------------------------------
-- Otomatik eşleştirmenin kurduğu kulüpler (yalnızca geliştirme verisi) silinir.
delete from public.clubs where matching_run_id is not null;

drop function public.run_matching();
drop function private.create_club(uuid[], uuid);
alter table public.clubs drop column matching_run_id;
drop table public.matching_runs;

-- -----------------------------------------------------------------------------
-- 2) Kulüp bilgileri ve durum
-- -----------------------------------------------------------------------------
-- Adı artık kullanıcı yazar: sınır istemcideki createClubSchema ile aynı (3–60).
alter table public.clubs
  drop constraint clubs_name_check,
  add constraint clubs_name_check check (char_length(name) between 3 and 60),
  add column description text check (char_length(description) <= 280),
  add column created_by uuid references public.profiles (id) on delete set null;

create index clubs_listed_idx on public.clubs (created_at desc) where status <> 'archived';

create function private.max_active_clubs()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 3;
$$;

-- Üye sayısı değiştikçe durumu günceller: 0 → archived, 1–3 → forming, 4–6 → active
create function private.sync_club_status()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_club_id uuid;
  v_members integer;
  v_status public.club_status;
begin
  if tg_op = 'DELETE' then
    v_club_id := old.club_id;
  else
    v_club_id := new.club_id;
  end if;

  select count(*) into v_members
    from public.club_members
   where club_id = v_club_id and left_at is null;

  v_status := case
    when v_members = 0 then 'archived'
    when v_members >= 4 then 'active'
    else 'forming'
  end;

  update public.clubs
     set status = v_status,
         archived_at = case when v_status = 'archived' then coalesce(archived_at, now()) end
   where id = v_club_id and status is distinct from v_status;

  return null;
end;
$$;

create trigger club_members_sync_status
  after insert or update of left_at or delete on public.club_members
  for each row execute function private.sync_club_status();

-- -----------------------------------------------------------------------------
-- 3) Zevk vektörleri puanlar değiştikçe güncellenir
-- -----------------------------------------------------------------------------
-- Satır başına değil ifade başına çalışır: CSV içe aktarımındaki 500 satırlık
-- parti, kullanıcı başına tek bir yeniden hesaplama demektir.
create function private.refresh_vectors_for_changed_ratings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_taste_vector(c.user_id)
     from (select distinct user_id from changed_rows) as c;
  return null;
end;
$$;

create trigger ratings_refresh_vectors_on_insert
  after insert on public.ratings
  referencing new table as changed_rows
  for each statement execute function private.refresh_vectors_for_changed_ratings();

create trigger ratings_refresh_vectors_on_update
  after update on public.ratings
  referencing new table as changed_rows
  for each statement execute function private.refresh_vectors_for_changed_ratings();

create trigger ratings_refresh_vectors_on_delete
  after delete on public.ratings
  referencing old table as changed_rows
  for each statement execute function private.refresh_vectors_for_changed_ratings();

-- Mevcut kullanıcıların vektörleri bir kez hesaplanır.
do $$
begin
  perform private.refresh_taste_vector(u.user_id)
     from (select distinct user_id from public.ratings) as u;
end;
$$;

-- Boş vektör boyutlarını popüler başlıklarla doldurur; boyut eklendiyse tüm
-- vektörleri yeniden hesaplar. Ağır bir iştir: pg_cron ile örn. günde bir çalıştırılır.
create function public.rebuild_taste_space()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_added integer;
begin
  v_added := private.refresh_taste_anchors();
  if v_added > 0 then
    perform private.refresh_taste_vector(u.user_id)
       from (select distinct user_id from public.ratings) as u;
  end if;
  return v_added;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4) Okuma kuralları: keşfet akışı herkese açık, puanlar gizli
-- -----------------------------------------------------------------------------
drop policy "clubs: members read" on public.clubs;
create policy "clubs: listed clubs readable" on public.clubs
  for select to authenticated
  using (status <> 'archived');

drop policy "club_members: members read roster" on public.club_members;
create policy "club_members: active memberships readable" on public.club_members
  for select to authenticated
  using (left_at is null or user_id = (select auth.uid()));

drop policy "profiles: read own or club mates" on public.profiles;
create policy "profiles: onboarded profiles readable" on public.profiles
  for select to authenticated
  using (onboarding_completed_at is not null or id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 5) Kulüp kartı: keşfet, kulüplerim ve kulüp sayfasının ortak verisi
-- -----------------------------------------------------------------------------
create type public.club_card as (
  club_id uuid,
  name text,
  description text,
  status public.club_status,
  created_by uuid,
  created_at timestamptz,
  member_count integer,
  is_member boolean,
  -- Kullanıcının üyelerle ortalama uyumu (−1…1); ortak film yoksa null
  compatibility real,
  -- [{ user_id, username, display_name }]: önce kurucu, sonra katılım sırası
  members jsonb
);

create function private.club_fit(p_user_id uuid, p_club_id uuid)
returns real
language sql
stable
set search_path = ''
as $$
  select avg(s.score)::real
    from (
      select private.taste_similarity(p_user_id, m.user_id) as score
        from public.club_members m
       where m.club_id = p_club_id and m.left_at is null and m.user_id <> p_user_id
    ) as s
   where s.score is not null;
$$;

create function private.club_cards(p_user_id uuid, p_club_ids uuid[])
returns setof public.club_card
language sql
stable
set search_path = ''
as $$
  select c.id,
         c.name,
         c.description,
         c.status,
         c.created_by,
         c.created_at,
         (select count(*)::integer from public.club_members m where m.club_id = c.id and m.left_at is null),
         exists (
           select 1 from public.club_members m
            where m.club_id = c.id and m.user_id = p_user_id and m.left_at is null
         ),
         private.club_fit(p_user_id, c.id),
         (select coalesce(jsonb_agg(jsonb_build_object(
                    'user_id', p.id, 'username', p.username, 'display_name', p.display_name
                  ) order by m.user_id = c.created_by desc, m.joined_at, m.user_id), '[]'::jsonb)
            from public.club_members m
            join public.profiles p on p.id = m.user_id
           where m.club_id = c.id and m.left_at is null)
    from public.clubs c
   where c.id = any (p_club_ids) and c.status <> 'archived';
$$;

-- -----------------------------------------------------------------------------
-- 6) Kulüp işlemleri
-- -----------------------------------------------------------------------------
create function private.require_onboarded_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and onboarding_completed_at is not null) then
    raise exception 'ONBOARDING_REQUIRED' using errcode = 'P0001';
  end if;
  return v_uid;
end;
$$;

create function private.active_club_count(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
    from public.club_members m
    join public.clubs c on c.id = m.club_id
   where m.user_id = p_user_id and m.left_at is null and c.status <> 'archived';
$$;

create function public.create_club(p_name text, p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_onboarded_user();
  v_club_id uuid;
begin
  if private.active_club_count(v_uid) >= private.max_active_clubs() then
    raise exception 'CLUB_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  insert into public.clubs (name, description, created_by)
  values (btrim(p_name), nullif(btrim(p_description), ''), v_uid)
  returning id into v_club_id;

  insert into public.club_members (club_id, user_id) values (v_club_id, v_uid);
  return v_club_id;
end;
$$;

create function public.join_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_onboarded_user();
  v_status public.club_status;
begin
  -- Eşzamanlı katılımlarda kapasite ve sınır kontrolleri tutarlı kalsın
  select status into v_status from public.clubs where id = p_club_id for update;
  if not found or v_status = 'archived' then
    raise exception 'CLUB_NOT_FOUND' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.club_members
     where club_id = p_club_id and user_id = v_uid and left_at is null
  ) then
    return;
  end if;

  if private.active_club_count(v_uid) >= private.max_active_clubs() then
    raise exception 'CLUB_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.club_members m
     where m.club_id = p_club_id and m.left_at is null and private.is_blocked_pair(m.user_id, v_uid)
  ) then
    raise exception 'CLUB_HAS_BLOCKED_MEMBER' using errcode = 'P0001';
  end if;

  -- Daha önce ayrıldıysa üyelik yeniden açılır; doluysa kapasite tetikleyicisi CLUB_FULL fırlatır.
  insert into public.club_members (club_id, user_id)
  values (p_club_id, v_uid)
  on conflict (club_id, user_id) do update
    set left_at = null, joined_at = now();
end;
$$;

create function public.leave_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  update public.club_members
     set left_at = now()
   where club_id = p_club_id and user_id = v_uid and left_at is null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7) Öneriler ve kartlar
-- -----------------------------------------------------------------------------
-- Katılabileceğin kulüpler: dolu olmayan, üyesi olmadığın, engellediğin ya da
-- seni engelleyen kimsenin bulunmadığı kulüpler; önce en uyumlu olanlar.
create function public.get_club_recommendations(p_limit integer default 20)
returns setof public.club_card
language sql
stable
security definer
set search_path = ''
as $$
  select cards.*
    from private.club_cards(
      (select auth.uid()),
      array(
        select c.id
          from public.clubs c
         where c.status <> 'archived'
           and (select count(*) from public.club_members m where m.club_id = c.id and m.left_at is null) < 6
           and not exists (
             select 1 from public.club_members m
              where m.club_id = c.id and m.left_at is null
                and (m.user_id = (select auth.uid()) or private.is_blocked_pair(m.user_id, (select auth.uid())))
           )
      )
    ) as cards
   order by cards.compatibility desc nulls last, cards.member_count desc, cards.created_at desc
   limit greatest(1, least(p_limit, 50));
$$;

create function public.get_my_clubs()
returns setof public.club_card
language sql
stable
security definer
set search_path = ''
as $$
  select cards.*
    from private.club_cards(
      (select auth.uid()),
      array(
        select m.club_id from public.club_members m
         where m.user_id = (select auth.uid()) and m.left_at is null
      )
    ) as cards
   order by cards.created_at desc;
$$;

create function public.get_club(p_club_id uuid)
returns setof public.club_card
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.club_cards((select auth.uid()), array[p_club_id]);
$$;

-- Zevki sana en çok benzeyen kullanıcılar (önce vektörce yakın 40 kişi, sonra kesin skor).
create function public.get_similar_people(p_limit integer default 12)
returns table (user_id uuid, username text, display_name text, bio text, compatibility real)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select tv.user_id, tv.embedding
      from public.taste_vectors tv
     where tv.user_id = (select auth.uid())
  ), nearest as (
    select tv.user_id
      from public.taste_vectors tv
     cross join me
      join public.profiles p on p.id = tv.user_id and p.onboarding_completed_at is not null
     where tv.user_id <> me.user_id
       and not private.is_blocked_pair(tv.user_id, me.user_id)
     order by tv.embedding operator(extensions.<=>) me.embedding
     limit 40
  )
  select p.id, p.username, p.display_name, p.bio, s.score
    from nearest n
    join public.profiles p on p.id = n.user_id
   cross join lateral (select private.taste_similarity((select auth.uid()), n.user_id) as score) as s
   where s.score is not null and s.score > 0
   order by s.score desc, p.id
   limit greatest(1, least(p_limit, 30));
$$;

create function public.person_compatibility(p_user_id uuid)
returns real
language sql
stable
security definer
set search_path = ''
as $$
  select private.taste_similarity((select auth.uid()), p_user_id);
$$;

-- -----------------------------------------------------------------------------
-- Yetkiler
-- -----------------------------------------------------------------------------
revoke all on function
  private.max_active_clubs(),
  private.sync_club_status(),
  private.refresh_vectors_for_changed_ratings(),
  private.club_fit(uuid, uuid),
  private.club_cards(uuid, uuid[]),
  private.require_onboarded_user(),
  private.active_club_count(uuid)
from public;

revoke all on function public.rebuild_taste_space() from public, anon, authenticated;
grant execute on function public.rebuild_taste_space() to service_role;

revoke all on function
  public.create_club(text, text),
  public.join_club(uuid),
  public.leave_club(uuid),
  public.get_club_recommendations(integer),
  public.get_my_clubs(),
  public.get_club(uuid),
  public.get_similar_people(integer),
  public.person_compatibility(uuid)
from public, anon;

grant execute on function
  public.create_club(text, text),
  public.join_club(uuid),
  public.leave_club(uuid),
  public.get_club_recommendations(integer),
  public.get_my_clubs(),
  public.get_club(uuid),
  public.get_similar_people(integer),
  public.person_compatibility(uuid)
to authenticated;
