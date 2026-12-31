# 06 – Seguridad, roles y permisos

## 1. Principios

1. **Seguridad en la base de datos, no solo en la pantalla.** Ocultar un botón no alcanza: cada consulta a la base
   pasa por reglas RLS que verifican permisos.
2. **Mínimo privilegio.** Cada rol tiene solo lo que necesita; por defecto, nada.
3. **Todo queda registrado.** Cambios de datos, permisos, firmas, ubicaciones y consultas de ubicación.
4. **Nada se borra si tiene valor de evidencia.** Firmas, entregas, sellos de ubicación y auditoría son inmutables.
5. **Configurable sin programar.** Roles y permisos se administran desde el panel.

## 2. Modelo de roles y permisos (RBAC configurable)

### 2.1 Conceptos

- **Permiso:** una acción concreta sobre un módulo, definida en el código (catálogo). Ej.: `ordenes.ver`.
- **Rol:** conjunto de permisos, creado y editado desde el panel por cada empresa.
- **Alcance:** hasta dónde llega un permiso dentro de la empresa:
  - `empresa` – todos los datos de la empresa.
  - `locales_asignados` – solo datos de los locales asignados al usuario.
  - `propio` – solo lo que el usuario creó o tiene asignado (ej. sus OTs, sus solicitudes).
- **Membresía:** une usuario + empresa + rol (+ locales asignados).
- **Superadministrador:** único rol fijo, para el personal de Gior que administra la plataforma.

### 2.2 Catálogo inicial de permisos

Cada módulo nuevo agrega sus permisos al catálogo en `packages/shared/permisos.ts` y una migración lo sincroniza.

| Módulo | Permisos |
|--------|----------|
| Locales | `locales.ver`, `locales.crear`, `locales.editar`, `locales.validar_ubicacion` |
| Equipos | `equipos.ver`, `equipos.crear`, `equipos.editar`, `equipos.trasladar` |
| Usuarios | `usuarios.ver`, `usuarios.invitar`, `usuarios.editar`, `usuarios.desactivar` |
| Roles | `roles.ver`, `roles.administrar` |
| Formularios | `formularios.ver`, `formularios.editar`, `formularios.publicar` |
| Órdenes | `ordenes.ver`, `ordenes.crear`, `ordenes.asignar` (Coordinador regional: en sus locales y solo a sus técnicos a cargo, ADR 165), `ordenes.ejecutar`, `ordenes.validar` |
| Proveedores | `proveedores.administrar` (Gerente y Jefe de área), `proveedores.asignar` (los mismos, empresa; Coordinador regional, en sus locales y solo los habilitados, ADR 164) |
| Preventivo | `planes.ver`, `planes.administrar` |
| Tickets | `tickets.ver`, `tickets.crear`, `tickets.gestionar` (Coordinador regional: en sus locales, igual que `ordenes.crear`, ADR 202), `tickets.firmar_conformidad`. Los tickets técnicos los reporta quien tiene `informe_diario.cargar` y el local solo los mira |
| Agenda | `agenda.ver`, `agenda.editar` |
| Técnicos | `tecnicos.ver`, `tecnicos.administrar`, `tecnicos.consultar_ubicacion`, `visitas.auditar`, `informe_diario.cargar` (propio), `informe_diario.ver` (ADR 144), `cuadrillas.gestionar` (ADR 154: Gerente y Jefe de área, empresa; Coordinador regional, sus técnicos a cargo; Técnico, propio), `cuadrillas.ver_en_vivo` (ADR 155: Gerente y Jefe de área, empresa; Coordinador regional, sus técnicos a cargo), `vehiculos.administrar` (ADR 155: Gerente y Jefe de área) |
| Turnos y guardias | `turnos.ver` (empresa o propio), `turnos.editar` |
| Solicitudes | `solicitudes.ver`, `solicitudes.crear`, `solicitudes.aprobar`, `solicitudes.gestionar_area` |
| Stock | `stock.ver`, `stock.mover`, `stock.ajustar`, `articulos.administrar` |
| Herramientas | `herramientas.ver`, `herramientas.administrar`, `herramientas.auditar` (mandar auditorías, ADR 041) |
| Entregas | `entregas.ver`, `entregas.registrar` |
| Documentos | `documentos.ver`, `documentos.subir`, `documentos.administrar` |
| Reportes | `reportes.ver`, `reportes.exportar` |
| Auditoría | `auditoria.ver` |
| Configuración | `configuracion.administrar` (áreas, tipos de solicitud, reglas de derivación, términos) |

### 2.3 Roles de ejemplo (plantillas editables)

| Rol | Resumen |
|-----|---------|
| Gerente | Todos los permisos, alcance empresa |
| Jefe de área | Locales/equipos (ver), órdenes, agenda, tickets, planes, consultar ubicación, reportes |
| Técnico | Órdenes (ver/ejecutar, propio), solicitudes (crear/ver, propio), documentos de sus equipos, entregas (ver, propio) |
| Encargado de local | Tickets (crear/ver, locales asignados), firmar conformidad, equipos y órdenes (ver, locales asignados; ADR 030) |
| Pañol / Suministro | Solicitudes (gestionar área), stock, herramientas, entregas |
| Compras | Solicitudes (gestionar área, solo las derivadas a Compras) |
| Solo lectura | Permisos `.ver` en alcance empresa |

### 2.4 Cómo se aplica

Función central en PostgreSQL:

```sql
-- Devuelve true si el usuario actual tiene el permiso sobre esa empresa/local/registro
tiene_permiso(p_permiso text, p_empresa uuid, p_local uuid default null, p_propietario uuid default null) returns boolean
```

- Busca la membresía activa del usuario en la empresa, su rol y el alcance del permiso.
- `empresa` → true; `locales_asignados` → true si `p_local` está entre sus locales, o si `p_propietario` es él o uno de sus **técnicos a cargo** (`membresia_tecnicos`, ADR 132; en OT y pedidos solo para ver); `propio` → true si `p_propietario = auth.uid()`.
- Se marca `STABLE` y `SECURITY DEFINER` con `search_path` fijo; los permisos del usuario se cachean por transacción.

Cada tabla tiene políticas RLS que la usan. Ejemplo:

```sql
create policy ot_select on ordenes_trabajo for select using (
  tiene_permiso('ordenes.ver', empresa_id, local_id,
    case when exists (select 1 from ot_tecnicos t
                      where t.ot_id = ordenes_trabajo.id and t.usuario_id = (select auth.uid()))
         then (select auth.uid()) end)
);
```

En las reglas, `auth.uid()` va siempre como `(select auth.uid())`, para que se calcule una vez por consulta y no por
cada fila (ADR 119; una prueba pgTAP lo controla).

Las reglas de **lectura** calculan también el permiso una vez por consulta (ADR 176), con funciones que devuelven conjuntos y dicen lo
mismo que `tiene_permiso`:

```sql
alter policy ordenes_ver on ordenes_trabajo using (
  empresa_id in (select privado.empresas_con('ordenes.ver'))      -- alcance empresa
  or local_id in (select privado.locales_con('ordenes.ver'))      -- sus locales
  or id in (select privado.ots_con('ordenes.ver'))                -- propias y de sus técnicos a cargo
);
```

En la interfaz, el mismo catálogo define qué menús y botones se muestran (cargando los permisos del usuario al iniciar sesión).

### 2.5 Protecciones

- No se puede desactivar, quitar el rol ni quitar `roles.administrar` al último gerente de una empresa (trigger).
- Un usuario no puede darse a sí mismo permisos que no tiene.
- Cambios en roles y permisos quedan en auditoría y se notifican a los gerentes.

## 3. Autenticación

- Supabase Auth con email y contraseña; política de contraseñas fuertes.
- **Sin doble verificación** (decisión de la dueña, ADR 033): email y contraseña.
- Alta solo por invitación con enlace de un solo uso y vencimiento.
- Sesión de la app guardada en almacenamiento seguro del dispositivo (Keychain/Keystore).
- Al desactivar un usuario: se revocan sus sesiones y tokens push.
- Límite de intentos fallidos y bloqueo temporal.

## 4. Archivos

- Buckets privados; ruta `empresa_id/entidad/id/archivo`.
- Políticas de Storage que reutilizan `tiene_permiso`.
- URLs firmadas de corta duración para ver/descargar.
- Validación de tipo real (no solo extensión) y tamaño en servidor.
- Firmas y comprobantes en bucket de solo escritura una vez (sin reemplazo).

## 5. Integridad de evidencias

- Tablas inmutables: `auditoria`, `sellos_ubicacion`, `entregas`, `entrega_items`, `stock_movimientos`,
  `conformidades`, `terminos_aceptaciones`, historiales de estado. RLS sin políticas de UPDATE/DELETE y triggers que lo impiden.
- `hash_contenido` (SHA-256) en entregas: se calcula en el servidor sobre ítems, personas, hora del servidor e imagen de la firma.
- La hora oficial de cada evidencia es la del **servidor**; la del dispositivo se guarda aparte.

## 6. Privacidad y ubicación

- Finalidad declarada en términos y condiciones: control de presencia en locales y seguridad del personal en horario de trabajo.
- Aceptación registrada por versión de términos; si cambian, se pide aceptar de nuevo.
- Sin seguimiento continuo; consultas a demanda solo por roles autorizados, auditadas, y opcionalmente limitadas a horario laboral.
- Retención configurable y eliminación automática de ubicaciones antiguas.
- **Vehículos (ADR 156):** la historia de quién tuvo cada uno, los controles y las multas los ve quien tiene `vehiculos.administrar`.
  El técnico ve el que lleva, lo que le entregan, cómo recibieron el que tenía y sus propias multas, nunca las de otro. Todo se
  escribe por funciones de la base; las tablas no aceptan cambios directos.
- **Celular del técnico (ADR 157):** el encargado del local lo ve solo mientras el técnico está en un turno publicado de
  trabajo o guardia, para escribirle por WhatsApp; lo controla la base (`tecnicos_del_local`, `contactos_del_pedido`). El
  del Coordinador regional del local se ve siempre.
- **Firma de lo recibido (ADR 159):** solo la cuenta del técnico al que se le entregó puede confirmar o rechazar; quien entrega no
  puede firmar por él. Lo controla la base (`confirmar_entrega`, `rechazar_entrega`). Lo mismo con las devoluciones (ADR 160: `firmar_devolucion`, `objetar_devolucion`).

## 7. Seguridad del desarrollo

- Rama `main` protegida: cambios solo por PR con CI aprobado.
- Escaneo de secretos, Dependabot y CodeQL activos.
- Revisión de seguridad (`/security-review`) en cambios sensibles: autenticación, RLS, archivos, firmas.
- Regla en `CLAUDE.md`: **toda tabla nueva lleva RLS y prueba de aislamiento en el mismo PR**.
