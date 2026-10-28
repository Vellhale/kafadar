-- =============================================================================
-- Kafadar · Faz 1 · Eşleştirme servisi
-- =============================================================================
-- public.run_matching() akışı:
--   1. Havuz: onboarding'i tamamlamış ve aktif bir kulübü olmayan kullanıcılar.
--   2. Zevk vektörü (pgvector, 256 boyut): her boyut bir çapa başlık; değer,
--      kullanıcının o başlığa verdiği puanın kendi taban çizgisinden sapması.
--      Taban çizgisi = ortalama puan, 3 puanlık 5 sanal oyla sönümlenmiş. Böylece
--      her filme aynı puanı veren kullanıcı da anlamlı bir vektöre sahip olur
--      ("bu filmleri sevdim" sinyali); düz ortalamayla vektörü sıfır çıkardı.
--   3. Aday bulma: kosinüs mesafesiyle en yakın kullanıcılar (pgvector, HNSW).
--   4. Kesin skor: ortak puanlanan başlıklarda aynı sapmaların kosinüs benzerliği
--      (Pearson korelasyonunun kullanıcı taban çizgisiyle merkezlenmiş türevi),
--      az ortak başlığa ceza n / (n + 10). En az 3 ortak başlık gerekir.
--   5. Kısıtlı kümeleme, iki aşamada:
--      a) Çekirdek: komşuluğu en güçlü kullanıcıdan başlayarak 4 kişilik çekirdekler.
--         Aday, gruptaki uyumu kendi en iyi komşularıyla uyumunun %60'ından azsa
--         alınmaz; böylece başka bir grupta çok daha iyi uyacak kişi "kapılmaz".
--      b) Ekleme: artan kişiler, ortalama vektörü kendilerine en yakın 3 çekirdekten
--         en iyi uydukları gruba eklenir (en fazla 6 kişi, uyum ≥ 0.15).
--      Her iki aşamada: birbirini engelleyenler aynı gruba girmez, uyumu negatif
--      aday alınmaz. Çekirdeğe ya da gruba yerleşemeyen bir sonraki turu bekler.
-- Çalıştırma: elle `select public.run_matching();` ya da pg_cron ile periyodik
-- (docs/ARCHITECTURE.md). Yalnızca service_role / postgres çağırabilir.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Çapa başlıklar: zevk vektörünün boyutları
-- -----------------------------------------------------------------------------
create table public.taste_anchors (
  dim smallint primary key check (dim between 0 and 255),
  title_id bigint not null unique references public.titles (id) on delete cascade,
  added_at timestamptz not null default now()
);
comment on table public.taste_anchors is 'Zevk vektörünün boyutları. Boyutlar yeniden sıralanmaz; yalnızca boş olanlar en çok puanlanan başlıklarla doldurulur.';

-- İlk 48 boyut: onboarding havuzu (herkesin puanlama ihtimali en yüksek başlıklar)
insert into public.taste_anchors (dim, title_id)
select (t.onboarding_rank - 1)::smallint, t.id
from public.titles t
where t.onboarding_rank between 1 and 256
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Eşleştirme çalıştırmalarının kaydı (doğrulama prototipinde analiz için)
-- -----------------------------------------------------------------------------
create table public.matching_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  eligible_count integer not null default 0,
  clubs_created integer not null default 0,
  matched_users integer not null default 0,
  params jsonb not null default '{}'
);

alter table public.clubs
  add column matching_run_id uuid references public.matching_runs (id) on delete set null;

alter table public.taste_anchors enable row level security;
alter table public.matching_runs enable row level security;
revoke all on table public.taste_anchors, public.matching_runs from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Zevk hesapları (private: API'ye kapalı)
-- -----------------------------------------------------------------------------
create function private.taste_baseline(p_user_id uuid)
returns double precision
language sql
stable
set search_path = ''
as $$
  select ((coalesce(sum(r.rating), 0) + 5 * 3.0) / (count(r.rating) + 5))::double precision
  from public.ratings r
  where r.user_id = p_user_id and r.rating is not null;
$$;

create function private.compute_taste_vector(p_user_id uuid)
returns extensions.vector
language sql
stable
set search_path = ''
as $$
  with baseline as (
    select private.taste_baseline(p_user_id) as value
  ), deviations as (
    select a.dim, r.rating::double precision - b.value as deviation
    from public.taste_anchors a
    join public.ratings r on r.title_id = a.title_id and r.user_id = p_user_id and r.rating is not null
    cross join baseline b
  )
  select array_agg(coalesce(d.deviation, 0)::real order by g.dim)::extensions.vector(256)
  from generate_series(0, 255) as g(dim)
  left join deviations d on d.dim = g.dim;
$$;

-- Vektörü günceller. Sinyal yoksa (hiç puan yok ya da tüm sapmalar sıfır) vektörü
-- siler ve false döner: kosinüs mesafesi sıfır vektörde tanımsızdır.
create function private.refresh_taste_vector(p_user_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_embedding extensions.vector;
  v_rated integer;
begin
  select count(*) into v_rated
    from public.ratings
   where user_id = p_user_id and rating is not null;

  v_embedding := private.compute_taste_vector(p_user_id);

  if v_rated = 0 or extensions.vector_norm(v_embedding) = 0 then
    delete from public.taste_vectors where user_id = p_user_id;
    return false;
  end if;

  insert into public.taste_vectors (user_id, embedding, rated_count, computed_at)
  values (p_user_id, v_embedding, v_rated, now())
  on conflict (user_id) do update
    set embedding = excluded.embedding,
        rated_count = excluded.rated_count,
        computed_at = excluded.computed_at;
  return true;
end;
$$;

-- İki kullanıcının ortak puanladığı başlıklardaki uyumu (-1..1, ceza uygulanmış).
-- 3'ten az ortak başlık varsa null: bilgi yok, eşleştirmede nötr (0) sayılır.
create function private.taste_similarity(p_a uuid, p_b uuid)
returns real
language sql
stable
set search_path = ''
as $$
  with base as (
    select private.taste_baseline(p_a) as a, private.taste_baseline(p_b) as b
  ), pairs as (
    select ra.rating::double precision - base.a as x,
           rb.rating::double precision - base.b as y
    from public.ratings ra
    join public.ratings rb on rb.title_id = ra.title_id and rb.user_id = p_b and rb.rating is not null
    cross join base
    where ra.user_id = p_a and ra.rating is not null
  )
  select case
    when count(*) < 3 or sum(x * x) = 0 or sum(y * y) = 0 then null
    else (sum(x * y) / sqrt(sum(x * x) * sum(y * y)) * count(*) / (count(*) + 10.0))::real
  end
  from pairs;
$$;

create function private.is_blocked_pair(p_a uuid, p_b uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

-- Boş boyutları, havuz dışında en çok puanlanan başlıklarla doldurur
-- (ör. Letterboxd'dan gelen popüler filmler). Mevcut boyutlara dokunmaz.
create function private.refresh_taste_anchors(p_min_raters integer default 3)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_added integer;
begin
  with free_dims as (
    select g.dim::smallint as dim, row_number() over (order by g.dim) as slot
    from generate_series(0, 255) as g(dim)
    where not exists (select 1 from public.taste_anchors a where a.dim = g.dim)
  ), popular as (
    select r.title_id, row_number() over (order by count(*) desc, r.title_id) as slot
    from public.ratings r
    where r.rating is not null
      and not exists (select 1 from public.taste_anchors a where a.title_id = r.title_id)
    group by r.title_id
    having count(*) >= p_min_raters
  )
  insert into public.taste_anchors (dim, title_id)
  select f.dim, p.title_id
  from free_dims f
  join popular p on p.slot = f.slot;

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

-- Kulübü kurar. Adı, üyelerin (en az 3'ünün) ortak olarak en yüksek puanladığı film.
create function private.create_club(p_members uuid[], p_run_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_club_id uuid;
  v_score real;
  v_name text;
begin
  select avg(coalesce(private.taste_similarity(a.user_id, b.user_id), 0))::real
    into v_score
    from unnest(p_members) as a(user_id)
    join unnest(p_members) as b(user_id) on a.user_id < b.user_id;

  select left(t.title, 52) || ' Kulübü'
    into v_name
    from public.ratings r
    join public.titles t on t.id = r.title_id
   where r.user_id = any (p_members) and r.rating is not null and t.kind = 'movie'
   group by t.id, t.title
  having count(*) >= least(3, cardinality(p_members))
   order by avg(r.rating) desc, count(*) desc, t.id
   limit 1;

  insert into public.clubs (name, status, similarity_score, matching_run_id)
  values (coalesce(v_name, 'Kafadar Kulübü'), 'active', greatest(-1, least(1, coalesce(v_score, 0))), p_run_id)
  returning id into v_club_id;

  insert into public.club_members (club_id, user_id)
  select v_club_id, m.user_id from unnest(p_members) as m(user_id);

  return v_club_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Eşleştirme çalıştırması
-- -----------------------------------------------------------------------------
create function public.run_matching()
returns jsonb
language plpgsql
security definer
set search_path = ''
-- Geçici tablo temizliğinin "does not exist, skipping" bildirimleri pg_cron kayıtlarını kirletmesin
set client_min_messages = warning
as $$
declare
  c_min_size constant integer := 4;
  c_max_size constant integer := 6;
  c_neighbors constant integer := 20;        -- komşuluk gücü için bakılan en yakın kullanıcı
  c_candidate_pool constant integer := 40;   -- bir çekirdek için değerlendirilen aday
  c_attach_groups constant integer := 3;     -- artan kişi için değerlendirilen grup
  c_join_floor constant real := 0;           -- uyumu negatif olan aday alınmaz
  c_extend_floor constant real := 0.15;      -- çekirdeğe eklenecek kişinin en düşük uyumu
  c_relative_floor constant real := 0.6;     -- uyum ≥ 0.6 × kişinin kendi komşuluk gücü
  v_run_id uuid;
  v_seed record;
  v_candidates uuid[];
  v_group uuid[];
  v_best uuid;
  v_best_group integer;
  v_best_score real;
  v_group_no integer := 0;
  v_group_iter integer;
  v_members uuid[];
  v_eligible integer;
  v_clubs integer := 0;
  v_matched integer := 0;
begin
  -- pg_cron ile elle tetikleme çakışırsa ikinci çağrı hiçbir şey yapmadan döner.
  if not pg_try_advisory_xact_lock(hashtext('kafadar.run_matching')) then
    return jsonb_build_object('skipped', true, 'reason', 'already_running');
  end if;

  -- pgvector ≥ 0.8: filtreli HNSW aramasında yeterli aday dönmesi için yinelemeli tarama
  begin
    perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  exception when others then
    null;
  end;

  perform private.refresh_taste_anchors();

  drop table if exists pg_temp.match_pool;
  drop table if exists pg_temp.pair_scores;
  drop table if exists pg_temp.strengths;
  drop table if exists pg_temp.group_centroids;
  drop table if exists pg_temp.attach_options;

  create temporary table match_pool (
    user_id uuid primary key,
    waiting_since timestamptz not null,
    group_no integer
  ) on commit drop;

  create temporary table pair_scores (
    a uuid not null,
    b uuid not null,
    score real not null,
    primary key (a, b)
  ) on commit drop;
  create index on pg_temp.pair_scores (b);

  insert into pg_temp.match_pool (user_id, waiting_since)
  select p.id, p.onboarding_completed_at
    from public.profiles p
   where p.onboarding_completed_at is not null
     and not exists (
       select 1
         from public.club_members m
         join public.clubs c on c.id = m.club_id
        where m.user_id = p.id and m.left_at is null and c.status <> 'archived'
     );

  -- Vektörleri tazele; puanlarında sinyal olmayanlar bu tura katılmaz.
  delete from pg_temp.match_pool mp where not private.refresh_taste_vector(mp.user_id);

  select count(*) into v_eligible from pg_temp.match_pool;

  insert into public.matching_runs (eligible_count, params)
  values (v_eligible, jsonb_build_object(
    'min_size', c_min_size,
    'max_size', c_max_size,
    'neighbors', c_neighbors,
    'candidate_pool', c_candidate_pool,
    'attach_groups', c_attach_groups,
    'join_floor', c_join_floor,
    'extend_floor', c_extend_floor,
    'relative_floor', c_relative_floor
  ))
  returning id into v_run_id;

  -- Komşuluk gücü: kişinin vektörce en yakın komşularıyla kesin skorlarından en iyi 3'ünün ortalaması
  insert into pg_temp.pair_scores (a, b, score)
  select least(u.user_id, n.user_id), greatest(u.user_id, n.user_id),
         coalesce(private.taste_similarity(u.user_id, n.user_id), 0)
    from pg_temp.match_pool u
    join public.taste_vectors utv on utv.user_id = u.user_id
   cross join lateral (
     select tv.user_id
       from public.taste_vectors tv
       join pg_temp.match_pool mp on mp.user_id = tv.user_id
      where tv.user_id <> u.user_id
      order by tv.embedding operator(extensions.<=>) utv.embedding
      limit c_neighbors
   ) as n
  on conflict do nothing;

  create temporary table strengths on commit drop as
  select u.user_id,
         coalesce((
           select avg(top.score)
             from (
               select ps.score
                 from pg_temp.pair_scores ps
                where ps.a = u.user_id or ps.b = u.user_id
                order by ps.score desc
                limit 3
             ) as top
         ), 0)::real as strength
    from pg_temp.match_pool u;

  -- Aşama 1: 4 kişilik çekirdekler, komşuluğu en güçlü (sonra en uzun bekleyen) kullanıcıdan başlayarak
  for v_seed in
    select mp.user_id, tv.embedding, s.strength
      from pg_temp.match_pool mp
      join public.taste_vectors tv on tv.user_id = mp.user_id
      join pg_temp.strengths s on s.user_id = mp.user_id
     order by s.strength desc, mp.waiting_since, mp.user_id
  loop
    continue when exists (
      select 1 from pg_temp.match_pool where user_id = v_seed.user_id and group_no is not null
    );

    select array_agg(nearest.user_id order by nearest.distance)
      into v_candidates
      from (
        select tv.user_id, tv.embedding operator(extensions.<=>) v_seed.embedding as distance
          from public.taste_vectors tv
          join pg_temp.match_pool mp on mp.user_id = tv.user_id and mp.group_no is null
         where tv.user_id <> v_seed.user_id
           and not private.is_blocked_pair(tv.user_id, v_seed.user_id)
         order by tv.embedding operator(extensions.<=>) v_seed.embedding
         limit c_candidate_pool
      ) as nearest;

    continue when v_candidates is null;

    v_group := array[v_seed.user_id];
    while cardinality(v_group) < c_min_size loop
      insert into pg_temp.pair_scores (a, b, score)
      select least(c.user_id, g.user_id), greatest(c.user_id, g.user_id),
             coalesce(private.taste_similarity(c.user_id, g.user_id), 0)
        from unnest(v_candidates) as c(user_id)
       cross join unnest(v_group) as g(user_id)
       where c.user_id <> all (v_group)
         and not exists (
           select 1 from pg_temp.pair_scores ps
            where ps.a = least(c.user_id, g.user_id) and ps.b = greatest(c.user_id, g.user_id)
         )
      on conflict do nothing;

      v_best := null;
      select c.user_id
        into v_best
        from unnest(v_candidates) as c(user_id)
        join pg_temp.strengths cs on cs.user_id = c.user_id
       cross join unnest(v_group) as g(user_id)
        join pg_temp.pair_scores ps
          on ps.a = least(c.user_id, g.user_id) and ps.b = greatest(c.user_id, g.user_id)
       where c.user_id <> all (v_group)
         and not exists (
           select 1 from unnest(v_group) as m(user_id)
            where private.is_blocked_pair(c.user_id, m.user_id)
         )
       group by c.user_id, cs.strength
      having avg(ps.score) >= greatest(c_join_floor, c_relative_floor * cs.strength, c_relative_floor * v_seed.strength)
       order by avg(ps.score) desc, c.user_id
       limit 1;

      exit when v_best is null;
      v_group := v_group || v_best;
    end loop;

    if cardinality(v_group) = c_min_size then
      v_group_no := v_group_no + 1;
      update pg_temp.match_pool set group_no = v_group_no where user_id = any (v_group);
    end if;
  end loop;

  -- Aşama 2: artan kişileri, ortalama vektörü kendilerine en yakın gruplardan en iyi uyduklarına ekle
  if v_group_no > 0 then
    create temporary table group_centroids on commit drop as
    select mp.group_no, extensions.avg(tv.embedding) as centroid
      from pg_temp.match_pool mp
      join public.taste_vectors tv on tv.user_id = mp.user_id
     where mp.group_no is not null
     group by mp.group_no;

    create temporary table attach_options on commit drop as
    select u.user_id, near.group_no
      from pg_temp.match_pool u
      join public.taste_vectors utv on utv.user_id = u.user_id
     cross join lateral (
       select gc.group_no
         from pg_temp.group_centroids gc
        order by gc.centroid operator(extensions.<=>) utv.embedding
        limit c_attach_groups
     ) as near
     where u.group_no is null;

    loop
      insert into pg_temp.pair_scores (a, b, score)
      select least(o.user_id, m.user_id), greatest(o.user_id, m.user_id),
             coalesce(private.taste_similarity(o.user_id, m.user_id), 0)
        from pg_temp.attach_options o
        join pg_temp.match_pool u on u.user_id = o.user_id and u.group_no is null
        join pg_temp.match_pool m on m.group_no = o.group_no
       where not exists (
         select 1 from pg_temp.pair_scores ps
          where ps.a = least(o.user_id, m.user_id) and ps.b = greatest(o.user_id, m.user_id)
       )
      on conflict do nothing;

      v_best := null;
      v_best_group := null;
      select o.user_id, o.group_no
        into v_best, v_best_group
        from pg_temp.attach_options o
        join pg_temp.match_pool u on u.user_id = o.user_id and u.group_no is null
        join pg_temp.strengths us on us.user_id = o.user_id
        join pg_temp.match_pool m on m.group_no = o.group_no
        join pg_temp.pair_scores ps
          on ps.a = least(o.user_id, m.user_id) and ps.b = greatest(o.user_id, m.user_id)
       where (select count(*) from pg_temp.match_pool g where g.group_no = o.group_no) < c_max_size
         and not exists (
           select 1 from pg_temp.match_pool x
            where x.group_no = o.group_no and private.is_blocked_pair(o.user_id, x.user_id)
         )
       group by o.user_id, o.group_no, us.strength
      having avg(ps.score) >= greatest(c_extend_floor, c_relative_floor * us.strength)
       order by avg(ps.score) desc, o.user_id, o.group_no
       limit 1;

      exit when v_best is null;
      update pg_temp.match_pool set group_no = v_best_group where user_id = v_best;
    end loop;
  end if;

  -- Aşama 3: grupları kulübe dönüştür
  for v_group_iter in
    select distinct group_no from pg_temp.match_pool where group_no is not null order by group_no
  loop
    select array_agg(user_id order by waiting_since, user_id)
      into v_members
      from pg_temp.match_pool
     where group_no = v_group_iter;

    perform private.create_club(v_members, v_run_id);
    v_clubs := v_clubs + 1;
    v_matched := v_matched + cardinality(v_members);
  end loop;

  update public.matching_runs
     set finished_at = now(), clubs_created = v_clubs, matched_users = v_matched
   where id = v_run_id;

  return jsonb_build_object(
    'run_id', v_run_id,
    'eligible', v_eligible,
    'clubs_created', v_clubs,
    'matched_users', v_matched,
    'waiting', v_eligible - v_matched
  );
end;
$$;

revoke all on function public.run_matching() from public, anon, authenticated;
grant execute on function public.run_matching() to service_role;

revoke all on function
  private.taste_baseline(uuid),
  private.compute_taste_vector(uuid),
  private.refresh_taste_vector(uuid),
  private.taste_similarity(uuid, uuid),
  private.is_blocked_pair(uuid, uuid),
  private.refresh_taste_anchors(integer),
  private.create_club(uuid[], uuid)
from public;
