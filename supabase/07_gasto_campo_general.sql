-- Campo · Gestión — permite cargar gastos como "General" (de la empresa,
-- no de un campo puntual: combustible de la camioneta, gastos compartidos,
-- etc.). No se suman al resultado de ningún campo específico. Correr
-- después de los demás archivos de supabase/.

alter table gastos drop constraint if exists gastos_campo_check;
alter table gastos add constraint gastos_campo_check
  check (campo in ('Campo chico', 'Campo grande', 'General'));
