-- =============================================================================
-- Kafadar · Sesli odada kalma süresi
-- =============================================================================
-- session_attendance yalnızca erişim kodunun verildiğini kaydeder: kişi odaya
-- gerçekten bağlandı mı, ne kadar kaldı, bilinmez. LiveKit, katılımcı odaya
-- bağlanınca ve ayrılınca webhook gönderir; bu migration o olayları kaydeder.
--
-- Akış:
--   LiveKit ──POST──> Edge Function (supabase/functions/livekit-webhook)
--            ──rpc──> public.record_room_event(gövde, Authorization başlığı)
--
-- İsteği veritabanı doğrular: Authorization başlığındaki kod LiveKit API
-- anahtarıyla imzalı bir HS256 JWT'dir ve gövdenin SHA-256 özetini (base64)
-- taşır. Anahtar zaten Vault'tadır (join_session erişim kodunu onunla imzalar);
-- Edge Function'da ayrıca saklanmaz. İmzası ya da özeti tutmayan istek reddedilir.
--
-- room_stays · bağlantı başına bir satır (kişi çıkıp yeniden girerse yeni satır).
-- Üyelik olay günlüğü gibi kişi yerine araştırma kimliği yazılır; istemci
-- rolleri tabloya erişemez. Ayrılma olayı hiç gelmezse left_at boş kalır.
-- =============================================================================

create table public.room_stays (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.club_sessions (id) on delete cascade,
  research_id uuid not null,
  -- LiveKit'in bağlantıya verdiği kimlik: aynı olay yeniden gelirse ikinci satır yazılmaz
  participant_sid text not null unique check (char_length(participant_sid) between 1 and 80),
  joined_at timestamptz not null,
  left_at timestamptz,
  constraint room_stays_ordered check (left_at is null or left_at >= joined_at)
);

create index room_stays_session_idx on public.room_stays (session_id, research_id);
create index room_stays_research_idx on public.room_stays (research_id);

alter table public.room_stays enable row level security;
revoke all on public.room_stays from anon, authenticated;
revoke all on sequence public.room_stays_id_seq from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Webhook isteğini doğrulama
-- -----------------------------------------------------------------------------
create function private.base64url_decode(p_text text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select decode(
    rpad(translate(p_text, '-_', '+/'), 4 * ceil(char_length(p_text) / 4.0)::integer, '='),
    'base64'
  );
$$;

-- LiveKit'in webhook kodu: HS256, iss = API anahtarı, exp zorunlu (5 dk geçerli),
-- sha256 = gövdenin SHA-256 özetinin base64'ü. Geçerliyse true.
create function private.verify_livekit_webhook(p_body text, p_authorization text, p_api_key text, p_api_secret text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_token text := regexp_replace(btrim(coalesce(p_authorization, '')), '^Bearer\s+', '', 'i');
  v_parts text[] := string_to_array(v_token, '.');
  v_header jsonb;
  v_claims jsonb;
begin
  if p_body is null or cardinality(v_parts) <> 3 then
    return false;
  end if;

  if private.base64url(
       extensions.hmac(convert_to(v_parts[1] || '.' || v_parts[2], 'UTF8'), convert_to(p_api_secret, 'UTF8'), 'sha256')
     ) <> v_parts[3] then
    return false;
  end if;

  -- İmza tuttu: başlık ve içerik güvenle okunabilir
  v_header := convert_from(private.base64url_decode(v_parts[1]), 'UTF8')::jsonb;
  v_claims := convert_from(private.base64url_decode(v_parts[2]), 'UTF8')::jsonb;

  return coalesce(
    v_header ->> 'alg' = 'HS256'
    and v_claims ->> 'iss' = p_api_key
    -- Saat kaymaları için 10 saniye pay (LiveKit SDK'sındaki varsayılan)
    and (v_claims ->> 'exp')::numeric > extract(epoch from now()) - 10
    and v_claims ->> 'sha256' = encode(extensions.digest(convert_to(p_body, 'UTF8'), 'sha256'), 'base64'),
    false
  );
exception
  -- Bozuk base64 ya da JSON: geçersiz kod
  when others then
    return false;
end;
$$;

-- -----------------------------------------------------------------------------
-- Olayı kaydetme
-- -----------------------------------------------------------------------------
-- Döner: 'joined' | 'left' | 'room_finished' | 'ignored'. Geçersiz istek hata verir.
-- Tekrar gelen olay ikinci kez yazılmaz; sırası karışan olaylar (önce ayrılma,
-- sonra katılma) doğru satırda birleşir.
create function public.record_room_event(p_body text, p_authorization text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_livekit record;
  v_event jsonb;
  v_name text;
  v_session_id uuid;
  v_at timestamptz;
  v_joined_at timestamptz;
  v_sid text;
  v_user_id uuid;
  v_research_id uuid;
begin
  select * into v_livekit from private.livekit_settings();
  if not private.verify_livekit_webhook(p_body, p_authorization, v_livekit.api_key, v_livekit.api_secret) then
    raise exception 'INVALID_WEBHOOK' using errcode = 'P0001';
  end if;

  v_event := p_body::jsonb;
  v_name := v_event ->> 'event';
  if v_name is null or v_name not in ('participant_joined', 'participant_left', 'room_finished') then
    return 'ignored';
  end if;

  select s.id into v_session_id from public.club_sessions s where s.livekit_room = v_event -> 'room' ->> 'name';
  if v_session_id is null then
    return 'ignored';
  end if;

  -- createdAt saniye cinsindendir (protobuf JSON'ında metin olarak gelir)
  v_at := to_timestamp(coalesce((v_event ->> 'createdAt')::double precision, extract(epoch from now())));

  if v_name = 'room_finished' then
    update public.room_stays
       set left_at = greatest(v_at, joined_at)
     where session_id = v_session_id and left_at is null;
    return 'room_finished';
  end if;

  -- Yalnızca uygulamadan bağlanan kişiler: kayıt, SIP, ajan gibi katılımcı türleri sayılmaz
  -- (protobuf JSON'ı varsayılan türü, STANDARD'ı yazmaz)
  if coalesce(v_event -> 'participant' ->> 'kind', 'STANDARD') <> 'STANDARD' then
    return 'ignored';
  end if;

  v_sid := v_event -> 'participant' ->> 'sid';
  if coalesce(v_sid, '') = '' or char_length(v_sid) > 80 then
    return 'ignored';
  end if;

  v_joined_at := to_timestamp(
    coalesce(
      (v_event -> 'participant' ->> 'joinedAtMs')::double precision / 1000,
      (v_event -> 'participant' ->> 'joinedAt')::double precision,
      extract(epoch from v_at)
    )
  );

  if v_name = 'participant_left' then
    update public.room_stays
       set left_at = greatest(v_at, joined_at)
     where participant_sid = v_sid and left_at is null;
    if found or exists (select 1 from public.room_stays where participant_sid = v_sid) then
      return 'left';
    end if;
  end if;

  -- Kimlik join_session'ın koda yazdığı hesap kimliğidir; hesabı silinmiş ya da
  -- uygulama dışından bağlanmış katılımcı için satır açılmaz
  begin
    v_user_id := (v_event -> 'participant' ->> 'identity')::uuid;
  exception
    when invalid_text_representation then
      return 'ignored';
  end;
  if v_user_id is null or not exists (select 1 from public.profiles p where p.id = v_user_id) then
    return 'ignored';
  end if;
  v_research_id := private.research_id_for(v_user_id);

  if v_name = 'participant_joined' then
    insert into public.room_stays (session_id, research_id, participant_sid, joined_at)
    values (v_session_id, v_research_id, v_sid, v_joined_at)
    on conflict (participant_sid) do nothing;
    return 'joined';
  end if;

  -- Katılma olayı gelmeden ayrılma geldi: süre olayın taşıdığı katılma anından hesaplanır
  insert into public.room_stays (session_id, research_id, participant_sid, joined_at, left_at)
  values (v_session_id, v_research_id, v_sid, least(v_joined_at, v_at), v_at)
  on conflict (participant_sid) do nothing;
  return 'left';
end;
$$;

revoke all on function private.base64url_decode(text) from public;
revoke all on function private.verify_livekit_webhook(text, text, text, text) from public;
revoke all on function public.record_room_event(text, text) from public, anon, authenticated;
grant execute on function public.record_room_event(text, text) to service_role;
