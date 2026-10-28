-- =============================================================================
-- Kafadar · Faz 1 · Sesli odaya katılma (LiveKit erişim kodu)
-- =============================================================================
-- Üye, oturum penceresi açıkken (başlamadan 10 dk önce → bitişe kadar)
-- join_session ile LiveKit adresini ve odaya özel bir erişim kodu (HS256 JWT)
-- alır. Kod veritabanında imzalanır; ayrı bir sunucu fonksiyonu gerekmez.
--
-- LiveKit adresi ve anahtarları Supabase Vault'ta (şifreli) durur:
--   livekit_url · livekit_api_key · livekit_api_secret
-- Yerelde: npm run voice:configure:local (bkz. README). LiveKit Cloud'dan kendi
-- sunucumuza geçerken yalnızca bu üç değer değişir; uygulama güncellenmez.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- RFC 7515 base64url: dolgu ve satır sonu olmadan
create function private.base64url(p_data bytea)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(encode(p_data, 'base64'), E'+/=\n', '-_');
$$;

create function private.sign_jwt_hs256(p_claims jsonb, p_secret text)
returns text
language sql
immutable
set search_path = ''
as $$
  with signing_input as (
    select private.base64url(convert_to('{"alg":"HS256","typ":"JWT"}', 'UTF8'))
           || '.' || private.base64url(convert_to(p_claims::text, 'UTF8')) as value
  )
  select value || '.' || private.base64url(
           extensions.hmac(convert_to(value, 'UTF8'), convert_to(p_secret, 'UTF8'), 'sha256')
         )
    from signing_input;
$$;

-- İstemcideki SESSION_JOIN_EARLY_MINUTES ile aynı
create function private.session_join_early()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '10 minutes';
$$;

create function private.livekit_settings()
returns table (url text, api_key text, api_secret text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
  v_secret text;
begin
  select max(s.decrypted_secret) filter (where s.name = 'livekit_url'),
         max(s.decrypted_secret) filter (where s.name = 'livekit_api_key'),
         max(s.decrypted_secret) filter (where s.name = 'livekit_api_secret')
    into v_url, v_key, v_secret
    from vault.decrypted_secrets s
   where s.name in ('livekit_url', 'livekit_api_key', 'livekit_api_secret');

  if v_url is null or v_key is null or v_secret is null then
    raise exception 'VOICE_NOT_CONFIGURED' using errcode = 'P0001';
  end if;
  return query select v_url, v_key, v_secret;
end;
$$;

-- Erişim kodu yalnızca bu oturumun odasına girer ve yalnızca mikrofon yayınlar.
-- Süresi oturum bitişinden 5 dk sonra dolar.
create function public.join_session(p_session_id uuid)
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

revoke all on function private.base64url(bytea) from public;
revoke all on function private.sign_jwt_hs256(jsonb, text) from public;
revoke all on function private.session_join_early() from public;
revoke all on function private.livekit_settings() from public;
revoke all on function public.join_session(uuid) from public, anon;
grant execute on function public.join_session(uuid) to authenticated;
