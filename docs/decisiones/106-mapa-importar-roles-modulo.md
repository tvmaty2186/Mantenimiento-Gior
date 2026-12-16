# ADR 106 – Marcar en el mapa, importar herramientas y personal, y permisos por módulo

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "Repara todo lo del informe"; sigue al ADR 105).

## Contexto
El informe de prueba del 15/12 pedía: poner la ubicación de locales y sitios tocando un mapa (no escribiendo
números); importar herramientas y personal desde planilla como ya se hacía con artículos y locales; y una pantalla
de roles más clara que la matriz grande.

## Decisión
- **Marcar en el mapa** (`componentes/ElegirEnMapa.tsx`, Leaflet): en el local y en el sitio, tocar el mapa o
  arrastrar la marca llena Latitud y Longitud (6 decimales). Los campos siguen y se sincronizan en los dos sentidos.
- **Importar herramientas** (`analizarHerramientas` en `@gior/shared`): Código y Nombre obligatorios, el código no
  se repite, "Dónde se guarda" busca el depósito por nombre. Permiso `herramientas.administrar`.
- **Importar personal** (`analizarPersonal`): mail o teléfono obligatorio, el rol se busca por nombre, los locales
  por nombre o código. Crea **invitaciones sin mandar** (canal WhatsApp: solo genera el enlace), así no se dispara
  ningún mail ni mensaje a gente real al importar. Permiso `usuarios.invitar`.
- **Permisos por módulo**: `/admin/roles` lista los roles; cada uno abre `/admin/roles/<id>` con casillas agrupadas
  por módulo y una lista de alcance cuando hay más de uno. Guarda con `guardarPermisosRol` (mismo control de
  versión que la matriz). La matriz queda abajo para quien la prefiera.

## Consecuencias
- Sin migraciones: todo usa funciones y tablas que ya existían.
- La app de técnicos recibe los textos nuevos por EAS Update.
