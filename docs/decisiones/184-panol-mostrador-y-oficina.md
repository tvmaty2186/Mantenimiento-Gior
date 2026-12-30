# ADR 184 – Mostrador del pañol y pantallas de oficina más directas

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
La auditoría de diseño de las pantallas de oficina y configuración (informe "oficina-configuracion") encontró que lo de todos
los días costaba demasiados pasos: el pañol entregaba herramienta por herramienta y solo con firma en la app, la devolución venía con
"Volvió bien" elegido y no se podía corregir, el stock se cargaba de a un artículo sin ver cuánto había, la plantilla del importador
traía filas de ejemplo que fallaban al subirla, el alta de un técnico pedía volver a entrar para cargar especialidades, las fichas de
local y equipo tenían varios "Guardar" y lo importante abajo, y las listas grandes (más de 600 equipos) se dibujaban enteras.

## Decisión
- **Mostrador del pañol** (`/admin/herramientas/entregar`, Materiales › Entregar): técnico, herramientas (código/QR tipeado,
  leído con lector o cámara, o buscador por nombre), cómo se entrega y firma. Todo en `public.entregar_herramientas` (1 a 50,
  una transacción). **Firma en el mostrador** (por defecto) o en la app: la del mostrador la guarda la sesión del pañolero, con el
  nombre del técnico y la nota "Firmó en el mostrador", y la entrega queda Recibida y firmada.
- **Devolución:** nada elegido de entrada; con el técnico presente se puede firmar ahí (`devolver_herramienta_firmada`).
  **Deshacer devolución** (`deshacer_devolucion`): dentro de las 24 h, si no está firmada y no hubo otro movimiento. No borra nada:
  agrega el movimiento `devolucion_anulada` y la herramienta vuelve a quien la tenía. Firmas y movimientos siguen solo INSERT.
- **Stock:** Registrar movimiento con varios renglones (`mover_stock_varios`, todo o nada) y, en cada uno, cuánto hay en el depósito
  y cuánto queda.
- **Importar:** la plantilla trae solo los títulos y una hoja "Cómo completar" (obligatoria, ejemplo, qué se puede poner); la pantalla
  explica las columnas, muestra la revisión, **importa las filas buenas**, saltea las que ya existen y deja bajar las que fallan con
  el problema al lado.
- **Alta de técnico en un paso:** especialidades y locales donde trabaja en la misma invitación; se ve el nombre de usuario; los datos
  secundarios (foto, talles, vehículo) en "Más datos (opcional)". Después: Ver su ficha / Invitar a otra persona.
- **Fichas con pestañas** (`?ver=`): local → Equipos, Datos y ubicación, Personal, Imagen; equipo → historial arriba y Datos,
  Trasladar, Etiqueta QR. Un botón de guardar por parte.
- **Listas grandes:** `TablaDatos` dibuja de a 200 filas (50 en celular) con **Mostrar más** / **Mostrar todas**; la búsqueda mira
  todas. Los códigos se encuentran sin ceros ni guiones (`EQ-0042` = `eq42`). La tarjeta entera abre la ficha.
- Menores: Vehículos pasa a Activos; Locales y Equipos también en Configuración › Lugares y datos; auditoría programada activa de
  entrada y "Aceptar las N bien"; formulario nuevo abre en Preguntas, "Obligatoria" con texto y el porqué de Publicar apagado;
  enlace vencido con salida; sin coordenadas crudas a la vista.

## Consecuencias
- Migración `20261230005001_panol_mostrador.sql` y prueba `107_panol_mostrador.sql`. `entregar_herramienta` queda como envoltorio
  de la misma lógica (la app no cambia). La app muestra `devolucion_anulada` como un movimiento más del historial.
- Hallazgos que no se tomaron: el cero sin barra (la letra Atkinson no trae esa variante), el encabezado (tanda 4) y los colores de
  estado (tanda 3).
