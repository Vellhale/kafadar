-- =============================================================================
-- Kafadar · Film araması: insanlar adı nasıl yazarsa yazsın film bulunsun
-- =============================================================================
-- Arama yalnızca yazılanı aynen içeren adları buluyordu. "gora" G.O.R.A.'yı, "xmen"
-- X-Men'i, "matriks" Matrix'i getirmiyordu. Artık:
--
--   - noktalama ve boşluk önemsiz:  gora → G.O.R.A., orumcekadam → Örümcek-Adam
--   - kelime sırası önemsiz:        kardeşliği yüzük → Yüzük Kardeşliği
--   - Romen rakamı = rakam:         baba 2 → Baba II
--   - harf hatası hoş görülür:      matriks → Matrix, hlaka → Halka
--
-- Türkçe ad, özgün ad ve diğer adların hepsine bakılır (intersteller → Yıldızlararası).
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;
create extension if not exists fuzzystrmatch with schema extensions;

-- Arama biçimi: normalize_title'ın bilmediği Latin harflerini de sadeleştirir, Romen rakamlarını
-- rakama çevirir. Tek başına V ve X yalnızca sonda rakam sayılır ("Rocky V", ama "V for Vendetta").
-- normalize_title değişmez: CSV eşleştirmesi, tekillik ve istemci ona bağlıdır.
create function private.search_form(p_title text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
         regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
           private.normalize_title(translate(
             replace(replace(replace(replace(p_title, 'ß', 'ss'), 'æ', 'ae'), 'Æ', 'Ae'), 'œ', 'oe'),
             'ŁłØøŘřŚśŠšŽžŻżŹźČčĆćŃńŇňĚěĘęĄąŐőŰűŮůÝýŤťĎďĀāĒēĪīŌōŪū',
             'LlOoRrSsSsZzZzZzCcCcNnNnEeEeAaOoUuUuYyTtDdAaEeIiOoUu'
           )),
           '\mii\M', '2', 'g'), '\miii\M', '3', 'g'), '\miv\M', '4', 'g'), ' v$', ' 5'), '\mvi\M', '6', 'g'),
           '\mvii\M', '7', 'g'), '\mviii\M', '8', 'g'), '\mix\M', '9', 'g'), ' x$', ' 10'), '\mxi\M', '11', 'g');
$$;

create function private.title_search_forms(p_title text, p_original_title text, p_alt_titles text[])
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(distinct f.form order by f.form), '{}')
    from unnest(array[p_title, p_original_title] || coalesce(p_alt_titles, '{}')) as t(raw)
    cross join lateral (select private.search_form(t.raw) as form) as f
   where f.form is not null;
$$;

alter table public.titles
  add column search_forms text[] not null
    generated always as (private.title_search_forms(title, original_title, alt_titles)) stored;

comment on column public.titles.search_forms is
  'Başlığın bütün adlarının arama biçimi (private.search_form); search_titles bunlarda arar.';

-- -----------------------------------------------------------------------------
-- Eşleşme basamakları (küçük olan önce gelir), basamak içinde popüler olan önde:
--   0 adın tamamı · 1 ad böyle başlıyor · 2 adın içinde bir kelime böyle başlıyor
--   3 kelimelerin hepsi geçiyor (sıra önemsiz) ya da kelime ortasında geçiyor
--   4 yazılışı yakın
-- 0, 1 ve 2'de boşluklar yok sayılır.
-- -----------------------------------------------------------------------------
create or replace function public.search_titles(p_query text, p_limit integer default 20)
returns setof public.titles
language sql
stable
security definer
set search_path = ''
as $$
  -- materialized: yoksa sorgunun biçimi her film için yeniden hesaplanır (0,1 yerine 2 saniye)
  with q as materialized (
    select s.form,
           replace(s.form, ' ', '') as compact,
           -- "gora" → (^| )g ?o ?r ?a : kelime başından başlar, aradaki boşluklar önemsiz.
           -- Biçim yalnızca a-z, 0-9 ve boşluk içerir; özel karakter kaçışı gerekmez.
           '(^| )' || regexp_replace(replace(s.form, ' ', ''), '(.)(?=.)', '\1 ?', 'g') as pattern
      from (select private.search_form(left(p_query, 100)) as form) s
     where s.form is not null
  ),
  matches as materialized (
    select t.id, t.rank_score, t.onboarding_rank, t.title, m.tier,
           -- Aynen eşleşenlerde yakınlık sıralamaya girmez; üç harf ve altında yakın eşleşme aranmaz
           case when m.tier < 4 or char_length(q.compact) < 4 then 0 else m.closeness end as closeness
      from public.titles t
      cross join q
      cross join lateral (
        select min(case
                     when c.compact = q.compact then 0
                     when starts_with(c.compact, q.compact) then 1
                     when strpos(c.compact, q.compact) = 0 then 4
                     when f.form ~ q.pattern then 2
                     when strpos(f.form, q.form) > 0 then 3
                     else 4
                   end) as tier,
               max(greatest(
                 -- Üç harflik parçaların benzerliği: uzun adlarda ve adın içindeki kelimelerde iyi
                 extensions.similarity(f.form, q.form),
                 extensions.strict_word_similarity(q.form, f.form),
                 -- Harf farkı sayısı: kısa adlarda iyi ("hlaka" → Halka). Adın tamamı ve baş tarafı
                 case when e.whole >= 0.6 then e.whole else 0 end,
                 case when e.head >= 0.75 then e.head * 0.95 else 0 end
               )) as closeness
          from unnest(t.search_forms) as f(form)
          cross join lateral (select left(replace(f.form, ' ', ''), 120) as compact) c
          cross join lateral (
            select 1 - extensions.levenshtein(c.compact, q.compact)::real
                       / greatest(char_length(c.compact), char_length(q.compact)) as whole,
                   1 - extensions.levenshtein(left(c.compact, char_length(q.compact)), q.compact)::real
                       / char_length(q.compact) as head
          ) e
      ) w
      cross join lateral (
        select case
                 -- En az bir gerçek kelime (3+ harf) olmalı: "g o r a" dört ayrı kelime gibi aranmaz
                 when w.tier = 4 and q.form ~ ' ' and q.form ~ '[a-z0-9]{3}' and not exists (
                   select 1
                     from unnest(string_to_array(q.form, ' ')) as word
                    where strpos(' ' || array_to_string(t.search_forms, ' '), ' ' || word) = 0
                 ) then 3
                 else w.tier
               end as tier,
               w.closeness
      ) m
  ),
  -- Adı tutan film varsa yakın olanlardan yalnızca çok benzeyenler eklenir
  best as (select max(case when tier <= 2 then 1 else closeness end) as closeness from matches)
  select t.*
    from matches m
    cross join best
    join public.titles t on t.id = m.id
   where m.tier < 4
      -- En yakın sonuçtan belirgin uzak olanlar gösterilmez
      or (m.closeness >= 0.4 and m.closeness >= best.closeness - 0.25)
   order by
     m.tier,
     -- Yakınlığı birbirine benzeyenlerde popüler olan öne geçer
     m.closeness + 0.5 * m.rank_score desc,
     m.onboarding_rank nulls last,
     m.title
   limit greatest(1, least(p_limit, 50));
$$;
