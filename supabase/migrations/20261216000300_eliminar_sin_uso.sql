-- Informe de prueba (16/12): "no se pueden borrar planes, equipos, documentos, artículos, formularios en borrador ni
-- archivos subidos por error". ADR 105:
-- · public.eliminar_sin_uso(tipo, id): borra de verdad solo lo que nunca se usó. Si algo lo usa (una OT, un ticket,
--   un movimiento de stock...), la base lo impide y se avisa "Ya se usó": queda dar de baja, como hasta ahora.
-- · public.quitar_archivo(id): saca un archivo de un documento, o de un ticket, una OT o una solicitud abiertos. El archivo deja de
--   verse (Storage solo muestra lo registrado). La evidencia de auditorías de herramientas no se toca.

-- Los archivos siguen sin poder cambiarse; solo se quitan por public.quitar_archivo().
create or replace function privado.impedir_cambios_archivo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('gior.quitando_archivo', true) = 'si' then
    return old;
  end if;
  raise exception 'Los registros de % no se pueden modificar ni eliminar.', tg_table_name using errcode = '42501';
end;
$$;

drop trigger inmutable on public.archivos;
create trigger inmutable before update or delete on public.archivos
  for each row execute function privado.impedir_cambios_archivo();
create trigger auditar_quitado after delete on public.archivos
  for each row execute function privado.auditar();

create or replace function public.quitar_archivo(p_archivo uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  a public.archivos;
  v_puede boolean := false;
begin
  select * into a from public.archivos where id = p_archivo;
  if not found or not privado.puede_ver_entidad(a.entidad, a.entidad_id, a.empresa_id) then
    raise exception 'Ese archivo no existe o no lo podés ver.' using errcode = 'P0002';
  end if;
  if a.entidad = 'documento' then
    v_puede := privado.tiene_permiso('documentos.administrar', a.empresa_id);
  elsif a.entidad in ('ticket', 'orden', 'solicitud') then
    -- Mientras se puede subir (abiertos), quien lo subió o quien gestiona lo puede quitar.
    v_puede := privado.puede_subir_entidad(a.entidad, a.entidad_id, a.empresa_id)
               and (a.subido_por = auth.uid()
                    or (a.entidad = 'ticket' and privado.tiene_permiso('tickets.gestionar', a.empresa_id))
                    or (a.entidad = 'orden' and privado.tiene_permiso('ordenes.crear', a.empresa_id))
                    or (a.entidad = 'solicitud' and privado.tiene_permiso('solicitudes.aprobar', a.empresa_id)));
  end if;
  if not v_puede then
    raise exception 'No podés quitar este archivo.' using errcode = '42501';
  end if;
  perform set_config('gior.quitando_archivo', 'si', true);
  delete from public.archivos where id = p_archivo;
  perform set_config('gior.quitando_archivo', '', true);
end;
$$;

create or replace function public.eliminar_sin_uso(p_tipo text, p_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_empresa uuid;
  v_permiso text;
  v_publicado integer;
begin
  case p_tipo
    when 'plan' then
      select empresa_id into v_empresa from public.planes_mantenimiento where id = p_id;
      v_permiso := 'planes.administrar';
    when 'equipo' then
      select empresa_id into v_empresa from public.equipos where id = p_id;
      v_permiso := 'equipos.editar';
    when 'articulo' then
      select empresa_id into v_empresa from public.articulos where id = p_id;
      v_permiso := 'articulos.administrar';
    when 'documento' then
      select empresa_id into v_empresa from public.documentos where id = p_id;
      v_permiso := 'documentos.administrar';
    when 'formulario' then
      select empresa_id, version_publicada into v_empresa, v_publicado from public.formularios where id = p_id;
      v_permiso := 'formularios.editar';
    else
      raise exception 'No se puede eliminar eso.' using errcode = '22023';
  end case;
  if v_empresa is null or not privado.tiene_permiso(v_permiso, v_empresa) then
    raise exception 'No existe o no tenés permiso para eliminarlo.' using errcode = '42501';
  end if;
  if p_tipo = 'formulario' and (v_publicado is not null
       or exists (select 1 from public.formulario_versiones v where v.formulario_id = p_id)) then
    raise exception 'Ya se publicó: no se puede eliminar. Dalo de baja.' using errcode = 'P0001';
  end if;

  begin
    case p_tipo
      when 'plan' then delete from public.planes_mantenimiento where id = p_id;
      when 'equipo' then delete from public.equipos where id = p_id;
      when 'articulo' then delete from public.articulos where id = p_id;
      when 'formulario' then delete from public.formularios where id = p_id;
      when 'documento' then
        perform set_config('gior.quitando_archivo', 'si', true);
        delete from public.archivos where entidad = 'documento' and entidad_id = p_id;
        perform set_config('gior.quitando_archivo', '', true);
        delete from public.documentos where id = p_id;
    end case;
  exception when foreign_key_violation then
    raise exception 'Ya se usó: no se puede eliminar. Dalo de baja.' using errcode = 'P0001';
  end;
end;
$$;

revoke all on function privado.impedir_cambios_archivo() from public, anon, authenticated;
revoke all on function public.quitar_archivo(uuid) from public, anon;
revoke all on function public.eliminar_sin_uso(text, uuid) from public, anon;
grant execute on function public.quitar_archivo(uuid) to authenticated;
grant execute on function public.eliminar_sin_uso(text, uuid) to authenticated;
