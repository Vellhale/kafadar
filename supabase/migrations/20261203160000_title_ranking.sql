-- =============================================================================
-- Kafadar · Film sıralaması ve Kafadar puanı
-- =============================================================================
-- Liste en popülerden en az popülere sıralanır. Henüz yeterli kullanıcı puanı
-- olmadığı için sıralama ilgi verisiyle başlar, puanlar geldikçe kendiliğinden
-- Kafadar puanına kayar.
--
--   ilgi   = 0,8 · okunma + 0,2 · yaygınlık   (ikisi de logaritmik, 0–1)
--     okunma:    filmin Türkçe Vikipedi maddesinin son 60 gündeki okunması (tr_views;
--                ani sıçramaları betik kırpar)
--     yaygınlık: kaç dildeki Vikipedi'de maddesi olduğu (popularity)
--   ağırlık = n / (n + 20) / 2                (n: puan veren kişi; en çok yarım)
--   sıra   = (1 − ağırlık) · ilgi + ağırlık · kalite
--     kalite: 3,5'e doğru çekilmiş ortalama puan (10 kişilik ön kabul), 0–1
--
-- Yaygınlık tek başına yanıltıcıydı: 135 dilde maddesi olan bir filmin Türkçe
-- maddesi yılda 709 kez, "Esaretin Bedeli"ninki 60.545 kez okunuyor.
--
-- Gizlilik: puanlar başkalarına kapalıdır (ratings RLS). Bir filmin ortalaması,
-- en az 5 kişi puanlamadan ne gösterilir ne sıralamaya katılır. Demo hesaplar
-- (demo.*@kafadar.test) sayılmaz.
-- =============================================================================

alter table public.titles
  add column tr_views integer constraint titles_tr_views_check check (tr_views >= 0),
  add column kafadar_score numeric(2, 1) constraint titles_kafadar_score_check check (kafadar_score between 0.5 and 5),
  add column kafadar_votes integer not null default 0 constraint titles_kafadar_votes_check check (kafadar_votes >= 0),
  add column rank_score real not null default 0;

comment on column public.titles.tr_views is
  'Türkçe Vikipedi maddesinin son 60 gündeki okunması (Wikimedia, CC0). Maddesi yoksa boştur.';
comment on column public.titles.kafadar_score is
  'Kafadar kullanıcılarının ortalama puanı; en az 5 kişi puanlayınca dolar (private.refresh_title_ranks).';
comment on column public.titles.kafadar_votes is
  'kafadar_score''a giren puan sayısı; 5''in altında 0 yazılır.';
comment on column public.titles.rank_score is
  'Film listelerinin "Popüler" sıralaması (private.refresh_title_ranks).';

drop index public.titles_popularity_idx;
create index titles_rank_idx on public.titles (rank_score desc, id);

-- -----------------------------------------------------------------------------
-- Sıralamayı ve Kafadar puanını yeniden hesaplar; değişen başlık sayısını döner
-- -----------------------------------------------------------------------------
create function private.refresh_title_ranks()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with votes as (
    select r.title_id, count(*)::integer as n, avg(r.rating) as average
      from public.ratings r
      join auth.users u on u.id = r.user_id
     where r.rating is not null
       and coalesce(u.email, '') not like 'demo.%@kafadar.test'
     group by r.title_id
    having count(*) >= 5
  ),
  signals as (
    select t.id,
           coalesce(v.n, 0) as n,
           v.average,
           -- 100.000 okunma ve 200 dil tam puan sayılır
             0.8 * least(1, ln(1 + coalesce(t.tr_views, 0)) / ln(100001))
           + 0.2 * least(1, ln(1 + coalesce(t.popularity, 0)) / ln(201)) as interest,
           (coalesce(v.n, 0) / (coalesce(v.n, 0) + 20.0)) / 2 as weight,
           ((coalesce(v.n * v.average, 0) + 35) / (coalesce(v.n, 0) + 10) - 0.5) / 4.5 as quality
      from public.titles t
      left join votes v on v.title_id = t.id
  ),
  ranks as (
    select id, n, round(average, 1) as score, ((1 - weight) * interest + weight * quality)::real as rank_score
      from signals
  )
  update public.titles t
     set kafadar_score = r.score, kafadar_votes = r.n, rank_score = r.rank_score
    from ranks r
   where r.id = t.id
     and (t.kafadar_score, t.kafadar_votes, t.rank_score) is distinct from (r.score, r.n, r.rank_score);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Katalog betiği okunma sayılarını yazar: [{ "wikidata_id": "Q47703", "tr_views": 7463 }, ...]
create function private.set_title_views(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.titles t
     set tr_views = r.tr_views
    from jsonb_to_recordset(p_rows) as r(wikidata_id text, tr_views integer)
   where t.wikidata_id = r.wikidata_id
     and r.tr_views >= 0;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Yalnızca veritabanı sahibi (aktarma betiği ve pg_cron) çağırır
revoke all on function private.refresh_title_ranks() from public, anon, authenticated;
revoke all on function private.set_title_views(jsonb) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Arama: aynı derecede eşleşenlerde popüler olan önce gelir
-- -----------------------------------------------------------------------------
create or replace function public.search_titles(p_query text, p_limit integer default 20)
returns setof public.titles
language sql
stable
security definer
set search_path = ''
as $$
  with q as (select private.normalize_title(p_query) as key)
  select t.*
    from public.titles t, q
   where q.key is not null
     and exists (select 1 from unnest(t.search_keys) as k(key) where k.key like '%' || q.key || '%')
   order by
     exists (select 1 from unnest(t.search_keys) as k(key) where k.key = q.key) desc,
     exists (select 1 from unnest(t.search_keys) as k(key) where k.key like q.key || '%') desc,
     t.rank_score desc,
     t.onboarding_rank nulls last,
     t.title
   limit greatest(1, least(p_limit, 50));
$$;

select private.refresh_title_ranks();

-- Her gece 03.20'de (Türkiye) tazelenir; pg_cron yalnızca Supabase'te kuruludur (PGlite'ta yok)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('kafadar-title-ranks', '20 0 * * *', 'select private.refresh_title_ranks()');
  end if;
end;
$$;
