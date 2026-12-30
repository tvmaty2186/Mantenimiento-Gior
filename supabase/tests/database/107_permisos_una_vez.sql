begin;
\ir ../helpers/comunes.psql

-- ADR 176: las reglas de lectura calculan el permiso una vez por consulta. Tienen que mostrar exactamente lo mismo
-- que privado.tiene_permiso fila por fila, con cada rol y con dos empresas.
select plan(80);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('gerente@a.test') as gerente \gset
select pruebas.crear_usuario('gerente@b.test') as gerente_b \gset
select pruebas.crear_usuario('regional@a.test') as regional \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('tec1@a.test') as tec1 \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset
select pruebas.crear_usuario('baja@a.test') as baja \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'gerente') as a \gset
select public.crear_empresa('Empresa B', :'gerente_b') as b \gset
reset role;

-- El regional está en las dos empresas (en B solo mira); la persona dada de baja no tiene que ver nada.
insert into public.membresias (usuario_id, empresa_id, rol_id, activo) values
  (:'regional', :'a', pruebas.rol(:'a', 'Coordinador regional'), true),
  (:'regional', :'b', pruebas.rol(:'b', 'Técnico'), true),
  (:'encargado', :'a', pruebas.rol(:'a', 'Encargado de local'), true),
  (:'tec1', :'a', pruebas.rol(:'a', 'Técnico'), true),
  (:'tec2', :'a', pruebas.rol(:'a', 'Técnico'), true),
  (:'baja', :'a', pruebas.rol(:'a', 'Gerente'), false);
insert into public.locales (empresa_id, nombre) select :'a', 'A' || n from generate_series(1, 6) n;
insert into public.locales (empresa_id, nombre) select :'b', 'B' || n from generate_series(1, 2) n;
insert into public.membresia_locales (membresia_id, local_id)
  select m.id, l.id from public.membresias m join public.locales l on l.empresa_id = m.empresa_id
  where (m.usuario_id = :'regional' and l.nombre in ('A1', 'A2')) or (m.usuario_id = :'encargado' and l.nombre = 'A2');
insert into public.membresia_tecnicos (membresia_id, tecnico_id, empresa_id)
  select m.id, :'tec1', :'a' from public.membresias m where m.usuario_id = :'regional' and m.empresa_id = :'a';

-- Una OT, un equipo y tickets en cada local; los datos se cargan sin los avisos y controles de los flujos.
set local session_replication_role = replica;
insert into public.equipos (empresa_id, local_id, codigo, nombre, codigo_qr)
  select empresa_id, id, 'E-' || nombre, 'Equipo', 'qr-' || nombre from public.locales;
insert into public.ordenes_trabajo (empresa_id, numero, tipo, local_id, titulo, estado)
  select empresa_id, 9000 + row_number() over (order by nombre), 'correctiva', id, nombre, 'asignada' from public.locales;
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal)
  select o.empresa_id, o.id, case when o.titulo in ('A2', 'A3') then :'tec1'::uuid when o.titulo = 'B1' then :'regional'::uuid else :'tec2'::uuid end, true
  from public.ordenes_trabajo o where o.titulo in ('A2', 'A3', 'A4', 'B1');
insert into public.tickets (empresa_id, numero, local_id, titulo, ot_id, creado_por)
  select o.empresa_id, o.numero, o.local_id, o.titulo, o.id, null::uuid from public.ordenes_trabajo o
  union all
  select o.empresa_id, o.numero + 100, o.local_id, o.titulo, null, :'tec1' from public.ordenes_trabajo o where o.titulo = 'A5'
  union all
  select o.empresa_id, o.numero + 200, o.local_id, o.titulo, null, :'encargado' from public.ordenes_trabajo o where o.titulo = 'A6';
set local session_replication_role = origin;

-- Lo que tiene que verse, con la función de siempre (los ids se juntan y se comparan con lo que muestra la regla).
create function pruebas.esperado(p_tabla text, p_condicion text) returns text language plpgsql security definer as $$
declare v text;
begin
  execute format('select coalesce(string_agg(x.id::text, '','' order by x.id), ''nada'') from public.%I x where %s', p_tabla, p_condicion) into v;
  return v;
end $$;
create function pruebas.visto(p_tabla text) returns text language plpgsql as $$
declare v text;
begin
  execute format('select coalesce(string_agg(x.id::text, '','' order by x.id), ''nada'') from public.%I x', p_tabla) into v;
  return v;
end $$;
create temp table reglas (tabla text, condicion text);
insert into reglas values
  ('ordenes_trabajo', $$privado.tiene_permiso('ordenes.ver', x.empresa_id, x.local_id, privado.propietario_ot(x.id))$$),
  ('ot_tecnicos', $$privado.puede_en_ot('ordenes.ver', x.ot_id)$$),
  ('tickets', $$privado.tiene_permiso('tickets.ver', x.empresa_id, x.local_id, x.creado_por) or (x.ot_id is not null
     and privado.tiene_permiso('tickets.ver', x.empresa_id, null, privado.tecnico_a_cargo_en_ot(x.ot_id)))$$),
  ('equipos', $$privado.tiene_permiso('equipos.ver', x.empresa_id, x.local_id)
     or privado.tiene_permiso('equipos.ver', x.empresa_id, null, privado.tecnico_a_cargo_en_local(x.local_id))$$),
  ('locales', $$privado.tiene_permiso('locales.ver', x.empresa_id, x.id)
     or privado.tiene_permiso('locales.ver', x.empresa_id, null, privado.tecnico_a_cargo_en_local(x.id))$$),
  ('usuarios', $$privado.puede_ver_usuario(x.id)$$),
  ('empresas', $$privado.es_miembro(x.id)$$),
  ('areas_gestion', $$privado.es_miembro(x.empresa_id)$$),
  ('membresias', $$x.usuario_id = auth.uid() or privado.tiene_permiso('usuarios.ver', x.empresa_id)$$);
create temp table personas (nombre text, id uuid);
insert into personas values ('superadmin', :'super'), ('gerente', :'gerente'), ('gerente de otra empresa', :'gerente_b'),
  ('regional', :'regional'), ('encargado', :'encargado'), ('técnico a cargo', :'tec1'), ('otro técnico', :'tec2'), ('de baja', :'baja');
grant select on reglas, personas to authenticated;
grant execute on all functions in schema pruebas to authenticated;

create function pruebas.comparar() returns setof text language plpgsql as $$
declare p record; r record;
begin
  for p in select * from personas loop
    perform pruebas.como(p.id);
    for r in select * from reglas loop
      return next is(pruebas.visto(r.tabla), pruebas.esperado(r.tabla, r.condicion), p.nombre || ' ve lo mismo en ' || r.tabla);
    end loop;
  end loop;
end $$;
set local role authenticated;
select * from pruebas.comparar();

-- Que la comparación no sea de listas vacías: el regional ve sus dos locales, el de su técnico y el suyo en la otra empresa.
select pruebas.como(:'regional');
select results_eq($$ select titulo from public.ordenes_trabajo order by 1 $$, array['A1', 'A2', 'A3', 'B1'],
  'el regional ve sus locales, las OT de su técnico y la suya en la otra empresa');
select ok((select count(*) from public.tickets where titulo = 'A5') = 1, 'el regional ve el ticket que cargó su técnico');
select pruebas.como(:'encargado');
select results_eq($$ select nombre from public.locales $$, array['A2'], 'el encargado ve solo su local');
select pruebas.como(:'baja');
select is((select count(*)::int from public.ordenes_trabajo), 0, 'quien está de baja no ve ninguna OT');

-- mis_permisos: igual que el alcance calculado permiso por permiso.
create function pg_temp.permisos_ok(p_persona uuid, p_empresa uuid) returns boolean language sql as $$
  select pruebas.como(p_persona);
  select not exists (
    (select permiso, alcance from public.mis_permisos(p_empresa) except all
     select p.codigo, privado.alcance_actual(p.codigo, p_empresa) from public.permisos p)
    union all
    (select p.codigo, privado.alcance_actual(p.codigo, p_empresa) from public.permisos p
       where privado.alcance_actual(p.codigo, p_empresa) is not null except all
     select permiso, alcance from public.mis_permisos(p_empresa)));
$$;
select ok(pg_temp.permisos_ok(:'super', :'a'), 'mis_permisos del superadmin');
select ok(pg_temp.permisos_ok(:'regional', :'a'), 'mis_permisos del regional');
select ok(pg_temp.permisos_ok(:'baja', :'a'), 'mis_permisos de quien está de baja');
reset role;

-- Ninguna regla de lectura vuelve a pedir el permiso de toda la empresa por cada fila.
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public' and cmd = 'SELECT'
       and (qual ~ 'tiene_permiso\(''[a-z_.]+''::text, empresa_id\)' or qual ~ 'es_miembro\((empresa_)?id\)') $$,
  'las reglas de lectura usan privado.empresas_con y privado.mis_empresas');

select * from finish();
rollback;
