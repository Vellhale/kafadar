-- =============================================================================
-- Kafadar · Üyelik olay günlüğü
-- =============================================================================
-- club_members bir üyeliğin yalnızca son durumunu tutar: yeniden katılınca
-- joined_at ve left_at'in üzerine yazılır, hesap silinince satır gider. Saha
-- çalışmasında "kulüpte kalma" bu yüzden ölçülemiyordu. Bu günlük her üyelik
-- olayını ayrı satırda saklar:
--   * joined           kulübe ilk katılım (kulübü kuran da katılmış sayılır)
--   * left             ayrılma
--   * rejoined         ayrıldıktan sonra yeniden katılma
--   * account_deleted  üyeliği sürerken hesabın silinmesi
--
-- Kişi yerine rastgele bir araştırma kimliği yazılır. Kimlik–hesap eşlemesi
-- research_ids'te durur ve hesap silinince silinir: olaylar kalır, ama hangi
-- hesaba ait oldukları artık bulunamaz.
--
-- İstemci rolleri iki tabloya da erişemez; yalnızca tetikleyiciler yazar,
-- sunucu okur.
-- =============================================================================

create type public.membership_event_type as enum ('joined', 'left', 'rejoined', 'account_deleted');

-- -----------------------------------------------------------------------------
-- research_ids · Hesap ↔ araştırma kimliği
-- -----------------------------------------------------------------------------
create table public.research_ids (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  research_id uuid not null unique default gen_random_uuid()
);

alter table public.research_ids enable row level security;
revoke all on public.research_ids from anon, authenticated;

-- -----------------------------------------------------------------------------
-- membership_events · Üyelik olayları
-- -----------------------------------------------------------------------------
create table public.membership_events (
  id bigint generated always as identity primary key,
  club_id uuid not null references public.clubs (id) on delete cascade,
  -- research_ids'e yabancı anahtar yok: eşleme silinince olay kalmalı
  research_id uuid not null,
  event public.membership_event_type not null,
  occurred_at timestamptz not null default now(),
  -- Olaydan sonra kulüpteki aktif üye sayısı; geriye dönük satırlarda bilinmez
  members_after integer check (members_after between 0 and 6),
  -- Günlük eklenmeden önceki üyeliklerden üretilen satırlar (aradaki ayrılıp
  -- yeniden katılmalar bu satırlarda yoktur)
  backfilled boolean not null default false
);

create index membership_events_club_idx on public.membership_events (club_id, occurred_at);
create index membership_events_research_idx on public.membership_events (research_id, occurred_at);

alter table public.membership_events enable row level security;
revoke all on public.membership_events from anon, authenticated;
revoke all on sequence public.membership_events_id_seq from anon, authenticated;

-- Kişinin araştırma kimliği; yoksa oluşturur.
create function private.research_id_for(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.research_ids (user_id) values (p_user_id)
  on conflict (user_id) do nothing;
  select research_id into v_id from public.research_ids where user_id = p_user_id;
  return v_id;
end;
$$;

revoke all on function private.research_id_for(uuid) from public;

-- -----------------------------------------------------------------------------
-- Katılma, ayrılma, yeniden katılma
-- -----------------------------------------------------------------------------
-- join_club ayrılmış bir üyeyi "insert ... on conflict do update set left_at = null"
-- ile geri alır; bu yüzden yeniden katılma bir UPDATE olarak görünür.
create function private.log_membership_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.membership_event_type;
begin
  if tg_op = 'INSERT' then
    if new.left_at is not null then
      return null;
    end if;
    v_event := 'joined';
  elsif old.left_at is null and new.left_at is not null then
    v_event := 'left';
  elsif old.left_at is not null and new.left_at is null then
    v_event := 'rejoined';
  else
    return null;
  end if;

  insert into public.membership_events (club_id, research_id, event, members_after)
  values (
    new.club_id,
    private.research_id_for(new.user_id),
    v_event,
    (select count(*) from public.club_members m where m.club_id = new.club_id and m.left_at is null)
  );
  return null;
end;
$$;

revoke all on function private.log_membership_event() from public;

create trigger club_members_log_event
  after insert or update of left_at on public.club_members
  for each row execute function private.log_membership_event();

-- -----------------------------------------------------------------------------
-- Hesap silme
-- -----------------------------------------------------------------------------
-- Profil silinmeden hemen önce çalışır: üyelik satırları ve kimlik eşlemesi
-- henüz yerindedir. Süren her üyelik için bir olay yazılır; ardından yabancı
-- anahtarlar üyelikleri ve eşlemeyi siler.
create function private.log_account_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_research_id uuid;
begin
  select research_id into v_research_id from public.research_ids where user_id = old.id;
  if v_research_id is null then
    return old;
  end if;

  insert into public.membership_events (club_id, research_id, event, members_after)
  select m.club_id,
         v_research_id,
         'account_deleted'::public.membership_event_type,
         (select count(*) from public.club_members o
           where o.club_id = m.club_id and o.left_at is null and o.user_id <> old.id)
    from public.club_members m
   where m.user_id = old.id and m.left_at is null;

  return old;
end;
$$;

revoke all on function private.log_account_deletion() from public;

create trigger profiles_log_account_deletion
  before delete on public.profiles
  for each row execute function private.log_account_deletion();

-- -----------------------------------------------------------------------------
-- Günlükten önceki üyelikler
-- -----------------------------------------------------------------------------
insert into public.research_ids (user_id)
select distinct m.user_id from public.club_members m
on conflict (user_id) do nothing;

insert into public.membership_events (club_id, research_id, event, occurred_at, backfilled)
select m.club_id, r.research_id, 'joined'::public.membership_event_type, m.joined_at, true
  from public.club_members m
  join public.research_ids r on r.user_id = m.user_id
union all
select m.club_id, r.research_id, 'left'::public.membership_event_type, m.left_at, true
  from public.club_members m
  join public.research_ids r on r.user_id = m.user_id
 where m.left_at is not null
 order by 4;
