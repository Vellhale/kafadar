-- =============================================================================
-- Kafadar · Ölçüm paneli verisi
-- =============================================================================
-- Masaüstü ölçüm paneli (tools/dashboard, npm run dashboard) tek sorguda bu
-- fonksiyonu okur: huni, haftalık hareket, toplamlar, kulüpler ve son oturumlar.
-- Demo hesaplar sayılmaz (private.metric_users). Kişi bilgisi dönmez: kulüp ve
-- film adları ile sayılar. Yalnızca sunucu (CLI) çağırır.
-- =============================================================================

create function private.metrics_dashboard(p_weeks integer default 8)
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
    'sessions', (select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc), '[]') from recent_sessions r)
  );
$$;

revoke all on function private.metrics_dashboard(integer) from public;
