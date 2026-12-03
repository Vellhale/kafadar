// Supabase veritabanını PGlite (WASM içinde Postgres 17 + pgvector) üzerinde taklit eder.
// Docker veya yerel Supabase gerekmez: `npm run db:test`
//
// Taklit edilenler: anon / authenticated / service_role rolleri, auth şeması ve
// auth.uid(), Supabase'in public şemasına verdiği varsayılan geniş yetkiler
// (migration'lar bunları geri almalı), supabase_realtime yayını, extensions
// şemasındaki pgcrypto, Vault'un çözülmüş anahtar görünümü ve Storage'ın kova /
// nesne kayıtları (dosyaların kendisi değil; RLS politikaları denenebilsin diye).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import { fuzzystrmatch } from '@electric-sql/pglite/contrib/fuzzystrmatch';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { vector } from '@electric-sql/pglite-pgvector';

const MIGRATIONS_DIR = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));

const SUPABASE_SHIM = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  create schema auth;
  create schema extensions;
  grant usage on schema public, extensions, auth to anon, authenticated, service_role;
  create extension pgcrypto schema extensions;

  -- Supabase Vault: gerçekte şifreli tablo + çözülmüş görünüm; istemci rollerine kapalı
  create schema vault;
  create table vault.decrypted_secrets (name text primary key, decrypted_secret text not null);

  create table auth.users (
    id uuid primary key,
    instance_id uuid,
    aud text,
    role text,
    email text,
    encrypted_password text,
    email_confirmed_at timestamptz,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    created_at timestamptz default now(),
    updated_at timestamptz,
    confirmation_token text,
    email_change text,
    email_change_token_new text,
    recovery_token text
  );
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  -- Supabase Storage: kova ve nesne kayıtları (dosyaların kendisi yok), RLS ve klasör yardımcısı
  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (
    id text primary key,
    name text not null,
    public boolean default false,
    file_size_limit bigint,
    allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null,
    owner uuid default auth.uid(),
    created_at timestamptz default now(),
    unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  grant execute on function storage.foldername(text) to anon, authenticated, service_role;

  create publication supabase_realtime;

  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  set search_path to "$user", public, extensions;
`;

/**
 * Şemanın uygulandığı yeni bir veritabanı açar. Sorgular varsayılan olarak
 * süper kullanıcıyla (service_role gibi RLS'siz) çalışır; istemci davranışını
 * denemek için `as(userId | 'anon', fn)` kullanılır.
 *
 * `stopBefore` verilirse adı bununla başlayan migration ve sonrakiler bekletilir;
 * `migrate()` kalanları uygular. Bir migration'ın mevcut veriyi nasıl dönüştürdüğünü
 * denemek içindir.
 */
export async function createTestDatabase({ stopBefore } = {}) {
  const pg = new PGlite({ extensions: { vector, pgcrypto, pg_trgm, fuzzystrmatch } });
  await pg.exec(SUPABASE_SHIM);

  const migrations = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();
  const stopAt = stopBefore ? migrations.findIndex((file) => file.startsWith(stopBefore)) : -1;
  if (stopBefore && stopAt < 0) throw new Error(`${stopBefore} ile başlayan migration yok`);
  const pending = stopAt < 0 ? [] : migrations.splice(stopAt);

  async function apply(files) {
    for (const file of files) {
      try {
        await pg.exec(readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
      } catch (error) {
        throw new Error(`${file} uygulanamadı: ${error.message}`, { cause: error });
      }
    }
  }
  await apply(migrations);

  const rows = async (sql, params) => (await pg.query(sql, params)).rows;
  const one = async (sql, params) => (await rows(sql, params))[0];

  /** `fn` içindeki sorguları PostgREST'in yapacağı gibi: oturumdaki kullanıcının rolü ve JWT'siyle çalıştırır. */
  async function as(who, fn) {
    await pg.query(`select set_config('request.jwt.claim.sub', $1, false)`, [who === 'anon' ? '' : who]);
    await pg.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}`);
    try {
      return await fn();
    } finally {
      await pg.exec('reset role');
    }
  }

  /** Supabase Auth'un kayıt sırasında yaptığı gibi auth.users'a ekler (profil tetikleyiciyle açılır). */
  async function createUser(email) {
    const { id } = await one('insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id', [email]);
    return id;
  }

  return { rows, one, as, createUser, exec: (sql) => pg.exec(sql), migrate: () => apply(pending.splice(0)), close: () => pg.close() };
}
