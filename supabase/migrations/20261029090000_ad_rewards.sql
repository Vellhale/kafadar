-- =============================================================================
-- Reklam ödülü ve kişiye göre kulüp sınırı
-- =============================================================================
-- Ücretsiz kullanıcı en fazla 3 kulübe üye olur; ödüllü bir reklam izleyerek bir
-- kulüp hakkı daha kazanır (kişi başı bir kez: 3 → 4). Plus (5 kulüp) ve VIP
-- (sınırsız) üyelikleri Faz 1'de yalnızca arayüzdür; bu sınırı değiştirmez.
--
-- FAZ 1 MOCK: Reklam istemcide simüle edilir; claim_ad_reward() reklamın
-- izlendiğini doğrulamadan ödülü 'ad_mock' kaynağıyla yazar.
-- FAZ 2: AdMob ödüllü reklamı ve sunucu taraflı doğrulama (SSV). AdMob'un imzalı
-- geri çağrısını doğrulayan bir Edge Function ödülü 'admob' kaynağıyla yazar ve
-- claim_ad_reward() kaldırılır. Plus / VIP yetkileri ödeme sağlayıcısının
-- doğrulanmış makbuzundan gelir; private.max_active_clubs() onları da hesaba katar.

create type public.ad_reward_source as enum ('admob', 'ad_mock');

-- Birincil anahtar user_id: kişi başı tek ödül
create table public.ad_rewards (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  source public.ad_reward_source not null,
  created_at timestamptz not null default now()
);

alter table public.ad_rewards enable row level security;

-- Kullanıcı yalnızca kendi ödülünü görür; yazma yalnızca RPC ile.
revoke all on table public.ad_rewards from anon, authenticated;
grant select on public.ad_rewards to authenticated;
create policy "ad_rewards: read own" on public.ad_rewards
  for select to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Kulüp sınırı kişiye göre: 3 + reklam ödülü
-- (istemcide BASE_CLUB_LIMIT + AD_REWARD_CLUB_BONUS, src/features/clubs/constants.ts)
-- -----------------------------------------------------------------------------
create function private.max_active_clubs(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select 3 + (select count(*)::integer from public.ad_rewards r where r.user_id = p_user_id);
$$;

create or replace function public.create_club(p_name text, p_description text default null)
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

  insert into public.clubs (name, description, created_by)
  values (btrim(p_name), nullif(btrim(p_description), ''), v_uid)
  returning id into v_club_id;

  insert into public.club_members (club_id, user_id) values (v_club_id, v_uid);
  return v_club_id;
end;
$$;

create or replace function public.join_club(p_club_id uuid)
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
    set left_at = null, joined_at = now();
end;
$$;

drop function private.max_active_clubs();

-- -----------------------------------------------------------------------------
-- Reklam ödülünü al (FAZ 1 MOCK, bkz. dosya başı). Yeni kulüp sınırını döner.
-- -----------------------------------------------------------------------------
create function public.claim_ad_reward()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_onboarded_user();
begin
  insert into public.ad_rewards (user_id, source)
  values (v_uid, 'ad_mock')
  on conflict (user_id) do nothing;

  if not found then
    raise exception 'AD_REWARD_ALREADY_CLAIMED' using errcode = 'P0001';
  end if;

  return private.max_active_clubs(v_uid);
end;
$$;

revoke all on function private.max_active_clubs(uuid) from public;
revoke all on function public.claim_ad_reward() from public, anon;
grant execute on function public.claim_ad_reward() to authenticated;
