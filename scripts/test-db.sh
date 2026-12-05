#!/usr/bin/env bash
# Prueba la base de datos desde cero: aplica todas las migraciones sobre una base vacía
# y corre las pruebas pgTAP (supabase/tests/database).
#
# Variables: PGHOST, PGPORT, PGUSER, PGPASSWORD (por defecto localhost:5432 postgres/postgres)
set -euo pipefail

export PGHOST="${PGHOST:-localhost}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}" PGPASSWORD="${PGPASSWORD:-postgres}"
DB="${TEST_DB:-gior_test}"
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -d "$DB")

echo "▶ Creando base vacía $DB"
psql -X -q -d postgres -c "drop database if exists $DB with (force);" -c "create database $DB;"

echo "▶ Entorno mínimo de Supabase (solo pruebas)"
"${PSQL[@]}" -f "$RAIZ/supabase/tests/stub/supabase_local.sql"

echo "▶ Migraciones"
for archivo in "$RAIZ"/supabase/migrations/*.sql; do
  echo "   · $(basename "$archivo")"
  "${PSQL[@]}" -f "$archivo"
done

echo "▶ Pruebas pgTAP"
"${PSQL[@]}" -c "create extension if not exists pgtap;"
cd "$RAIZ/supabase/tests/database"
pg_prove -d "$DB" ./*.sql
