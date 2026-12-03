-- =============================================================================
-- Kafadar · Kendi film kataloğumuz: açık veriden aktarma
-- =============================================================================
-- Katalog, tanışma havuzundaki başlıklar ile kullanıcıların eklediklerinden
-- ibaretti. Film bilgisi (ad, özgün ad, yıl) artık Wikidata'dan da aktarılır:
-- yapılandırılmış verisi CC0'dır, atıf zorunlu değildir (uygulama yine de anar).
-- Afiş aktarılmaz; afişsiz başlıkları uygulama kendi kapağıyla gösterir.
--
-- `scripts/catalog.mjs` Wikidata'yı sorgular ve satırları bu fonksiyona verir.
-- Fonksiyon tekrar çalıştırılabilir: aynı Wikidata kimliği ikinci kez yazılmaz.
-- =============================================================================

alter table public.titles
  add column wikidata_id text
    constraint titles_wikidata_id_check check (wikidata_id ~ '^Q[1-9][0-9]*$')
    constraint titles_wikidata_id_key unique;

comment on column public.titles.wikidata_id is
  'Wikidata öğe kimliği (ör. Q47703). Katalog aktarımının aynı filmi ikinci kez eklememesi içindir.';

-- p_rows: [{ "wikidata_id": "Q47703", "title": "Baba", "original_title": "The Godfather",
--            "alt_titles": ["..."], "release_year": 1972 }, ...]
--
-- Her satır için sırayla:
--   1. Kimlik katalogda varsa dokunulmaz (elle düzeltilmiş adın üzerine yazılmaz).
--   2. Aynı yılın, adı ya da özgün adı tutan kimliksiz bir başlığı varsa kimlik ona
--      yazılır; adı değişmez, eksik özgün adı ve diğer adları tamamlanır.
--      Tanışma havuzu ve kullanıcıların eklediği başlıklar böyle eşleşir.
--   3. Yoksa yeni başlık eklenir. Aynı ad ve yılda başka bir film zaten varsa atlanır.
create function private.import_catalog(p_rows jsonb)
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
  v_inserted integer := 0;
  v_linked integer := 0;
  v_skipped integer := 0;
begin
  for v_row in
    select *
      from jsonb_to_recordset(p_rows)
        as r(wikidata_id text, title text, original_title text, alt_titles jsonb, release_year integer)
  loop
    v_title := left(btrim(v_row.title), 300);
    v_original := nullif(left(btrim(v_row.original_title), 300), '');
    -- Yıl aralık dışındaysa film yine eklenir, yılı boş kalır
    if v_row.release_year not between 1870 and 2100 then
      v_row.release_year := null;
    end if;

    if v_row.wikidata_id is null
       or v_row.wikidata_id !~ '^Q[1-9][0-9]*$'
       or private.normalize_title(v_title) is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    if exists (select 1 from public.titles t where t.wikidata_id = v_row.wikidata_id) then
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

    insert into public.titles (kind, title, original_title, alt_titles, release_year, wikidata_id)
    values (
      'movie',
      v_title,
      v_original,
      array(select name from unnest(v_alt) as n(name) where name <> v_title and name is distinct from v_original),
      v_row.release_year,
      v_row.wikidata_id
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
