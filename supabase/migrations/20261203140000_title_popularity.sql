-- =============================================================================
-- Kafadar · Katalogda popülerlik: puanlama listesinin sıralaması
-- =============================================================================
-- Puanlama ekranı artık yalnızca 48 filmlik tanışma havuzunu değil bütün kataloğu
-- listeler; kullanıcı popülerliğe ya da ada göre sıralar. Popülerlik ölçüsü filmin
-- kaç dildeki Vikipedi'de maddesi olduğudur (Wikidata, CC0). IMDb ve TMDB puanları
-- yalnızca ticari olmayan kullanıma açık olduğu için alınmaz.
--
-- import_catalog popülerliği de yazar; katalogdaki filmlerde yalnızca bu alan
-- güncellenir (ad ezilmez), yani aktarma yeniden çalıştırılınca değer tazelenir.
-- =============================================================================

alter table public.titles
  add column popularity smallint
    constraint titles_popularity_check check (popularity >= 0);

comment on column public.titles.popularity is
  'Filmin kaç dildeki Vikipedi''de maddesi olduğu (Wikidata). Puanlama listesinin "Popüler" sıralaması; elle eklenen başlıklarda boştur.';

-- Sıralamalar: popüler (tanışma havuzu önce, sonra popülerlik) ve ada göre (dedupe_key: sadeleştirilmiş ad + yıl)
create index titles_popularity_idx on public.titles (popularity desc nulls last, id);

create or replace function private.import_catalog(p_rows jsonb)
returns table (inserted integer, linked integer, skipped integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_title text;
  v_original text;
  v_alt text[];
  v_keys text[];
  v_match bigint;
  v_count integer;
  v_popularity smallint;
  v_inserted integer := 0;
  v_linked integer := 0;
  v_skipped integer := 0;
begin
  for v_row in
    select *
      from jsonb_to_recordset(p_rows)
        as r(wikidata_id text, title text, original_title text, alt_titles jsonb, release_year integer, popularity integer)
  loop
    v_title := left(btrim(v_row.title), 300);
    v_original := nullif(left(btrim(v_row.original_title), 300), '');
    -- Yıl aralık dışındaysa film yine eklenir, yılı boş kalır
    if v_row.release_year not between 1870 and 2100 then
      v_row.release_year := null;
    end if;

    v_popularity := case when v_row.popularity between 0 and 32767 then v_row.popularity end;

    if v_row.wikidata_id is null
       or v_row.wikidata_id !~ '^Q[1-9][0-9]*$'
       or private.normalize_title(v_title) is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    -- Katalogdaki film: adı ezilmez, yalnızca popülerliği güncellenir
    update public.titles t
       set popularity = coalesce(v_popularity, t.popularity)
     where t.wikidata_id = v_row.wikidata_id;
    if found then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    select coalesce(array_agg(distinct left(btrim(a.name), 300)), '{}')
      into v_alt
      from jsonb_array_elements_text(coalesce(v_row.alt_titles, '[]'::jsonb)) as a(name)
     where private.normalize_title(a.name) is not null;

    v_keys := array_remove(array[private.normalize_title(v_title), private.normalize_title(v_original)], null);

    select t.id
      into v_match
      from public.titles t
     where t.kind = 'movie'
       and t.wikidata_id is null
       and t.release_year is not distinct from v_row.release_year
       and (private.normalize_title(t.title) = any (v_keys) or private.normalize_title(t.original_title) = any (v_keys))
     order by t.onboarding_rank nulls last, t.id
     limit 1;

    if v_match is not null then
      update public.titles t
         set wikidata_id = v_row.wikidata_id,
             popularity = coalesce(v_popularity, t.popularity),
             original_title = coalesce(t.original_title, v_original),
             alt_titles = (
               select coalesce(array_agg(distinct name), '{}')
                 from unnest(t.alt_titles || v_alt || array[v_title]) as n(name)
                where name <> t.title and name is distinct from coalesce(t.original_title, v_original)
             )
       where t.id = v_match;
      v_linked := v_linked + 1;
      continue;
    end if;

    insert into public.titles (kind, title, original_title, alt_titles, release_year, wikidata_id, popularity)
    values (
      'movie',
      v_title,
      v_original,
      array(select name from unnest(v_alt) as n(name) where name <> v_title and name is distinct from v_original),
      v_row.release_year,
      v_row.wikidata_id,
      v_popularity
    )
    on conflict (kind, dedupe_key) do nothing;

    get diagnostics v_count = row_count;
    if v_count = 1 then
      v_inserted := v_inserted + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  return query select v_inserted, v_linked, v_skipped;
end;
$$;

-- Yalnızca veritabanı sahibi (aktarma betiği) çağırır
revoke all on function private.import_catalog(jsonb) from public, anon, authenticated;
