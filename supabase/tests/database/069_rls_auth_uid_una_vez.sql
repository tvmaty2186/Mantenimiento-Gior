begin;
\ir ../helpers/comunes.psql
select plan(2);

-- ADR 119: ninguna regla RLS usa auth.uid() suelto (se evaluaría por cada fila).
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public'
       and (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
           ~ '(?<![Ss][Ee][Ll][Ee][Cc][Tt] )auth\.uid\(\)' $$,
  'ninguna regla RLS usa auth.uid() sin (select ...)'
);

-- Las reglas siguen filtrando por el usuario: cada uno ve solo sus preferencias.
select pruebas.crear_usuario('uno@a.test') as uno \gset
select pruebas.crear_usuario('dos@a.test') as dos \gset
insert into public.preferencias_usuario (usuario_id, clave, valor) values (:'uno', 'p', '{}'::jsonb), (:'dos', 'p', '{}'::jsonb);
select pruebas.como(:'uno');
set local role authenticated;
select is((select count(*)::int from public.preferencias_usuario), 1, 'cada usuario ve solo sus preferencias');
reset role;

select * from finish();
rollback;
