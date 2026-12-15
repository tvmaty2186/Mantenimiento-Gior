import { firmaValida, type Trazos } from '@gior/shared';
import type { DatosRecepcion } from '@/lib/datos';

/** Firma: nombre y trazos, o la casilla "firmo escribiendo mi nombre". */
export function leerFirma(formulario: FormData, errores: Record<string, string>): DatosRecepcion | null {
  const nombre = String(formulario.get('nombre') ?? '').trim();
  const firmaEscrita = formulario.get('firmaEscrita') === 'si';
  if (nombre.length < 2) errores.nombre = 'Escribí el nombre de quien firma.';
  if (nombre.length > 120) errores.nombre = 'Usá hasta 120 caracteres.';
  let trazos: unknown = null;
  if (!firmaEscrita) {
    try {
      const crudo = String(formulario.get('firma') ?? '');
      trazos = crudo ? JSON.parse(crudo) : null;
    } catch {
      trazos = null;
    }
    if (!firmaValida(trazos)) errores.firma = 'Dibujá la firma en el recuadro.';
  }
  return { nombre, firmaEscrita, firma: firmaEscrita ? null : (trazos as Trazos) };
}
