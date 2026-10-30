-- =============================================================================
-- Kafadar · Oturum bildirimleri
-- =============================================================================
-- Telefon Expo push kodunu (token) kaydeder; sunucu her dakika oturumlara bakıp
-- Expo'nun push servisine bildirim gönderir:
--   * Oturum planlanınca: planlayan dışındaki aktif üyelere "yeni oturum".
--   * Sesli oda açılınca (başlamadan 10 dk önce): bütün aktif üyelere hatırlatma.
-- Gönderim pg_net ile Expo'nun HTTP API'sine gider (anahtar gerekmez), pg_cron
-- her dakika çalıştırır. İkisi yalnızca Supabase'te vardır: PGlite testlerinde
-- (npm run db:test) uzantılar ve zamanlama atlanır, gönderim sahte bir
-- net.http_post ile denenir.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- push_tokens · Cihazların Expo push kodları
-- -----------------------------------------------------------------------------
create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

-- İstemci tabloya erişmez; kodunu RPC'lerle kaydeder ve siler
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

-- Hangi bildirimin gittiği: aynı bildirim iki kez gönderilmez
alter table public.club_sessions
  add column announced_at timestamptz,
  add column reminded_at timestamptz;

-- Expo push kodu: ExponentPushToken[...] ya da ExpoPushToken[...]
create function private.is_expo_push_token(p_token text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(char_length(p_token) <= 200 and p_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$', false);
$$;

create function public.register_push_token(p_token text, p_platform text)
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
  if not private.is_expo_push_token(p_token) or coalesce(p_platform not in ('android', 'ios'), true) then
    raise exception 'INVALID_PUSH_TOKEN' using errcode = 'P0001';
  end if;

  -- Cihazda başka bir hesaba geçildiyse kod yeni hesaba taşınır
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, v_uid, p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

-- Çıkış yapılırken: bu cihaz artık bu hesabın bildirimlerini almaz
create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = (select auth.uid());
$$;

-- "Cuma, 6 Kasım 21:00": Türkiye saatiyle, uygulamadaki biçimle aynı (features/sessions/format.ts)
create function private.format_session_start(p_starts_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select (array['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'])[extract(dow from t.local_time)::int + 1]
      || ', ' || extract(day from t.local_time)::int
      || ' ' || (array['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'])[extract(month from t.local_time)::int]
      || ' ' || to_char(t.local_time, 'HH24:MI')
    from (select p_starts_at at time zone 'Europe/Istanbul' as local_time) t;
$$;

-- pg_cron her dakika çalıştırır; gönderilen bildirim sayısını döner.
-- Kanal adı uygulamadaki SESSION_CHANNEL_ID ile aynı (features/notifications/push.ts).
create function public.send_session_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room_lead interval := private.session_join_early();
  v_messages jsonb;
  v_total integer;
  v_offset integer := 0;
begin
  -- Bildirimi gelen oturumlar kilitlenip işaretlenir: üst üste binen iki çalışma aynı bildirimi göndermez
  with due as (
    select s.id, s.starts_at <= now() + v_room_lead as room_open
      from public.club_sessions s
     where s.status = 'scheduled'
       and s.starts_at + make_interval(mins => s.duration_minutes) > now()
       and (case when s.starts_at <= now() + v_room_lead then s.reminded_at else s.announced_at end) is null
       for update skip locked
  ),
  marked as (
    update public.club_sessions s
       set announced_at = case when due.room_open then s.announced_at else now() end,
           reminded_at = case when due.room_open then now() else s.reminded_at end
      from due
     where s.id = due.id
    returning s.id, s.club_id, s.starts_at, s.created_by, s.title_id, s.topic, due.room_open
  )
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'to', t.token,
               'title', c.name,
               'body', case
                         when not m.room_open then 'Yeni oturum: ' || private.format_session_start(m.starts_at)
                         when m.starts_at > now() then format(
                           'Oturum %s dakika sonra başlıyor, sesli oda açıldı',
                           ceil(extract(epoch from m.starts_at - now()) / 60)::int
                         )
                         else 'Oturum başladı, sesli odaya katılabilirsin'
                       end || coalesce(' · ' || coalesce(ti.title, m.topic), ''),
               'data', jsonb_build_object('url', '/club/' || m.club_id),
               'channelId', 'oturumlar',
               'priority', 'high',
               'sound', 'default'
             )
             -- Geç kalan hatırlatmanın anlamı yok: 15 dakikada teslim edilemezse düşer
             || case when m.room_open then jsonb_build_object('ttl', 900) else '{}'::jsonb end
             order by m.id, t.token
           ),
           '[]'::jsonb
         )
    into v_messages
    from marked m
    join public.clubs c on c.id = m.club_id
    left join public.titles ti on ti.id = m.title_id
    join public.club_members cm on cm.club_id = m.club_id and cm.left_at is null
    join public.push_tokens t on t.user_id = cm.user_id
   where m.room_open or cm.user_id is distinct from m.created_by;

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

revoke all on function private.is_expo_push_token(text) from public;
revoke all on function private.format_session_start(timestamptz) from public;
revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
revoke all on function public.send_session_notifications() from public, anon, authenticated;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- pg_net ve pg_cron yalnızca Supabase'te kurulur (PGlite'ta yoklar)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    grant usage on schema cron to postgres;
    grant all privileges on all tables in schema cron to postgres;
    -- Aynı adla yeniden zamanlamak işi günceller
    perform cron.schedule('kafadar-session-notifications', '* * * * *', 'select public.send_session_notifications()');
  end if;
end;
$$;
