-- Foto opcional de los artículos de stock y de las herramientas (ADR 163).
-- La herramienta usa la última foto: la que saca el técnico en la auditoría o la que carga el pañol, la más nueva.

alter table public.articulos add column foto_archivo_id uuid references public.archivos (id);
alter table public.herramientas add column foto_archivo_id uuid references public.archivos (id);
create index articulos_foto_idx on public.articulos (foto_archivo_id) where foto_archivo_id is not null;
create index herramientas_foto_idx on public.herramientas (foto_archivo_id) where foto_archivo_id is not null;
comment on column public.articulos.foto_archivo_id is 'Foto de referencia (opcional). La pone la base al subirla.';
comment on column public.herramientas.foto_archivo_id is 'La última foto: de la auditoría o cargada en el panel. La pone la base.';
-- Solo se lee: la cambian los disparadores y quitar_foto().
grant select (foto_archivo_id) on public.articulos to authenticated;
grant select (foto_archivo_id) on public.herramientas to authenticated;

alter table public.archivos drop constraint archivos_entidad_check;
alter table public.archivos add constraint archivos_entidad_check
  check (entidad in ('documento', 'auditoria_item', 'ticket', 'orden', 'solicitud', 'articulo', 'herramienta'));
alter table public.archivos add constraint archivos_foto_solo_imagen
  check (entidad not in ('articulo', 'herramienta') or tipo_mime like 'image/%');

-- Quién ve una herramienta (como la política herramientas_ver).
create or replace function privado.ve_herramienta(p_herramienta uuid, p_empresa uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.tiene_permiso('herramientas.ver', p_empresa)
      or privado.tiene_permiso('herramientas.administrar', p_empresa)
      or privado.tuvo_herramienta(p_herramienta);
$$;
revoke all on function privado.ve_herramienta(uuid, uuid) from public;
grant execute on function privado.ve_herramienta(uuid, uuid) to authenticated;

create or replace function privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_local uuid;
  v_resp uuid;
  v_prestada uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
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

create or replace function privado.puede_subir_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_local uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.subir', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    return exists (select 1 from public.auditoria_items i join public.auditoria_respuestas r on r.id = i.respuesta_id
                   where i.id = p_id and i.empresa_id = p_empresa and r.tecnico_id = auth.uid()
                     and r.estado = 'pendiente' and privado.es_miembro(p_empresa));
  elsif p_entidad = 'ticket' then
    return exists (select 1 from public.tickets t where t.id = p_id and t.empresa_id = p_empresa)
       and (privado.puede_ver_ticket(p_id) or privado.ve_ot_del_ticket(p_id));
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  elsif p_entidad = 'articulo' then
    return exists (select 1 from public.articulos x where x.id = p_id and x.empresa_id = p_empresa)
       and privado.tiene_permiso('articulos.administrar', p_empresa);
  elsif p_entidad = 'herramienta' then
    return exists (select 1 from public.herramientas h where h.id = p_id and h.empresa_id = p_empresa)
       and privado.tiene_permiso('herramientas.administrar', p_empresa);
  end if;
  return false;
end;
$$;

-- Subir una foto del artículo o de la herramienta la deja como su foto.
create or replace function privado.poner_foto_subida()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.entidad = 'articulo' then
    update public.articulos set foto_archivo_id = new.id where id = new.entidad_id and empresa_id = new.empresa_id;
  else
    update public.herramientas set foto_archivo_id = new.id where id = new.entidad_id and empresa_id = new.empresa_id;
  end if;
  return null;
end;
$$;
revoke all on function privado.poner_foto_subida() from public;
create trigger poner_foto after insert on public.archivos
  for each row when (new.entidad in ('articulo', 'herramienta')) execute function privado.poner_foto_subida();

-- La foto de la auditoría pasa a ser la foto de la herramienta.
create or replace function privado.poner_foto_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.herramientas set foto_archivo_id = new.foto_archivo_id
   where id = new.herramienta_id and empresa_id = new.empresa_id
     and foto_archivo_id is distinct from new.foto_archivo_id;
  return null;
end;
$$;
revoke all on function privado.poner_foto_auditoria() from public;
create trigger poner_foto_herramienta after update of foto_archivo_id on public.auditoria_items
  for each row when (new.herramienta_id is not null and new.foto_archivo_id is not null
                     and new.foto_archivo_id is distinct from old.foto_archivo_id)
  execute function privado.poner_foto_auditoria();

-- Un artículo que nunca se usó se elimina con sus fotos (ADR 105).
create or replace function privado.borrar_fotos_articulo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('gior.quitando_archivo', 'si', true);
  delete from public.archivos where entidad = 'articulo' and entidad_id = old.id;
  perform set_config('gior.quitando_archivo', '', true);
  return null;
end;
$$;
revoke all on function privado.borrar_fotos_articulo() from public;
create trigger borrar_fotos after delete on public.articulos
  for each row execute function privado.borrar_fotos_articulo();

-- Quitar la foto. Lo cargado en el panel se borra; la de la auditoría es prueba: queda en la auditoría y solo deja de mostrarse.
-- Si se quita una cargada en el panel, la herramienta vuelve a la última de la auditoría.
create or replace function public.quitar_foto(p_entidad text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_empresa uuid;
  v_foto uuid;
  v_propia boolean;
  v_queda uuid;
begin
  if p_entidad = 'articulo' then
    select empresa_id, foto_archivo_id into v_empresa, v_foto from public.articulos where id = p_id for update;
  elsif p_entidad = 'herramienta' then
    select empresa_id, foto_archivo_id into v_empresa, v_foto from public.herramientas where id = p_id for update;
  else
    raise exception 'No se puede quitar acá.' using errcode = '22023';
  end if;
  if v_empresa is null or not privado.puede_subir_entidad(p_entidad, p_id, v_empresa) then
    raise exception 'No podés quitar esta foto.' using errcode = '42501';
  end if;
  if v_foto is null then
    return;
  end if;
  select a.entidad = p_entidad into v_propia from public.archivos a where a.id = v_foto;
  if p_entidad = 'articulo' then
    update public.articulos set foto_archivo_id = null where id = p_id;
  else
    if v_propia then
      select i.foto_archivo_id into v_queda from public.auditoria_items i
       where i.herramienta_id = p_id and i.foto_archivo_id is not null
       order by i.respondido_en desc nulls last limit 1;
    end if;
    update public.herramientas set foto_archivo_id = v_queda where id = p_id;
  end if;
  if v_propia then
    -- También las anteriores cargadas en el panel: ya no se muestran en ningún lado.
    perform set_config('gior.quitando_archivo', 'si', true);
    delete from public.archivos where entidad = p_entidad and entidad_id = p_id;
    perform set_config('gior.quitando_archivo', '', true);
  end if;
end;
$$;
revoke all on function public.quitar_foto(text, uuid) from public, anon;
grant execute on function public.quitar_foto(text, uuid) to authenticated;

-- El catálogo para pedir trae la foto (el técnico no ve la tabla de artículos).
drop function public.catalogo_solicitudes(uuid);
create function public.catalogo_solicitudes(p_empresa uuid)
returns table (id uuid, codigo text, nombre text, categoria public.categoria_articulo, unidad text, foto_archivo_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.id, a.codigo, a.nombre, a.categoria, a.unidad, a.foto_archivo_id
  from public.articulos a
  where a.empresa_id = p_empresa and a.activo
    and (privado.tiene_permiso('solicitudes.crear', p_empresa, null, auth.uid())
         or privado.tiene_permiso('solicitudes.ver', p_empresa, null, auth.uid()))
  order by a.nombre;
$$;
revoke all on function public.catalogo_solicitudes(uuid) from public, anon;
grant execute on function public.catalogo_solicitudes(uuid) to authenticated;

-- Las herramientas ya auditadas arrancan con su última foto.
update public.herramientas h set foto_archivo_id = u.foto_archivo_id
from (select distinct on (herramienta_id) herramienta_id, empresa_id, foto_archivo_id from public.auditoria_items
      where herramienta_id is not null and foto_archivo_id is not null
      order by herramienta_id, respondido_en desc nulls last) u
where h.id = u.herramienta_id and h.empresa_id = u.empresa_id;
