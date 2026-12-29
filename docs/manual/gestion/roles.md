# Roles y permisos

**Para qué sirve:** decidir qué puede hacer cada rol (Técnico, Jefe de área, Encargado de local…).
**Quién la ve:** permiso `roles.ver` (cambiar: `roles.administrar`) · **Cómo se llega:** Configuración › Roles y permisos (`/admin/roles`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Lista de roles: nombre y "N permisos" | Enlaces | Ayuda: "Tocá un rol para ver y cambiar sus permisos, agrupados por módulo." Abre la ficha del rol | — |
| "Todos los roles en una tabla" | Tabla | La matriz de siempre: un rol por columna, un permiso por fila | — |

## Ficha del rol (`/admin/roles/<rol>`)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Un bloque por módulo (Órdenes, Tickets, Stock…) con "N de M" | Grupo | Agrupa los permisos de ese módulo | — |
| Casilla por permiso (ej.: "Enviar auditorías de herramientas") | Casilla | Marcada: el rol puede hacerlo. Al marcarla toma el alcance más amplio | Sin `roles.administrar`: "Podés ver estos datos, pero no modificarlos." |
| "Alcance: …" | Lista | Empresa, Sus locales o Lo suyo, cuando el permiso tiene varios | Solo si el permiso tiene más de un alcance |
| Descartar · Guardar cambios | Botones (barra fija abajo) | "Tenés cambios sin guardar. (n)"; al guardar: "Los cambios se guardaron." | Sin cambios |

## Reglas
- Nadie puede dar permisos que no tiene.
- Si otra persona cambió el rol mientras tanto, la base no deja pisar sus cambios: recargá y volvé a marcar.
