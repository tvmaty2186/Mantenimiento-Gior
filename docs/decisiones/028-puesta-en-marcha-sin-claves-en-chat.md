# ADR 028 – Puesta en marcha: migraciones por GitHub Actions y claves solo en los servicios

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
Hay que pasar del modo demo a Supabase y Vercel reales. La persona dueña no usa la terminal y prefiere no darle
llaves de sus cuentas a la sesión de Claude. Son 17+ migraciones (unos 250 KB de SQL): copiarlas a mano al
editor de Supabase no es práctico.

## Decisión
1. Las migraciones se aplican con el flujo manual **"Publicar base de datos"** (`.github/workflows/publicar-base.yml`):
   Supabase CLI `link` + `db push`. Solo aplica las que faltan; nunca edita migraciones publicadas.
2. Las claves viven solo en **secretos de GitHub** (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`,
   `SUPABASE_DB_PASSWORD`) y en las **variables de Vercel** (URL y clave anon). Ninguna pasa por un chat ni por el repositorio.
3. `supabase/config.toml` no se versiona: el flujo lo crea en el momento.
4. Los pasos para la persona están en `docs/12-puesta-en-marcha.md`, cortos y en orden.

## Consecuencias
- Se publica desde `main`: hace falta llevar el trabajo de la rama de desarrollo a `main` (por PR) antes del primer uso.
- El primer superadministrador se marca una vez con SQL; después todo se maneja desde el panel.
- Las migraciones se probaron en PostgreSQL 16 con el entorno mínimo de pruebas; la primera publicación en
  Supabase real puede mostrar diferencias (extensiones, esquemas propios de Supabase) que se corrigen con una migración nueva.
