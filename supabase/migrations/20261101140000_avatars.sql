-- =============================================================================
-- Kafadar · Profil fotoğrafı
-- =============================================================================
-- Fotoğraf telefonda 512 px'e küçültülüp Supabase Storage'daki herkese açık
-- "avatars" kovasına <kullanıcı kimliği>/<ad>.jpg olarak yüklenir. Profil yalnızca
-- dosyanın yolunu tutar (avatar_path); adresi istemci kurar.
--   * Herkes yalnızca kendi klasörüne yükler ve oradan siler (Storage RLS).
--   * Yol profile doğrudan yazılamaz: set_avatar dosyanın kişinin kendi
--     klasöründe olduğunu ve gerçekten yüklendiğini denetler.
--   * Kulüp üyeleri ve benzer kişiler fotoğrafın yolunu da alır.
-- =============================================================================

-- İlk şemadaki kullanılmayan avatar_url sütunu dosya yolunu tutar
alter table public.profiles rename column avatar_url to avatar_path;
update public.profiles
   set avatar_path = null
 where avatar_path is not null and avatar_path !~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,64}\.jpg$';
alter table public.profiles
  add constraint profiles_avatar_path_format check (avatar_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,64}\.jpg$');
revoke update (avatar_path) on public.profiles from authenticated;

-- Herkese açık kova: yalnızca JPEG, en fazla 1 MB (512 px'lik fotoğraf ~50–100 KB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Yükleme INSERT ister; silme DELETE ile birlikte SELECT de ister
create policy avatars_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy avatars_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy avatars_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Profil fotoğrafını değiştirir (yol verilmezse kaldırır); önceki yolu döner, istemci o dosyayı siler
create function public.set_avatar(p_path text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_previous text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_path is not null and (
    p_path !~ ('^' || v_uid::text || '/[A-Za-z0-9_-]{1,64}\.jpg$')
    or not exists (select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = p_path)
  ) then
    raise exception 'INVALID_AVATAR' using errcode = 'P0001';
  end if;

  select p.avatar_path into v_previous from public.profiles p where p.id = v_uid for update;
  update public.profiles set avatar_path = p_path where id = v_uid;
  return v_previous;
end;
$$;

revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- 20261028140000_open_clubs.sql'deki kulüp kartı; üyelere avatar_path eklendi
create or replace function private.club_cards(p_user_id uuid, p_club_ids uuid[])
returns setof public.club_card
language sql
stable
set search_path = ''
as $$
  select c.id,
         c.name,
         c.description,
         c.status,
         c.created_by,
         c.created_at,
         (select count(*)::integer from public.club_members m where m.club_id = c.id and m.left_at is null),
         exists (
           select 1 from public.club_members m
            where m.club_id = c.id and m.user_id = p_user_id and m.left_at is null
         ),
         private.club_fit(p_user_id, c.id),
         (select coalesce(jsonb_agg(jsonb_build_object(
                    'user_id', p.id, 'username', p.username, 'display_name', p.display_name,
                    'avatar_path', p.avatar_path
                  ) order by m.user_id = c.created_by desc, m.joined_at, m.user_id), '[]'::jsonb)
            from public.club_members m
            join public.profiles p on p.id = m.user_id
           where m.club_id = c.id and m.left_at is null)
    from public.clubs c
   where c.id = any (p_club_ids) and c.status <> 'archived';
$$;

-- Dönüş tipi değiştiği için yeniden kurulur; gövde 20261028140000_open_clubs.sql ile aynı
drop function public.get_similar_people(integer);

create function public.get_similar_people(p_limit integer default 12)
returns table (user_id uuid, username text, display_name text, bio text, avatar_path text, compatibility real)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select tv.user_id, tv.embedding
      from public.taste_vectors tv
     where tv.user_id = (select auth.uid())
  ), nearest as (
    select tv.user_id
      from public.taste_vectors tv
     cross join me
      join public.profiles p on p.id = tv.user_id and p.onboarding_completed_at is not null
     where tv.user_id <> me.user_id
       and not private.is_blocked_pair(tv.user_id, me.user_id)
     order by tv.embedding operator(extensions.<=>) me.embedding
     limit 40
  )
  select p.id, p.username, p.display_name, p.bio, p.avatar_path, s.score
    from nearest n
    join public.profiles p on p.id = n.user_id
   cross join lateral (select private.taste_similarity((select auth.uid()), n.user_id) as score) as s
   where s.score is not null and s.score > 0
   order by s.score desc, p.id
   limit greatest(1, least(p_limit, 30));
$$;

revoke all on function public.get_similar_people(integer) from public, anon;
grant execute on function public.get_similar_people(integer) to authenticated;
