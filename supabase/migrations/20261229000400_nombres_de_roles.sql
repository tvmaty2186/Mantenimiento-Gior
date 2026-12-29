-- =====================================================================================
-- ADR 166 – Los roles cambian de nombre (pedido del dueño, 29/12): Administrador → Gerente, Coordinador → Jefe de área y
-- Supervisor regional → Coordinador regional. Solo el nombre: personas y permisos quedan igual.
--
--   · roles.clave (solo en las plantillas): identifica al rol aunque se le cambie el nombre. privado.rol_base() la busca.
--   · Las funciones que preguntaban por el nombre del rol pasan a preguntar por la clave.
-- =====================================================================================

alter table public.roles add column clave text unique check (clave is null or es_plantilla);
update public.roles set clave = 'administrador' where es_plantilla and nombre = 'Administrador';
update public.roles set clave = 'coordinador' where es_plantilla and nombre = 'Coordinador';
update public.roles set clave = 'supervisor_regional' where es_plantilla and nombre = 'Supervisor regional';

-- Clave de la plantilla de la que salió el rol (o la suya, si es una plantilla). Null: es un rol propio de la empresa.
create or replace function privado.rol_base(p_rol uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select p.clave from public.roles r join public.roles p on p.id = coalesce(r.plantilla_origen_id, r.id) where r.id = p_rol;
$$;

do $cambio$
declare
  c     record;
  v_def text;
begin
  for c in
    select * from (values
      ('public.tecnicos_del_local(uuid)', $a$r.nombre = 'Supervisor regional' or p.nombre = 'Supervisor regional'$a$, $b$privado.rol_base(r.id) = 'supervisor_regional'$b$),
      ('public.contactos_del_pedido(uuid)', $a$r.nombre = 'Supervisor regional' or p.nombre = 'Supervisor regional'$a$, $b$privado.rol_base(r.id) = 'supervisor_regional'$b$),
      ('public.empresas_gior()', $a$r.nombre = 'Administrador'$a$, $b$privado.rol_base(r.id) = 'administrador'$b$),
      ('public.alta_empresa(text, text)', $a$r.nombre = 'Administrador'$a$, $b$privado.rol_base(r.id) = 'administrador'$b$),
      ('public.crear_empresa(text, uuid, text)', $a$and nombre = 'Administrador'$a$, $b$and privado.rol_base(id) = 'administrador'$b$),
      ('privado.verificar_admin()', 'al menos un administrador activo', 'al menos un gerente activo'),
      ('public.iniciar_recorrida(uuid, uuid)', 'Pedile a un administrador', 'Pedile a un gerente')
    ) as x (funcion, antes, ahora)
  loop
    v_def := pg_get_functiondef(c.funcion::regprocedure);
    if position(c.antes in v_def) = 0 then
      raise exception 'La función % no dice lo que se esperaba.', c.funcion;
    end if;
    execute replace(v_def, c.antes, c.ahora);
  end loop;
end;
$cambio$;

update public.roles r set nombre = v.ahora
  from (values ('administrador', 'Administrador', 'Gerente'), ('coordinador', 'Coordinador', 'Jefe de área'),
               ('supervisor_regional', 'Supervisor regional', 'Coordinador regional')) as v (clave, antes, ahora)
 where privado.rol_base(r.id) = v.clave and r.nombre = v.antes;
