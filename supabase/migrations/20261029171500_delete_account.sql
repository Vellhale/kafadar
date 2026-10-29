-- =============================================================================
-- Uygulama içinden hesap silme (KVKK)
-- =============================================================================
-- Kullanıcı şifresini yeniden girerek hesabını kalıcı olarak siler. Şifre sunucuda
-- doğrulanır: çalınmış bir oturumla hesap silinemez.
--
-- Silme auth.users'tan başlar; gerisini ilk şemadaki yabancı anahtarlar yapar:
--   * silinir: profil, puanlar ve zevk vektörü, kulüp üyelikleri, mesajlar,
--     kendi raporları, reklam ödülü
--   * anonim kalır: kullanıcı hakkındaki raporlar
--   * sürer (planlayan / kurucu boşalır): kurduğu kulüpler ve planladığı oturumlar;
--     son üyesi olduğu kulüp kapanır (sync_club_status)
-- =============================================================================

create function public.delete_my_account(p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_hash text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select encrypted_password into v_hash from auth.users where id = v_uid for update;
  -- Supabase Auth şifreleri bcrypt ile saklar; crypt aynı tuzla aynı özeti üretiyorsa şifre doğrudur
  if coalesce(v_hash, '') = '' or extensions.crypt(coalesce(p_password, ''), v_hash) <> v_hash then
    raise exception 'INVALID_PASSWORD' using errcode = 'P0001';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
