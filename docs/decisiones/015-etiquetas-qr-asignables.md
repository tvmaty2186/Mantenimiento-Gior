# ADR 015 – Etiquetas QR asignables (rollos ya impresos)

**Estado:** Aceptada · **Fecha:** 2026-12-05 · Amplía el [ADR 012](012-ubicacion-locales-y-qr-equipos.md)

## Contexto
El ADR 012 dejó el QR de cada equipo como un código al azar de 32 caracteres que solo genera la base.
En la práctica conviene comprar rollos de etiquetas QR ya impresas (por ejemplo 1000 etiquetas con numeración
o un código alfanumérico) y pegarlas sin imprimir nada. Hace falta poder **asignar** a un equipo el código de
una etiqueta cualquiera, escaneándola.

## Decisión
- El equipo sigue naciendo con un QR al azar. Además se puede:
  - **asignar una etiqueta ya impresa**: se escanea (cámara o lector) o se escribe el código;
  - **generar una etiqueta nueva** al azar (para imprimir).
- Formato aceptado: 3 a 64 letras, números, punto, guion o guion bajo. Si la etiqueta trae una dirección
  con `/e/<código>` se toma solo el código. La regla vive en `packages/shared/src/etiquetas.ts`
  y su copia en `privado.normalizar_codigo_qr` (deben coincidir).
- `codigo_qr` sigue sin poder cambiarse con un UPDATE común: solo con `public.asignar_qr_equipo`
  (security definer, exige `equipos.editar` y la versión del equipo). Un código en uso en cualquier equipo
  se rechaza (`qr_en_uso`).
- Cada cambio queda en `equipo_etiquetas` (código anterior y nuevo, quién y cuándo), inmutable, y emite el
  evento `equipo.etiqueta_asignada`.
- Al crear un equipo en el panel se puede cargar la etiqueta del rollo en el mismo formulario.
- La ruta `/e/<código>` funciona igual para los dos tipos de etiqueta.

## Consecuencias
- Un código de rollo (ej. `000123`) se puede adivinar. No es un problema de seguridad: abrir `/e/<código>`
  exige iniciar sesión y tener permiso para ver el equipo; el QR solo es un atajo, no una llave.
- La unicidad es global (todas las empresas), para que un mismo rollo no termine en dos clientes.
- El escaneo por cámara usa `BarcodeDetector` del navegador; si no existe, se usa un lector o se escribe el código.
