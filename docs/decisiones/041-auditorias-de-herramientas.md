# ADR 041 – Auditorías de herramientas

**Fecha:** 2026-12-06 · **Estado:** aceptada

## Contexto
El dueño quiere saber qué herramientas tiene cada técnico y en qué estado, sin depender de que el pañol las vea.
Pidió: que las mande quien tenga permiso (a uno, varios o todos los técnicos), un inventario inicial, controles con
foto nueva de cada herramienta, avisar si se perdió o se prestó a otro técnico, controles programados en días al
azar y un plazo de **24 horas como mínimo** ("a veces están trabajando y no pueden parar a sacar una foto").

## Decisión
- **Permiso nuevo** `herramientas.auditar` (mandar auditorías y armar las programadas). Revisar lo hace quien tiene
  `herramientas.administrar` (pañol). Lo tienen las plantillas Administrador y Pañol / Suministro.
- **Tablas** (todas con `empresa_id`, RLS y auditoría):
  - `auditorias_herramienta` (inmutable): tipo `inicial` o `control`, mensaje, origen `manual`/`programada`,
    `vence_en` ≥ creación + 24 h.
  - `auditoria_respuestas`: una por técnico. Estado `pendiente` → `enviada` → `revisada`. Al enviar guarda hora del
    servidor y la ubicación del celular (si la persona la permite).
  - `auditoria_items`: una herramienta por fila: del pañol (`herramienta_id`), declarada antes (`declarada_id`) o
    nueva (`es_nueva`). Foto, estado (`bien`/`danada`/`incompleta`), situación (`la_tengo`/`perdida`/`prestada`),
    a quién se la prestó y si lo confirmó, revisión del pañol (`aceptada`/`observada` + nota).
  - `herramientas_declaradas`: lo que el técnico tiene y no está en el pañol, ya aceptado por el pañol.
  - `auditoria_programas`: nombre, técnicos (vacío = todos), cuántas por mes (1 a 8), horario, plazo (24 a 168 h).
- **Inventario inicial:** la lista arranca vacía y el técnico carga lo que tiene. **Control:** la lista sale de lo que
  el pañol le dio (asignaciones abiertas) + lo declarado y aceptado. Siempre puede sumar "tengo otra".
- **Contra trampas:** la foto es obligatoria (salvo si la perdió), se sube a esa herramienta y se compara con la
  anterior al lado; la hora es la del servidor; se guarda el GPS por herramienta y al enviar. En la web del
  celular la foto se pide con la cámara (`capture`), pero no se puede forzar: en la app (Expo) será solo cámara.
- **Fotos:** van al bucket privado `archivos` (ADR 038) con `entidad = 'auditoria_item'`. Solo sube el técnico de
  la respuesta y mientras está pendiente. El celular la achica (lado mayor 1600 px, JPG) antes de subirla.
- **Préstamos entre técnicos:** el que la recibe ve "Préstamos por confirmar" y contesta "Sí, la tengo" o "No la tengo".
- **Revisión:** el pañol acepta u observa cada herramienta. Aceptar actualiza lo declarado (nueva, perdida o en manos
  de otro técnico si lo confirmó). **Las herramientas del pañol no cambian solas**: si hay una diferencia (dañada,
  perdida), el pañol la registra en la ficha de la herramienta (devolución, estado), como siempre (ADR 036).
- **Programadas:** `privado.disparar_auditorias()` corre cada hora (tarea `gior-auditorias`, minuto 41). La próxima
  fecha es un día al azar (unos 30/cantidad días después) a una hora al azar del horario, hora de Argentina.
  "Todos los técnicos" = quienes tienen `ordenes.ejecutar` con alcance propio. La misma tarea avisa cuando faltan
  menos de 6 horas.
- **Avisos:** me piden una auditoría, está por vencer, otro técnico dice que me prestó algo, revisaron mi auditoría;
  y al pañol: un técnico respondió.

## Consecuencias
- Una auditoría vencida se puede enviar igual (queda marcada "Vencida").
- Si el técnico no permite la ubicación, avisa; tocando de nuevo se envía sin ubicación y el pañol la ve "Sin ubicación".
- Falta: la app de técnicos (foto solo con cámara) y un reporte de diferencias por técnico.
