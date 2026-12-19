-- =====================================================================================
-- ADR 140 (pedido del dueño, 19/12): el administrador aprueba sus propias solicitudes cuando no hay otro
-- administrador. Antes (ADR 103) la tenía que aprobar "otra persona" con permiso de aprobar, y en la empresa eso
-- eran los coordinadores, que están por debajo: el administrador no encontraba el botón Aprobar.
-- Regla: quien pide no se aprueba si hay otra persona de su mismo nivel (o más) que pueda aprobarla.
--   · Coordinador (u otro rol que aprueba sin administrar roles): lo aprueba otro que apruebe, como antes.
--   · Administrador (roles.administrar): solo lo aprueba otro administrador; si no hay, lo aprueba él.
-- Lo usan public.puedo_aprobar_solicitud y public.cambiar_estado_solicitud (sin cambios).
-- =====================================================================================
create or replace function privado.otro_aprueba_solicitud(p_solicitud uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.solicitudes s
    cross join lateral privado.usuarios_con_permiso('solicitudes.aprobar', s.empresa_id, s.local_id) as u(id)
    where s.id = p_solicitud and u.id <> s.solicitante_id
      and (
        not exists (select 1 from privado.usuarios_con_permiso('roles.administrar', s.empresa_id, null) as a(id)
                    where a.id = s.solicitante_id)
        or exists (select 1 from privado.usuarios_con_permiso('roles.administrar', s.empresa_id, null) as a(id)
                   where a.id = u.id)
      )
  );
$$;
revoke all on function privado.otro_aprueba_solicitud(uuid) from public, anon, authenticated;
