# ADR 038 – Archivos en Supabase Storage: privados, versionados y con URL firmada corta

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
Los documentos (ADR 022) solo tenían un enlace a otro lugar. La marca, las auditorías de herramientas y las fotos de
OTs y tickets necesitan guardar archivos propios, sin que se puedan ver entre empresas.

## Decisión
- **Bucket privado `archivos`** (límite 4 MB; PDF, JPG, PNG, WEBP, Word .docx y Excel .xlsx).
  Ruta: `{empresa_id}/{entidad}/{entidad_id}/{uuid}.{ext}`.
- **`public.archivos`**: un registro por archivo (nombre, tipo real, tamaño, SHA-256, quién y cuándo). Solo INSERT:
  un archivo nuevo es una **versión nueva**; el más nuevo es el actual y los anteriores quedan como historial.
- **Permisos según la entidad** (`privado.puede_ver_entidad` / `privado.puede_subir_entidad`). Por ahora
  `documento`: ver con `documentos.ver`, subir con `documentos.subir` (en ese local) o `documentos.administrar`.
- **Storage:** subir solo si la ruta corresponde a una entidad donde el usuario puede subir (sin reemplazar ni
  borrar); leer solo si el archivo está registrado y el usuario ve la entidad. El registro exige que el archivo ya
  esté subido por la misma persona.
- **Subida desde el servidor** con la sesión del usuario (nunca la clave de servicio): tamaño ≤ 4 MB y **tipo real
  por los primeros bytes** (`detectarTipoArchivo` en `@gior/shared`), no por la extensión. Vercel acepta hasta
  4,5 MB por pedido; por eso el límite es 4 MB.
- **Abrir:** `/admin/archivos/{id}` redirige a una URL firmada de **60 segundos** (en demo devuelve el contenido).
- Pruebas: `026_archivos.sql` (aislamiento entre empresas, permisos, rutas mal formadas, inmutable) y e2e.

## Consecuencias
- Archivos de más de 4 MB necesitarán subida directa desde el navegador al Storage (pendiente, si hace falta).
- Nuevas entidades (fotos de OT, ticket, auditoría, marca) se suman agregando el caso en las dos funciones
  `privado.puede_*_entidad` y en el `check` de `entidad`.
- El "Permissions-Policy" sigue con `camera=()`: subir una foto desde el celular usa el selector de archivos, que
  ya ofrece la cámara. Se cambia cuando se use la cámara desde la página.
