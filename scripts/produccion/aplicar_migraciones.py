"""Aplica en PRODUCCIÓN las migraciones de supabase/migrations que todavía no están (ver docs/BITACORA.md §7).

Cada una va en una transacción y queda anotada en supabase_migrations.schema_migrations (lo mismo que usa la
Supabase CLI). Se corta en el primer error. Correr desde la raíz del repo, con las pruebas de la base en verde:
    python3 scripts/produccion/aplicar_migraciones.py
"""
import glob
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from consulta import q  # noqa: E402

ok, res = q("""create extension if not exists pg_cron;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
select version from supabase_migrations.schema_migrations""")
if not ok:
    sys.exit(f'No se pudo leer la lista de migraciones: {res}')
hechas = {r['version'] for r in res}
for f in sorted(glob.glob('supabase/migrations/*.sql')):
    base = os.path.basename(f)[:-4]
    version, nombre = base.split('_', 1)
    if version in hechas:
        print('ya', base)
        continue
    sql = open(f, encoding='utf-8').read()
    literal = '$gior_mig$' + sql + '$gior_mig$'
    ok, res = q(
        f"begin;\n{sql}\n;\ninsert into supabase_migrations.schema_migrations(version, name, statements) "
        f"values ('{version}', '{nombre}', array[{literal}]);\ncommit;"
    )
    print('OK' if ok else 'ERROR', base, '' if ok else res[:1500])
    if not ok:
        sys.exit(1)

# La API (PostgREST) guarda el esquema en memoria: sin esto, por unos minutos no ve las relaciones nuevas o
# recreadas y las pantallas fallan con PGRST200 (issues #2 y #3 del 14/12/2026).
ok, res = q("notify pgrst, 'reload schema';")
print('Esquema de la API recargado' if ok else f'No se pudo recargar el esquema de la API: {res}')
