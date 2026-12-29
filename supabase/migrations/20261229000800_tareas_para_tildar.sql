-- ADR 170 – Tipo de pregunta "Tareas para tildar": tareas numeradas que se tildan al hacerlas.
-- La base solo suma el tipo a los conocidos; las reglas están en packages/shared/src/formularios.ts.
create or replace function privado.definicion_formulario_valida(p jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object'
     and jsonb_typeof(p -> 'secciones') = 'array'
     and jsonb_array_length(p -> 'secciones') between 1 and 50
     and pg_column_size(p) <= 524288
     and not exists (
       select 1 from jsonb_array_elements(p -> 'secciones') s
       where jsonb_typeof(s) <> 'object'
          or jsonb_typeof(s -> 'id') <> 'string'
          or jsonb_typeof(s -> 'titulo') <> 'string'
          or jsonb_typeof(s -> 'campos') <> 'array'
          or exists (
            select 1 from jsonb_array_elements(s -> 'campos') c
            where jsonb_typeof(c) <> 'object'
               or jsonb_typeof(c -> 'id') <> 'string'
               or jsonb_typeof(c -> 'etiqueta') <> 'string'
               or jsonb_typeof(c -> 'config') <> 'object'
               or (c ->> 'tipo') not in (
                 'texto_corto', 'texto_largo', 'numero', 'fecha', 'hora', 'fecha_hora', 'lista', 'opcion_unica',
                 'opcion_multiple', 'si_no', 'checklist', 'tareas_hechas', 'escala', 'medicion', 'archivo', 'imagen', 'firma',
                 'ubicacion', 'qr_equipo', 'tareas', 'equipos_local')));
$$;
