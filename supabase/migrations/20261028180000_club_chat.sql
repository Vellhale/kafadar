-- =============================================================================
-- Kafadar · Faz 1 · Kulüp sohbeti
-- =============================================================================
-- chat_messages tablosu, Realtime yayını ve üyelere özel RLS ilk şemada kuruldu
-- (20261027120000_init_schema.sql). Bu dosya sohbet ekranının ihtiyaç duyduğu
-- iki kuralı ekler:
--   * Engellediğin kişinin mesajları sana gelmez: ne sorguda ne Realtime'da.
--     Engel tek yönlüdür; engellenen kişi bir değişiklik görmez.
--   * Mesajını silebilirsin: içerik veritabanında da silinir, yerinde yalnızca
--     "silindi" kaydı kalır. Silinmiş mesaj düzenlenemez ve geri alınamaz.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Engellenen gönderenin mesajları gizli
-- -----------------------------------------------------------------------------
-- user_blocks politikası kullanıcıya yalnızca kendi engellerini gösterdiği için
-- alt sorgu oturumdaki kullanıcının yetkisiyle çalışır; ek yardımcı gerekmez.
drop policy "chat_messages: members read" on public.chat_messages;
create policy "chat_messages: members read" on public.chat_messages
  for select to authenticated
  using (
    private.is_club_member(club_id)
    and not exists (
      select 1
        from public.user_blocks b
       where b.blocker_id = (select auth.uid())
         and b.blocked_id = chat_messages.sender_id
    )
  );

-- -----------------------------------------------------------------------------
-- 2) Silme: içerik saklanmaz
-- -----------------------------------------------------------------------------
-- İstemci yalnızca deleted_at alanını doldurur; zamanı ve yer tutucu metni
-- sunucu yazar. Realtime'daki UPDATE olayı da silinen metni taşımaz.
create or replace function private.touch_chat_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Yalnızca içerik değişikliklerini engeller; oturum silinince session_id'nin
  -- boşaltılması gibi sistem güncellemeleri silinmiş mesajda da çalışır.
  if old.deleted_at is not null
     and (new.body is distinct from old.body or new.deleted_at is distinct from old.deleted_at) then
    raise exception 'MESSAGE_DELETED' using errcode = 'P0001';
  end if;

  if new.deleted_at is not null and old.deleted_at is null then
    new.deleted_at := now();
    new.body := 'Bu mesaj silindi.';
    new.edited_at := old.edited_at;
  elsif new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
