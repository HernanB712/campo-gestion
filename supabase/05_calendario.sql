-- Campo · Gestión — paso 7: calendario de plata y vencimientos
-- Correr después de los otros 4 archivos de supabase/. Ojo con el
-- traductor de Chrome antes de pegar el SQL.

create table if not exists vencimientos (
  id bigint generated always as identity primary key,
  fecha date not null,
  concepto text not null,
  monto numeric not null check (monto > 0),
  obs text,
  pagado boolean not null default false,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table vencimientos enable row level security;

grant select on public.vencimientos to authenticated;
grant insert, update, delete on public.vencimientos to authenticated;

create policy "vencimientos: lectura para cualquier usuario logueado"
  on vencimientos for select
  to authenticated
  using (true);

-- Los vencimientos los carga Hernán (o se confirman con el contador) — CLAUDE.md
create policy "vencimientos: solo admin administra"
  on vencimientos for all
  to authenticated
  using (is_admin())
  with check (is_admin());
