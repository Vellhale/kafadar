-- CSV içe aktarımı gerçek Supabase'te "UPDATE requires a WHERE clause" hatasıyla düşüyordu:
-- PostgREST bağlantılarında (authenticator rolü) safeupdate yüklüdür ve WHERE'siz UPDATE/DELETE'i
-- reddeder. Katalog eşleştirmesindeki UPDATE'e koşul eklendi (o anda bütün satırlarda title_id boştur,
-- sonuç değişmez). Fonksiyonun geri kalanı ilk şemadakiyle aynıdır.

create or replace function public.import_ratings(p_source public.rating_source, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_received integer;
  v_created_titles integer;
  v_saved integer;
  v_rated integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_source = 'manual' then
    raise exception 'INVALID_IMPORT_SOURCE' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'INVALID_IMPORT_PAYLOAD' using errcode = '22023';
  end if;

  v_received := jsonb_array_length(p_items);
  if v_received > 1000 then
    raise exception 'IMPORT_BATCH_TOO_LARGE' using errcode = '22023';
  end if;

  create temporary table import_rows (
    kind public.title_kind not null,
    title text not null,
    release_year smallint,
    search_key text not null,
    rating numeric(2, 1),
    watched_on date,
    title_id bigint
  ) on commit drop;

  -- 1) Temizle: geçersiz yıl/puanı boşalt, puanı en yakın yarım yıldıza yuvarla.
  --    Aynı başlık birden çok kez geldiyse (ör. tekrar izlemeler) puanlı olanı,
  --    sonra en güncelini tut (istemcideki dedupeItems ile aynı kural).
  insert into pg_temp.import_rows (kind, title, release_year, search_key, rating, watched_on)
  select distinct on (x.kind, x.search_key, x.release_year)
         x.kind, x.title, x.release_year, x.search_key, x.rating, x.watched_on
  from (
    select
      case when i.kind = 'series' then 'series' else 'movie' end::public.title_kind as kind,
      left(btrim(i.title), 300) as title,
      case when i.year between 1870 and 2100 then i.year::smallint end as release_year,
      private.normalize_title(left(btrim(i.title), 300)) as search_key,
      case when i.rating between 0.5 and 5 then round(i.rating * 2) / 2 end as rating,
      i.watched_on
    from jsonb_to_recordset(p_items) as i(title text, year integer, kind text, rating numeric, watched_on date)
  ) as x
  where x.search_key is not null
  order by x.kind, x.search_key, x.release_year, (x.rating is null), x.watched_on desc nulls last;

  -- 2) Katalogla eşleştir: tam yıl eşleşmesi > onboarding havuzu > en eski kayıt
  update pg_temp.import_rows r
     set title_id = (
       select t.id
         from public.titles t
        where t.kind = r.kind
          and t.search_keys @> array[r.search_key]
          and (r.release_year is null or t.release_year is null or abs(t.release_year - r.release_year) <= 1)
        order by (t.release_year = r.release_year) desc nulls last, t.onboarding_rank nulls last, t.id
        limit 1
     )
   where r.title_id is null;

  -- 3) Katalogda olmayanları ekle (TMDB zenginleştirmesi sonraki bir görevde)
  insert into public.titles (kind, title, release_year)
  select r.kind, r.title, r.release_year
    from pg_temp.import_rows r
   where r.title_id is null
  on conflict (kind, dedupe_key) do nothing;
  get diagnostics v_created_titles = row_count;

  update pg_temp.import_rows r
     set title_id = t.id
    from public.titles t
   where r.title_id is null
     and t.kind = r.kind
     and t.dedupe_key = r.search_key || '|' || coalesce(r.release_year::text, '');

  -- 4) Puanları yaz. Farklı adlar aynı başlığa düşebilir (ör. "Kış Uykusu" ve
  --    "Winter Sleep"); ON CONFLICT aynı satırı iki kez güncelleyemeyeceği için tekilleştir.
  insert into public.ratings as cur (user_id, title_id, rating, source, watched_on)
  select distinct on (r.title_id) v_uid, r.title_id, r.rating, p_source, r.watched_on
    from pg_temp.import_rows r
   where r.title_id is not null
   order by r.title_id, r.rating desc nulls last, r.watched_on desc nulls last
  on conflict (user_id, title_id) do update
     set rating = coalesce(excluded.rating, cur.rating),
         source = case when excluded.rating is not null then excluded.source else cur.source end,
         watched_on = coalesce(excluded.watched_on, cur.watched_on);
  get diagnostics v_saved = row_count;

  select count(distinct r.title_id) into v_rated
    from pg_temp.import_rows r
   where r.title_id is not null and r.rating is not null;

  return jsonb_build_object(
    'received', v_received,
    'saved', v_saved,
    'rated', v_rated,
    'created_titles', v_created_titles
  );
end;
$$;
