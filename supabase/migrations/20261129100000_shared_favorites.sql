-- =============================================================================
-- Kafadar · İkinizin de sevdiği filmler
-- =============================================================================
-- Uyum yüzdesi tek başına soyut kalıyor: kişi sayfasında, iki kişinin de yüksek
-- puan verdiği (4 ve üzeri) başlıklar gösterilir.
--
-- Gizlilik: puanlar başkalarına kapalıdır (ratings RLS). Bu fonksiyon yalnızca
-- çağıranın da sevdiği başlıkları döner ve karşı tarafın puanını vermez; "o da
-- sevdi" bilgisinden fazlası açığa çıkmaz. Engelli çiftler ve onboarding'i
-- bitmemiş (keşfette görünmeyen) kişiler için boş döner.
-- =============================================================================

create function public.get_shared_favorites(p_user_id uuid, p_limit integer default 12)
returns table (
  id bigint,
  title text,
  original_title text,
  release_year smallint,
  poster_url text,
  kind public.title_kind
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.title, t.original_title, t.release_year, t.poster_url, t.kind
    from public.ratings mine
    join public.ratings theirs on theirs.title_id = mine.title_id and theirs.user_id = p_user_id
    join public.titles t on t.id = mine.title_id
   where mine.user_id = (select auth.uid())
     and p_user_id <> (select auth.uid())
     and mine.rating >= 4
     and theirs.rating >= 4
     and not private.is_blocked_pair((select auth.uid()), p_user_id)
     and exists (
       select 1 from public.profiles p where p.id = p_user_id and p.onboarding_completed_at is not null
     )
   -- En çok sevilenler önce; karşı tarafın puanı sıralamada kullanılır ama dönmez
   order by mine.rating + theirs.rating desc, t.id
   limit greatest(1, least(coalesce(p_limit, 12), 24));
$$;

revoke all on function public.get_shared_favorites(uuid, integer) from public, anon;
grant execute on function public.get_shared_favorites(uuid, integer) to authenticated;
