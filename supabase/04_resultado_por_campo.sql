-- Campo · Gestión — paso 6: resultado por campo + comparación alquiler
-- Correr después de los otros 3 archivos de supabase/. Ojo con el
-- traductor de Chrome antes de pegar el SQL.

-- ──────────────────────────────────────────
-- movimientos: le falta "campaña" para poder agrupar por campo y campaña
-- ──────────────────────────────────────────
alter table movimientos add column if not exists campana text;

-- Los movimientos que ya existían no tenían campo ni campaña asignados.
-- Se les pone un valor por defecto para poder avanzar; Hernán los corrige
-- después desde la app (ya tiene botón de editar) una vez que su mamá le
-- confirme a qué campo pertenece cada uno.
update movimientos set campo = 'Campo chico' where campo is null;
update movimientos set campana = '2026/27' where campana is null;

-- ──────────────────────────────────────────
-- campos_config: hectáreas de cada campo (editable, arranca "estimado")
-- ──────────────────────────────────────────
create table if not exists campos_config (
  campo text primary key,
  hectareas numeric,
  estimado boolean not null default true
);

alter table campos_config enable row level security;
grant select on public.campos_config to authenticated;
grant insert, update on public.campos_config to authenticated;

create policy "campos_config: lectura para cualquier usuario logueado"
  on campos_config for select to authenticated using (true);

create policy "campos_config: solo admin administra"
  on campos_config for all to authenticated using (is_admin()) with check (is_admin());

insert into campos_config (campo, hectareas, estimado) values
  ('Campo chico', 80, true),
  ('Campo grande', 100, true)
on conflict (campo) do nothing;

-- ──────────────────────────────────────────
-- config_general: valores sueltos (por ahora, qq de soja/ha de alquiler)
-- ──────────────────────────────────────────
create table if not exists config_general (
  clave text primary key,
  valor numeric,
  estimado boolean not null default true
);

alter table config_general enable row level security;
grant select on public.config_general to authenticated;
grant insert, update on public.config_general to authenticated;

create policy "config_general: lectura para cualquier usuario logueado"
  on config_general for select to authenticated using (true);

create policy "config_general: solo admin administra"
  on config_general for all to authenticated using (is_admin()) with check (is_admin());

insert into config_general (clave, valor, estimado) values
  ('alquiler_qq_soja_ha', 8, true)
on conflict (clave) do nothing;
