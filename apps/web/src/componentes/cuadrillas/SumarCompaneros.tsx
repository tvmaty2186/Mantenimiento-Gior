'use client';

import { UserPlus } from 'lucide-react';
import { companerosSinElegir, type CuadrillasDelDia } from '@gior/shared';
import { Boton, textos } from '@gior/ui';

/** Si el técnico elegido hoy anda en cuadrilla, ofrece sumar al compañero a la OT de un toque (ADR 154). */
export function SumarCompaneros({ dia, elegidos, alSumar }: { dia: CuadrillasDelDia | null; elegidos: string[]; alSumar: (id: string) => void }) {
  const faltan = dia ? companerosSinElegir(dia, elegidos) : [];
  if (faltan.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {faltan.map((c) => (
        <li key={c.id} className="flex flex-col items-start gap-2 rounded border-l-4 border-info bg-info-suave p-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="min-w-0 [overflow-wrap:anywhere]">{textos.mensajes.companeroEnCuadrilla.replace('{nombre}', c.nombre).replace('{con}', c.con)}</span>
          <Boton variante="secundario" icono={<UserPlus className="size-5" />} onClick={() => alSumar(c.id)}>
            {textos.botones.sumarALaOt}
          </Boton>
        </li>
      ))}
    </ul>
  );
}
