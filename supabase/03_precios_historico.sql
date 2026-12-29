-- Campo · Gestión — migra el histórico de precios (gráfico) a la base
-- compartida, para que lo que Hernán importe de Excel o cargue a mano se
-- vea también desde el navegador de su mamá. Correr después de schema.sql
-- y 02_gastos.sql. Ojo con el traductor de Chrome antes de pegar el SQL.

create table if not exists precios_historico (
  fecha date primary key,
  soja numeric,
  maiz numeric,
  girasol numeric,
  trigo numeric,
  fuente text,
  updated_at timestamptz not null default now()
);

alter table precios_historico enable row level security;

grant select on public.precios_historico to authenticated;
grant insert, update, delete on public.precios_historico to authenticated;

create policy "precios_historico: lectura para cualquier usuario logueado"
  on precios_historico for select
  to authenticated
  using (true);

-- Igual que las cotizaciones en general: cargarlas/corregirlas queda para Hernán
create policy "precios_historico: solo admin administra"
  on precios_historico for all
  to authenticated
  using (is_admin())
  with check (is_admin());
