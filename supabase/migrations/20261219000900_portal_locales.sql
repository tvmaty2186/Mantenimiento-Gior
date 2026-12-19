-- =====================================================================================
-- ADR 128: portal de los locales con inicio de botones.
-- Dos funciones de solo lectura para quien ve el local (permiso locales.ver con su alcance):
--   public.tecnicos_del_local(local)       → referente técnico (Supervisor regional del local) y técnicos del
--                                            local, con cómo están hoy (en el local, en otro, de turno, franco...).
--   public.proximas_visitas_local(local)   → las OT del local en curso o programadas para los próximos 31 días.
-- Hacen falta como funciones porque el encargado no ve técnicos, turnos, llegadas ni OT (y no tiene que verlos):
-- ve solo lo justo. Nunca el motivo de una ausencia (vacaciones o licencia → "No disponible") ni el teléfono de
-- los técnicos: el teléfono es solo del referente, que es a quien llama el local.
-- =====================================================================================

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
         case when pe.referente then u.telefono end,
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

create or replace function public.proximas_visitas_local(p_local uuid)
returns table (
  ot_id           uuid,
  ot_numero       bigint,
  titulo          text,
  tipo            public.tipo_ot,
  estado          public.estado_ot,
  programada_para timestamptz,
  iniciada_en     timestamptz,
  tecnicos        text[]
)
language sql stable security definer
set search_path = ''
as $$
  select o.id, o.numero, o.titulo, o.tipo, o.estado, o.programada_para, o.iniciada_en,
         coalesce((
           select array_agg(trim(u.nombre || ' ' || u.apellido) order by ot.principal desc, u.nombre, u.apellido)
             from public.ot_tecnicos ot
             join public.usuarios u on u.id = ot.usuario_id
            where ot.ot_id = o.id), '{}'::text[])
    from public.locales l
    join public.ordenes_trabajo o on o.local_id = l.id and o.empresa_id = l.empresa_id
   where l.id = p_local
     and privado.tiene_permiso('locales.ver', l.empresa_id, l.id)
     and (o.estado = 'en_curso'
          or (o.estado in ('nueva', 'asignada', 'pausada', 'devuelta')
              and o.programada_para >= (privado.hoy_ar()::timestamp at time zone 'America/Argentina/Buenos_Aires')
              and o.programada_para < ((privado.hoy_ar() + 32)::timestamp at time zone 'America/Argentina/Buenos_Aires')))
   order by (o.estado <> 'en_curso'), o.programada_para nulls last, o.numero
   limit 60;
$$;

revoke all on function public.tecnicos_del_local(uuid) from public, anon;
grant execute on function public.tecnicos_del_local(uuid) to authenticated;
revoke all on function public.proximas_visitas_local(uuid) from public, anon;
grant execute on function public.proximas_visitas_local(uuid) to authenticated;
