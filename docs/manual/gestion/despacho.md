# Despacho de tareas

**Para qué sirve:** elegir si las OT y los tickets los asigna el sistema solo (automático) o una persona (manual).
**Quién la ve:** administración · permiso `configuracion.administrar` · **Cómo se llega:** Configuración › Despacho (`/admin/despacho`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Cómo se asignan | Lista: Manual / Automático | Manual: asigna quien gestiona. Automático: elige el sistema | — |
| Minutos para atender (inmediata) | Número (5 a 480) | Si una inmediata no empieza en ese tiempo, avisa a quien gestiona | — |
| Pasar tickets solos a OT | Casilla | En automático, un ticket con especialidad se convierte solo en OT. En Manual se ve gris y apagada ("Se usa solo en modo Automático.") | — |
| Guardar | Botón | Guarda la configuración | — |

## Acciones
### Pasar a automático
1. En **Cómo se asignan**, elegí **Automático**.
2. Tocá **Guardar**.
**Resultado:** "Guardamos cómo se asignan las tareas." Las OT nuevas se asignan solas; la ficha de la OT dice "La asignó el sistema: …".
**Captura:** `gestion/despacho/automatico`

## Estados y reglas
- El sistema elige por especialidad, locales que cubre el técnico, turno o guardia (inmediatas), carga de trabajo y cercanía.
- Si nadie sirve, avisa "Sin técnico disponible: (qué es el trabajo)" a quien gestiona, con el local y el código abajo.
- En manual, una OT **inmediata** avisa "Urgente para asignar: (qué es el trabajo)"; abajo, el local, "Todavía no tiene técnico." y el código.
- Al técnico le llega el aviso recién cuando queda asignado.

**Minutos para responder** ocupa un campo angosto (ADR 183). Con el modo **Manual**, **Pasar tickets solos a OT** se ve apagado.
