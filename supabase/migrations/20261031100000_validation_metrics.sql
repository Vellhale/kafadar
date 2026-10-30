-- =============================================================================
-- Kafadar · Doğrulama ölçümü
-- =============================================================================
-- Prototipin sorusu: insanlar kulübe katılıp oturumlara geliyor mu?
--   * Sesli odaya girişler kaydedilir (session_attendance): join_session her
--     erişim kodu verdiğinde. Kod LiveKit'e bağlanmadan hemen önce alındığı için
--     "odaya girdi" sayılır; odada kalınan süre (LiveKit webhook'u) sonraki adım.
--   * Ölçüm fonksiyonları yalnızca sunucuda çalışır (npm run metrics): doğrulama
--     hunisi ve haftalık hareket. Seed'deki demo hesaplar (demo.*@kafadar.test)
--     sayılmaz. İstemci rolleri hiçbirine erişemez.
-- Haftalar Türkiye saatiyle Pazartesi başlar.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- session_attendance · Sesli odaya girişler
-- -----------------------------------------------------------------------------
create table public.session_attendance (
  session_id uuid not null references public.club_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  first_joined_at timestamptz not null default now(),
  last_joined_at timestamptz not null default now(),
  join_count integer not null default 1 check (join_count > 0),
  primary key (session_id, user_id)
);

create index session_attendance_user_idx on public.session_attendance (user_id);

-- Yalnızca sunucu yazar ve okur
alter table public.session_attendance enable row level security;
revoke all on public.session_attendance from anon, authenticated;

-- 20261028210000_session_voice_access.sql'deki join_session ile aynı; tek fark,
-- erişim kodu verilirken girişin session_attendance'a yazılması.
create or replace function public.join_session(p_session_id uuid)
returns table (server_url text, token text, room_name text, ends_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.club_sessions%rowtype;
  v_ends_at timestamptz;
  v_name text;
  v_livekit record;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_session from public.club_sessions where id = p_session_id;
  if not found or v_session.status = 'cancelled' or not private.is_club_member(v_session.club_id) then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_ends_at := v_session.starts_at + make_interval(mins => v_session.duration_minutes);
  if now() < v_session.starts_at - private.session_join_early() then
    raise exception 'SESSION_NOT_OPEN' using errcode = 'P0001';
  end if;
  if now() >= v_ends_at then
    raise exception 'SESSION_ENDED' using errcode = 'P0001';
  end if;

  select coalesce(p.display_name, p.username, 'Kafadar') into v_name from public.profiles p where p.id = v_uid;
  select * into v_livekit from private.livekit_settings();

  -- Ölçüm: aynı oturuma yeniden girişler tek satırda sayılır
  insert into public.session_attendance (session_id, user_id)
  values (p_session_id, v_uid)
  on conflict (session_id, user_id) do update
    set last_joined_at = now(), join_count = public.session_attendance.join_count + 1;

  return query
  select
    v_livekit.url,
    private.sign_jwt_hs256(
      jsonb_build_object(
        'iss', v_livekit.api_key,
        'sub', v_uid::text,
        'name', v_name,
        -- Cihaz saatindeki küçük kaymalar kodu geçersiz kılmasın
        'nbf', extract(epoch from now())::bigint - 30,
        'exp', extract(epoch from v_ends_at + interval '5 minutes')::bigint,
        'video', jsonb_build_object(
          'room', v_session.livekit_room,
          'roomJoin', true,
          'canPublish', true,
          'canSubscribe', true,
          'canPublishData', false,
          'canPublishSources', jsonb_build_array('microphone')
        )
      ),
      v_livekit.api_secret
    ),
    v_session.livekit_room,
    v_ends_at;
end;
$$;

-- -----------------------------------------------------------------------------
-- Ölçüm fonksiyonları (yalnızca sunucu: npm run metrics)
-- -----------------------------------------------------------------------------

-- Ölçüme giren hesaplar: demo hesaplar (supabase/seed.sql) dışında herkes
create function private.metric_users()
returns table (id uuid, signed_up_at timestamptz, age_verified_at timestamptz, onboarded_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select p.id, u.created_at, p.age_verified_at, p.onboarding_completed_at
    from public.profiles p
    join auth.users u on u.id = p.id
   where coalesce(u.email, '') not like 'demo.%@kafadar.test';
$$;

-- Türkiye saatiyle haftanın Pazartesi'si
create function private.local_week(p_at timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', p_at at time zone 'Europe/Istanbul')::date;
$$;

-- Doğrulama hunisi: her adıma ulaşan kişi sayısı. 5. adım bugünkü durumu sayar
-- (kulübü şu an aktif olan üyeler); 6. adım üyelik sırasında planlanan oturumları.
create function private.validation_funnel()
returns table (step integer, label text, users bigint)
language sql
stable
set search_path = ''
as $$
  with people as (select * from private.metric_users())
  select funnel.step, funnel.label, funnel.users
    from (
      select 1, 'Kayıt oldu', count(*) from people
      union all
      select 2, 'Yaşını doğruladı', count(*) from people where age_verified_at is not null
      union all
      select 3, 'Başlangıç adımlarını bitirdi', count(*) from people where onboarded_at is not null
      union all
      select 4, 'Bir kulübe katıldı', count(distinct m.user_id)
        from public.club_members m
        join people p on p.id = m.user_id
      union all
      select 5, 'Aktif (4+ üyeli) bir kulüpte', count(distinct m.user_id)
        from public.club_members m
        join people p on p.id = m.user_id
        join public.clubs c on c.id = m.club_id
       where m.left_at is null and c.status = 'active'
      union all
      select 6, 'Kulübünde oturum planlandı', count(distinct m.user_id)
        from public.club_members m
        join people p on p.id = m.user_id
        join public.club_sessions s on s.club_id = m.club_id
       where s.status <> 'cancelled'
         and s.created_at >= m.joined_at
         and (m.left_at is null or s.created_at < m.left_at)
      union all
      select 7, 'Sesli odaya girdi', count(distinct a.user_id)
        from public.session_attendance a
        join people p on p.id = a.user_id
      union all
      select 8, 'İki ayrı oturuma girdi', count(*)
        from (
          select a.user_id
            from public.session_attendance a
            join people p on p.id = a.user_id
           group by a.user_id
          having count(*) >= 2
        ) repeat_attendees
    ) as funnel (step, label, users)
   order by funnel.step;
$$;

-- Haftalık hareket: son p_weeks hafta, en eskisi önce.
--   sessions_held: başlangıcı o haftada olan, en az iki kişinin odaya girdiği oturum
--   active_users:  puan veren, kulübe katılan, oturum planlayan, mesaj yazan ya da odaya giren kişi
create function private.weekly_activity(p_weeks integer default 8)
returns table (
  week_start date,
  signups bigint,
  onboarded bigint,
  club_joins bigint,
  sessions_planned bigint,
  sessions_held bigint,
  attendees bigint,
  chat_messages bigint,
  active_users bigint
)
language sql
stable
set search_path = ''
as $$
  with people as (select * from private.metric_users()),
  actions as (
    select r.user_id, r.created_at as at from public.ratings r join people p on p.id = r.user_id
    union all
    select m.user_id, m.joined_at from public.club_members m join people p on p.id = m.user_id
    union all
    select s.created_by, s.created_at from public.club_sessions s join people p on p.id = s.created_by
    union all
    select c.sender_id, c.created_at from public.chat_messages c join people p on p.id = c.sender_id
    union all
    select a.user_id, a.last_joined_at from public.session_attendance a join people p on p.id = a.user_id
  ),
  weeks as (
    select private.local_week(now()) - 7 * w as week_start
      from generate_series(0, greatest(p_weeks, 1) - 1) w
  )
  select
    weeks.week_start,
    (select count(*) from people p where private.local_week(p.signed_up_at) = weeks.week_start),
    (select count(*) from people p where private.local_week(p.onboarded_at) = weeks.week_start),
    (select count(*)
       from public.club_members m
       join people p on p.id = m.user_id
      where private.local_week(m.joined_at) = weeks.week_start),
    (select count(*)
       from public.club_sessions s
       join people p on p.id = s.created_by
      where s.status <> 'cancelled' and private.local_week(s.created_at) = weeks.week_start),
    (select count(*)
       from public.club_sessions s
      where s.status <> 'cancelled'
        and private.local_week(s.starts_at) = weeks.week_start
        and (select count(*) from public.session_attendance a where a.session_id = s.id) >= 2),
    (select count(distinct a.user_id)
       from public.session_attendance a
       join people p on p.id = a.user_id
      where private.local_week(a.first_joined_at) = weeks.week_start),
    (select count(*)
       from public.chat_messages c
       join people p on p.id = c.sender_id
      where private.local_week(c.created_at) = weeks.week_start),
    (select count(distinct actions.user_id) from actions where private.local_week(actions.at) = weeks.week_start)
    from weeks
   order by weeks.week_start;
$$;

revoke all on function private.metric_users() from public;
revoke all on function private.local_week(timestamptz) from public;
revoke all on function private.validation_funnel() from public;
revoke all on function private.weekly_activity(integer) from public;
