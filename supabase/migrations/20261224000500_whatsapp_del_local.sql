-- =====================================================================================
-- WhatsApp desde el portal del local (ADR 157).
-- · El técnico: solo mientras está en un turno publicado (trabajo o guardia). Fuera de turno, el teléfono no sale de la base.
-- · El Supervisor regional del local: siempre.
-- =====================================================================================

create or replace function privado.en_turno_ahora(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.turnos_publicados t
     where t.empresa_id = p_empresa and t.usuario_id = p_usuario
       and t.tipo in ('trabajo', 'guardia_activa', 'guardia_pasiva')
       and t.inicio <= now() and now() < t.fin);
$$;
revoke all on function privado.en_turno_ahora(uuid, uuid) from public, anon, authenticated;

-- Igual que en 20261219000900, con el teléfono del técnico mientras está en turno.
create or replace function public.tecnicos_del_local(p_local uuid)
returns table (
  usuario_id     uuid,
  nombre         text,
  telefono       text,
  referente      boolean,
  especialidades text[],
  estado         text,
  turno          text,
  horario        text,
  desde          timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  with loc as (
    select l.id, l.empresa_id
      from public.locales l
     where l.id = p_local
       and privado.tiene_permiso('locales.ver', l.empresa_id, l.id)
  ),
  -- Referentes: personal del local con rol Supervisor regional (o un rol copiado de esa plantilla).
  referentes as (
    select distinct m.usuario_id
      from loc
      join public.membresia_locales ml on ml.local_id = loc.id
      join public.membresias m on m.id = ml.membresia_id and m.empresa_id = loc.empresa_id and m.activo
      join public.roles r on r.id = m.rol_id
      left join public.roles p on p.id = r.plantilla_origen_id
     where r.nombre = 'Supervisor regional' or p.nombre = 'Supervisor regional'
  ),
  tecnicos as (
    select distinct tl.usuario_id
      from loc
      join public.tecnico_locales tl on tl.local_id = loc.id and tl.empresa_id = loc.empresa_id
      join public.membresias m on m.usuario_id = tl.usuario_id and m.empresa_id = loc.empresa_id and m.activo
  ),
  personas as (
    select r.usuario_id, true as referente from referentes r
    union all
    select t.usuario_id, false from tecnicos t where t.usuario_id not in (select usuario_id from referentes)
  ),
  hoy as (
    select privado.hoy_ar() as dia,
           (privado.hoy_ar()::timestamp at time zone 'America/Argentina/Buenos_Aires') as inicio
  )
  select u.id,
         trim(u.nombre || ' ' || u.apellido),
         case when pe.referente or privado.en_turno_ahora(loc.empresa_id, u.id) then nullif(btrim(u.telefono), '') end,
         pe.referente,
         coalesce((select array_agg(a.nombre order by a.nombre)
                     from public.tecnico_especialidades te
                     join public.areas_gestion a on a.id = te.area_gestion_id
                    where te.usuario_id = u.id and te.empresa_id = loc.empresa_id), '{}'::text[]),
         case
           when ult.tipo = 'llegada' and ult.local_id = loc.id then 'en_este_local'
           when ult.tipo = 'llegada' then 'en_otro_local'
           when exists (select 1 from public.ordenes_trabajo o
                          join public.ot_tecnicos ot on ot.ot_id = o.id and ot.usuario_id = u.id
                         where o.empresa_id = loc.empresa_id and o.estado = 'en_curso') then 'trabajando'
           when tur.tipo in ('trabajo', 'guardia_activa') then 'de_turno'
           when tur.tipo = 'guardia_pasiva' then 'de_guardia'
           when tur.tipo = 'franco' then 'franco'
           when tur.tipo in ('vacaciones', 'licencia') then 'no_disponible'
           else 'sin_turno'
         end,
         -- Nunca el nombre de una ausencia (Enfermedad, Falta...): eso no es del local.
         case when tur.tipo in ('trabajo', 'guardia_activa', 'guardia_pasiva') then tur.nombre end,
         case when tur.tipo in ('trabajo', 'guardia_activa', 'guardia_pasiva') then tur.horario end,
         case when ult.tipo = 'llegada' then ult.registrada_en end
    from loc
    cross join hoy
    join personas pe on true
    join public.usuarios u on u.id = pe.usuario_id and u.activo
    left join lateral (
      select v.local_id, v.tipo, v.registrada_en
        from public.visitas_local v
       where v.empresa_id = loc.empresa_id and v.usuario_id = u.id and v.registrada_en >= hoy.inicio
       order by v.registrada_en desc
       limit 1
    ) ult on true
    left join lateral (
      select coalesce(f.tipo, t.tipo)::text as tipo,
             coalesce(f.nombre, case coalesce(f.tipo, t.tipo) when 'trabajo' then 'Turno' else 'Guardia' end) as nombre,
             case
               when f.hora_desde is not null and f.hora_hasta is not null
                 then to_char(f.hora_desde, 'HH24:MI') || ' a ' || to_char(f.hora_hasta, 'HH24:MI')
               when f.id is null
                 then to_char(t.inicio at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') || ' a '
                   || to_char(t.fin at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI')
             end as horario
        from public.turnos t
        left join public.fichas_turno f on f.id = t.ficha_id
       where t.empresa_id = loc.empresa_id and t.usuario_id = u.id
         and coalesce(t.fecha, (t.inicio at time zone 'America/Argentina/Buenos_Aires')::date) = hoy.dia
       -- La guardia pasiva puede caer en un franco: manda el otro.
       order by (coalesce(f.tipo, t.tipo) = 'guardia_pasiva'), t.inicio
       limit 1
    ) tur on true
   order by pe.referente desc,
            case when ult.tipo = 'llegada' and ult.local_id = loc.id then 0 else 1 end,
            u.nombre, u.apellido;
$$;

-- A quién puede escribirle el local por un pedido: los técnicos de su orden (sin terminar) que están en turno y el
-- Supervisor regional del local. Solo quien ve el pedido, y solo los que tienen teléfono.
create or replace function public.contactos_del_pedido(p_ticket uuid)
returns table (usuario_id uuid, nombre text, telefono text, referente boolean)
language sql stable security definer
set search_path = ''
as $$
  with ped as (
    select t.empresa_id, t.local_id, t.ot_id
      from public.tickets t
     where t.id = p_ticket
       and privado.tiene_permiso('tickets.ver', t.empresa_id, t.local_id, t.creado_por)
  ),
  referentes as (
    select distinct m.usuario_id
      from ped
      join public.membresia_locales ml on ml.local_id = ped.local_id
      join public.membresias m on m.id = ml.membresia_id and m.empresa_id = ped.empresa_id and m.activo
      join public.roles r on r.id = m.rol_id
      left join public.roles p on p.id = r.plantilla_origen_id
     where r.nombre = 'Supervisor regional' or p.nombre = 'Supervisor regional'
  ),
  personas as (
    select r.usuario_id, true as referente, false as principal from referentes r
    union all
    select ot.usuario_id, false, ot.principal
      from ped
      join public.ordenes_trabajo o on o.id = ped.ot_id and o.estado <> 'cancelada' and o.finalizada_en is null
      join public.ot_tecnicos ot on ot.ot_id = o.id
      join public.membresias m on m.usuario_id = ot.usuario_id and m.empresa_id = ped.empresa_id and m.activo
     where ot.usuario_id not in (select r.usuario_id from referentes r)
       and privado.en_turno_ahora(ped.empresa_id, ot.usuario_id)
  )
  select u.id, trim(u.nombre || ' ' || u.apellido), btrim(u.telefono), pe.referente
    from personas pe
    join public.usuarios u on u.id = pe.usuario_id and u.activo
   where nullif(btrim(u.telefono), '') is not null and u.id is distinct from auth.uid()
   order by pe.referente, pe.principal desc, u.nombre, u.apellido;
$$;
revoke all on function public.contactos_del_pedido(uuid) from public, anon;
grant execute on function public.contactos_del_pedido(uuid) to authenticated;
