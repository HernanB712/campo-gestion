-- Campo · Gestión — esquema de la base compartida (paso 4: usuarios y permisos)
-- Correr una sola vez en Supabase: Dashboard → SQL Editor → pegar todo → Run.
-- Antes de correr esto, los dos usuarios (vos y tu mamá) ya tienen que existir
-- en Authentication → Users.

-- ──────────────────────────────────────────
-- profiles: vincula cada usuario de Auth con un rol
-- ──────────────────────────────────────────
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'gastos')),
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

-- Permiso de base de Postgres (ademas de las politicas de RLS de abajo):
-- sin esto, Postgres rechaza con "permission denied" aunque la politica
-- de RLS diga que si. El error que da es: code 42501.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;

create policy "profiles: cualquier usuario logueado puede verlas"
  on profiles for select
  to authenticated
  using (true);

-- ¿el usuario actual tiene rol admin (Hernán)?
create or replace function is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ──────────────────────────────────────────
-- movimientos: stock compartido (cosecha / venta / traslado)
-- ──────────────────────────────────────────
create table if not exists movimientos (
  id bigint generated always as identity primary key,
  fecha date not null,
  cereal text not null check (cereal in ('Soja', 'Maíz', 'Girasol', 'Trigo')),
  tipo text not null check (tipo in ('Cosecha', 'Venta', 'Traslado')),
  acopio text,
  campo text, -- campo de origen (Norte/Sur) — todavía sin UI, columna lista para cuando se nombren los campos
  cantidad numeric not null check (cantidad > 0),
  precio numeric,
  obs text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table movimientos enable row level security;

grant select, insert, update, delete on public.movimientos to authenticated;

create policy "movimientos: lectura para cualquier usuario logueado"
  on movimientos for select
  to authenticated
  using (true);

create policy "movimientos: solo admin inserta"
  on movimientos for insert
  to authenticated
  with check (is_admin());

create policy "movimientos: solo admin actualiza"
  on movimientos for update
  to authenticated
  using (is_admin())
  with check (is_admin());

create policy "movimientos: solo admin elimina"
  on movimientos for delete
  to authenticated
  using (is_admin());

-- ──────────────────────────────────────────
-- Asignar roles a los dos usuarios ya creados en Authentication → Users
-- ──────────────────────────────────────────
insert into profiles (id, email, role)
select id, email, 'admin' from auth.users where email = 'h.barone@tecnoredenergia.ar'
on conflict (id) do update set role = excluded.role;

insert into profiles (id, email, role)
select id, email, 'gastos' from auth.users where email = 'seztala@yahoo.com.ar'
on conflict (id) do update set role = excluded.role;
