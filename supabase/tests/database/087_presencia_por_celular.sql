begin;
\ir ../helpers/comunes.psql
select plan(10);

-- ADR 148: la misma cuenta en dos celulares. La salida solo la marca el celular con el que llegó, y un salto
-- imposible del GPS no cuenta como salida.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Abasto', -34.603570, -58.415622);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.config_seguimiento (empresa_id, activo, dias, hora_desde, hora_hasta)
  values (:'emp_a', true, '{1,2,3,4,5,6,7}', '00:00', '00:00');

select (now() - interval '50 minutes') as t0 \gset
create function pg_temp.pos(p_disp text, p_lat numeric, p_lng numeric, p_min integer, p_prec numeric default 12)
returns void language sql as $$
  insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, precision_m, origen, registrada_en, dispositivo)
  values (current_setting('pruebas.emp')::uuid, current_setting('pruebas.tec')::uuid, p_lat, p_lng, p_prec, 'seguimiento',
    current_setting('pruebas.t0')::timestamptz + make_interval(mins => p_min), p_disp);
$$;
select set_config('pruebas.t0', :'t0', true), set_config('pruebas.emp', :'emp_a', true), set_config('pruebas.tec', :'tec', true);
create function pg_temp.marcas() returns text language sql as $$
  select coalesce(string_agg(v.tipo || ':' || v.origen, ' ' order by v.registrada_en, v.recibida_en), '')
  from public.visitas_local v where v.usuario_id = current_setting('pruebas.tec')::uuid;
$$;

-- Llega al Abasto con el celular A.
select pg_temp.pos('A', -34.602824, -58.414824, 0);
select pg_temp.pos('A', -34.603000, -58.415000, 2);
select is(pg_temp.marcas(), 'llegada:gps', 'Llega con el celular A');
select is((select dispositivo from privado.presencia_tecnicos where usuario_id = :'tec'), 'A', 'La visita queda en manos del celular A');

-- Otro celular con la misma cuenta, en viaje lejos: no dice que se fue.
select pg_temp.pos('B', -34.640953, -58.459242, 4, 1);
select pg_temp.pos('B', -34.628863, -58.425502, 7, 2);
select privado.revisar_presencias(:'t0'::timestamptz + interval '12 minutes');
select is(pg_temp.marcas(), 'llegada:gps', 'Las posiciones de otro celular no marcan la salida');

-- El celular A da un salto imposible (5,7 km en 3 minutos): error del GPS, no cuenta.
select pg_temp.pos('A', -34.603100, -58.415100, 13);
select pg_temp.pos('A', -34.640953, -58.459242, 16, 1);
select is((select candidato_tipo from privado.presencia_tecnicos where usuario_id = :'tec'), null, 'Un salto imposible no es una salida');
select privado.revisar_presencias(:'t0'::timestamptz + interval '20 minutes');
select is(pg_temp.marcas(), 'llegada:gps', 'Sigue en el local');

-- El otro celular sí puede decir que sigue ahí.
select pg_temp.pos('B', -34.603400, -58.415500, 21);
select is((select ultima_dentro_en from privado.presencia_tecnicos where usuario_id = :'tec'),
  :'t0'::timestamptz + interval '21 minutes', 'Otro celular en el local confirma que sigue ahí');

-- Ahora sí se va con el celular A (a 1,3 km, a paso normal).
select pg_temp.pos('A', -34.615000, -58.418600, 30);
select privado.revisar_presencias(:'t0'::timestamptz + interval '34 minutes');
select is(pg_temp.marcas(), 'llegada:gps salida:gps', 'El celular de la visita marca la salida');
select is((select dispositivo from privado.presencia_tecnicos where usuario_id = :'tec'), null, 'Al irse se suelta el celular');

-- "Mismo lugar" se mira por celular: uno no le tapa las posiciones al otro.
select pruebas.como(:'tec');
set local role authenticated;
select public.registrar_ubicacion(:'emp_a', -34.588900, -58.430500, 10, now() - interval '5 minutes', 'seguimiento', false, null, null, 'C');
select is(public.registrar_ubicacion(:'emp_a', -34.588900, -58.430500, 10, now() - interval '4 minutes', 'seguimiento', false, null, null, 'D') ->> 'guardada',
  'true', 'Otro celular en el mismo lugar se guarda');
select is(public.registrar_ubicacion(:'emp_a', -34.588900, -58.430500, 10, now() - interval '3 minutes', 'seguimiento', false, null, null, 'C') ->> 'motivo',
  'mismo_lugar', 'El mismo celular en el mismo lugar no se repite');
reset role;

select * from finish();
rollback;
