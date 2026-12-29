-- Campo · Gestión — agrega el equivalente en pesos a los movimientos
-- (ventas), usando el MEP del día exacto de cada operación. Correr
-- después de los otros 5 archivos de supabase/.

alter table movimientos add column if not exists mep_dia numeric;
alter table movimientos add column if not exists monto_ars numeric;
