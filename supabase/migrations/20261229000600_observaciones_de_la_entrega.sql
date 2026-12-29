-- =====================================================================================
-- ADR 167 (ampliación) – Observaciones también en cada renglón de una entrega (pedido del dueño, 29/12).
--   · Nueva entrega: p_items suma "observaciones": text|null, con o sin artículo del catálogo.
--   · Lo que aclaró quien pidió pasa a la entrega armada desde la solicitud.
--   · El técnico las ve antes de firmar, y quedan en la constancia (items_entrega).
-- =====================================================================================
alter table public.entregas_programadas_items add column observaciones text
  check (observaciones is null or length(trim(observaciones)) between 1 and 120);

do $cambio$
declare
  c     record;
  v_def text;
begin
  for c in
    select * from (values
      ('public.guardar_entrega_programada(uuid, uuid, uuid, uuid, text, jsonb, integer)', $a$descripcion, categoria, cantidad)$a$, $b$descripcion, categoria, cantidad, observaciones)$b$),
      ('public.guardar_entrega_programada(uuid, uuid, uuid, uuid, text, jsonb, integer)', $a$round((v_item ->> 'cantidad')::numeric, 2))$a$,
        $b$round((v_item ->> 'cantidad')::numeric, 2),
            nullif(trim(left(trim(coalesce(v_item ->> 'observaciones', '')), 120)), ''))$b$),
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)', $a$descripcion, categoria, cantidad)$a$, $b$descripcion, categoria, cantidad, observaciones)$b$),
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)', $a$round((v_item ->> 'cantidad')::numeric, 2))$a$,
        $b$round((v_item ->> 'cantidad')::numeric, 2),
            nullif(trim(left(trim(coalesce(v_item ->> 'observaciones', '')), 120)), ''))$b$),
      ('privado.items_entrega(uuid)', $a$'unidad', coalesce(a.unidad, 'u'))$a$, $b$'unidad', coalesce(a.unidad, 'u'), 'observaciones', i.observaciones)$b$),
      ('public.entregas_para_confirmar(uuid)', $a$'unidad', coalesce(a.unidad, 'u'))$a$, $b$'unidad', coalesce(a.unidad, 'u'), 'observaciones', i.observaciones)$b$),
      ('public.entregar_solicitud(uuid, jsonb, text, uuid, uuid, text, integer)', $a$'item_id', c.item_id, 'articulo_id', c.articulo_id,$a$,
        $b$'item_id', c.item_id, 'articulo_id', c.articulo_id,
           'observaciones', (select i.observaciones from public.solicitud_items i where i.id = c.item_id),$b$),
      ('public.entregar_solicitud(uuid, jsonb, text, uuid, uuid, text, integer)', $a$'descripcion', x ->> 'descripcion',$a$,
        $b$'descripcion', x ->> 'descripcion', 'observaciones', x ->> 'observaciones',$b$)
    ) as x (funcion, antes, ahora)
  loop
    v_def := pg_get_functiondef(c.funcion::regprocedure);
    if length(v_def) - length(replace(v_def, c.antes, '')) <> length(c.antes) then
      raise exception 'La función % no dice lo que se esperaba.', c.funcion;
    end if;
    execute replace(v_def, c.antes, c.ahora);
  end loop;
end;
$cambio$;
