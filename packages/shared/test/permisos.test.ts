import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALCANCES,
  CODIGOS_PERMISO,
  PERMISOS,
  alcanceCubre,
  crearPermisosEfectivos,
  permisosPorModulo,
  puede,
} from '../src/permisos';
import { generarSqlCatalogo } from '../src/sql-catalogo';

const MIGRACIONES = join(import.meta.dirname, '../../../supabase/migrations');

describe('catálogo de permisos', () => {
  it('tiene códigos con formato modulo.accion', () => {
    for (const codigo of CODIGOS_PERMISO) expect(codigo).toMatch(/^[a-z_]+\.[a-z_]+$/);
  });

  it('cada permiso tiene al menos un alcance válido y sin repetidos', () => {
    for (const codigo of CODIGOS_PERMISO) {
      const { alcances } = PERMISOS[codigo];
      expect(alcances.length).toBeGreaterThan(0);
      expect(new Set(alcances).size).toBe(alcances.length);
      for (const a of alcances) expect(ALCANCES).toContain(a);
    }
  });

  it('las descripciones entran en una línea de la matriz (≤ 40 caracteres)', () => {
    for (const codigo of CODIGOS_PERMISO) expect(PERMISOS[codigo].descripcion.length).toBeLessThanOrEqual(40);
  });

  it('la última migración del catálogo coincide exactamente con permisos.ts', () => {
    const archivos = readdirSync(MIGRACIONES).filter((f) => f.endsWith('_catalogo_permisos.sql')).sort();
    const ultima = archivos.at(-1);
    expect(ultima, 'falta la migración del catálogo').toBeDefined();
    const contenido = readFileSync(join(MIGRACIONES, ultima!), 'utf8');
    expect(
      contenido,
      'El catálogo cambió: generá una migración nueva con `pnpm --filter @gior/shared gen:sql-permisos`',
    ).toBe(generarSqlCatalogo());
  });

  it('agrupa por módulo sin perder permisos', () => {
    const total = [...permisosPorModulo().values()].reduce((n, l) => n + l.length, 0);
    expect(total).toBe(CODIGOS_PERMISO.length);
  });
});

describe('alcances', () => {
  it('empresa cubre a todos; propio solo a propio', () => {
    expect(alcanceCubre('empresa', 'propio')).toBe(true);
    expect(alcanceCubre('empresa', 'locales_asignados')).toBe(true);
    expect(alcanceCubre('locales_asignados', 'empresa')).toBe(false);
    expect(alcanceCubre('propio', 'propio')).toBe(true);
    expect(alcanceCubre('propio', 'locales_asignados')).toBe(false);
  });

  it('puede() usa los permisos efectivos e ignora códigos desconocidos', () => {
    const efectivos = crearPermisosEfectivos([
      { permiso: 'ordenes.ver', alcance: 'propio' },
      { permiso: 'no.existe', alcance: 'empresa' },
    ]);
    expect(efectivos.size).toBe(1);
    expect(puede(efectivos, 'ordenes.ver')).toBe(true);
    expect(puede(efectivos, 'ordenes.ver', 'empresa')).toBe(false);
    expect(puede(efectivos, 'roles.administrar')).toBe(false);
  });
});

import { ETIQUETA_MODULO } from '../src/permisos';

describe('módulos', () => {
  it('todo módulo del catálogo tiene nombre visible', () => {
    for (const c of CODIGOS_PERMISO) expect(ETIQUETA_MODULO[PERMISOS[c].modulo], c).toBeTruthy();
  });
});
