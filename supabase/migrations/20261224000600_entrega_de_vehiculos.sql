-- =====================================================================================
-- ADR 156 – Entrega de vehículos entre técnicos, con control, multas y eventos (pedido del dueño, 24/12).
--
-- Cambia la idea del ADR 155: el vehículo ya no se elige por día para una cuadrilla. Cada vehículo tiene UN responsable,
-- desde que lo recibe (con el control completo) hasta que lo recibe otro o lo deja libre. El de la cuadrilla es el que
-- lleva alguno de sus integrantes.
--
--   · public.vehiculo_entregas: el historial. Reemplaza a vehiculo_usos; lo anotado pasa a la historia.
--   · public.vehiculo_reglas:   eventos automáticos (cada tantos km, al llegar a tantos km, cada tantos meses).
--   · public.vehiculo_eventos:  lo que hay que hacerle a cada vehículo, de una regla o cargado a mano. Va con el vehículo.
--   · public.vehiculo_multas:   multas y quién lo llevaba.
-- Entregas, eventos y multas se escriben solo con las funciones de abajo.
-- =====================================================================================

drop trigger soltar_vehiculo on public.cuadrillas;
drop trigger vehiculo_del_integrante on public.cuadrilla_integrantes;
drop function privado.soltar_vehiculo();
drop function privado.vehiculo_del_integrante();
drop function public.asignar_vehiculo(uuid, uuid, uuid, uuid, date, uuid);
drop function privado.avisar_vehiculo(uuid, uuid, uuid[], text, text);
drop function privado.quien_lleva(public.vehiculo_usos);
alter table public.vehiculos add column kilometros integer check (kilometros between 0 and 2000000);

create table public.vehiculo_entregas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  vehiculo_id     uuid not null references public.vehiculos (id),
  -- Quién lo recibe (o tiene que recibirlo) y quién lo tenía antes.
  usuario_id      uuid not null references public.usuarios (id),
  anterior_id     uuid references public.usuarios (id),
  -- pendiente: se lo entregan y falta que complete el control; vigente: lo tiene; terminada: lo tuvo; cancelada: no lo recibió.
  estado          text not null check (estado in ('pendiente', 'vigente', 'terminada', 'cancelada')),
  desde_panel     boolean not null default false,
  desde           timestamptz,
  hasta           timestamptz,
  kilometros      integer check (kilometros between 0 and 2000000),
  limpieza        boolean,
  combustible     boolean,
  aceite          boolean,
  agua            boolean,
  ruedas          boolean,
  nota            text check (length(nota) <= 300),
  -- Lo que contestó el anterior al ver cómo lo recibió el que sigue.
  conforme        boolean,
  conforme_en     timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  -- Recibido = control completo.
  -- El control va completo. Sin control quedan solo las que vienen de vehiculo_usos (ADR 155).
  constraint vehiculo_entregas_control check (
    estado not in ('vigente', 'terminada')
    or (desde is not null and num_nulls(kilometros, limpieza, combustible, aceite, agua, ruedas) in (0, 6))),
  constraint vehiculo_entregas_fin check ((estado = 'terminada') = (hasta is not null) and hasta >= desde)
);
create unique index vehiculo_entregas_vigente_uq on public.vehiculo_entregas (vehiculo_id) where estado = 'vigente';
create unique index vehiculo_entregas_pendiente_uq on public.vehiculo_entregas (vehiculo_id) where estado = 'pendiente';
create unique index vehiculo_entregas_usuario_uq on public.vehiculo_entregas (empresa_id, usuario_id) where estado = 'vigente';
create index vehiculo_entregas_historial_idx on public.vehiculo_entregas (vehiculo_id, desde desc);
create index vehiculo_entregas_usuario_idx on public.vehiculo_entregas (usuario_id, desde desc);
create index vehiculo_entregas_anterior_idx on public.vehiculo_entregas (anterior_id) where conforme is null;

-- Lo anotado con ADR 155 (uso por día, sin control) pasa a la historia. Lo de una cuadrilla queda a nombre de quien manejaba
-- o, si no se dijo, del primero que confirmó. Un uso abierto de hoy sigue vigente; uno de otro día terminó esa noche,
-- y si la misma persona tomó otro después, cuando tomó el otro.
insert into public.vehiculo_entregas (id, empresa_id, vehiculo_id, usuario_id, estado, desde_panel, desde, hasta,
  version, creado_en, creado_por, actualizado_en, actualizado_por)
select x.id, x.empresa_id, x.vehiculo_id, x.quien, case when x.fin is null then 'vigente' else 'terminada' end,
       x.creado_por is distinct from x.quien, x.desde, case when x.fin is not null then greatest(x.fin, x.desde) end, x.version, x.creado_en, x.creado_por, x.actualizado_en, x.actualizado_por
from (
  select y.*, coalesce(y.cierre, lead(y.desde) over (partition by y.empresa_id, y.quien order by y.desde)) as fin
  from (
  select u.*,
         coalesce(u.conductor_id, u.usuario_id,
           (select i.usuario_id from public.cuadrilla_integrantes i where i.cuadrilla_id = u.cuadrilla_id
             order by (i.estado = 'confirmado') desc, i.creado_en, i.id limit 1)) as quien,
         case when u.hasta is null and u.fecha < privado.hoy_ar()
              then (u.fecha + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires' else u.hasta end as cierre
  from public.vehiculo_usos u) y) x;
drop table public.vehiculo_usos;

create table public.vehiculo_reglas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  -- null = todos los vehículos.
  vehiculo_id     uuid references public.vehiculos (id),
  titulo          text not null check (length(btrim(titulo)) between 1 and 60),
  tipo            text not null check (tipo in ('cada_km', 'a_km', 'cada_meses')),
  valor           integer not null,
  -- Kilómetros o días antes, según el tipo.
  aviso_antes     integer not null default 0 check (aviso_antes >= 0),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  constraint vehiculo_reglas_valor check (
    case tipo when 'cada_meses' then valor between 1 and 120 and aviso_antes <= 180
              else valor between 100 and 2000000 and aviso_antes < valor end)
);
create index vehiculo_reglas_empresa_idx on public.vehiculo_reglas (empresa_id);

create table public.vehiculo_eventos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  vehiculo_id     uuid not null references public.vehiculos (id),
  -- null = cargado a mano.
  regla_id        uuid references public.vehiculo_reglas (id),
  titulo          text not null check (length(btrim(titulo)) between 1 and 60),
  detalle         text check (length(detalle) <= 300),
  vence_km        integer check (vence_km > 0),
  vence_el        date,
  aviso_antes     integer not null default 0,
  avisado_en      timestamptz,
  -- reemplazado: cambió la regla y se volvió a calcular.
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'hecho', 'cancelado', 'reemplazado')),
  cerrado_en      timestamptz,
  cerrado_por     uuid references public.usuarios (id),
  cerrado_km      integer,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  constraint vehiculo_eventos_cierre check ((estado = 'pendiente') = (cerrado_en is null)),
  constraint vehiculo_eventos_automatico check (regla_id is null or num_nonnulls(vence_km, vence_el) = 1)
);
create unique index vehiculo_eventos_regla_uq on public.vehiculo_eventos (regla_id, vehiculo_id) where estado = 'pendiente' and regla_id is not null;
create index vehiculo_eventos_vehiculo_idx on public.vehiculo_eventos (vehiculo_id, estado);

create table public.vehiculo_multas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  vehiculo_id     uuid not null references public.vehiculos (id),
  -- Quién lo llevaba (null: no se sabe).
  usuario_id      uuid references public.usuarios (id),
  fecha           date not null,
  hora            time,
  motivo          text not null check (length(btrim(motivo)) between 1 and 120),
  lugar           text check (length(lugar) <= 120),
  acta            text check (length(acta) <= 40),
  importe         numeric(12, 2) check (importe >= 0),
  vence_el        date,
  pagada_en       date,
  anulada         boolean not null default false,
  -- true: "Enterado"; false: "No era yo".
  era_yo          boolean,
  respondida_en   timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid()
);
create index vehiculo_multas_vehiculo_idx on public.vehiculo_multas (vehiculo_id, fecha desc);
create index vehiculo_multas_usuario_idx on public.vehiculo_multas (usuario_id);
create unique index vehiculo_multas_acta_uq on public.vehiculo_multas (empresa_id, lower(acta)) where acta is not null and not anulada;

do $$
declare
  t text;
begin
  foreach t in array array['vehiculo_entregas', 'vehiculo_reglas', 'vehiculo_eventos', 'vehiculo_multas'] loop
    execute format('create trigger antes_de_guardar before insert or update on public.%I for each row execute function privado.antes_de_guardar()', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function privado.auditar()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;
grant insert, update on public.vehiculo_reglas to authenticated;

-- Quien administra ve todo; el supervisor, lo de sus técnicos; cada técnico, lo suyo.
create policy vehiculo_entregas_ver on public.vehiculo_entregas for select to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id)
      or privado.tiene_permiso('cuadrillas.gestionar', empresa_id, null, usuario_id)
      or (anterior_id = (select auth.uid()) and privado.es_miembro(empresa_id)));
create policy vehiculo_reglas_ver on public.vehiculo_reglas for select to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id));
create policy vehiculo_reglas_crear on public.vehiculo_reglas for insert to authenticated
  with check (privado.tiene_permiso('vehiculos.administrar', empresa_id));
create policy vehiculo_reglas_editar on public.vehiculo_reglas for update to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id))
  with check (privado.tiene_permiso('vehiculos.administrar', empresa_id));
create policy vehiculo_eventos_ver on public.vehiculo_eventos for select to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id));
create policy vehiculo_multas_ver on public.vehiculo_multas for select to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id)
      or (usuario_id = (select auth.uid()) and not anulada and privado.es_miembro(empresa_id)));

-- -------------------------------------------------------------------------------------
-- Ayudas internas
-- -------------------------------------------------------------------------------------
-- "99.640", como se escribe acá.
create or replace function privado.miles(p_n integer)
returns text
language sql immutable
set search_path = ''
as $$
  select replace(to_char(p_n, 'FM999,999,999'), ',', '.');
$$;

-- Lleva vehículos el que anda en la calle: los mismos que pueden andar en cuadrilla.
create or replace function privado.lleva_vehiculos(p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(privado.alcance_actual('cuadrillas.gestionar', p_empresa) = 'propio', false)
     and privado.va_en_cuadrilla(p_empresa, auth.uid());
$$;

-- El vehículo con quién lo tiene, en el formato de siempre. "pendiente": se lo dieron y todavía no lo recibió.
create or replace function privado.vehiculo_json(p_entrega public.vehiculo_entregas)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('id', v.id, 'nombre', v.nombre, 'patente', v.patente, 'modelo', v.modelo,
           'conductor_id', p_entrega.usuario_id, 'conductor', privado.nombre_persona(p_entrega.usuario_id),
           'pendiente', p_entrega.estado = 'pendiente', 'entrega_id', p_entrega.id)
  from public.vehiculos v where v.id = p_entrega.vehiculo_id;
$$;

-- El de una cuadrilla (lo lleva alguno de sus integrantes) o el de una persona. Hoy y más adelante, el que tiene ahora;
-- de un día que pasó, el último que tuvo ese día.
create or replace function privado.vehiculo_de(p_cuadrilla uuid, p_usuario uuid, p_fecha date)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  with dia as (
    select coalesce(c.fecha, p_fecha) as fecha, c.terminada_en
    from (select 1) x left join public.cuadrillas c on c.id = p_cuadrilla
  ), gente as (
    select p_usuario as id where p_cuadrilla is null
    union
    select i.usuario_id from public.cuadrilla_integrantes i, dia
    where i.cuadrilla_id = p_cuadrilla and (i.hasta is null or i.hasta >= dia.terminada_en)
      and (i.estado = 'confirmado' or dia.terminada_en is null)
  )
  select privado.vehiculo_json(e)
  from public.vehiculo_entregas e
  join gente g on g.id = e.usuario_id, dia
  where e.empresa_id = (select coalesce((select c.empresa_id from public.cuadrillas c where c.id = p_cuadrilla), e.empresa_id))
    and case when dia.fecha >= privado.hoy_ar() and dia.terminada_en is null then e.estado in ('vigente', 'pendiente')
             else e.estado in ('vigente', 'terminada')
              and e.desde < ((dia.fecha + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires')
              and (e.hasta is null or e.hasta > (dia.fecha::timestamp at time zone 'America/Argentina/Buenos_Aires')) end
  order by (e.estado = 'pendiente'), e.desde desc nulls last limit 1;
$$;

-- La lista para elegir. Quién tiene cada uno es siempre lo de ahora.
create or replace function privado.vehiculos_del_dia(p_empresa uuid, p_fecha date)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'nombre', v.nombre, 'patente', v.patente, 'modelo', v.modelo,
           'kilometros', v.kilometros, 'lo_tiene_id', e.usuario_id,
           'lo_tiene', case when e.id is not null then privado.nombre_persona(e.usuario_id) end) order by lower(v.nombre)), '[]'::jsonb)
  from public.vehiculos v
  left join public.vehiculo_entregas e on e.vehiculo_id = v.id and e.estado = 'vigente'
  where v.empresa_id = p_empresa and v.activo;
$$;

create or replace function privado.avisar_vehiculo(p_empresa uuid, p_usuario uuid, p_tipo text, p_vehiculo uuid, p_titulo text, p_cuerpo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_usuario is distinct from auth.uid() then
    perform privado.notificar(p_empresa, p_usuario, p_tipo, p_titulo, p_cuerpo, null, 'vehiculos', p_vehiculo);
  end if;
end;
$$;

create or replace function privado.avisar_gestion_vehiculo(p_empresa uuid, p_vehiculo uuid, p_titulo text, p_cuerpo text)
returns void
language sql security definer
set search_path = ''
as $$
  select privado.avisar_con_permiso('vehiculos.administrar', p_empresa, null, 'vehiculo.gestion', p_titulo, p_cuerpo,
    '/admin/vehiculos/' || p_vehiculo, 'vehiculos', p_vehiculo);
$$;

-- "Mal: combustible y ruedas. Lo demás, bien. 99.640 km. “Vino en reserva”"
create or replace function privado.control_texto(p_entrega public.vehiculo_entregas)
returns text
language sql stable
set search_path = ''
as $$
  with mal as (
    select array_agg(x.n order by x.o) as m
    from (values (1, 'limpieza', p_entrega.limpieza), (2, 'combustible', p_entrega.combustible), (3, 'aceite', p_entrega.aceite),
                 (4, 'agua', p_entrega.agua), (5, 'ruedas', p_entrega.ruedas)) x (o, n, bien)
    where not x.bien)
  select case when m is null then 'Todo bien.'
              else 'Mal: ' || case when cardinality(m) = 1 then m[1]
                                   else array_to_string(m[1:cardinality(m) - 1], ', ') || ' y ' || m[cardinality(m)] end || '.'
                   || case when cardinality(m) < 5 then ' Lo demás, bien.' else '' end end
         || ' ' || privado.miles(p_entrega.kilometros) || ' km.'
         || coalesce(' “' || p_entrega.nota || '”', '')
  from mal;
$$;

create or replace function privado.vence_texto(p_evento public.vehiculo_eventos)
returns text
language sql stable
set search_path = ''
as $$
  select nullif(concat_ws(' · ', 'a los ' || privado.miles(p_evento.vence_km) || ' km', 'para el ' || to_char(p_evento.vence_el, 'DD/MM/YYYY')), '');
$$;

-- Un evento ya está para hacer: los cargados a mano, siempre; los automáticos, cuando falta poco.
create or replace function privado.evento_toca(p_evento public.vehiculo_eventos, p_km integer)
returns boolean
language sql stable
set search_path = ''
as $$
  select p_evento.regla_id is null
      or coalesce(p_km >= p_evento.vence_km - p_evento.aviso_antes, false)
      or coalesce(privado.hoy_ar() >= p_evento.vence_el - p_evento.aviso_antes, false);
$$;

-- Crea el próximo evento de cada regla que no tiene uno abierto y avisa los que ya tocan. Con p_vehiculo null, todos.
create or replace function privado.revisar_eventos(p_vehiculo uuid default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r        record;
  v_n      integer := 0;
  v_km     integer;
  v_fecha  date;
  v_ult    public.vehiculo_eventos;
  v_dia    date;
begin
  for r in
    select g.id as regla, g.titulo, g.tipo, g.valor, g.aviso_antes, v.id as vehiculo, v.empresa_id, v.kilometros
    from public.vehiculo_reglas g
    join public.vehiculos v on v.empresa_id = g.empresa_id and v.activo and (g.vehiculo_id is null or g.vehiculo_id = v.id)
    where g.activo and (p_vehiculo is null or v.id = p_vehiculo)
      and not exists (select 1 from public.vehiculo_eventos e where e.regla_id = g.id and e.vehiculo_id = v.id and e.estado = 'pendiente')
  loop
    v_km := null;
    v_fecha := null;
    v_ult := null;
    select * into v_ult from public.vehiculo_eventos e
     where e.regla_id = r.regla and e.vehiculo_id = r.vehiculo and e.estado in ('hecho', 'cancelado')
     order by e.cerrado_en desc limit 1;
    if r.tipo = 'cada_meses' then
      v_dia := case when v_ult.id is null then privado.hoy_ar()
                    when v_ult.estado = 'hecho' then (v_ult.cerrado_en at time zone 'America/Argentina/Buenos_Aires')::date
                    else coalesce(v_ult.vence_el, privado.hoy_ar()) end;
      v_fecha := (v_dia + make_interval(months => r.valor))::date;
    elsif r.kilometros is null then
      -- Sin saber los kilómetros no se puede calcular: se crea cuando alguien los cargue.
      continue;
    elsif r.tipo = 'a_km' then
      -- Una sola vez, y solo si todavía no llegó.
      continue when v_ult.id is not null or r.kilometros >= r.valor;
      v_km := r.valor;
    else
      v_km := case when v_ult.id is null then (r.kilometros / r.valor + 1) * r.valor
                   when v_ult.estado = 'hecho' then coalesce(v_ult.cerrado_km, r.kilometros) + r.valor
                   else coalesce(v_ult.vence_km, r.kilometros) + r.valor end;
    end if;
    insert into public.vehiculo_eventos (empresa_id, vehiculo_id, regla_id, titulo, vence_km, vence_el, aviso_antes)
    values (r.empresa_id, r.vehiculo, r.regla, r.titulo, v_km, v_fecha, r.aviso_antes)
    on conflict do nothing;
  end loop;

  for r in
    select e.id, e.empresa_id, e.vehiculo_id, e.titulo, privado.vence_texto(e) as vence, v.nombre, t.usuario_id
    from public.vehiculo_eventos e
    join public.vehiculos v on v.id = e.vehiculo_id and v.activo
    left join public.vehiculo_entregas t on t.vehiculo_id = v.id and t.estado = 'vigente'
    where e.estado = 'pendiente' and e.regla_id is not null and e.avisado_en is null
      and (p_vehiculo is null or v.id = p_vehiculo) and privado.evento_toca(e, v.kilometros)
  loop
    update public.vehiculo_eventos set avisado_en = clock_timestamp() where id = r.id;
    -- Al recibirlo se avisa todo junto (recibir_vehiculo).
    if r.usuario_id is not null and coalesce(current_setting('gior.recibiendo_vehiculo', true), '') <> r.vehiculo_id::text then
      -- También a quien acaba de cargar los kilómetros: es el que lo tiene que hacer.
      perform privado.notificar(r.empresa_id, r.usuario_id, 'vehiculo.evento', r.titulo || ': ' || r.nombre,
        'Ya toca' || coalesce(', ' || r.vence, '') || '.', null, 'vehiculos', r.vehiculo_id);
    end if;
    perform privado.avisar_gestion_vehiculo(r.empresa_id, r.vehiculo_id, r.titulo || ': ' || r.nombre,
      'Ya toca' || coalesce(', ' || r.vence, '') || '. '
        || case when r.usuario_id is null then 'Está libre.' else 'Lo tiene ' || privado.nombre_persona(r.usuario_id) || '.' end);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- Cambian los kilómetros o el vehículo entra en servicio: se revisan sus eventos. Fuera de servicio: queda libre.
create or replace function privado.vehiculo_cambio()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.activo then
    perform privado.revisar_eventos(new.id);
  else
    update public.vehiculo_entregas set estado = 'cancelada' where vehiculo_id = new.id and estado = 'pendiente';
    update public.vehiculo_entregas set estado = 'terminada', hasta = clock_timestamp() where vehiculo_id = new.id and estado = 'vigente';
  end if;
  return null;
end;
$$;
create trigger vehiculo_nuevo after insert on public.vehiculos for each row execute function privado.vehiculo_cambio();
create trigger vehiculo_cambio after update on public.vehiculos
  for each row when (old.kilometros is distinct from new.kilometros or old.activo is distinct from new.activo)
  execute function privado.vehiculo_cambio();

-- Una regla nueva o cambiada vuelve a calcular lo que falta.
create or replace function privado.regla_vehiculo_cambio()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.vehiculo_id is not null and not exists (
       select 1 from public.vehiculos v where v.id = new.vehiculo_id and v.empresa_id = new.empresa_id) then
    raise exception 'Ese vehículo no está en la lista.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if new.empresa_id is distinct from old.empresa_id then
      raise exception 'No se puede cambiar de empresa.' using errcode = '22023';
    end if;
    update public.vehiculo_eventos set estado = 'reemplazado', cerrado_en = clock_timestamp()
     where regla_id = new.id and estado = 'pendiente';
  end if;
  perform privado.revisar_eventos(null);
  return null;
end;
$$;
create trigger regla_cambio after insert or update on public.vehiculo_reglas for each row execute function privado.regla_vehiculo_cambio();

-- Bloquea el vehículo mientras cambia de mano.
create or replace function privado.trabar_vehiculo(p_empresa uuid, p_vehiculo uuid)
returns public.vehiculos
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.vehiculos;
begin
  select * into v from public.vehiculos where id = p_vehiculo and empresa_id = p_empresa and activo for update;
  if v.id is null then
    raise exception 'Ese vehículo no está en la lista.' using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function privado.guardar_kilometros(p_vehiculo public.vehiculos, p_km integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_km is null or p_km < 0 or p_km > 2000000 then
    raise exception 'Escribí los kilómetros que marca el tablero.' using errcode = '22023';
  end if;
  if p_km < p_vehiculo.kilometros then
    raise exception 'La última vez tenía % km. Revisá el número.', privado.miles(p_vehiculo.kilometros) using errcode = '22023';
  end if;
  if p_km > p_vehiculo.kilometros + 20000 then
    raise exception 'Son muchos más que la última vez (% km). Revisá el número.', privado.miles(p_vehiculo.kilometros) using errcode = '22023';
  end if;
  update public.vehiculos set kilometros = p_km where id = p_vehiculo.id and kilometros is distinct from p_km;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Tomar, entregar, confirmar
-- -------------------------------------------------------------------------------------
-- El técnico lo recibe (se lo entregaron) o lo toma (estaba libre o lo tenía otro). Desde ese momento es el responsable.
create or replace function public.recibir_vehiculo(
  p_empresa uuid, p_vehiculo uuid, p_kilometros integer, p_limpieza boolean, p_combustible boolean, p_aceite boolean,
  p_agua boolean, p_ruedas boolean, p_nota text default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v_v       public.vehiculos;
  v_ahora   timestamptz;
  v_tiene   public.vehiculo_entregas;
  v_pend    public.vehiculo_entregas;
  v_e       public.vehiculo_entregas;
  v_ant     uuid;
  v_n       integer;
  v_cosas   text;
begin
  if not privado.lleva_vehiculos(p_empresa) then
    raise exception 'No podés tomar vehículos.' using errcode = '42501';
  end if;
  if num_nulls(p_limpieza, p_combustible, p_aceite, p_agua, p_ruedas) > 0 then
    raise exception 'Falta completar el control.' using errcode = '22023';
  end if;
  if p_kilometros is null then
    raise exception 'Escribí los kilómetros que marca el tablero.' using errcode = '22023';
  end if;
  v_v := privado.trabar_vehiculo(p_empresa, p_vehiculo);
  v_ahora := clock_timestamp();
  select * into v_tiene from public.vehiculo_entregas where vehiculo_id = v_v.id and estado = 'vigente';
  if v_tiene.usuario_id = v_yo then
    raise exception 'Ese vehículo ya lo tenés vos.' using errcode = '22023';
  end if;
  select * into v_pend from public.vehiculo_entregas where vehiculo_id = v_v.id and estado = 'pendiente';
  v_ant := v_tiene.usuario_id;
  if v_ant is null then
    select e.usuario_id into v_ant from public.vehiculo_entregas e
     where e.vehiculo_id = v_v.id and e.estado = 'terminada' order by e.hasta desc limit 1;
  end if;

  update public.vehiculo_entregas set estado = 'terminada', hasta = v_ahora where id = v_tiene.id;
  -- Uno por vez: el que tenía queda libre.
  update public.vehiculo_entregas set estado = 'terminada', hasta = v_ahora
   where empresa_id = p_empresa and usuario_id = v_yo and estado = 'vigente';
  if v_pend.id is not null and v_pend.usuario_id <> v_yo then
    update public.vehiculo_entregas set estado = 'cancelada' where id = v_pend.id;
    perform privado.avisar_vehiculo(p_empresa, v_pend.usuario_id, 'vehiculo.entrega', v_v.id, v_v.nombre || ' ya no es para vos',
      'Lo tomó ' || privado.nombre_persona(v_yo) || '.');
    v_pend := null;
  end if;

  if v_pend.id is not null then
    update public.vehiculo_entregas
       set estado = 'vigente', desde = v_ahora, kilometros = p_kilometros, limpieza = p_limpieza, combustible = p_combustible,
           aceite = p_aceite, agua = p_agua, ruedas = p_ruedas, nota = nullif(btrim(p_nota), ''), anterior_id = nullif(v_ant, v_yo)
     where id = v_pend.id returning * into v_e;
  else
    insert into public.vehiculo_entregas (empresa_id, vehiculo_id, usuario_id, anterior_id, estado, desde, kilometros,
      limpieza, combustible, aceite, agua, ruedas, nota)
    values (p_empresa, v_v.id, v_yo, nullif(v_ant, v_yo), 'vigente', v_ahora, p_kilometros,
      p_limpieza, p_combustible, p_aceite, p_agua, p_ruedas, nullif(btrim(p_nota), ''))
    returning * into v_e;
  end if;

  perform set_config('gior.recibiendo_vehiculo', v_v.id::text, true);
  perform privado.guardar_kilometros(v_v, p_kilometros);
  perform set_config('gior.recibiendo_vehiculo', '', true);

  if v_e.anterior_id is not null then
    perform privado.avisar_vehiculo(p_empresa, v_e.anterior_id, 'vehiculo.entrega', v_v.id,
      privado.nombre_persona(v_yo) || ' recibió ' || v_v.nombre, privado.control_texto(v_e));
  end if;
  if not (p_limpieza and p_combustible and p_aceite and p_agua and p_ruedas) then
    perform privado.avisar_gestion_vehiculo(p_empresa, v_v.id, v_v.nombre || ' necesita atención',
      'Lo recibió ' || privado.nombre_persona(v_yo) || '. ' || privado.control_texto(v_e));
  end if;

  -- Los pendientes viajan con el vehículo.
  select count(*), string_agg(e.titulo, ', ' order by e.creado_en) into v_n, v_cosas
    from public.vehiculo_eventos e
   where e.vehiculo_id = v_v.id and e.estado = 'pendiente' and privado.evento_toca(e, p_kilometros);
  if v_n > 0 then
    perform privado.notificar(p_empresa, v_yo, 'vehiculo.evento',
      v_v.nombre || case when v_n = 1 then ' viene con 1 pendiente' else ' viene con ' || v_n || ' pendientes' end,
      v_cosas || '.', null, 'vehiculos', v_v.id);
  end if;
  return v_e.id;
end;
$$;

-- Lo da quien lo tiene o quien gestiona. p_a null: lo deja libre. Con p_a sigue a nombre del que lo tiene hasta que el otro
-- completa el control.
create or replace function public.entregar_vehiculo(p_empresa uuid, p_vehiculo uuid, p_a uuid default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo    uuid := auth.uid();
  v_v     public.vehiculos;
  v_tiene public.vehiculo_entregas;
  v_pend  public.vehiculo_entregas;
  v_mio   boolean;
begin
  v_v := privado.trabar_vehiculo(p_empresa, p_vehiculo);
  select * into v_tiene from public.vehiculo_entregas where vehiculo_id = v_v.id and estado = 'vigente';
  v_mio := coalesce(v_tiene.usuario_id = v_yo, false) and privado.lleva_vehiculos(p_empresa);
  if not v_mio then
    if coalesce(privado.alcance_actual('cuadrillas.gestionar', p_empresa), 'propio') = 'propio' then
      raise exception 'Solo lo entrega quien lo tiene.' using errcode = '42501';
    end if;
    if (v_tiene.id is not null and not privado.gestiona_en_cuadrilla(p_empresa, v_tiene.usuario_id))
       or (p_a is not null and not privado.gestiona_en_cuadrilla(p_empresa, p_a)) then
      raise exception 'Ese técnico no está a tu cargo.' using errcode = '42501';
    end if;
  end if;
  if p_a is not null and (p_a = v_yo or not privado.va_en_cuadrilla(p_empresa, p_a)) then
    raise exception 'Esa persona no puede llevar vehículos.' using errcode = '22023';
  end if;
  if p_a = v_tiene.usuario_id then
    raise exception 'Ese vehículo ya lo tiene %.', privado.nombre_persona(p_a) using errcode = '22023';
  end if;

  select * into v_pend from public.vehiculo_entregas where vehiculo_id = v_v.id and estado = 'pendiente';
  if v_pend.id is not null then
    if v_pend.usuario_id = p_a then
      return;
    end if;
    if not v_mio and not privado.gestiona_en_cuadrilla(p_empresa, v_pend.usuario_id) then
      raise exception 'Se lo están entregando a alguien que no está a tu cargo.' using errcode = '42501';
    end if;
    update public.vehiculo_entregas set estado = 'cancelada' where id = v_pend.id;
    perform privado.avisar_vehiculo(p_empresa, v_pend.usuario_id, 'vehiculo.entrega', v_v.id, v_v.nombre || ' ya no es para vos',
      'Lo cambió ' || privado.nombre_persona(v_yo) || '.');
  end if;

  if p_a is null then
    update public.vehiculo_entregas set estado = 'terminada', hasta = clock_timestamp() where id = v_tiene.id;
    if v_tiene.id is not null and not v_mio then
      perform privado.avisar_vehiculo(p_empresa, v_tiene.usuario_id, 'vehiculo.entrega', v_v.id, 'Ya no tenés ' || v_v.nombre,
        'Lo cambió ' || privado.nombre_persona(v_yo) || '.');
    end if;
    return;
  end if;
  -- Un solo vehículo por recibir para cada persona.
  update public.vehiculo_entregas set estado = 'cancelada' where empresa_id = p_empresa and usuario_id = p_a and estado = 'pendiente' and not v_mio;
  insert into public.vehiculo_entregas (empresa_id, vehiculo_id, usuario_id, estado, desde_panel)
  values (p_empresa, v_v.id, p_a, 'pendiente', not v_mio);
  perform privado.avisar_vehiculo(p_empresa, p_a, 'vehiculo.entrega', v_v.id,
    case when v_mio then privado.nombre_persona(v_yo) || ' te entrega ' || v_v.nombre else 'Te toca llevar ' || v_v.nombre end,
    'Completá el control para recibirlo.');
  if not v_mio and v_tiene.id is not null then
    perform privado.avisar_vehiculo(p_empresa, v_tiene.usuario_id, 'vehiculo.entrega', v_v.id,
      'Entregale ' || v_v.nombre || ' a ' || privado.nombre_persona(p_a), 'Lo pidió ' || privado.nombre_persona(v_yo) || '.');
  end if;
end;
$$;

-- "No lo recibo" (quien lo tenía que recibir) o arrepentirse (quien lo entrega o quien gestiona).
create or replace function public.cancelar_entrega_vehiculo(p_entrega uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo    uuid := auth.uid();
  v_e     public.vehiculo_entregas;
  v_v     public.vehiculos;
  v_tiene uuid;
begin
  select * into v_e from public.vehiculo_entregas where id = p_entrega;
  select e.usuario_id into v_tiene from public.vehiculo_entregas e where e.vehiculo_id = v_e.vehiculo_id and e.estado = 'vigente';
  if v_e.id is null or not privado.es_miembro(v_e.empresa_id)
     or not (v_e.usuario_id = v_yo or coalesce(v_tiene = v_yo, false) or privado.gestiona_en_cuadrilla(v_e.empresa_id, v_e.usuario_id)) then
    raise exception 'No encontramos esa entrega.' using errcode = '42501';
  end if;
  v_v := privado.trabar_vehiculo(v_e.empresa_id, v_e.vehiculo_id);
  update public.vehiculo_entregas set estado = 'cancelada' where id = p_entrega and estado = 'pendiente';
  if not found then
    raise exception 'Esa entrega ya se resolvió.' using errcode = '22023';
  end if;
  if v_e.usuario_id = v_yo then
    if v_tiene is not null then
      perform privado.avisar_vehiculo(v_e.empresa_id, v_tiene, 'vehiculo.entrega', v_v.id,
        privado.nombre_persona(v_yo) || ' no recibió ' || v_v.nombre, 'Sigue a tu nombre.');
    end if;
    if v_e.desde_panel then
      perform privado.avisar_gestion_vehiculo(v_e.empresa_id, v_v.id, privado.nombre_persona(v_yo) || ' no recibió ' || v_v.nombre,
        case when v_tiene is null then 'Sigue libre.' else 'Lo sigue teniendo ' || privado.nombre_persona(v_tiene) || '.' end);
    end if;
  else
    perform privado.avisar_vehiculo(v_e.empresa_id, v_e.usuario_id, 'vehiculo.entrega', v_v.id, v_v.nombre || ' ya no es para vos',
      'Lo cambió ' || privado.nombre_persona(v_yo) || '.');
  end if;
end;
$$;

-- El anterior contesta cómo dice el otro que lo recibió: "Está bien" o "No fue así".
create or replace function public.responder_entrega_vehiculo(p_entrega uuid, p_conforme boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo uuid := auth.uid();
  v_e  public.vehiculo_entregas;
  v_n  text;
begin
  select * into v_e from public.vehiculo_entregas where id = p_entrega and estado in ('vigente', 'terminada') for update;
  if v_e.id is null or v_e.anterior_id is distinct from v_yo or not privado.es_miembro(v_e.empresa_id) then
    raise exception 'No encontramos esa entrega.' using errcode = '42501';
  end if;
  if p_conforme is null then
    raise exception 'Contestá si está bien o no.' using errcode = '22023';
  end if;
  if v_e.conforme is not null then
    raise exception 'Ya lo contestaste.' using errcode = '22023';
  end if;
  update public.vehiculo_entregas set conforme = p_conforme, conforme_en = clock_timestamp() where id = v_e.id;
  if not p_conforme then
    select nombre into v_n from public.vehiculos where id = v_e.vehiculo_id;
    perform privado.avisar_vehiculo(v_e.empresa_id, v_e.usuario_id, 'vehiculo.entrega', v_e.vehiculo_id,
      privado.nombre_persona(v_yo) || ' dice que no fue así', 'Sobre cómo recibiste ' || v_n || '.');
    perform privado.avisar_gestion_vehiculo(v_e.empresa_id, v_e.vehiculo_id, v_n || ': no coinciden',
      privado.nombre_persona(v_yo) || ' dice que no fue así. ' || privado.nombre_persona(v_e.usuario_id) || ' puso: ' || privado.control_texto(v_e));
  end if;
end;
$$;

-- El que lo tiene actualiza los kilómetros sin esperar a entregarlo.
create or replace function public.cargar_kilometros(p_empresa uuid, p_vehiculo uuid, p_kilometros integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_v public.vehiculos := privado.trabar_vehiculo(p_empresa, p_vehiculo);
begin
  if not privado.es_miembro(p_empresa) or not exists (
       select 1 from public.vehiculo_entregas e where e.vehiculo_id = v_v.id and e.estado = 'vigente' and e.usuario_id = auth.uid()) then
    raise exception 'Solo los carga quien lo tiene.' using errcode = '42501';
  end if;
  perform privado.guardar_kilometros(v_v, p_kilometros);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Eventos
-- -------------------------------------------------------------------------------------
create or replace function public.crear_evento_vehiculo(
  p_empresa uuid, p_vehiculo uuid, p_titulo text, p_detalle text default null, p_vence_el date default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_v  public.vehiculos;
  v_e  public.vehiculo_eventos;
  v_t  uuid;
begin
  if not privado.tiene_permiso('vehiculos.administrar', p_empresa) then
    raise exception 'No tenés permiso para cargar eventos.' using errcode = '42501';
  end if;
  v_v := privado.trabar_vehiculo(p_empresa, p_vehiculo);
  if coalesce(btrim(p_titulo), '') = '' then
    raise exception 'Escribí qué hay que hacer.' using errcode = '22023';
  end if;
  if p_vence_el < privado.hoy_ar() then
    raise exception 'La fecha ya pasó.' using errcode = '22023';
  end if;
  insert into public.vehiculo_eventos (empresa_id, vehiculo_id, titulo, detalle, vence_el, avisado_en)
  values (p_empresa, v_v.id, btrim(p_titulo), nullif(btrim(p_detalle), ''), p_vence_el, clock_timestamp())
  returning * into v_e;
  select e.usuario_id into v_t from public.vehiculo_entregas e where e.vehiculo_id = v_v.id and e.estado = 'vigente';
  if v_t is not null then
    perform privado.avisar_vehiculo(p_empresa, v_t, 'vehiculo.evento', v_v.id, v_e.titulo || ': ' || v_v.nombre,
      concat_ws(' ', v_e.detalle, 'Lo pidió ' || privado.nombre_persona(auth.uid()) || coalesce(', ' || privado.vence_texto(v_e), '') || '.'));
  end if;
  return v_e.id;
end;
$$;

-- "Ya lo hice" (quien lo tiene o quien administra) o cancelarlo (solo quien administra).
create or replace function public.cerrar_evento_vehiculo(p_evento uuid, p_hecho boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo    uuid := auth.uid();
  v_e     public.vehiculo_eventos;
  v_v     public.vehiculos;
  v_admin boolean;
begin
  select * into v_e from public.vehiculo_eventos where id = p_evento for update;
  v_admin := v_e.id is not null and privado.tiene_permiso('vehiculos.administrar', v_e.empresa_id);
  if v_e.id is null or not (v_admin or (p_hecho and privado.es_miembro(v_e.empresa_id) and exists (
       select 1 from public.vehiculo_entregas e where e.vehiculo_id = v_e.vehiculo_id and e.estado = 'vigente' and e.usuario_id = v_yo))) then
    raise exception 'No encontramos ese pendiente.' using errcode = '42501';
  end if;
  if v_e.estado <> 'pendiente' then
    raise exception 'Ese pendiente ya se cerró.' using errcode = '22023';
  end if;
  select * into v_v from public.vehiculos where id = v_e.vehiculo_id;
  update public.vehiculo_eventos
     set estado = case when p_hecho then 'hecho' else 'cancelado' end, cerrado_en = clock_timestamp(), cerrado_por = v_yo, cerrado_km = v_v.kilometros
   where id = v_e.id;
  if p_hecho and not v_admin then
    perform privado.avisar_gestion_vehiculo(v_e.empresa_id, v_v.id, 'Hecho: ' || v_e.titulo || ' (' || v_v.nombre || ')',
      'Lo marcó ' || privado.nombre_persona(v_yo) || coalesce(' con ' || privado.miles(v_v.kilometros) || ' km', '') || '.');
  end if;
  -- El que sigue de la misma regla.
  if v_e.regla_id is not null then
    perform privado.revisar_eventos(v_v.id);
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Multas
-- -------------------------------------------------------------------------------------
-- Quiénes lo tuvieron ese día (o a esa hora), del primero al último.
create or replace function public.quien_tenia_vehiculo(p_empresa uuid, p_vehiculo uuid, p_fecha date, p_hora time default null)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz  constant text := 'America/Argentina/Buenos_Aires';
  v_ini timestamptz := (p_fecha + coalesce(p_hora, '00:00'::time)) at time zone v_tz;
  v_fin timestamptz := case when p_hora is null then (p_fecha + 1)::timestamp at time zone v_tz else v_ini + interval '1 minute' end;
begin
  if not privado.tiene_permiso('vehiculos.administrar', p_empresa) then
    raise exception 'No tenés permiso para ver los vehículos.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', e.usuario_id, 'nombre', privado.nombre_persona(e.usuario_id), 'desde', e.desde, 'hasta', e.hasta) order by e.desde)
    from public.vehiculo_entregas e
    where e.empresa_id = p_empresa and e.vehiculo_id = p_vehiculo and e.estado in ('vigente', 'terminada')
      and e.desde < v_fin and (e.hasta is null or e.hasta > v_ini) and v_ini <= now()), '[]'::jsonb);
end;
$$;

-- Carga una multa (p_id null) o la cambia. Al cargarla o pasarla a otra persona, le avisa.
create or replace function public.guardar_multa_vehiculo(
  p_empresa uuid, p_id uuid, p_vehiculo uuid, p_usuario uuid, p_fecha date, p_hora time, p_motivo text, p_lugar text,
  p_acta text, p_importe numeric, p_vence_el date, p_pagada_en date default null, p_anulada boolean default false, p_version integer default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m     public.vehiculo_multas;
  v_antes uuid;
  v_v     public.vehiculos;
begin
  if not privado.tiene_permiso('vehiculos.administrar', p_empresa) then
    raise exception 'No tenés permiso para cargar multas.' using errcode = '42501';
  end if;
  select * into v_v from public.vehiculos where id = p_vehiculo and empresa_id = p_empresa;
  if v_v.id is null then
    raise exception 'Ese vehículo no está en la lista.' using errcode = '22023';
  end if;
  if p_fecha is null or p_fecha > privado.hoy_ar() then
    raise exception 'Revisá la fecha de la multa.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Escribí el motivo.' using errcode = '22023';
  end if;
  if p_usuario is not null and not exists (select 1 from public.membresias m where m.empresa_id = p_empresa and m.usuario_id = p_usuario) then
    raise exception 'Esa persona no es de la empresa.' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.vehiculo_multas (empresa_id, vehiculo_id, usuario_id, fecha, hora, motivo, lugar, acta, importe, vence_el, pagada_en)
    values (p_empresa, v_v.id, p_usuario, p_fecha, p_hora, btrim(p_motivo), nullif(btrim(p_lugar), ''), nullif(btrim(p_acta), ''),
            p_importe, p_vence_el, p_pagada_en)
    returning * into v_m;
  else
    select usuario_id into v_antes from public.vehiculo_multas where id = p_id and empresa_id = p_empresa and vehiculo_id = v_v.id for update;
    if not found then
      raise exception 'No encontramos esa multa.' using errcode = '42501';
    end if;
    update public.vehiculo_multas
       set usuario_id = p_usuario, fecha = p_fecha, hora = p_hora, motivo = btrim(p_motivo), lugar = nullif(btrim(p_lugar), ''),
           acta = nullif(btrim(p_acta), ''), importe = p_importe, vence_el = p_vence_el, pagada_en = p_pagada_en, anulada = coalesce(p_anulada, false),
           -- Otra persona: contesta de nuevo.
           era_yo = case when p_usuario is distinct from v_antes then null else era_yo end,
           respondida_en = case when p_usuario is distinct from v_antes then null else respondida_en end,
           version = coalesce(p_version, version)
     where id = p_id returning * into v_m;
  end if;
  if v_m.usuario_id is not null and v_m.usuario_id is distinct from v_antes and not v_m.anulada then
    perform privado.avisar_vehiculo(p_empresa, v_m.usuario_id, 'vehiculo.multa', v_v.id, 'Llegó una multa de ' || v_v.nombre,
      'Es del ' || to_char(v_m.fecha, 'DD/MM/YYYY') || coalesce(' a las ' || to_char(v_m.hora, 'HH24:MI'), '') || ', cuando lo llevabas vos. '
        || v_m.motivo || coalesce(' · ' || v_m.lugar, '') || '.');
  end if;
  return v_m.id;
end;
$$;

-- El técnico contesta "Enterado" o "No era yo".
create or replace function public.responder_multa_vehiculo(p_multa uuid, p_era_yo boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m public.vehiculo_multas;
  v_n text;
begin
  select * into v_m from public.vehiculo_multas where id = p_multa for update;
  if v_m.id is null or v_m.anulada or v_m.usuario_id is distinct from auth.uid() or not privado.es_miembro(v_m.empresa_id) then
    raise exception 'No encontramos esa multa.' using errcode = '42501';
  end if;
  if p_era_yo is null or v_m.era_yo is not null then
    raise exception 'Ya la contestaste.' using errcode = '22023';
  end if;
  update public.vehiculo_multas set era_yo = p_era_yo, respondida_en = clock_timestamp() where id = v_m.id;
  if not p_era_yo then
    select nombre into v_n from public.vehiculos where id = v_m.vehiculo_id;
    perform privado.avisar_gestion_vehiculo(v_m.empresa_id, v_m.vehiculo_id, 'Multa de ' || v_n || ': dice que no lo llevaba',
      privado.nombre_persona(auth.uid()) || ' dice que el ' || to_char(v_m.fecha, 'DD/MM/YYYY') || ' lo tenía otra persona.');
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Lecturas
-- -------------------------------------------------------------------------------------
create or replace function privado.entrega_json(e public.vehiculo_entregas)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('id', e.id, 'vehiculo_id', e.vehiculo_id, 'usuario_id', e.usuario_id, 'quien', privado.nombre_persona(e.usuario_id),
    'anterior', case when e.anterior_id is not null then privado.nombre_persona(e.anterior_id) end, 'estado', e.estado,
    'desde_panel', e.desde_panel, 'pedida_por', privado.nombre_persona(e.creado_por), 'desde', e.desde, 'hasta', e.hasta, 'kilometros', e.kilometros,
    'control', case when e.limpieza is not null then jsonb_build_object('limpieza', e.limpieza, 'combustible', e.combustible,
                 'aceite', e.aceite, 'agua', e.agua, 'ruedas', e.ruedas) end,
    'nota', e.nota, 'conforme', e.conforme);
$$;

create or replace function privado.evento_json(e public.vehiculo_eventos, p_km integer)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('id', e.id, 'vehiculo_id', e.vehiculo_id, 'titulo', e.titulo, 'detalle', e.detalle, 'automatico', e.regla_id is not null,
    'vence_km', e.vence_km, 'vence_el', e.vence_el, 'toca', e.estado = 'pendiente' and privado.evento_toca(e, p_km), 'estado', e.estado,
    'pidio', case when e.regla_id is null then privado.nombre_persona(e.creado_por) end, 'creado_en', e.creado_en,
    'cerrado_en', e.cerrado_en, 'cerrado_por', case when e.cerrado_por is not null then privado.nombre_persona(e.cerrado_por) end, 'cerrado_km', e.cerrado_km);
$$;

create or replace function privado.multa_json(m public.vehiculo_multas)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('id', m.id, 'vehiculo_id', m.vehiculo_id,
    'vehiculo', (select v.nombre from public.vehiculos v where v.id = m.vehiculo_id), 'usuario_id', m.usuario_id,
    'quien', case when m.usuario_id is not null then privado.nombre_persona(m.usuario_id) end, 'fecha', m.fecha, 'hora', to_char(m.hora, 'HH24:MI'),
    'motivo', m.motivo, 'lugar', m.lugar, 'acta', m.acta, 'importe', m.importe, 'vence_el', m.vence_el, 'pagada_en', m.pagada_en,
    'anulada', m.anulada, 'era_yo', m.era_yo, 'version', m.version);
$$;

-- Panel: cada vehículo, quién lo tiene, cómo está y qué le falta.
create or replace function public.estado_vehiculos(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('vehiculos.administrar', p_empresa) then
    raise exception 'No tenés permiso para ver los vehículos.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', v.id, 'nombre', v.nombre, 'patente', v.patente, 'modelo', v.modelo, 'activo', v.activo,
             'version', v.version, 'kilometros', v.kilometros,
             -- La última vez que alguien lo recibió: si sigue vigente, es quien lo tiene.
             'ultima', (select privado.entrega_json(e) from public.vehiculo_entregas e
                         where e.vehiculo_id = v.id and e.estado in ('vigente', 'terminada') order by e.desde desc limit 1),
             'pendiente', (select privado.entrega_json(e) from public.vehiculo_entregas e where e.vehiculo_id = v.id and e.estado = 'pendiente'),
             'eventos', coalesce((select jsonb_agg(privado.evento_json(e, v.kilometros) order by e.vence_el nulls last, e.vence_km nulls last, e.creado_en)
                                    from public.vehiculo_eventos e where e.vehiculo_id = v.id and e.estado = 'pendiente'), '[]'::jsonb),
             'multas_sin_pagar', (select count(*) from public.vehiculo_multas m where m.vehiculo_id = v.id and not m.anulada and m.pagada_en is null))
           order by v.activo desc, lower(v.nombre))
    from public.vehiculos v where v.empresa_id = p_empresa), '[]'::jsonb);
end;
$$;

create or replace function public.historial_vehiculo(p_empresa uuid, p_vehiculo uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_km integer;
begin
  if not privado.tiene_permiso('vehiculos.administrar', p_empresa)
     or not exists (select 1 from public.vehiculos v where v.id = p_vehiculo and v.empresa_id = p_empresa) then
    raise exception 'No encontramos ese vehículo.' using errcode = '42501';
  end if;
  select kilometros into v_km from public.vehiculos where id = p_vehiculo;
  return jsonb_build_object(
    'entregas', coalesce((select jsonb_agg(privado.entrega_json(e) order by e.desde desc) from (
        select * from public.vehiculo_entregas x where x.vehiculo_id = p_vehiculo and x.estado in ('vigente', 'terminada')
        order by x.desde desc limit 300) e), '[]'::jsonb),
    'eventos', coalesce((select jsonb_agg(privado.evento_json(e, v_km) order by e.cerrado_en desc) from (
        select * from public.vehiculo_eventos x where x.vehiculo_id = p_vehiculo and x.estado in ('hecho', 'cancelado')
        order by x.cerrado_en desc limit 100) e), '[]'::jsonb),
    'multas', coalesce((select jsonb_agg(privado.multa_json(m) order by m.fecha desc, m.creado_en desc)
        from public.vehiculo_multas m where m.vehiculo_id = p_vehiculo), '[]'::jsonb));
end;
$$;

-- App: todo lo del vehículo del técnico.
create or replace function public.mi_vehiculo(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_yo uuid := auth.uid();
  v_e  public.vehiculo_entregas;
  v_v  public.vehiculos;
begin
  if not privado.lleva_vehiculos(p_empresa) then
    return jsonb_build_object('puede', false);
  end if;
  select * into v_e from public.vehiculo_entregas where empresa_id = p_empresa and usuario_id = v_yo and estado = 'vigente';
  select * into v_v from public.vehiculos where id = v_e.vehiculo_id;
  return jsonb_build_object(
    'puede', true,
    'actual', case when v_e.id is not null then jsonb_build_object('vehiculo_id', v_v.id, 'desde', v_e.desde,
                'entregando', (select jsonb_build_object('id', p.id, 'a', privado.nombre_persona(p.usuario_id)) from public.vehiculo_entregas p
                                where p.vehiculo_id = v_v.id and p.estado = 'pendiente')) end,
    'eventos', coalesce((select jsonb_agg(privado.evento_json(e, v_v.kilometros) order by e.vence_el nulls last, e.vence_km nulls last, e.creado_en)
                 from public.vehiculo_eventos e
                 where e.vehiculo_id = v_v.id and e.estado = 'pendiente' and privado.evento_toca(e, v_v.kilometros)), '[]'::jsonb),
    'recibir', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'vehiculo_id', p.vehiculo_id, 'pidio', privado.nombre_persona(p.creado_por),
                             'desde_panel', p.desde_panel) order by p.creado_en)
                 from public.vehiculo_entregas p where p.empresa_id = p_empresa and p.usuario_id = v_yo and p.estado = 'pendiente'), '[]'::jsonb),
    'contestar', coalesce((select jsonb_agg(privado.entrega_json(c) order by c.desde desc) from public.vehiculo_entregas c
                 where c.empresa_id = p_empresa and c.anterior_id = v_yo and c.conforme is null and c.estado in ('vigente', 'terminada')
                   and c.desde > now() - interval '15 days'), '[]'::jsonb),
    'multas', coalesce((select jsonb_agg(privado.multa_json(m) order by (m.era_yo is null) desc, m.fecha desc) from public.vehiculo_multas m
                 where m.empresa_id = p_empresa and m.usuario_id = v_yo and not m.anulada
                   and (m.era_yo is null or (m.era_yo and m.pagada_en is null))), '[]'::jsonb),
    'vehiculos', privado.vehiculos_del_dia(p_empresa, privado.hoy_ar()),
    'companeros', coalesce((select jsonb_agg(jsonb_build_object('id', m.usuario_id, 'nombre', privado.nombre_persona(m.usuario_id))
                               order by privado.nombre_persona(m.usuario_id))
                 from public.membresias m
                 where m.empresa_id = p_empresa and m.activo and m.usuario_id <> v_yo and privado.va_en_cuadrilla(p_empresa, m.usuario_id)), '[]'::jsonb));
end;
$$;

-- El botón de Inicio: qué lleva y cuántas cosas del vehículo esperan respuesta.
create or replace function privado.resumen_vehiculo(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  with m as (select case when privado.lleva_vehiculos(p_empresa) then public.mi_vehiculo(p_empresa) end as x)
  select case when m.x is null then null else jsonb_build_object(
    'nombre', (select v.nombre from public.vehiculos v where v.id = (m.x -> 'actual' ->> 'vehiculo_id')::uuid),
    'pendientes', jsonb_array_length(m.x -> 'eventos') + jsonb_array_length(m.x -> 'recibir') + jsonb_array_length(m.x -> 'contestar')
      + (select count(*) from jsonb_array_elements(m.x -> 'multas') k where k -> 'era_yo' = 'null'::jsonb)) end
  from m;
$$;

create or replace function public.resumen_app(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_yo uuid := auth.uid();
  v_hoy date := privado.hoy_ar();
begin
  if v_yo is null or not privado.es_miembro(p_empresa) then
    raise exception 'Sin acceso a la empresa' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'avisos', (select count(*) from public.notificaciones n
               where n.empresa_id = p_empresa and n.usuario_id = v_yo and n.leida_en is null),
    'auditorias', (select count(*) from public.auditoria_respuestas r
                   where r.empresa_id = p_empresa and r.tecnico_id = v_yo and r.estado = 'pendiente')
                + (select count(*) from public.auditoria_items i
                   join public.auditoria_respuestas r on r.id = i.respuesta_id
                   where i.empresa_id = p_empresa and i.prestada_a = v_yo
                     and i.confirmacion_prestamo = 'pendiente' and r.estado <> 'pendiente'),
    'entregas', coalesce(jsonb_array_length(public.entregas_para_confirmar(p_empresa)), 0),
    'herramientas_vencidas', (select count(*) from public.asignaciones_herramienta a
                              where a.empresa_id = p_empresa and a.tecnico_id = v_yo and a.devuelta_en is null
                                and a.devolucion_prevista_en < now()),
    'epp_a_reponer', (select count(*) from public.epp_tecnicos(p_empresa, v_yo) e where e.reponer_el <= v_hoy),
    'pedidos_para_retirar', (select count(*) from public.solicitudes s
                             where s.empresa_id = p_empresa and s.estado = 'para_retirar'
                               and (s.solicitante_id = v_yo or s.para_usuario_id = v_yo)),
    'locales', (select count(*) from public.mis_locales(p_empresa)),
    'vehiculo', privado.resumen_vehiculo(p_empresa),
    'turno_hoy', (select jsonb_build_object('nombre', t.nombre, 'sigla', t.sigla, 'color', t.color, 'tipo', t.tipo,
                                            'inicio', t.inicio, 'fin', t.fin)
                  from public.mis_turnos(p_empresa, v_hoy, v_hoy) t limit 1)
  );
end;
$$;

-- -------------------------------------------------------------------------------------
-- Todos los días: lo que vence por fecha
-- -------------------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-vehiculos', '23 11 * * *', 'select privado.revisar_eventos()');
  end if;
end;
$$;

revoke all on function privado.miles from public, anon, authenticated;
revoke all on function privado.lleva_vehiculos from public, anon, authenticated;
revoke all on function privado.vehiculo_json from public, anon, authenticated;
revoke all on function privado.vehiculo_de from public, anon, authenticated;
revoke all on function privado.vehiculos_del_dia from public, anon, authenticated;
revoke all on function privado.avisar_vehiculo from public, anon, authenticated;
revoke all on function privado.avisar_gestion_vehiculo from public, anon, authenticated;
revoke all on function privado.control_texto from public, anon, authenticated;
revoke all on function privado.vence_texto from public, anon, authenticated;
revoke all on function privado.evento_toca from public, anon, authenticated;
revoke all on function privado.revisar_eventos from public, anon, authenticated;
revoke all on function privado.vehiculo_cambio from public, anon, authenticated;
revoke all on function privado.regla_vehiculo_cambio from public, anon, authenticated;
revoke all on function privado.trabar_vehiculo from public, anon, authenticated;
revoke all on function privado.guardar_kilometros from public, anon, authenticated;
revoke all on function public.recibir_vehiculo from public, anon;
grant execute on function public.recibir_vehiculo to authenticated;
revoke all on function public.entregar_vehiculo from public, anon;
grant execute on function public.entregar_vehiculo to authenticated;
revoke all on function public.cancelar_entrega_vehiculo from public, anon;
grant execute on function public.cancelar_entrega_vehiculo to authenticated;
revoke all on function public.responder_entrega_vehiculo from public, anon;
grant execute on function public.responder_entrega_vehiculo to authenticated;
revoke all on function public.cargar_kilometros from public, anon;
grant execute on function public.cargar_kilometros to authenticated;
revoke all on function public.crear_evento_vehiculo from public, anon;
grant execute on function public.crear_evento_vehiculo to authenticated;
revoke all on function public.cerrar_evento_vehiculo from public, anon;
grant execute on function public.cerrar_evento_vehiculo to authenticated;
revoke all on function public.quien_tenia_vehiculo from public, anon;
grant execute on function public.quien_tenia_vehiculo to authenticated;
revoke all on function public.guardar_multa_vehiculo from public, anon;
grant execute on function public.guardar_multa_vehiculo to authenticated;
revoke all on function public.responder_multa_vehiculo from public, anon;
grant execute on function public.responder_multa_vehiculo to authenticated;
revoke all on function privado.entrega_json from public, anon, authenticated;
revoke all on function privado.evento_json from public, anon, authenticated;
revoke all on function privado.multa_json from public, anon, authenticated;
revoke all on function public.estado_vehiculos from public, anon;
grant execute on function public.estado_vehiculos to authenticated;
revoke all on function public.historial_vehiculo from public, anon;
grant execute on function public.historial_vehiculo to authenticated;
revoke all on function public.mi_vehiculo from public, anon;
grant execute on function public.mi_vehiculo to authenticated;
revoke all on function privado.resumen_vehiculo from public, anon, authenticated;
