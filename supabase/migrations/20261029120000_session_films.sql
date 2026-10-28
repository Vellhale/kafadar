-- =============================================================================
-- Oturumun filmi
-- =============================================================================
-- Oturum planlanırken kulübün izleyip konuşacağı film seçilir (club_sessions.title_id
-- ilk şemadan beri vardı, kullanılmıyordu). Katalogda yoksa üye filmi ekler.
--
-- "İzledi" bilgisi ratings tablosundan gelir: filme puan veren ya da "izlendi" diye
-- kaydeden (Letterboxd / Netflix içe aktarımı dahil) üye izlemiş sayılır; uygulamadaki
-- "İzledim" de ratings'e yazar. Kulüp arkadaşları yalnızca o oturumun filmini kimin
-- izlediğini görür; puanların kendisi gizli kalır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Katalogda arama: Türkçe karakter ve aksan duyarsız, başlık / orijinal ad /
-- alternatif adlarda geçen; önce tam eşleşme, sonra baştan eşleşme, sonra havuz sırası.
-- Katalog küçükken tarama yeterli; büyüyünce pg_trgm indeksi eklenir.
-- -----------------------------------------------------------------------------
create function public.search_titles(p_query text, p_limit integer default 20)
returns setof public.titles
language sql
stable
security definer
set search_path = ''
as $$
  with q as (select private.normalize_title(p_query) as key)
  select t.*
    from public.titles t, q
   where q.key is not null
     and exists (select 1 from unnest(t.search_keys) as k(key) where k.key like '%' || q.key || '%')
   order by
     exists (select 1 from unnest(t.search_keys) as k(key) where k.key = q.key) desc,
     exists (select 1 from unnest(t.search_keys) as k(key) where k.key like q.key || '%') desc,
     t.onboarding_rank nulls last,
     t.title
   limit greatest(1, least(p_limit, 50));
$$;

-- -----------------------------------------------------------------------------
-- Kataloğa film ekleme (yalnızca ad, isteğe bağlı yıl). Aynı ad ve yıl zaten varsa
-- onun kimliği döner (titles_dedupe_unique). Faz 2'de TMDB eşleştirmesi gelir.
-- -----------------------------------------------------------------------------
create function public.add_title(p_title text, p_release_year integer default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := btrim(p_title);
  v_id bigint;
begin
  perform private.require_onboarded_user();

  if char_length(v_title) not between 1 and 300 or private.normalize_title(v_title) is null then
    raise exception 'INVALID_TITLE' using errcode = 'P0001';
  end if;
  if p_release_year is not null and p_release_year not between 1870 and extract(year from now())::integer + 1 then
    raise exception 'INVALID_TITLE_YEAR' using errcode = 'P0001';
  end if;

  insert into public.titles (kind, title, release_year)
  values ('movie', v_title, p_release_year::smallint)
  on conflict (kind, dedupe_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
      from public.titles
     where kind = 'movie'
       and dedupe_key = coalesce(private.normalize_title(v_title), '') || '|' || coalesce(p_release_year::text, '');
  end if;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Oturum planlarken film (isteğe bağlı). Parametre eklendiği için fonksiyon
-- yeniden kurulur; kurallar 20261028200000_session_scheduling.sql ile aynı.
-- -----------------------------------------------------------------------------
drop function public.schedule_session(uuid, timestamptz, integer, text);

create function public.schedule_session(
  p_club_id uuid,
  p_starts_at timestamptz,
  p_duration_minutes integer default 60,
  p_topic text default null,
  p_title_id bigint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status public.club_status;
  v_rules record;
  v_session_id uuid := gen_random_uuid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  -- Aynı anda iki üye planlarsa "tek yaklaşan oturum" kuralı bozulmasın
  select status into v_status from public.clubs where id = p_club_id for update;
  if not found or not private.is_club_member(p_club_id) then
    raise exception 'NOT_CLUB_MEMBER' using errcode = 'P0001';
  end if;
  if v_status <> 'active' then
    raise exception 'CLUB_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  select * into v_rules from private.session_rules();
  if p_starts_at < now() + v_rules.min_lead then
    raise exception 'SESSION_TOO_SOON' using errcode = 'P0001';
  end if;
  if p_starts_at > now() + v_rules.max_ahead then
    raise exception 'SESSION_TOO_FAR' using errcode = 'P0001';
  end if;

  if p_title_id is not null and not exists (select 1 from public.titles where id = p_title_id) then
    raise exception 'TITLE_NOT_FOUND' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.club_sessions s
     where s.club_id = p_club_id
       and s.status in ('scheduled', 'live')
       and s.starts_at + make_interval(mins => s.duration_minutes) > now()
  ) then
    raise exception 'SESSION_ALREADY_SCHEDULED' using errcode = 'P0001';
  end if;

  insert into public.club_sessions (id, club_id, starts_at, duration_minutes, livekit_room, created_by, topic, title_id)
  values (
    v_session_id,
    p_club_id,
    p_starts_at,
    p_duration_minutes::smallint,
    'kafadar-' || v_session_id,
    v_uid,
    nullif(btrim(p_topic), ''),
    p_title_id
  );
  return v_session_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Oturumun filmini izlemiş aktif üyeler. Yalnızca kulüp üyeleri sorgulayabilir;
-- puan değil, yalnızca kullanıcı kimliği döner.
-- -----------------------------------------------------------------------------
create function public.get_session_watchers(p_session_id uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id
    from public.club_sessions s
    join public.club_members m on m.club_id = s.club_id and m.left_at is null
    join public.ratings r on r.user_id = m.user_id and r.title_id = s.title_id
   where s.id = p_session_id
     and private.is_club_member(s.club_id);
$$;

revoke all on function
  public.search_titles(text, integer),
  public.add_title(text, integer),
  public.schedule_session(uuid, timestamptz, integer, text, bigint),
  public.get_session_watchers(uuid)
from public, anon;

grant execute on function
  public.search_titles(text, integer),
  public.add_title(text, integer),
  public.schedule_session(uuid, timestamptz, integer, text, bigint),
  public.get_session_watchers(uuid)
to authenticated;
