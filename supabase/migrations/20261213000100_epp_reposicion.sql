-- EPP y ropa por técnico con fecha de reposición (RF-STK-09, ADR 072).
-- Sin tabla nueva: lo entregado ya queda en entrega_recepciones.items (insert-only). Acá se suma cada cuántos días se
-- repone cada artículo y una función que arma, por técnico, la última entrega de cada EPP o prenda y cuándo reponerla.

alter table public.articulos
  add column reposicion_dias integer check (reposicion_dias is null or reposicion_dias between 1 and 3650);

grant insert (reposicion_dias), update (reposicion_dias) on public.articulos to authenticated;

comment on column public.articulos.reposicion_dias is
  'EPP y ropa: cada cuántos días se repone, contando desde la entrega al técnico. Null: no se repone por fecha.';

/*
 * EPP y ropa entregados a cada técnico: la última entrega de cada artículo (o descripción libre) y la fecha de
 * reposición (día de la entrega en Argentina + reposicion_dias del artículo). Mismo criterio de acceso que
 * entrega_recepciones: quien registra entregas ve a todos; con entregas.ver, según su alcance (el técnico, lo suyo).
 */
-- Sin control de permisos: la usan la función pública de abajo y los avisos diarios (ADR 074).
create or replace function privado.epp_vigente(p_empresa uuid, p_tecnico uuid default null)
returns table (
  tecnico_id uuid,
  tecnico_nombre text,
  articulo_id uuid,
  descripcion text,
  categoria text,
  cantidad numeric,
  entregado_en timestamptz,
  reposicion_dias integer,
  reponer_el date
)
language sql stable security definer
set search_path = ''
as $$
  select distinct on (r.tecnico_id, coalesce(i.item ->> 'articulo_id', lower(trim(i.item ->> 'descripcion'))))
    r.tecnico_id,
    trim(concat_ws(' ', u.nombre, u.apellido)) as tecnico_nombre,
    (i.item ->> 'articulo_id')::uuid as articulo_id,
    coalesce(a.nombre, i.item ->> 'descripcion') as descripcion,
    i.item ->> 'categoria' as categoria,
    (i.item ->> 'cantidad')::numeric as cantidad,
    r.hora_servidor as entregado_en,
    a.reposicion_dias,
    case when a.reposicion_dias is null then null
         else (r.hora_servidor at time zone 'America/Argentina/Buenos_Aires')::date + a.reposicion_dias end as reponer_el
  from public.entrega_recepciones r
  cross join lateral jsonb_array_elements(r.items) as i (item)
  join public.usuarios u on u.id = r.tecnico_id
  left join public.articulos a on a.id = (i.item ->> 'articulo_id')::uuid and a.empresa_id = r.empresa_id
  where r.empresa_id = p_empresa
    and (p_tecnico is null or r.tecnico_id = p_tecnico)
    and i.item ->> 'categoria' in ('epp', 'ropa')
  order by r.tecnico_id, coalesce(i.item ->> 'articulo_id', lower(trim(i.item ->> 'descripcion'))), r.hora_servidor desc, r.id;
$$;

create or replace function public.epp_tecnicos(p_empresa uuid, p_tecnico uuid default null)
returns table (
  tecnico_id uuid,
  tecnico_nombre text,
  articulo_id uuid,
  descripcion text,
  categoria text,
  cantidad numeric,
  entregado_en timestamptz,
  reposicion_dias integer,
  reponer_el date
)
language sql stable security definer
set search_path = ''
as $$
  select v.* from privado.epp_vigente(p_empresa, p_tecnico) v
  where privado.tiene_permiso('entregas.registrar', p_empresa)
     or privado.tiene_permiso('entregas.ver', p_empresa, null, v.tecnico_id);
$$;

revoke all on function privado.epp_vigente(uuid, uuid) from public, anon, authenticated;
revoke all on function public.epp_tecnicos(uuid, uuid) from public, anon;
grant execute on function public.epp_tecnicos(uuid, uuid) to authenticated;
