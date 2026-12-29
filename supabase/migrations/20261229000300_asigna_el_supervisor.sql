-- =====================================================================================
-- ADR 165 – El supervisor regional asigna (pedido del dueño, 29/12).
--
-- El coordinador puede crear la OT y dejarla sin nadie: le aparece y le avisa al supervisor regional del local, que
-- asigna a uno de sus técnicos a cargo o a un proveedor habilitado (ADR 164).
--   · Supervisor regional: ordenes.asignar en sus locales. Con ese alcance asignar_tecnicos_ot() solo suma o saca a sus
--     técnicos a cargo (membresia_tecnicos, ADR 132) o a sí mismo; lo que asignó coordinación queda.
--   · personal_empresa(): también sus técnicos a cargo, para poder elegirlos.
--   · Aviso 'ot.para_asignar' a quien asigna en ese local, en lugar de "OT nueva en tu local" (uno solo por OT).
--   · ficha_ot_app(): el proveedor que va y si la persona puede asignar.
-- =====================================================================================

create or replace function public.asignar_tecnicos_ot(p_ot uuid, p_tecnicos uuid[], p_principal uuid, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot     public.ordenes_trabajo;
  v_nuevo  public.estado_ot;
  v_lista  uuid[] := coalesce((select array_agg(distinct t) from unnest(p_tecnicos) t where t is not null), '{}');
  v_tec    uuid;
  v_proveedor boolean;
  v_antes  uuid[];
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or not privado.tiene_permiso('ordenes.asignar', v_ot.empresa_id, v_ot.local_id) then
    raise exception 'No tenés permiso para asignar técnicos a esta OT.' using errcode = '42501';
  end if;
  if v_ot.version <> p_version then
    raise exception 'La OT fue modificada por otra persona. Volvé a cargarla.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v_ot.estado not in ('nueva', 'asignada', 'pausada', 'devuelta') then
    raise exception 'En este estado no se pueden cambiar los técnicos.' using errcode = '22023';
  end if;
  v_proveedor := exists (select 1 from public.ot_proveedores p where p.ot_id = p_ot and p.quitado_en is null);
  if v_ot.estado in ('pausada', 'devuelta') and cardinality(v_lista) = 0 and not v_proveedor then
    raise exception 'Una OT empezada tiene que tener al menos un técnico.' using errcode = '22023';
  end if;
  foreach v_tec in array v_lista loop
    if not privado.es_tecnico(v_tec, v_ot.empresa_id) then
      raise exception 'Una de las personas elegidas no puede ejecutar órdenes en esta empresa.' using errcode = '23514',
        hint = 'no_es_tecnico';
    end if;
  end loop;
  -- En sus locales (Supervisor regional): suma o saca a sus técnicos a cargo o a sí mismo; a los demás no los toca.
  if not privado.tiene_permiso('ordenes.asignar', v_ot.empresa_id) then
    v_antes := coalesce((select array_agg(t.usuario_id) from public.ot_tecnicos t where t.ot_id = p_ot), '{}');
    foreach v_tec in array v_lista || v_antes loop
      if (v_tec = any (v_lista)) is distinct from (v_tec = any (v_antes))
         and v_tec <> auth.uid() and not privado.tecnico_a_cargo(v_ot.empresa_id, v_tec) then
        raise exception 'Solo podés asignar o sacar a tus técnicos a cargo.' using errcode = '42501';
      end if;
    end loop;
  end if;
  if p_principal is not null and not (p_principal = any (v_lista)) then
    raise exception 'El técnico principal tiene que estar entre los asignados.' using errcode = '22023';
  end if;

  delete from public.ot_tecnicos where ot_id = p_ot and not (usuario_id = any (v_lista));
  update public.ot_tecnicos set principal = false where ot_id = p_ot and principal;
  insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal)
    select v_ot.empresa_id, p_ot, t, t = coalesce(p_principal, v_lista[1]) from unnest(v_lista) t
  on conflict (ot_id, usuario_id) do update set principal = excluded.principal;

  v_nuevo := case
    when v_ot.estado = 'nueva' and cardinality(v_lista) > 0 then 'asignada'
    when v_ot.estado = 'asignada' and cardinality(v_lista) = 0 and not v_proveedor then 'nueva'
    else v_ot.estado end;
  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo set estado = v_nuevo, version = p_version where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);
  if v_nuevo <> v_ot.estado then
    insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo)
      values (v_ot.empresa_id, p_ot, v_ot.estado, v_nuevo);
  end if;
  perform privado.emitir_evento('ot.tecnicos_asignados', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('tecnicos', to_jsonb(v_lista)));
  return p_version + 1;
end;
$$;

create or replace function public.personal_empresa(p_empresa uuid)
returns table (id uuid, nombre text, es_tecnico boolean)
language sql stable security definer
set search_path = ''
as $$
  select u.id, trim(u.nombre || ' ' || u.apellido), privado.es_tecnico(u.id, p_empresa)
  from public.usuarios u
  join public.membresias m on m.usuario_id = u.id and m.empresa_id = p_empresa and m.activo
  where u.activo
    and (u.id = auth.uid()
      or privado.tiene_permiso('tecnicos.ver', p_empresa)
      or privado.tiene_permiso('tecnicos.administrar', p_empresa)
      or privado.tiene_permiso('turnos.ver', p_empresa)
      or privado.tiene_permiso('turnos.editar', p_empresa)
      or privado.tecnico_a_cargo(p_empresa, u.id))
  order by 2;
$$;

-- -------------------------------------------------------------------------------------
-- Avisos
-- -------------------------------------------------------------------------------------
-- ¿Esa persona asigna las OT de ese local por tenerlo a cargo (no por ver toda la empresa)?
create or replace function privado.asigna_en_su_local(p_empresa uuid, p_local uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membresias m
    join public.roles r         on r.id = m.rol_id and r.activo
    join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = 'ordenes.asignar' and rp.alcance = 'locales_asignados'
    join public.membresia_locales ml on ml.membresia_id = m.id and ml.local_id = p_local
    where m.empresa_id = p_empresa and m.usuario_id = p_usuario and m.activo);
$$;

-- Igual que antes, pero sin los que asignan en ese local cuando el aviso es de una OT nueva: reciben el suyo.
create or replace function privado.avisar_local(p_permiso text, p_empresa uuid, p_local uuid, p_tipo text, p_titulo text,
  p_cuerpo text, p_enlace text, p_entidad text, p_entidad_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select distinct m.usuario_id, rp.alcance
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles ro        on ro.id = m.rol_id and ro.activo
    join public.rol_permisos rp on rp.rol_id = ro.id and rp.permiso_codigo = p_permiso
    where m.empresa_id = p_empresa and m.activo
      and m.usuario_id is distinct from auth.uid()
      and (rp.alcance = 'empresa'
           or (rp.alcance = 'locales_asignados' and exists (
                 select 1 from public.membresia_locales ml where ml.membresia_id = m.id and ml.local_id = p_local)))
  loop
    if p_tipo in ('local.ot_nueva', 'local.urgencia') and privado.asigna_en_su_local(p_empresa, p_local, r.usuario_id) then
      continue;
    end if;
    if r.alcance = 'locales_asignados' or privado.elige_aviso(p_empresa, r.usuario_id, p_tipo) is true then
      perform privado.notificar(p_empresa, r.usuario_id, p_tipo, p_titulo, p_cuerpo, p_enlace, p_entidad, p_entidad_id);
    end if;
  end loop;
end;
$$;

create or replace function privado.avisos_ot_creada()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loc    text;
  v_cod    text := 'OT-' || lpad(new.numero::text, 6, '0');
  v_manual boolean;
  v_u      uuid;
begin
  select nombre into v_loc from public.locales where id = new.local_id;
  if new.atencion = 'inmediata' then
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.urgencia',
      'Urgencia en ' || coalesce(v_loc, 'tu local') || ': ' || v_cod, new.titulo,
      '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
  else
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.ot_nueva',
      'OT nueva en ' || coalesce(v_loc, 'tu local') || ': ' || v_cod, new.titulo,
      '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
  end if;
  -- Las inmediatas en despacho manual ya avisan "Urgente para asignar" a todos los que asignan (privado.despachar_ot).
  v_manual := coalesce((select c.modo::text from public.config_despacho c where c.empresa_id = new.empresa_id), 'manual') = 'manual';
  if new.atencion = 'inmediata' and v_manual then
    return null;
  end if;
  for v_u in select privado.usuarios_con_permiso('ordenes.asignar', new.empresa_id, new.local_id) loop
    if v_u is distinct from auth.uid() and privado.asigna_en_su_local(new.empresa_id, new.local_id, v_u) then
      perform privado.notificar(new.empresa_id, v_u, 'ot.para_asignar',
        case new.atencion when 'inmediata' then 'Urgente en ' else 'OT nueva en ' end || coalesce(v_loc, 'tu local') || ': ' || new.titulo,
        'Si todavía no tiene técnico, asignalo vos. · ' || v_cod, '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
    end if;
  end loop;
  return null;
end;
$$;

-- -------------------------------------------------------------------------------------
-- La OT en la app
-- -------------------------------------------------------------------------------------
create or replace function public.ficha_ot_app(p_ot uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_o       public.ordenes_trabajo;
  v_interno boolean;
  v_ticket  uuid;
begin
  if not privado.puede_en_ot('ordenes.ver', p_ot) then
    return null;
  end if;
  select * into v_o from public.ordenes_trabajo where id = p_ot;
  -- Los comentarios internos, igual que en el panel: solo quien no tiene alcance "propio".
  v_interno := privado.tiene_permiso('ordenes.ver', v_o.empresa_id, v_o.local_id);
  select t.id into v_ticket from public.tickets t
   where t.id = v_o.ticket_id or t.ot_id = p_ot order by t.creado_en limit 1;
  return jsonb_build_object(
    'atencion', v_o.atencion,
    'especialidad', (select a.nombre from public.areas_gestion a where a.id = v_o.area_gestion_id),
    'creada_en', v_o.creado_en,
    'iniciada_en', v_o.iniciada_en,
    'finalizada_en', v_o.finalizada_en,
    'tecnicos', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', coalesce(nullif(u.nombre, ''), '—'), 'principal', x.principal)
                       order by x.principal desc, u.nombre)
      from public.ot_tecnicos x join public.usuarios u on u.id = x.usuario_id where x.ot_id = p_ot), '[]'::jsonb),
    'proveedor', (select p.nombre from public.ot_proveedores p where p.ot_id = p_ot and p.quitado_en is null),
    'puede_asignar', v_o.estado in ('nueva', 'asignada', 'pausada', 'devuelta')
      and (privado.tiene_permiso('ordenes.asignar', v_o.empresa_id, v_o.local_id)
           or privado.tiene_permiso('proveedores.asignar', v_o.empresa_id, v_o.local_id)),
    'comentarios', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'texto', c.texto, 'interno', c.interno, 'fecha', c.creado_en,
                                          'por', (select u.nombre from public.usuarios u where u.id = c.creado_por))
                       order by c.creado_en)
      from public.ot_comentarios c where c.ot_id = p_ot and (not c.interno or v_interno)), '[]'::jsonb),
    'archivos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre, 'tipo_mime', a.tipo_mime, 'fecha', a.creado_en)
                       order by a.creado_en)
      from public.archivos a where a.entidad = 'orden' and a.entidad_id = p_ot), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(jsonb_build_object('de', h.estado_anterior, 'a', h.estado_nuevo, 'motivo', h.motivo, 'fecha', h.creado_en,
                                          'por', (select u.nombre from public.usuarios u where u.id = h.creado_por))
                       order by h.creado_en desc)
      from public.ot_historial h where h.ot_id = p_ot), '[]'::jsonb),
    'ticket_id', v_ticket,
    'mensajes', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'texto', m.texto, 'fecha', m.creado_en,
                                          'sistema', m.autor_tipo <> 'usuario', 'mio', m.autor_id = auth.uid(),
                                          'por', (select u.nombre from public.usuarios u where u.id = m.autor_id))
                       order by m.creado_en)
      from public.ticket_mensajes m where m.ticket_id = v_ticket), '[]'::jsonb));
end;
$$;

insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, 'ordenes.asignar', 'locales_asignados'
from public.roles p
join public.roles r on r.id = p.id or r.plantilla_origen_id = p.id
where p.es_plantilla and p.nombre = 'Supervisor regional'
on conflict do nothing;
