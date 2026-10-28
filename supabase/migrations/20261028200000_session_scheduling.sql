-- =============================================================================
-- Kafadar · Faz 1 · Oturum planlama
-- =============================================================================
-- club_sessions tablosu ilk şemada kuruldu (45–60 dk CHECK, livekit_room).
-- Bu dosya üyelerin oturum planlamasını ve iptal etmesini sağlar:
--   * Yalnızca aktif (4–6 üyeli) kulübün üyesi planlayabilir.
--   * Başlangıç en erken 15 dakika, en geç 30 gün sonra.
--   * Kulübün aynı anda tek bir yaklaşan oturumu olur.
--   * Oturumu yalnızca planlayan, başlamadan iptal edebilir.
-- Sesli odaya katılma (LiveKit token'ı) ayrı bir Edge Function'la gelecek;
-- "canlı" ve "bitti" durumları şimdilik zamandan türetilir.
-- =============================================================================

alter table public.club_sessions
  add column created_by uuid references public.profiles (id) on delete set null,
  add column topic text check (char_length(topic) between 1 and 80);

-- İstemcideki SESSION_* sabitleriyle aynı (features/sessions/constants.ts)
create function private.session_rules()
returns table (min_lead interval, max_ahead interval)
language sql
immutable
set search_path = ''
as $$
  select interval '15 minutes', interval '30 days';
$$;

create function public.schedule_session(
  p_club_id uuid,
  p_starts_at timestamptz,
  p_duration_minutes integer default 60,
  p_topic text default null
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

  if exists (
    select 1 from public.club_sessions s
     where s.club_id = p_club_id
       and s.status in ('scheduled', 'live')
       and s.starts_at + make_interval(mins => s.duration_minutes) > now()
  ) then
    raise exception 'SESSION_ALREADY_SCHEDULED' using errcode = 'P0001';
  end if;

  insert into public.club_sessions (id, club_id, starts_at, duration_minutes, livekit_room, created_by, topic)
  values (
    v_session_id,
    p_club_id,
    p_starts_at,
    p_duration_minutes::smallint,
    'kafadar-' || v_session_id,
    v_uid,
    nullif(btrim(p_topic), '')
  );
  return v_session_id;
end;
$$;

create function public.cancel_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.club_sessions%rowtype;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_session from public.club_sessions where id = p_session_id for update;
  if not found or not private.is_club_member(v_session.club_id) or v_session.status = 'cancelled' then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_session.created_by is distinct from v_uid then
    raise exception 'NOT_SESSION_OWNER' using errcode = 'P0001';
  end if;
  if v_session.status <> 'scheduled' or v_session.starts_at <= now() then
    raise exception 'SESSION_ALREADY_STARTED' using errcode = 'P0001';
  end if;

  update public.club_sessions set status = 'cancelled' where id = p_session_id;
end;
$$;

revoke all on function private.session_rules() from public;
revoke all on function public.schedule_session(uuid, timestamptz, integer, text) from public, anon;
revoke all on function public.cancel_session(uuid) from public, anon;
grant execute on function public.schedule_session(uuid, timestamptz, integer, text) to authenticated;
grant execute on function public.cancel_session(uuid) to authenticated;
