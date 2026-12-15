-- Legajo sin datos personales sensibles (ADR 093, corrección del 15/12/2026).
-- El dueño pidió solo: nombre completo, foto, teléfono, mail, sector, especialidad, vehículo a cargo, talles,
-- nombre de usuario y contraseña. Se quitan DNI, Cuil, fecha de nacimiento, domicilio, contacto y teléfono de
-- emergencia, fecha de ingreso y vencimiento del registro (en producción no había ninguno cargado).

create or replace function public.legajo(p_empresa uuid, p_usuario uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not (p_usuario = auth.uid() and privado.es_miembro(p_empresa)) and not privado.tiene_permiso('usuarios.ver', p_empresa) then
    raise exception 'No tenés permiso para ver este legajo.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'usuario_id', u.id,
    'nombre', u.nombre,
    'apellido', u.apellido,
    'telefono', u.telefono,
    'email', au.email,
    'nombre_usuario', u.nombre_usuario,
    'rol', r.nombre,
    'activo', m.activo and u.activo,
    'ultimo_ingreso', au.last_sign_in_at,
    'sector', l.sector, 'vehiculo', l.vehiculo,
    'talle_remera', l.talle_remera, 'talle_pantalon', l.talle_pantalon,
    'talle_calzado', l.talle_calzado, 'talle_campera', l.talle_campera,
    'version', coalesce(l.version, 0),
    'especialidades', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre) order by a.nombre)
      from public.tecnico_especialidades te join public.areas_gestion a on a.id = te.area_gestion_id
      where te.empresa_id = p_empresa and te.usuario_id = u.id), '[]'::jsonb),
    'foto', (select f.ruta from public.fotos_perfil f
             where f.empresa_id = p_empresa and f.usuario_id = u.id order by f.creado_en desc limit 1))
  into v
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join auth.users au on au.id = u.id
  join public.roles r on r.id = m.rol_id
  left join public.legajos l on l.empresa_id = m.empresa_id and l.usuario_id = m.usuario_id
  where m.empresa_id = p_empresa and m.usuario_id = p_usuario;
  return v;
end;
$$;

-- Guarda el legajo y los datos de la cuenta (nombre, apellido, teléfono y nombre de usuario).
-- p_version: la del legajo leído (0 si todavía no tenía). Devuelve la nueva versión.
create or replace function public.guardar_legajo(p_empresa uuid, p_usuario uuid, p_datos jsonb, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actual  public.legajos;
  v_usuario text := lower(trim(coalesce(p_datos ->> 'nombre_usuario', '')));
  v_nombre  text := trim(coalesce(p_datos ->> 'nombre', ''));
  v_version integer;
  t         text := nullif(trim(coalesce(p_datos ->> 'telefono', '')), '');
begin
  if not privado.puede_editar_legajo(p_empresa, p_usuario) then
    raise exception 'No tenés permiso para cambiar este legajo.' using errcode = '42501';
  end if;
  if v_nombre = '' then
    raise exception 'Escribí el nombre.' using errcode = '22023';
  end if;
  if v_usuario !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then
    raise exception 'El nombre de usuario lleva de 3 a 30 letras o números, sin espacios.' using errcode = '22023';
  end if;
  if exists (select 1 from public.usuarios u where u.nombre_usuario = v_usuario and u.id <> p_usuario) then
    raise exception 'Ese nombre de usuario ya lo usa otra persona.' using errcode = '22023';
  end if;
  update public.usuarios
     set nombre = left(v_nombre, 80),
         apellido = left(trim(coalesce(p_datos ->> 'apellido', '')), 80),
         telefono = left(t, 30),
         nombre_usuario = v_usuario
   where id = p_usuario;

  select * into v_actual from public.legajos where empresa_id = p_empresa and usuario_id = p_usuario;
  if v_actual.id is null then
    if coalesce(p_version, 0) <> 0 then
      raise exception 'Otra persona modificó este legajo.' using errcode = '40001', hint = 'conflicto_version';
    end if;
    insert into public.legajos (empresa_id, usuario_id) values (p_empresa, p_usuario) returning * into v_actual;
    v_version := v_actual.version;
  else
    v_version := p_version;
  end if;
  update public.legajos set
    sector = nullif(trim(coalesce(p_datos ->> 'sector', '')), ''),
    vehiculo = nullif(trim(coalesce(p_datos ->> 'vehiculo', '')), ''),
    talle_remera = nullif(trim(coalesce(p_datos ->> 'talle_remera', '')), ''),
    talle_pantalon = nullif(trim(coalesce(p_datos ->> 'talle_pantalon', '')), ''),
    talle_calzado = nullif(trim(coalesce(p_datos ->> 'talle_calzado', '')), ''),
    talle_campera = nullif(trim(coalesce(p_datos ->> 'talle_campera', '')), ''),
    version = v_version
  where id = v_actual.id
  returning version into v_version;
  return v_version;
end;
$$;

alter table public.legajos
  drop column dni,
  drop column cuil,
  drop column fecha_nacimiento,
  drop column domicilio,
  drop column contacto_emergencia,
  drop column telefono_emergencia,
  drop column fecha_ingreso,
  drop column registro_vence;
