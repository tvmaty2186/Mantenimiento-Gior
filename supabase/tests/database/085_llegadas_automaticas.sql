begin;
\ir ../helpers/comunes.psql
select plan(17);

-- ADR 145: llegadas y salidas automáticas por GPS, avisos a quien consulta la ubicación y recorrido en el informe.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Palermo', -34.588900, -58.430500) returning id as palermo \gset
insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Belgrano', -34.562000, -58.456000) returning id as belgrano \gset
-- Un local de otra empresa en el mismo lugar no cuenta.
insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_b', 'Ajeno', -34.588900, -58.430500);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
update public.usuarios set nombre = 'Nahuel', apellido = 'Pérez' where id = :'tec';

select (now() - interval '50 minutes') as t0 \gset
-- Posiciones del seguimiento (como las guarda registrar_ubicacion).
create function pg_temp.pos(p_u uuid, p_e uuid, p_lat numeric, p_lng numeric, p_en timestamptz, p_sim boolean default false)
returns void language sql as $$
  insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, precision_m, origen, registrada_en, simulada)
  values (p_e, p_u, p_lat, p_lng, 15, 'seguimiento', p_en, p_sim);
$$;
create function pg_temp.marcas(p_u uuid) returns text language sql as $$
  select coalesce(string_agg(l.nombre || ':' || v.tipo || ':' || v.origen, ' ' order by v.registrada_en, v.recibida_en), '')
  from public.visitas_local v join public.locales l on l.id = v.local_id where v.usuario_id = p_u;
$$;

-- Llega a Palermo (a 30 m): primero queda pendiente; a los 3 minutos, todavía ahí, se confirma con la hora de llegada.
select pg_temp.pos(:'tec', :'emp_a', -34.588630, -58.430500, :'t0');
select is(pg_temp.marcas(:'tec'), '', 'Pasar cerca no alcanza: queda pendiente');
select pg_temp.pos(:'tec', :'emp_a', -34.588700, -58.430400, :'t0'::timestamptz + interval '3 minutes');
select is(pg_temp.marcas(:'tec'), 'Palermo:llegada:gps', 'Sigue ahí a los 3 minutos: llegó');
select is((select registrada_en from public.visitas_local where usuario_id = :'tec'), :'t0'::timestamptz, 'Con la hora en que llegó');
select is((select titulo from public.notificaciones where usuario_id = :'admin_a' and tipo = 'tecnico.llego'),
  'Nahuel Pérez llegó a Palermo', 'Le avisa al administrador');
select is((select count(*)::int from public.notificaciones where usuario_id = :'tec'), 0, 'Al técnico no le avisa');

-- Una posición vieja (llegó tarde, sin señal) no cambia nada.
select pg_temp.pos(:'tec', :'emp_a', -34.500000, -58.400000, :'t0'::timestamptz + interval '1 minute');
select is((select candidato_tipo from privado.presencia_tecnicos where usuario_id = :'tec'), null, 'Lo viejo no cuenta');

-- Se va (a más de 1 km): pendiente; la revisión de cada minuto la confirma a los 3 minutos sin novedades.
select pg_temp.pos(:'tec', :'emp_a', -34.578000, -58.430500, :'t0'::timestamptz + interval '20 minutes');
select is(pg_temp.marcas(:'tec'), 'Palermo:llegada:gps', 'Alejarse un momento no alcanza');
select privado.revisar_presencias(:'t0'::timestamptz + interval '24 minutes');
select is(pg_temp.marcas(:'tec'), 'Palermo:llegada:gps Palermo:salida:gps', 'A los 3 minutos lejos: se fue');
select is((select cuerpo from public.notificaciones where usuario_id = :'admin_a' and tipo = 'tecnico.se_fue'),
  format('Se fue a las %s, después de 20 min.', to_char((:'t0'::timestamptz + interval '20 minutes') at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI')),
  'Avisa que se fue y cuánto estuvo');

-- Pasa de largo por Belgrano: una posición cerca y enseguida otra lejos.
select pg_temp.pos(:'tec', :'emp_a', -34.562100, -58.456000, :'t0'::timestamptz + interval '25 minutes');
select pg_temp.pos(:'tec', :'emp_a', -34.552000, -58.456000, :'t0'::timestamptz + interval '26 minutes');
select privado.revisar_presencias(:'t0'::timestamptz + interval '30 minutes');
select is(pg_temp.marcas(:'tec'), 'Palermo:llegada:gps Palermo:salida:gps', 'Pasar de largo no es llegar');

-- Las simuladas no cuentan.
select pg_temp.pos(:'tec', :'emp_a', -34.562100, -58.456000, :'t0'::timestamptz + interval '27 minutes', true);
select is((select candidato_tipo from privado.presencia_tecnicos where usuario_id = :'tec'), null, 'Una posición simulada no cuenta');

-- Llega a Belgrano y queda quieto (la app no manda nada): la revisión la confirma.
select pg_temp.pos(:'tec', :'emp_a', -34.562100, -58.456000, :'t0'::timestamptz + interval '28 minutes');
select privado.revisar_presencias(:'t0'::timestamptz + interval '32 minutes');
select is(pg_temp.marcas(:'tec'), 'Palermo:llegada:gps Palermo:salida:gps Belgrano:llegada:gps', 'Quieto en el local: llegó');

-- Quieto, la app igual manda una cada 30 minutos. Después, 45 minutos sin ninguna posición: se cierra con la
-- última vez que se lo vio ahí.
select pg_temp.pos(:'tec', :'emp_a', -34.562050, -58.456000, :'t0'::timestamptz + interval '40 minutes');
select privado.revisar_presencias(:'t0'::timestamptz + interval '90 minutes');
select is(pg_temp.marcas(:'tec'), 'Palermo:llegada:gps Palermo:salida:gps Belgrano:llegada:gps Belgrano:salida:sin_ubicacion',
  'Sin ubicación: se cierra la visita');
select is((select registrada_en from public.visitas_local where usuario_id = :'tec' and origen = 'sin_ubicacion'),
  :'t0'::timestamptz + interval '40 minutes', 'Con la hora en que se lo vio por última vez');

-- El informe del día trae el recorrido con el origen.
select is((public.informe_diario(:'emp_a', :'tec', (:'t0'::timestamptz at time zone 'America/Argentina/Buenos_Aires')::date)
  -> 'visitas' -> 0 ->> 'origen'), 'gps', 'El informe trae el origen de cada marca');

-- Nadie lee el estado interno ni ve lo de otra empresa.
select pruebas.como(:'tec');
set local role authenticated;
select throws_ok($$ select * from privado.presencia_tecnicos $$, '42501', null, 'El estado interno no se lee');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.visitas_local), 0, 'Aislamiento: otra empresa no ve las marcas');
reset role;

select * from finish();
rollback;
