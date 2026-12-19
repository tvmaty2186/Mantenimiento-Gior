-- =====================================================================================
-- ADR 141 (pedido del dueño, 19/12): en Entregas › Pedidos para entregar se ven también las solicitudes que
-- esperan aprobación ("Nueva"), con todos sus renglones, y si quien mira puede aprobarlas. Antes solo aparecían
-- las aprobadas y el dueño no encontraba sus pedidos al ir a entregar.
-- =====================================================================================
create or replace function public.solicitudes_para_entregar(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'creado_en'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', s.id,
      'numero', s.numero,
      'estado', s.estado,
      'version', s.version,
      'creado_en', s.creado_en,
      'para', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre'),
      'local', l.nombre,
      'puedo_aprobar', s.estado = 'nueva' and public.puedo_aprobar_solicitud(s.id),
      'items', (select jsonb_agg(jsonb_build_object(
                  'id', c.item_id, 'descripcion', c.descripcion, 'unidad', c.unidad, 'talle', c.talle,
                  'cantidad', c.cantidad, 'entregada', c.entregada, 'en_camino', c.en_camino, 'falta', c.falta) order by c.orden)
                from privado.cantidades_solicitud(s.id) c)) as x
    from public.solicitudes s
    left join public.usuarios u on u.id = s.para_usuario_id
    left join public.locales l on l.id = s.local_id
    where s.empresa_id = p_empresa
      and s.estado in ('nueva', 'en_panol', 'para_retirar')
      and s.categoria <> 'herramienta'
      and privado.tiene_permiso('entregas.registrar', p_empresa)
  ) t;
$$;
revoke all on function public.solicitudes_para_entregar(uuid) from public, anon;
grant execute on function public.solicitudes_para_entregar(uuid) to authenticated;
