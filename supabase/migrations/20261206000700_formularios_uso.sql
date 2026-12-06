-- ADR 051: para qué se usa cada formulario, para sugerirlo al armar una OT o un plan.
-- uso: 'general' (cualquier tarea o rutina), 'equipo' (tipos de equipo: freidora, aire...), 'local' (el local entero).
alter table public.formularios
  add column uso text not null default 'general' check (uso in ('general', 'equipo', 'local')),
  add column tipos_equipo text[] not null default '{}'
    check (
      cardinality(tipos_equipo) <= 30
      and (uso = 'equipo' or cardinality(tipos_equipo) = 0)
      and length(array_to_string(tipos_equipo, '|')) <= 2000
    );

comment on column public.formularios.uso is 'Para qué se usa: general, equipo o local (ADR 051).';
comment on column public.formularios.tipos_equipo is 'Tipos de equipo (como en equipos.tipo) para los que se sugiere (ADR 051).';

grant insert (uso, tipos_equipo) on public.formularios to authenticated;
grant update (uso, tipos_equipo) on public.formularios to authenticated;
