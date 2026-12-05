import { CODIGOS_PERMISO, PERMISOS } from './permisos';

const literal = (texto: string) => `'${texto.replaceAll("'", "''")}'`;

/**
 * SQL que sincroniza la tabla `permisos` con el catálogo de `permisos.ts`.
 * Cada cambio del catálogo se publica como una migración nueva con este contenido:
 *   pnpm --filter @gior/shared gen:sql-permisos > supabase/migrations/<fecha>_catalogo_permisos.sql
 */
export function generarSqlCatalogo(): string {
  const filas = CODIGOS_PERMISO.map((codigo) => {
    const p = PERMISOS[codigo];
    const alcances = p.alcances.map(literal).join(', ');
    return `  (${literal(codigo)}, ${literal(p.modulo)}, ${literal(p.descripcion)}, array[${alcances}]::public.alcance_permiso[])`;
  });
  const codigos = CODIGOS_PERMISO.map(literal).join(', ');
  return [
    '-- Generado desde packages/shared/src/permisos.ts — no editar a mano.',
    '-- Comando: pnpm --filter @gior/shared gen:sql-permisos',
    '',
    'insert into public.permisos (codigo, modulo, descripcion, alcances) values',
    filas.join(',\n'),
    'on conflict (codigo) do update',
    '  set modulo = excluded.modulo, descripcion = excluded.descripcion, alcances = excluded.alcances;',
    '',
    '-- Permisos que ya no existen en el catálogo.',
    `delete from public.rol_permisos where permiso_codigo not in (${codigos});`,
    `delete from public.permisos where codigo not in (${codigos});`,
    '',
    '-- Alcances asignados que dejaron de estar permitidos.',
    'delete from public.rol_permisos rp using public.permisos p',
    '  where p.codigo = rp.permiso_codigo and not (rp.alcance = any (p.alcances));',
    '',
  ].join('\n');
}
