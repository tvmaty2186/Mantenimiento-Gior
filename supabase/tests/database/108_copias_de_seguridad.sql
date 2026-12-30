-- Copias de seguridad (ADR 178): quién las pide, cuándo valen y el aviso si faltan.
\i ../helpers/comunes.psql
begin;
select plan(20);
select pruebas.crear_usuario('gerente@copias.test') as ger \gset
select pruebas.crear_usuario('super@copias.test', true) as sup \gset
select pruebas.crear_usuario('tec@copias.test') as tec \gset
select pruebas.como(:'sup');
select public.crear_empresa('Copias', :'ger') as emp \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp', pruebas.rol(:'emp', 'Técnico'));

select is(privado.revisar_copias(now() + interval '10 days'), 0, 'Sin conectar no avisa');
update privado.copias_config set codigo_hash = privado.copia_hash('codigo'), codigo_vence = now() - interval '1 minute';
select ok(not privado.copia_vincular('codigo', repeat('k', 48)), 'Un código vencido no conecta');
update privado.copias_config set codigo_vence = now() + interval '1 hour';
select ok(not privado.copia_vincular('otro', repeat('k', 48)), 'Un código equivocado no conecta');
select ok(not privado.copia_vincular('codigo', 'corta'), 'Una clave corta no conecta');
select ok(privado.copia_vincular('codigo', repeat('k', 48)), 'El código bueno conecta');
select ok(not privado.copia_vincular('codigo', repeat('z', 48)), 'El mismo código no sirve dos veces');
select ok(privado.copia_autorizada(repeat('k', 48)), 'La clave conectada pasa');
select ok(not privado.copia_autorizada(repeat('z', 48)), 'Otra clave no pasa');
select ok(not privado.copia_autorizada(null), 'Sin clave no pasa');
select is((select count(*)::int from privado.copias_config where clave_hash like '%kkk%'), 0, 'La clave no queda guardada');

select privado.copia_anotar('archivos', 100, 3, 'x', '2026-12-01', gen_random_uuid()) as arch \gset
select is((select count(*)::int from privado.copia_desde()), 0, 'Una copia sin confirmar no corre el punto de partida');
select ok(not privado.copia_confirmar(:'arch', 99), 'Con otro tamaño no se confirma');
select ok(privado.copia_confirmar(:'arch', 100), 'Con el tamaño justo se confirma');
select is((select fecha from privado.copia_desde()), '2026-12-01'::timestamptz, 'La próxima sigue desde ahí');

select is(privado.revisar_copias(clock_timestamp() + interval '30 hours'), 0, 'A las 30 horas todavía no avisa');
select ok(privado.revisar_copias(clock_timestamp() + interval '40 hours') > 0, 'A las 40 horas sin copia de la base, avisa');
select is((select count(*)::int from public.notificaciones where tipo = 'sistema.copia' and usuario_id = :'ger'), 1, 'Le llega al Gerente');
select is((select count(*)::int from public.notificaciones where tipo = 'sistema.copia' and usuario_id = :'tec'), 0, 'Al técnico no');

select pruebas.como(:'ger');
set local role authenticated;
select throws_ok('select * from privado.copias_seguridad', '42501', null, 'Desde la API no se ven las copias');
select throws_ok('select privado.copia_autorizada(''x'')', '42501', null, 'Ni se llaman sus funciones');
reset role;
select * from finish();
rollback;
