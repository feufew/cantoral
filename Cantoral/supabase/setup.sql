-- =====================================================================
-- Cantoral Litúrgico — base de datos en la nube (Supabase)
-- Pegue TODO este archivo en Supabase → SQL Editor → Run.
-- ANTES de ejecutarlo, cambie la clave de edición en la línea marcada.
-- =====================================================================

-- 1) Tabla única con cantos, repertorios y celebraciones locales
create table if not exists public.items (
  id          text primary key,
  kind        text not null check (kind in ('song', 'setlist', 'celebrations')),
  data        jsonb not null default '{}'::jsonb,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);
create index if not exists items_updated_at_idx on public.items (updated_at);

-- La fecha de modificación la pone siempre el servidor
create or replace function public.items_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
for each row execute function public.items_touch();

-- 2) Clave de edición (no es visible desde la app ni desde la API)
create schema if not exists private;
create table if not exists private.editor_key (key text primary key);
revoke all on schema private from anon, authenticated;

delete from private.editor_key;
insert into private.editor_key (key) values ('CAMBIE-ESTA-CLAVE');   -- <<< CAMBIE ESTO por una clave larga

create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.editor_key k
    where k.key = coalesce(current_setting('request.headers', true)::json ->> 'x-edit-key', '')
  );
$$;
grant execute on function public.is_editor() to anon, authenticated;

-- 3) Permisos: todos leen; solo escribe quien envía la clave correcta
alter table public.items enable row level security;
grant select, insert, update, delete on public.items to anon, authenticated;

drop policy if exists items_leer on public.items;
create policy items_leer on public.items for select to anon, authenticated using (true);

drop policy if exists items_insertar on public.items;
create policy items_insertar on public.items for insert to anon, authenticated with check (public.is_editor());

drop policy if exists items_actualizar on public.items;
create policy items_actualizar on public.items for update to anon, authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists items_borrar on public.items;
create policy items_borrar on public.items for delete to anon, authenticated using (public.is_editor());
