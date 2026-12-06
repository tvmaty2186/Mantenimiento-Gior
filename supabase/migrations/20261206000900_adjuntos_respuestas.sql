-- =====================================================================================
-- Formularios en la app (ADR 055): las fotos, firmas y archivos de una respuesta tienen que ser archivos
-- de ESA OT (tabla archivos, entidad 'orden'). Así nadie puede "pegar" en su formulario el archivo de otra OT
-- u otra empresa, aunque llame a la función directamente.
-- =====================================================================================

create or replace function privado.validar_adjuntos_respuesta()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  -- lax: recorre campos con un adjunto ({adjunto_id}) y con varios ([{adjunto_id}, ...]); ignora el resto.
  for v_id in select jsonb_path_query(new.valores, 'lax $.*.adjunto_id') #>> '{}' loop
    if v_id is null
       or v_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or not exists (select 1 from public.archivos a
                      where a.id = v_id::uuid and a.empresa_id = new.empresa_id
                        and a.entidad = 'orden' and a.entidad_id = new.ot_id) then
      raise exception 'Hay una foto, firma o archivo que no es de esta OT. Volvé a cargarlo.' using errcode = '22023';
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function privado.validar_adjuntos_respuesta() from public;

create trigger validar_adjuntos before insert or update of valores on public.respuestas_formulario
  for each row execute function privado.validar_adjuntos_respuesta();
