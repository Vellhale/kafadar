-- =============================================================================
-- Kafadar · Uygulama içi iki araştırma sorusu
-- =============================================================================
-- Saha çalışmasında kayıtları iki kısa soru tamamlar:
--   * Önceden tanışıklık: kulübe katılan üyeye, o sırada kulüpte olanlardan
--     hangilerini önceden tanıdığı sorulur. Kurucuya sorulmaz (kimse yoktur);
--     tanışıklık karşılıklı sayıldığı için analizde iki yönden de okunur.
--   * Algılanan zevk benzerliği: üye kulüpte ilk kez bir oturuma girdikten ve o
--     oturum bittikten sonra "Bu kulüptekilerin film zevki benimkine ne kadar
--     benziyor?" sorusunu 1–7 ölçeğinde yanıtlar. Kulüp başına tek yanıt.
--
-- Yanıtlar üyelik olayları gibi hesap yerine araştırma kimliğiyle saklanır
-- (research_ids): hesap silinince eşleme gider, yanıtlar kalır.
--
-- Benzerlik sorusu bir gün yanıtsız kalırsa bir kez hatırlatma bildirimi gider.
-- İstemci rolleri tablolara erişemez; yalnızca aşağıdaki fonksiyonları çağırır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tablolar
-- -----------------------------------------------------------------------------
create table public.acquaintance_answers (
  club_id uuid not null references public.clubs (id) on delete cascade,
  -- research_ids'e yabancı anahtar yok: eşleme silinince yanıt kalmalı
  research_id uuid not null,
  -- Soru sorulduğunda listelenen (kendisinden önce katılmış) üye sayısı
  members_asked smallint not null check (members_asked between 1 and 5),
  answered_at timestamptz not null default now(),
  primary key (club_id, research_id)
);

create table public.acquaintance_known (
  club_id uuid not null,
  research_id uuid not null,
  known_research_id uuid not null,
  primary key (club_id, research_id, known_research_id),
  foreign key (club_id, research_id) references public.acquaintance_answers (club_id, research_id) on delete cascade,
  check (research_id <> known_research_id)
);

create table public.perceived_similarity (
  club_id uuid not null references public.clubs (id) on delete cascade,
  research_id uuid not null,
  score smallint not null check (score between 1 and 7),
  -- Üyenin kulüpte girdiği ilk oturum; oturum silinirse yanıt kalır
  first_session_id uuid references public.club_sessions (id) on delete set null,
  answered_at timestamptz not null default now(),
  primary key (club_id, research_id)
);

-- Hatırlatma kişiye gider, araştırma kaydı değildir: hesapla birlikte silinir
create table public.question_reminders (
  user_id uuid not null references public.profiles (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (user_id, club_id)
);

alter table public.acquaintance_answers enable row level security;
alter table public.acquaintance_known enable row level security;
alter table public.perceived_similarity enable row level security;
alter table public.question_reminders enable row level security;
revoke all on public.acquaintance_answers from anon, authenticated;
revoke all on public.acquaintance_known from anon, authenticated;
revoke all on public.perceived_similarity from anon, authenticated;
revoke all on public.question_reminders from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Hangi soru sırada
-- -----------------------------------------------------------------------------
-- Tanışıklık sorusunda listelenecek üyeler: kişiden önce katılmış, hâlâ kulüpte olanlar
create function private.members_before(p_club_id uuid, p_user_id uuid)
returns table (user_id uuid, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.user_id, o.joined_at
    from public.club_members me
    join public.club_members o
      on o.club_id = me.club_id and o.user_id <> me.user_id and o.left_at is null
   where me.club_id = p_club_id
     and me.user_id = p_user_id
     and me.left_at is null
     and (o.joined_at, o.user_id) < (me.joined_at, me.user_id);
$$;

-- Üyenin kulüpte girdiği ve bitmiş ilk oturum; yoksa null
create function private.first_attended_session(p_club_id uuid, p_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
    from public.session_attendance a
    join public.club_sessions s on s.id = a.session_id
   where a.user_id = p_user_id
     and s.club_id = p_club_id
     and s.status <> 'cancelled'
     and (s.status = 'ended' or s.starts_at + make_interval(mins => s.duration_minutes) <= now())
   order by a.first_joined_at
   limit 1;
$$;

-- Kulüp sayfası bunu okur: sıradaki soru ve tanışıklık sorusunda listelenecek üyeler.
-- Önce tanışıklık (katılır katılmaz), sonra benzerlik (ilk oturumdan sonra) sorulur.
create function public.get_club_questions(p_club_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_research_id uuid;
  v_members jsonb;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if not private.is_club_member(p_club_id) then
    return jsonb_build_object('question', null);
  end if;

  select r.research_id into v_research_id from public.research_ids r where r.user_id = v_uid;

  if not exists (
    select 1 from public.acquaintance_answers a where a.club_id = p_club_id and a.research_id = v_research_id
  ) then
    select jsonb_agg(
             jsonb_build_object(
               'user_id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_path', p.avatar_path
             )
             order by b.joined_at, b.user_id
           )
      into v_members
      from private.members_before(p_club_id, v_uid) b
      join public.profiles p on p.id = b.user_id;
    if v_members is not null then
      return jsonb_build_object('question', 'acquaintance', 'members', v_members);
    end if;
  end if;

  if private.first_attended_session(p_club_id, v_uid) is not null
     and not exists (
       select 1 from public.perceived_similarity s where s.club_id = p_club_id and s.research_id = v_research_id
     ) then
    return jsonb_build_object('question', 'similarity');
  end if;

  return jsonb_build_object('question', null);
end;
$$;

-- -----------------------------------------------------------------------------
-- Yanıtlar
-- -----------------------------------------------------------------------------
-- p_known: önceden tanınan üyelerin kimlikleri; kimseyi tanımıyorsa boş dizi.
-- Yalnızca o anda listelenen (kendisinden önce katılmış) üyeler kabul edilir.
create function public.answer_acquaintance(p_club_id uuid, p_known uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_research_id uuid;
  v_asked integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if not private.is_club_member(p_club_id) then
    raise exception 'NOT_CLUB_MEMBER' using errcode = 'P0001';
  end if;

  select count(*) into v_asked from private.members_before(p_club_id, v_uid);
  if v_asked = 0 then
    raise exception 'QUESTION_NOT_DUE' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_known, '{}'::uuid[])) k
     where k not in (select b.user_id from private.members_before(p_club_id, v_uid) b)
  ) then
    raise exception 'INVALID_ANSWER' using errcode = 'P0001';
  end if;

  v_research_id := private.research_id_for(v_uid);

  insert into public.acquaintance_answers (club_id, research_id, members_asked)
  values (p_club_id, v_research_id, v_asked)
  on conflict (club_id, research_id) do nothing;
  if not found then
    raise exception 'ALREADY_ANSWERED' using errcode = 'P0001';
  end if;

  insert into public.acquaintance_known (club_id, research_id, known_research_id)
  select distinct p_club_id, v_research_id, private.research_id_for(k)
    from unnest(coalesce(p_known, '{}'::uuid[])) k;
end;
$$;

create function public.answer_similarity(p_club_id uuid, p_score integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if not private.is_club_member(p_club_id) then
    raise exception 'NOT_CLUB_MEMBER' using errcode = 'P0001';
  end if;
  if p_score is null or p_score not between 1 and 7 then
    raise exception 'INVALID_ANSWER' using errcode = 'P0001';
  end if;

  v_session := private.first_attended_session(p_club_id, v_uid);
  if v_session is null then
    raise exception 'QUESTION_NOT_DUE' using errcode = 'P0001';
  end if;

  insert into public.perceived_similarity (club_id, research_id, score, first_session_id)
  values (p_club_id, private.research_id_for(v_uid), p_score, v_session)
  on conflict (club_id, research_id) do nothing;
  if not found then
    raise exception 'ALREADY_ANSWERED' using errcode = 'P0001';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tek seferlik hatırlatma
-- -----------------------------------------------------------------------------
-- İlk oturumu en az bir gün önce bitmiş, benzerlik sorusunu yanıtlamamış üyelere
-- kulüp başına bir kez bildirim gönderir. pg_cron saatte bir çalıştırır.
create function public.send_question_reminders()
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
  with due as (
    select m.user_id, m.club_id
      from public.club_members m
      join public.club_sessions s on s.id = private.first_attended_session(m.club_id, m.user_id)
     where m.left_at is null
       and coalesce(s.ended_at, s.starts_at + make_interval(mins => s.duration_minutes)) <= now() - interval '1 day'
       and not exists (
         select 1 from public.perceived_similarity p
           join public.research_ids r on r.research_id = p.research_id
          where p.club_id = m.club_id and r.user_id = m.user_id
       )
  ),
  marked as (
    insert into public.question_reminders (user_id, club_id)
    select d.user_id, d.club_id from due d
    on conflict (user_id, club_id) do nothing
    returning user_id, club_id
  )
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'to', t.token,
               'title', c.name,
               'body', 'Kulübünle ilgili kısa bir soru seni bekliyor',
               'data', jsonb_build_object('url', '/club/' || k.club_id),
               'channelId', 'oturumlar',
               'sound', 'default'
             )
             order by k.club_id, t.token
           ),
           '[]'::jsonb
         )
    into v_messages
    from marked k
    join public.clubs c on c.id = k.club_id
    join public.push_tokens t on t.user_id = k.user_id;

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
-- Yetkiler
-- -----------------------------------------------------------------------------
revoke all on function private.members_before(uuid, uuid) from public;
revoke all on function private.first_attended_session(uuid, uuid) from public;
revoke all on function public.get_club_questions(uuid) from public, anon;
revoke all on function public.answer_acquaintance(uuid, uuid[]) from public, anon;
revoke all on function public.answer_similarity(uuid, integer) from public, anon;
revoke all on function public.send_question_reminders() from public, anon, authenticated;
grant execute on function public.get_club_questions(uuid) to authenticated;
grant execute on function public.answer_acquaintance(uuid, uuid[]) to authenticated;
grant execute on function public.answer_similarity(uuid, integer) to authenticated;

-- pg_cron yalnızca Supabase'te vardır (PGlite testlerinde yok; fonksiyon doğrudan çağrılır)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Aynı adla yeniden zamanlamak işi günceller
    perform cron.schedule('kafadar-question-reminders', '7 * * * *', 'select public.send_question_reminders()');
  end if;
end;
$$;
