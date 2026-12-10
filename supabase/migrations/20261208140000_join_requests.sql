-- =============================================================================
-- Kafadar · Katılma istekleri ve moderatörler
-- =============================================================================
-- Kulüp kurucusu kulübü iki biçimde açabilir:
--   * open      herkes doğrudan katılır (eski davranış)
--   * approval  katılmak isteyen istek gönderir; kurucu ya da moderatör kabul
--               ederse üye olur
-- Sütunun varsayılanı 'open'dır: var olan kulüpler ve eski uygulama sürümleri
-- etkilenmez. Uygulama yeni kulüp kurarken varsayılan olarak 'approval' seçer.
--
-- Roller:
--   * Kulübü yöneten (owner): kurucu kulüpteyse kurucu, ayrıldıysa en eski
--     üye. Katılım biçimini değiştirir, moderatör atar.
--   * Moderatör: yönetenin atadığı üye. Yönetenle birlikte istekleri yanıtlar.
-- Kulüpten ayrılan üyenin moderatörlüğü düşer.
--
-- Yeni istek gelince yönetene ve moderatörlere, istek kabul edilince isteyen
-- kişiye bildirim gider (pg_net yalnızca Supabase'te vardır).
-- =============================================================================

create type public.club_join_policy as enum ('open', 'approval');
create type public.club_member_role as enum ('member', 'moderator');
create type public.join_request_status as enum ('pending', 'accepted', 'declined', 'cancelled');

alter table public.clubs add column join_policy public.club_join_policy not null default 'open';
alter table public.club_members add column role public.club_member_role not null default 'member';

-- Reddedilen istekten sonra aynı kulübe yeniden istek göndermek için beklenen süre
create function private.join_request_cooldown()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '7 days' $$;

-- -----------------------------------------------------------------------------
-- club_join_requests
-- -----------------------------------------------------------------------------
create table public.club_join_requests (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- İstemcide JOIN_NOTE_MAX_LENGTH ile aynı (src/features/clubs/constants.ts)
  note text check (char_length(note) <= 200),
  status public.join_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);

-- Kişi başına kulüp başına tek bekleyen istek
create unique index club_join_requests_pending_idx
  on public.club_join_requests (club_id, user_id) where status = 'pending';
create index club_join_requests_user_idx on public.club_join_requests (user_id, created_at desc);

alter table public.club_join_requests enable row level security;
revoke all on public.club_join_requests from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Roller
-- -----------------------------------------------------------------------------
-- Kulübü yöneten: kurucu kulüpteyse kurucu, değilse en eski aktif üye
create function private.club_owner(p_club_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id
    from public.club_members m
    join public.clubs c on c.id = m.club_id
   where m.club_id = p_club_id and m.left_at is null
   order by m.user_id = c.created_by desc, m.joined_at, m.user_id
   limit 1;
$$;

-- İstekleri yanıtlayabilenler: yöneten ve moderatörler
create function private.can_moderate(p_club_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and (
    p_user_id = private.club_owner(p_club_id)
    or exists (
      select 1 from public.club_members m
       where m.club_id = p_club_id and m.user_id = p_user_id and m.left_at is null and m.role = 'moderator'
    )
  );
$$;

-- -----------------------------------------------------------------------------
-- Bildirim
-- -----------------------------------------------------------------------------
-- Kişilerin telefonlarına bildirim. pg_net yoksa (PGlite testleri) sessizce geçer.
-- Kanal, uygulamada var olan oturum kanalıdır (features/notifications/push.ts).
create function private.push_to_users(p_user_ids uuid[], p_title text, p_body text, p_url text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_messages jsonb;
  v_total integer;
  v_offset integer := 0;
begin
  if not exists (
    select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'net' and p.proname = 'http_post'
  ) then
    return 0;
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'to', t.token, 'title', p_title, 'body', p_body,
               'data', jsonb_build_object('url', p_url),
               'channelId', 'oturumlar', 'sound', 'default'
             )
             order by t.token
           ),
           '[]'::jsonb
         )
    into v_messages
    from public.push_tokens t
   where t.user_id = any (p_user_ids);

  -- Expo istek başına en fazla 100 bildirim kabul eder
  v_total := jsonb_array_length(v_messages);
  while v_offset < v_total loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := (
        select jsonb_agg(batch.message order by batch.position)
          from jsonb_array_elements(v_messages) with ordinality as batch (message, position)
         where batch.position > v_offset and batch.position <= v_offset + 100
      ),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json')
    );
    v_offset := v_offset + 100;
  end loop;
  return v_total;
end;
$$;

-- -----------------------------------------------------------------------------
-- Kulüp kartı: katılım biçimi, rolüm, isteğim ve bekleyen istek sayısı
-- -----------------------------------------------------------------------------
alter type public.club_card
  add attribute join_policy public.club_join_policy,
  -- 'owner' | 'moderator' | 'member'; üye değilse null
  add attribute my_role text,
  -- Üye değilken son isteğin: 'pending' ya da (bekleme süresi içinde) 'declined'
  add attribute my_request text,
  -- Yalnızca yönetene ve moderatörlere; diğerlerine 0
  add attribute pending_requests integer;

-- 20261101140000_avatars.sql'deki kart; yeni alanlar ve üyelerin rolü eklendi
create or replace function private.club_cards(p_user_id uuid, p_club_ids uuid[])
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
         me.user_id is not null,
         private.club_fit(p_user_id, c.id),
         (select coalesce(jsonb_agg(jsonb_build_object(
                    'user_id', p.id, 'username', p.username, 'display_name', p.display_name,
                    'avatar_path', p.avatar_path,
                    'role', case when m.user_id = owner.id then 'owner' else m.role::text end
                  ) order by m.user_id = c.created_by desc, m.joined_at, m.user_id), '[]'::jsonb)
            from public.club_members m
            join public.profiles p on p.id = m.user_id
           where m.club_id = c.id and m.left_at is null),
         c.join_policy,
         case
           when me.user_id is null then null
           when me.user_id = owner.id then 'owner'
           else me.role::text
         end,
         case when me.user_id is null then (
           select r.status::text
             from public.club_join_requests r
            where r.club_id = c.id and r.user_id = p_user_id
              and (r.status = 'pending'
                   or (r.status = 'declined' and r.decided_at > now() - private.join_request_cooldown()))
            order by r.created_at desc
            limit 1
         ) end,
         case when me.user_id is not null and (me.user_id = owner.id or me.role = 'moderator') then (
           select count(*)::integer
             from public.club_join_requests r
            where r.club_id = c.id and r.status = 'pending'
              and not private.is_blocked_pair(r.user_id, p_user_id)
         ) else 0 end
    from public.clubs c
    cross join lateral (select private.club_owner(c.id) as id) as owner
    left join public.club_members me
      on me.club_id = c.id and me.user_id = p_user_id and me.left_at is null
   where c.id = any (p_club_ids) and c.status <> 'archived';
$$;

-- -----------------------------------------------------------------------------
-- Kulüp kurma: katılım biçimi seçilebilir
-- -----------------------------------------------------------------------------
drop function public.create_club(text, text);

create function public.create_club(
  p_name text,
  p_description text default null,
  p_join_policy public.club_join_policy default 'open'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_onboarded_user();
  v_club_id uuid;
begin
  if private.active_club_count(v_uid) >= private.max_active_clubs(v_uid) then
    raise exception 'CLUB_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  insert into public.clubs (name, description, created_by, join_policy)
  values (btrim(p_name), nullif(btrim(p_description), ''), v_uid, coalesce(p_join_policy, 'open'))
  returning id into v_club_id;

  insert into public.club_members (club_id, user_id) values (v_club_id, v_uid);
  return v_club_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Doğrudan katılma: yalnızca herkese açık kulüplerde
-- -----------------------------------------------------------------------------
-- 20261029090000_ad_rewards.sql'deki gövde; onaylı kulüp kontrolü ve isteğin kapanması eklendi
create or replace function public.join_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_onboarded_user();
  v_status public.club_status;
  v_policy public.club_join_policy;
begin
  -- Eşzamanlı katılımlarda kapasite ve sınır kontrolleri tutarlı kalsın
  select status, join_policy into v_status, v_policy from public.clubs where id = p_club_id for update;
  if not found or v_status = 'archived' then
    raise exception 'CLUB_NOT_FOUND' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.club_members
     where club_id = p_club_id and user_id = v_uid and left_at is null
  ) then
    return;
  end if;

  if v_policy = 'approval' then
    raise exception 'JOIN_REQUIRES_APPROVAL' using errcode = 'P0001';
  end if;

  if private.active_club_count(v_uid) >= private.max_active_clubs(v_uid) then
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
    set left_at = null, joined_at = now(), role = 'member';

  -- Kulüp sonradan herkese açıldıysa bekleyen istek kendiliğinden kapanır
  update public.club_join_requests
     set status = 'accepted', decided_at = now()
   where club_id = p_club_id and user_id = v_uid and status = 'pending';
end;
$$;

-- 20261028140000_open_clubs.sql'deki gövde; ayrılanın moderatörlüğü düşer
create or replace function public.leave_club(p_club_id uuid)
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
     set left_at = now(), role = 'member'
   where club_id = p_club_id and user_id = v_uid and left_at is null;
end;
$$;

-- -----------------------------------------------------------------------------
-- İstek gönderme ve geri çekme
-- -----------------------------------------------------------------------------
create function public.request_to_join(p_club_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_onboarded_user();
  v_status public.club_status;
  v_policy public.club_join_policy;
  v_name text;
  v_note text := nullif(btrim(p_note), '');
  v_requester text;
  v_moderators uuid[];
begin
  select status, join_policy, name into v_status, v_policy, v_name from public.clubs where id = p_club_id for update;
  if not found or v_status = 'archived' then
    raise exception 'CLUB_NOT_FOUND' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.club_members where club_id = p_club_id and user_id = v_uid and left_at is null
  ) then
    return;
  end if;

  -- Kulüp herkese açıksa istek yerine doğrudan katılınır
  if v_policy = 'open' then
    perform public.join_club(p_club_id);
    return;
  end if;

  if exists (
    select 1 from public.club_join_requests where club_id = p_club_id and user_id = v_uid and status = 'pending'
  ) then
    return;
  end if;

  if char_length(coalesce(v_note, '')) > 200 then
    raise exception 'INVALID_JOIN_NOTE' using errcode = 'P0001';
  end if;
  if private.active_club_count(v_uid) >= private.max_active_clubs(v_uid) then
    raise exception 'CLUB_LIMIT_REACHED' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.club_members m
     where m.club_id = p_club_id and m.left_at is null and private.is_blocked_pair(m.user_id, v_uid)
  ) then
    raise exception 'CLUB_HAS_BLOCKED_MEMBER' using errcode = 'P0001';
  end if;
  if (select count(*) from public.club_members m where m.club_id = p_club_id and m.left_at is null) >= 6 then
    raise exception 'CLUB_FULL' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.club_join_requests
     where club_id = p_club_id and user_id = v_uid and status = 'declined'
       and decided_at > now() - private.join_request_cooldown()
  ) then
    raise exception 'JOIN_REQUEST_DECLINED' using errcode = 'P0001';
  end if;
  if (select count(*) from public.club_join_requests where user_id = v_uid and status = 'pending') >= 10 then
    raise exception 'TOO_MANY_JOIN_REQUESTS' using errcode = 'P0001';
  end if;

  insert into public.club_join_requests (club_id, user_id, note) values (p_club_id, v_uid, v_note);

  select coalesce(p.display_name, p.username, 'Biri') into v_requester from public.profiles p where p.id = v_uid;
  select array_agg(m.user_id) into v_moderators
    from public.club_members m
   where m.club_id = p_club_id and m.left_at is null and private.can_moderate(p_club_id, m.user_id);
  perform private.push_to_users(
    v_moderators, v_name, v_requester || ' kulübe katılmak istiyor', '/club/' || p_club_id
  );
end;
$$;

create function public.cancel_join_request(p_club_id uuid)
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
  update public.club_join_requests
     set status = 'cancelled', decided_at = now()
   where club_id = p_club_id and user_id = v_uid and status = 'pending';
end;
$$;

-- -----------------------------------------------------------------------------
-- İstekleri görme ve yanıtlama (yöneten ve moderatörler)
-- -----------------------------------------------------------------------------
create function public.get_join_requests(p_club_id uuid)
returns table (
  request_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  note text,
  -- İsteyenin kulüp üyeleriyle ortalama uyumu (−1…1); ortak film yoksa null
  compatibility real,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, p.id, p.username, p.display_name, p.avatar_path, r.note, private.club_fit(r.user_id, r.club_id), r.created_at
    from public.club_join_requests r
    join public.profiles p on p.id = r.user_id
   where r.club_id = p_club_id
     and r.status = 'pending'
     and private.can_moderate(p_club_id, (select auth.uid()))
     and not private.is_blocked_pair(r.user_id, (select auth.uid()))
   order by r.created_at;
$$;

create function public.respond_join_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_request public.club_join_requests;
  v_name text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_request from public.club_join_requests where id = p_request_id for update;
  if not found or v_request.status <> 'pending' then
    raise exception 'JOIN_REQUEST_NOT_FOUND' using errcode = 'P0001';
  end if;

  -- Kapasite ve üyelik kontrolleri, kulüpteki diğer katılımlarla tutarlı kalsın
  perform 1 from public.clubs where id = v_request.club_id for update;
  if not private.can_moderate(v_request.club_id, v_uid) then
    raise exception 'NOT_CLUB_MODERATOR' using errcode = 'P0001';
  end if;

  if p_accept then
    if exists (
      select 1 from public.club_members m
       where m.club_id = v_request.club_id and m.left_at is null and private.is_blocked_pair(m.user_id, v_request.user_id)
    ) then
      raise exception 'JOIN_REQUEST_CANNOT_BE_ACCEPTED' using errcode = 'P0001';
    end if;
    if private.active_club_count(v_request.user_id) >= private.max_active_clubs(v_request.user_id) then
      raise exception 'REQUESTER_CLUB_LIMIT' using errcode = 'P0001';
    end if;

    -- Doluysa kapasite tetikleyicisi CLUB_FULL fırlatır
    insert into public.club_members (club_id, user_id)
    values (v_request.club_id, v_request.user_id)
    on conflict (club_id, user_id) do update
      set left_at = null, joined_at = now(), role = 'member';
  end if;

  update public.club_join_requests
     set status = case when p_accept then 'accepted' else 'declined' end::public.join_request_status,
         decided_at = now(),
         decided_by = v_uid
   where id = p_request_id;

  if p_accept then
    select name into v_name from public.clubs where id = v_request.club_id;
    perform private.push_to_users(
      array[v_request.user_id], v_name, 'Katılma isteğin kabul edildi, artık kulüptesin', '/club/' || v_request.club_id
    );
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Yönetenin ayarları
-- -----------------------------------------------------------------------------
create function public.set_club_join_policy(p_club_id uuid, p_policy public.club_join_policy)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_policy is null then
    raise exception 'INVALID_JOIN_POLICY' using errcode = 'P0001';
  end if;
  if (select auth.uid()) is distinct from private.club_owner(p_club_id) then
    raise exception 'NOT_CLUB_OWNER' using errcode = 'P0001';
  end if;
  update public.clubs set join_policy = p_policy where id = p_club_id;
end;
$$;

create function public.set_club_moderator(p_club_id uuid, p_user_id uuid, p_moderator boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := private.club_owner(p_club_id);
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if (select auth.uid()) is distinct from v_owner then
    raise exception 'NOT_CLUB_OWNER' using errcode = 'P0001';
  end if;
  if p_user_id = v_owner or p_moderator is null then
    raise exception 'INVALID_MODERATOR' using errcode = 'P0001';
  end if;

  update public.club_members
     set role = case when p_moderator then 'moderator' else 'member' end::public.club_member_role
   where club_id = p_club_id and user_id = p_user_id and left_at is null;
  if not found then
    raise exception 'INVALID_MODERATOR' using errcode = 'P0001';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Yetkiler
-- -----------------------------------------------------------------------------
revoke all on function
  private.join_request_cooldown(),
  private.club_owner(uuid),
  private.can_moderate(uuid, uuid),
  private.push_to_users(uuid[], text, text, text)
from public;

revoke all on function public.create_club(text, text, public.club_join_policy) from public, anon;
revoke all on function public.request_to_join(uuid, text) from public, anon;
revoke all on function public.cancel_join_request(uuid) from public, anon;
revoke all on function public.get_join_requests(uuid) from public, anon;
revoke all on function public.respond_join_request(uuid, boolean) from public, anon;
revoke all on function public.set_club_join_policy(uuid, public.club_join_policy) from public, anon;
revoke all on function public.set_club_moderator(uuid, uuid, boolean) from public, anon;
grant execute on function public.create_club(text, text, public.club_join_policy) to authenticated;
grant execute on function public.request_to_join(uuid, text) to authenticated;
grant execute on function public.cancel_join_request(uuid) to authenticated;
grant execute on function public.get_join_requests(uuid) to authenticated;
grant execute on function public.respond_join_request(uuid, boolean) to authenticated;
grant execute on function public.set_club_join_policy(uuid, public.club_join_policy) to authenticated;
grant execute on function public.set_club_moderator(uuid, uuid, boolean) to authenticated;
