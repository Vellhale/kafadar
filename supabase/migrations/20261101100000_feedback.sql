-- =============================================================================
-- Kafadar · Uygulama içi geri bildirim
-- =============================================================================
-- Kullanıcı Profil → "Geri bildirim gönder"den hata, öneri ya da başka bir not
-- yazar. Mesaj, uygulamanın sürümü ve platformla birlikte kaydedilir; ölçüm
-- panelinde (private.metrics_dashboard) kimliksiz görünür.
--   * Metin 3–1000 karakter (istemcide FEEDBACK_MIN_LENGTH / FEEDBACK_MAX_LENGTH).
--   * Kişi başı 10 dakikada en fazla 5 geri bildirim.
--   * İstemci tabloyu okuyamaz, yalnızca send_feedback ile yazar.
--   * Hesap silinince kullanıcının geri bildirimleri de silinir (kendi raporları gibi).
-- =============================================================================

create type public.feedback_category as enum ('bug', 'idea', 'other');

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category public.feedback_category not null,
  body text not null check (char_length(body) between 3 and 1000),
  app_version text check (char_length(app_version) <= 80),
  platform text check (platform in ('android', 'ios', 'web')),
  created_at timestamptz not null default now()
);

create index feedback_user_created_idx on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create function public.send_feedback(
  p_category public.feedback_category,
  p_body text,
  p_app_version text default null,
  p_platform text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_category is null or char_length(v_body) not between 3 and 1000 then
    raise exception 'INVALID_FEEDBACK' using errcode = 'P0001';
  end if;
  if (
    select count(*) from public.feedback f
     where f.user_id = v_uid and f.created_at > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'FEEDBACK_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.feedback (user_id, category, body, app_version, platform)
  values (
    v_uid,
    p_category,
    v_body,
    left(nullif(btrim(p_app_version), ''), 80),
    case when p_platform in ('android', 'ios', 'web') then p_platform end
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.send_feedback(public.feedback_category, text, text, text) from public, anon;
grant execute on function public.send_feedback(public.feedback_category, text, text, text) to authenticated;

-- 20261031120000_metrics_dashboard.sql'deki panel verisi; ek olarak son 50 geri
-- bildirim (kimliksiz) ve türlere göre sayılar.
create or replace function private.metrics_dashboard(p_weeks integer default 8)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with people as (select id from private.metric_users()),
  attendance as (
    select a.session_id, a.user_id, a.last_joined_at
      from public.session_attendance a
      join people p on p.id = a.user_id
  ),
  sessions as (
    select s.*, (select count(*) from attendance a where a.session_id = s.id) as attendees
      from public.club_sessions s
  ),
  -- Gerçek bir üyesi olmuş kulüpler; yalnızca demo hesaplı kulüpler panelde görünmez
  real_clubs as (
    select distinct m.club_id as id
      from public.club_members m
      join people p on p.id = m.user_id
  ),
  club_rows as (
    select
      c.name,
      c.status,
      (select count(*) from public.club_members m where m.club_id = c.id and m.left_at is null) as members,
      (select count(*)
         from public.club_members m
         join people p on p.id = m.user_id
        where m.club_id = c.id and m.left_at is null) as real_members,
      (select count(*) from sessions s where s.club_id = c.id and s.status <> 'cancelled') as sessions_planned,
      (select count(*) from sessions s where s.club_id = c.id and s.status <> 'cancelled' and s.attendees >= 2)
        as sessions_held,
      (select count(distinct a.user_id)
         from attendance a
         join public.club_sessions s on s.id = a.session_id
        where s.club_id = c.id) as attendees,
      (select count(*)
         from public.chat_messages cm
         join people p on p.id = cm.sender_id
        where cm.club_id = c.id) as messages,
      greatest(
        (select max(m.joined_at) from public.club_members m join people p on p.id = m.user_id where m.club_id = c.id),
        (select max(cm.created_at)
           from public.chat_messages cm
           join people p on p.id = cm.sender_id
          where cm.club_id = c.id),
        (select max(s.created_at) from public.club_sessions s join people p on p.id = s.created_by where s.club_id = c.id),
        (select max(a.last_joined_at)
           from attendance a
           join public.club_sessions s on s.id = a.session_id
          where s.club_id = c.id)
      ) as last_activity
      from public.clubs c
     where c.id in (select id from real_clubs)
  ),
  recent_sessions as (
    select c.name as club, s.starts_at, s.duration_minutes, s.status, coalesce(t.title, s.topic) as film, s.attendees
      from sessions s
      join public.clubs c on c.id = s.club_id
      left join public.titles t on t.id = s.title_id
     where s.club_id in (select id from real_clubs)
     order by s.starts_at desc
     limit 20
  ),
  real_feedback as (
    select f.category, f.body, f.app_version, f.platform, f.created_at
      from public.feedback f
      join people p on p.id = f.user_id
  )
  select jsonb_build_object(
    'generated_at', now(),
    'funnel', (select coalesce(jsonb_agg(to_jsonb(f) order by f.step), '[]') from private.validation_funnel() f),
    'weeks', (select coalesce(jsonb_agg(to_jsonb(w) order by w.week_start), '[]') from private.weekly_activity(p_weeks) w),
    'totals', jsonb_build_object(
      'users', (select count(*) from people),
      'sessions_planned', (select count(*) from sessions s join people p on p.id = s.created_by where s.status <> 'cancelled'),
      'sessions_held', (select count(*) from sessions where status <> 'cancelled' and attendees >= 2),
      'attendees', (select count(distinct user_id) from attendance),
      'visits', (select count(*) from attendance),
      'repeat_attendees', (
        select count(*) from (select user_id from attendance group by user_id having count(*) >= 2) repeaters
      ),
      'messages', (select count(*) from public.chat_messages cm join people p on p.id = cm.sender_id)
    ),
    'clubs', (select coalesce(jsonb_agg(to_jsonb(r) order by r.last_activity desc nulls last, r.name), '[]') from club_rows r),
    'sessions', (select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc), '[]') from recent_sessions r),
    'feedback', (
      select coalesce(jsonb_agg(to_jsonb(recent) order by recent.created_at desc), '[]')
        from (select * from real_feedback order by created_at desc limit 50) recent
    ),
    'feedback_counts', (
      select jsonb_build_object(
        'bug', count(*) filter (where category = 'bug'),
        'idea', count(*) filter (where category = 'idea'),
        'other', count(*) filter (where category = 'other'),
        'this_week', count(*) filter (where private.local_week(created_at) = private.local_week(now()))
      )
        from real_feedback
    )
  );
$$;
