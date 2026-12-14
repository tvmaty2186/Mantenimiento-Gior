begin;
select plan(6);

-- Toda tabla del esquema public tiene RLS activado (regla de seguridad del proyecto).
select is(
  (select array_agg(c.relname order by c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
      and not c.relrowsecurity),
  null,
  'Todas las tablas de public tienen RLS activado');

-- El rol anónimo no tiene privilegios sobre ninguna tabla.
select is(
  (select count(*)::int from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'),
  0,
  'El rol anónimo no tiene acceso a tablas');

select ok((select count(*) from public.permisos) >= 50, 'El catálogo de permisos está cargado');

select set_eq(
  $$ select nombre from public.roles where es_plantilla $$,
  array['Administrador', 'Coordinador', 'Técnico', 'Encargado de local', 'Pañol / Suministro', 'Compras', 'Solo lectura', 'Supervisor regional', 'Administrativo'],
  'Existen las 9 plantillas de roles');

select is(
  (select count(*)::int from public.rol_permisos rp join public.roles r on r.id = rp.rol_id
    where r.es_plantilla and r.nombre = 'Administrador'),
  (select count(*)::int from public.permisos),
  'La plantilla Administrador tiene todos los permisos');

-- Las funciones security definer fijan search_path (evita secuestro de funciones).
select is(
  (select array_agg(p.proname::text order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'privado') and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null,
  'Toda función SECURITY DEFINER fija search_path');

select * from finish();
rollback;
