-- =====================================================================================
-- Entregado, en camino y falta de cada renglón para la app de técnicos (ADR 129)
-- · public.cantidades_de_solicitudes(p_ids): por renglón, de las solicitudes que la persona puede ver.
--   La app lo usa en Mis pedidos (el técnico no necesita ver las entregas para saber qué le falta).
-- =====================================================================================

create or replace function public.cantidades_de_solicitudes(p_ids uuid[])
returns table (solicitud_id uuid, item_id uuid, entregada numeric, en_camino numeric, falta numeric)
language sql stable security definer
set search_path = ''
as $$
  select s.id, c.item_id, c.entregada, c.en_camino, c.falta
  from public.solicitudes s
  cross join lateral privado.cantidades_solicitud(s.id) c
  where s.id = any (coalesce(p_ids, '{}'::uuid[]))
    and coalesce(array_length(p_ids, 1), 0) <= 200
    and privado.puede_ver_solicitud(s.id);
$$;

revoke all on function public.cantidades_de_solicitudes(uuid[]) from public, anon;
grant execute on function public.cantidades_de_solicitudes(uuid[]) to authenticated;
