import 'server-only';
import { tiposDeEmpresa } from './nombres';

/** Como privado.nombre_tipo_equipo(): el nombre de la lista (tipo activo) o null. */
export const nombreTipoEquipo = (empresaId: string, tipo: string) =>
  tiposDeEmpresa(empresaId).find((t) => t.activo && t.nombre.toLowerCase() === tipo.trim().toLowerCase())?.nombre ?? null;

/** Clave del logo de una marca de locales en la demo (ADR 113). */
export function claveMarcaDemo(empresaId: string, marca: string): string {
  return `marca:${empresaId}:${marca.trim().replace(/\s+/g, ' ').toLowerCase()}`;
}
