"""Consulta SQL a la base de PRODUCCIÓN por la API de gestión de Supabase (ver docs/BITACORA.md §7).

La clave NO está acá: se toma de SUPABASE_ACCESS_TOKEN o, en las sesiones de Claude Code en la nube, la pone sola
la red del entorno (credencial guardada para api.supabase.com). Ojo: entra como dueño y saltea RLS.
Uso:  echo "select count(*) from public.empresas;" | python3 scripts/produccion/consulta.py
"""
import json
import os
import sys
import urllib.request

PROYECTO = 'mzzpqkwwnkpaykokwikq'


def q(sql):
    token = os.environ.get('SUPABASE_ACCESS_TOKEN', 'proxy-injected')
    req = urllib.request.Request(
        f'https://api.supabase.com/v1/projects/{PROYECTO}/database/query',
        data=json.dumps({'query': sql}).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'},
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return True, json.loads(r.read() or b'null')
    except urllib.error.HTTPError as e:
        return False, e.read().decode()


if __name__ == '__main__':
    ok, res = q(sys.stdin.read())
    print('OK' if ok else 'ERROR', json.dumps(res, ensure_ascii=False)[:3000] if ok else res[:3000])
