-- ADR 085: cada local guarda su marca, localidad y la razón social (con CUIT) que lo explota.
-- La empresa del sistema es el grupo (ej.: Grupo GIOR); cada local puede ser de otra sociedad del grupo.

-- CUIT válido: 11 dígitos y dígito verificador correcto (módulo 11).
create or replace function privado.cuit_valido(p text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select p ~ '^[0-9]{11}$' and (
    with s as (
      select sum(substr(p, i, 1)::int * (array[5, 4, 3, 2, 7, 6, 5, 4, 3, 2])[i]) as t
      from generate_series(1, 10) as i
    )
    select case 11 - (t % 11) when 11 then 0 when 10 then 9 else 11 - (t % 11) end = substr(p, 11, 1)::int from s
  );
$$;

alter table public.locales
  add column marca        text check (marca is null or length(trim(marca)) between 1 and 60),
  add column localidad    text check (localidad is null or length(trim(localidad)) between 1 and 80),
  add column razon_social text check (razon_social is null or length(trim(razon_social)) between 1 and 120),
  add column cuit         text check (cuit is null or privado.cuit_valido(cuit));

create index locales_marca_idx on public.locales (empresa_id, marca);
