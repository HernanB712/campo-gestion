-- Campo · Gestión — paso 5: módulo de gastos
-- Correr una sola vez en el SQL Editor de Supabase, DESPUÉS de haber corrido
-- schema.sql (paso 4). Ojo con el traductor de Chrome: si la página se
-- tradujo sola al castellano, desactivalo antes de pegar este SQL.

-- ──────────────────────────────────────────
-- rubros: lista editable de rubros, agrupados por categoría de margen bruto
-- ──────────────────────────────────────────
create table if not exists rubros (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  categoria text not null check (categoria in ('directo', 'comercializacion', 'estructura', 'mejora')),
  activo boolean not null default true
);

alter table rubros enable row level security;

grant usage on schema public to authenticated;
grant select on public.rubros to authenticated;
grant insert, update, delete on public.rubros to authenticated;

create policy "rubros: lectura para cualquier usuario logueado"
  on rubros for select
  to authenticated
  using (true);

create policy "rubros: solo admin administra la lista"
  on rubros for all
  to authenticated
  using (is_admin())
  with check (is_admin());

insert into rubros (nombre, categoria) values
  ('Semillas', 'directo'),
  ('Fertilizantes', 'directo'),
  ('Agroquímicos', 'directo'),
  ('Labores — siembra', 'directo'),
  ('Labores — pulverización/fumigación', 'directo'),
  ('Labores — cosecha', 'directo'),
  ('Flete', 'comercializacion'),
  ('Secada', 'comercializacion'),
  ('Acondicionamiento', 'comercializacion'),
  ('Comisiones', 'comercializacion'),
  ('Gastos de acopio', 'comercializacion'),
  ('Alambrados', 'estructura'),
  ('Tranqueras', 'estructura'),
  ('Limpieza', 'estructura'),
  ('Mantenimiento', 'estructura'),
  ('Impuestos (inmobiliario, etc.)', 'estructura'),
  ('Honorarios', 'estructura'),
  ('Vehículos', 'estructura'),
  ('Mejora / inversión', 'mejora')
on conflict (nombre) do nothing;

-- ──────────────────────────────────────────
-- gastos: registro de gastos por campo
-- ──────────────────────────────────────────
create table if not exists gastos (
  id bigint generated always as identity primary key,
  fecha date not null,
  campo text not null check (campo in ('Campo chico', 'Campo grande')),
  rubro_id bigint not null references rubros(id),
  campana text not null default '2026/27',
  cultivo text check (cultivo in ('Soja', 'Maíz', 'Girasol', 'Trigo')),
  moneda text not null check (moneda in ('ARS', 'USD')),
  monto_original numeric not null check (monto_original > 0),
  mep_dia numeric,
  monto_ars numeric,
  monto_usd numeric,
  descripcion text,
  foto_url text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_by_email text, -- se guarda aparte porque la app no puede leer auth.users directo
  created_at timestamptz not null default now()
);

alter table gastos enable row level security;

grant select, insert, update, delete on public.gastos to authenticated;

create policy "gastos: lectura para cualquier usuario logueado"
  on gastos for select
  to authenticated
  using (true);

-- Hernán y su mamá pueden cargar y corregir gastos (CLAUDE.md, sección Usuarios y permisos)
create policy "gastos: admin y gastos pueden cargar"
  on gastos for insert
  to authenticated
  with check (true);

create policy "gastos: admin y gastos pueden corregir"
  on gastos for update
  to authenticated
  using (true)
  with check (true);

-- Borrar un gasto queda reservado a Hernán
create policy "gastos: solo admin borra"
  on gastos for delete
  to authenticated
  using (is_admin());

-- ──────────────────────────────────────────
-- Storage: fotos de factura (bucket "facturas")
-- ──────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('facturas', 'facturas', true)
on conflict (id) do nothing;

create policy "facturas: cualquier logueado puede subir"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'facturas');

create policy "facturas: cualquier logueado puede ver"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'facturas');
