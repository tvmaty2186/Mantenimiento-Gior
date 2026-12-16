-- ADR 107: Sitios y Depósitos, una sola lista.
-- Todo sitio de tipo Depósito o Pañol tiene su depósito de stock, enlazado por depositos.sitio_id. Si ya hay un
-- depósito suelto con el mismo nombre, se enlaza ese; si no, se crea. Al renombrar el sitio, su depósito se
-- renombra si se llamaba igual. Al darlo de baja, el depósito también queda inactivo.

create or replace function privado.deposito_del_sitio()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_dep uuid;
begin
  if not (new.tipos && array['deposito', 'panol']::public.tipo_sitio[]) then
    return new;
  end if;
  select d.id into v_dep from public.depositos d where d.sitio_id = new.id limit 1;
  if v_dep is null then
    select d.id into v_dep from public.depositos d
     where d.empresa_id = new.empresa_id and d.nombre = new.nombre and d.sitio_id is null and d.tipo <> 'movil_tecnico';
    if v_dep is not null then
      update public.depositos set sitio_id = new.id where id = v_dep;
    elsif not exists (select 1 from public.depositos d where d.empresa_id = new.empresa_id and d.nombre = new.nombre) then
      insert into public.depositos (empresa_id, nombre, tipo, sitio_id, activo)
      values (
        new.empresa_id, new.nombre,
        case when exists (select 1 from public.depositos d where d.empresa_id = new.empresa_id and d.tipo = 'central' and d.activo)
             then 'secundario'::public.tipo_deposito else 'central'::public.tipo_deposito end,
        new.id, new.activo);
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    update public.depositos d
       set nombre = case when d.nombre = old.nombre and new.nombre is distinct from old.nombre
                          and not exists (select 1 from public.depositos o where o.empresa_id = new.empresa_id and o.nombre = new.nombre)
                         then new.nombre else d.nombre end,
           activo = case when new.activo is distinct from old.activo then new.activo else d.activo end
     where d.id = v_dep
       and ((d.nombre = old.nombre and new.nombre is distinct from old.nombre) or new.activo is distinct from old.activo);
  end if;
  return new;
end;
$$;

create trigger deposito_del_sitio
  after insert or update of nombre, tipos, activo on public.sitios
  for each row execute function privado.deposito_del_sitio();

-- Los sitios que ya existen.
update public.sitios set tipos = tipos where tipos && array['deposito', 'panol']::public.tipo_sitio[];
