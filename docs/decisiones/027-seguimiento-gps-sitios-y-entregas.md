# ADR 027 – Seguimiento GPS en horario laboral, sitios de la gestión y entregas con aviso de llegada

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Quien usa el sistema pidió:
- ver en tiempo real dónde están los técnicos;
- cargar herramientas, insumos o EPP para entregarle a un técnico, avisarle por la app, y volver a avisar
  (al técnico y a quien lo cargó) cuando el técnico llega al pañol o al taller;
- tener en cuenta que la gestión de mantenimiento puede estar repartida en varios lugares (oficinas, talleres,
  depósitos, pañoles), o tener varios en el mismo lugar.

Antes el plan (doc 07, ADR de geolocalización) solo tomaba la ubicación en acciones y en consultas a pedido.

## Decisión
1. **Sitios** (`sitios`): cada lugar de la gestión con ubicación y radio. Un sitio tiene **uno o más tipos**
   (oficina, taller, depósito, pañol, otro): si el pañol y el taller comparten lugar, es un solo sitio con dos tipos.
   Un depósito de stock puede estar en un sitio (`depositos.sitio_id`). Los administra `configuracion.administrar`.
2. **Seguimiento solo en horario laboral** (`config_seguimiento`, por empresa): apagado por defecto; días, hora desde/hasta
   (hora de Argentina, puede cruzar la medianoche), cada cuántos segundos y metros manda el celular (por defecto 120 s o 100 m).
   Fuera de ese horario **la base no guarda** posiciones de seguimiento aunque el celular las mande.
   Las posiciones de acciones (empezar una OT, firmar) y de consultas a pedido se guardan siempre.
3. **Posiciones** (`ubicaciones_tecnico`): evidencia inmutable; solo con `public.registrar_ubicacion()`, que valida que la
   persona sea de la empresa, descarta posiciones de seguimiento a menos de 20 s de la anterior y marca las que llegan tarde
   (sin conexión). Las ve quien tiene `tecnicos.consultar_ubicacion` y cada técnico las suyas.
4. **Entregas programadas** (`entregas_programadas` + ítems): qué retirar (artículo del stock o descripción libre, con
   categoría), para qué técnico y en qué sitio. Se crean con `public.guardar_entrega_programada()` (`entregas.registrar`)
   y avisan al técnico. Al recibir, el técnico firma (o escribe su nombre) y queda una **constancia inmutable**
   (`entrega_recepciones`) con los ítems, la hora del servidor y la huella SHA-256.
5. **Aviso de llegada**: dentro de `registrar_ubicacion()`, si la posición es buena (no simulada, precisión ≤ 100 m, reciente)
   y cae dentro del radio de un sitio donde el técnico tiene entregas pendientes, se avisa al técnico
   ("Estás en … retirá tu entrega") y a quien la cargó ("… está en …"). Como mucho un aviso cada 4 horas por entrega.
6. **Notificaciones** (`notificaciones`): bandeja personal (campanita en el panel, `/admin/avisos`). Cada aviso emite un
   evento `notificacion.creada` en la bandeja de salida: el envío push a la app lo hará un proceso aparte cuando exista la app.
   Es la única tabla cuya política no usa `tiene_permiso`: cada persona ve solo lo suyo (`usuario_id = auth.uid()`).
7. **Mapa**: Leaflet con mapas de OpenStreetMap (gratis). La dirección de los mapas se cambia con `NEXT_PUBLIC_MAPA_TESELAS`
   (para usar un proveedor pago si crece el uso). Controles propios de 44 px y atribución como texto; todo lo del mapa
   también está en una lista o tabla.
8. **Puntos de interés en el mapa**: locales, oficinas, talleres, depósitos, pañoles y otros sitios, cada tipo con
   color **y letra** (L, O, T, D, P, S); un sitio con varios tipos muestra todas sus letras (ej. "TP"). Debajo del mapa,
   la leyenda "Mostrar en el mapa" prende y apaga cada tipo y los nombres; al cambiarla se conserva la vista.
9. **Buscar técnico cerca**: al asignar una OT (y al gestionar un ticket abierto) el botón muestra la lista de técnicos
   ordenada por: 1) especialidad que coincide con el área de la tarea, 2) distancia al local según su última posición
   de las últimas 12 horas, 3) si ya trabaja en ese local, 4) nombre. Sin ubicación del local o sin permiso
   `tecnicos.consultar_ubicacion` se ordena solo por especialidad y se avisa. Desde la lista se elige al técnico.
10. En el modo demo hay un botón **Simular llegada** para probar los avisos sin celular.

## Consecuencias
- La app del técnico (Fase 3) solo tiene que leer `config_seguimiento`, mandar posiciones con `registrar_ubicacion()`
  y mostrar las notificaciones. iPhone limita el envío en segundo plano: allí el seguimiento puede tener huecos.
- Privacidad (Ley 25.326): el técnico acepta los términos en la app; no hay seguimiento fuera del horario configurado.
- Si el volumen de posiciones crece mucho, se particiona `ubicaciones_tecnico` por mes y se depuran las viejas.
- Pendiente: ~~consulta de ubicación a pedido (push silencioso)~~ (hecho, ADR 095), descontar del stock al entregar, devoluciones de herramientas,
  comprobante PDF.
