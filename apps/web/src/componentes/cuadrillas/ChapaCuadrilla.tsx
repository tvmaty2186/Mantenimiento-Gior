import { colorCuadrilla, companerosDe, nombresJuntos, type Cuadrilla } from '@gior/shared';
import { textos } from '@gior/ui';

export const nombreCuadrilla = (numero: number) => textos.etiquetas.cuadrillaN.replace('{n}', String(numero));

/** "Cuadrilla 2" con el color del día: el mismo en la tabla de Técnicos, en Cuadrillas y en la app (ADR 154). */
export function ChapaCuadrilla({ numero }: { numero: number }) {
  return (
    <span
      className="numeros inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-sm font-semibold text-white"
      style={{ backgroundColor: colorCuadrilla(numero) }}
    >
      {nombreCuadrilla(numero)}
    </span>
  );
}

/** "Cuadrilla 2, con Pedro y Juan" (sin el propio técnico). */
export function textoCuadrilla(c: Cuadrilla, usuarioId: string): string {
  const con = nombresJuntos(companerosDe(c, usuarioId));
  return con ? `${nombreCuadrilla(c.numero)}, con ${con}` : nombreCuadrilla(c.numero);
}
