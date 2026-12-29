-- Documentos de los vehículos (ADR 174): cédula, seguro, VTV... en Documentos, con vencimiento y aviso como los demás.
-- Los ve quien ve los documentos de la empresa y, solo mientras lo tiene a su nombre, el técnico que lleva el vehículo.

alter table public.documentos add column vehiculo_id uuid references public.vehiculos (id);
alter table public.documentos add constraint documentos_de_que_es check (vehiculo_id is null or (local_id is null and equipo_id is null));
create index documentos_vehiculo_idx on public.documentos (vehiculo_id) where vehiculo_id is not null;
grant insert (vehiculo_id), update (vehiculo_id) on public.documentos to authenticated;

create or replace function privado.validar_documento()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de un documento no se puede cambiar.' using errcode = '42501';
  end if;
  if new.equipo_id is not null then
    select e.local_id into new.local_id
      from public.equipos e where e.id = new.equipo_id and e.empresa_id = new.empresa_id;
    if not found then
      raise exception 'El equipo no pertenece a la empresa del documento.' using errcode = '23514';
    end if;
  elsif new.local_id is not null and not exists (
       select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa del documento.' using errcode = '23514';
  end if;
  if new.vehiculo_id is not null and not exists (
       select 1 from public.vehiculos v where v.id = new.vehiculo_id and v.empresa_id = new.empresa_id) then
    raise exception 'El vehículo no pertenece a la empresa del documento.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- ¿Lo tiene ahora la persona que consulta? (recibido y sin entregar)
create or replace function privado.tiene_el_vehiculo(p_vehiculo uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.vehiculo_entregas e
                 where e.vehiculo_id = p_vehiculo and e.usuario_id = auth.uid() and e.estado = 'vigente'
                   and privado.es_miembro(e.empresa_id));
$$;
revoke all on function privado.tiene_el_vehiculo(uuid) from public, anon;
grant execute on function privado.tiene_el_vehiculo(uuid) to authenticated;

create policy documentos_ver_del_vehiculo on public.documentos for select to authenticated
  using (vehiculo_id is not null and activo and privado.tiene_el_vehiculo(vehiculo_id));

create or replace function privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_local uuid;
  v_resp uuid;
  v_prestada uuid;
  v_vehiculo uuid;
  v_activo boolean;
begin
  if p_entidad = 'documento' then
    select d.local_id, d.vehiculo_id, d.activo into v_local, v_vehiculo, v_activo
      from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    -- ADR 174: los papeles del vehículo, también quien lo tiene ahora.
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa)
                      or (v_activo and privado.tiene_el_vehiculo(v_vehiculo)));
  elsif p_entidad = 'auditoria_item' then
    select i.respuesta_id, i.prestada_a into v_resp, v_prestada from public.auditoria_items i where i.id = p_id and i.empresa_id = p_empresa;
    if not found then
      return false;
    end if;
    -- ADR 163: si esa foto es la de una herramienta, la ve quien ve la herramienta.
    return privado.ve_respuesta_auditoria(v_resp) or coalesce(v_prestada = auth.uid(), false) or exists (
      select 1 from public.archivos a join public.herramientas h on h.foto_archivo_id = a.id
      where a.entidad = 'auditoria_item' and a.entidad_id = p_id and h.empresa_id = p_empresa
        and privado.ve_herramienta(h.id, p_empresa));
  elsif p_entidad = 'ticket' then
    -- ADR 137: también quien ve la OT que salió del pedido (el técnico asignado).
    return exists (select 1 from public.tickets t where t.id = p_id and t.empresa_id = p_empresa)
       and (privado.puede_ver_ticket(p_id) or privado.ve_ot_del_ticket(p_id));
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  elsif p_entidad = 'articulo' then
    -- Quien ve el stock y quien puede pedir (mismo catálogo que catalogo_solicitudes).
    return exists (select 1 from public.articulos x where x.id = p_id and x.empresa_id = p_empresa)
       and (privado.tiene_permiso('stock.ver', p_empresa)
            or privado.tiene_permiso('articulos.administrar', p_empresa)
            or privado.tiene_permiso('solicitudes.crear', p_empresa, null, auth.uid())
            or privado.tiene_permiso('solicitudes.ver', p_empresa, null, auth.uid()));
  elsif p_entidad = 'herramienta' then
    return exists (select 1 from public.herramientas h where h.id = p_id and h.empresa_id = p_empresa)
       and privado.ve_herramienta(p_id, p_empresa);
  end if;
  return false;
end;
$$;


create or replace function privado.avisar_vencimientos(p_dia date default (now() at time zone 'America/Argentina/Buenos_Aires')::date)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  d   public.documentos;
  v_n integer := 0;
  v_t text;
begin
  for d in
    select * from public.documentos
    where activo and vence_en is not null and (vence_en - aviso_dias = p_dia or vence_en = p_dia)
  loop
    v_t := case when d.vence_en = p_dia then 'Vence hoy: ' else 'Por vencer: ' end || d.nombre
      || coalesce((select ' · ' || v.nombre from public.vehiculos v where v.id = d.vehiculo_id), '');
    perform privado.avisar_con_permiso('documentos.administrar', d.empresa_id, d.local_id, 'documento.vence', v_t,
      'Vence el ' || to_char(d.vence_en, 'DD/MM/YYYY') || '.', '/admin/documentos/' || d.id, 'documentos', d.id);
    if d.local_id is not null then
      perform privado.avisar_local('documentos.ver', d.empresa_id, d.local_id, 'documento.vence', v_t,
        'Vence el ' || to_char(d.vence_en, 'DD/MM/YYYY') || '.', '/admin/documentos/' || d.id, 'documentos', d.id);
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
