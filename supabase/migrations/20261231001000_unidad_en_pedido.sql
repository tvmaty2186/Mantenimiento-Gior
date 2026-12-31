-- =====================================================================================
-- ADR 189 – La unidad de un renglón sin artículo la elige quien pide (pedido del dueño, 31/12).
-- Hasta ahora, un renglón escrito a mano quedaba siempre en "u". Ahora la app manda "unidad" (lista de unidades
-- de @gior/shared). Con artículo del catálogo sigue mandando la unidad del artículo. Sin unidad (app vieja), "u".
-- Cambio puntual sobre la función tal como está (ya tiene otros cambios puntuales, ADR 169).
-- =====================================================================================
do $cambio$
declare
  v_sig   regprocedure := 'public.crear_solicitud_v2(uuid, uuid, uuid, uuid, uuid, boolean, text, jsonb)'::regprocedure;
  v_viejo text := $a$coalesce(a.nombre, left(trim(v_item ->> 'descripcion'), 120)), coalesce(a.unidad, 'u'),$a$;
  v_nuevo text := $b$coalesce(a.nombre, left(trim(v_item ->> 'descripcion'), 120)),
           coalesce(a.unidad, nullif(left(trim(coalesce(v_item ->> 'unidad', '')), 12), ''), 'u'),$b$;
  v_def   text := pg_get_functiondef(v_sig);
begin
  if position(v_viejo in v_def) = 0 then
    raise exception 'crear_solicitud_v2 no tiene el texto esperado para la unidad';
  end if;
  execute replace(v_def, v_viejo, v_nuevo);
end;
$cambio$;
