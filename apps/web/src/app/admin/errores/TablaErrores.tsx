'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { GrupoError } from '@/lib/datos/tipos';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';
import { ESTADO_ERROR, ORIGEN_ERROR, tituloError } from './estados';

export function TablaErrores({
  filas,
  preferencias,
  clavePreferencias,
}: {
  filas: GrupoError[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<GrupoError>[]>(
    () => [
      {
        id: 'mensaje',
        titulo: textos.etiquetas.descripcion,
        fija: true,
        valor: (f) => `${tituloError(f.mensaje)} ${f.mensaje}`,
        celda: (f) => (
          <div className="flex flex-col gap-1">
            <Link href={`/admin/errores/${encodeURIComponent(f.id)}`} className="inline-flex min-h-11 items-center whitespace-normal font-semibold text-marca underline underline-offset-4 [overflow-wrap:anywhere] sm:min-h-0">
              {tituloError(f.mensaje)}
            </Link>
            <span className="line-clamp-2 whitespace-normal text-sm text-texto-2 [overflow-wrap:anywhere]">{f.mensaje}</span>
          </div>
        ),
        anchoMin: 280,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (f) => ESTADO_ERROR[f.estado].texto,
        celda: (f) => <Insignia tono={ESTADO_ERROR[f.estado].tono}>{ESTADO_ERROR[f.estado].texto}</Insignia>,
        anchoContenido: 120,
      },
      { id: 'origen', titulo: textos.etiquetas.origenError, tipo: 'estado', valor: (f) => ORIGEN_ERROR[f.origen], anchoContenido: 100 },
      { id: 'veces', titulo: textos.etiquetas.veces, tipo: 'numero', valor: (f) => f.cantidad, anchoContenido: 80 },
      { id: 'ultima', titulo: textos.etiquetas.ultimaVez, tipo: 'fecha', valor: (f) => f.ultimaVez, celda: (f) => <span className="numeros">{fechaHora(f.ultimaVez)}</span>, anchoContenido: 150 },
      { id: 'version', titulo: textos.etiquetas.versionSistema, valor: (f) => f.ultimaVersion ?? '', anchoContenido: 110 },
      { id: 'issue', titulo: textos.etiquetas.issue, tipo: 'numero', valor: (f) => f.issueNumero ?? '', celda: (f) => (f.issueNumero ? `#${f.issueNumero}` : ''), anchoContenido: 80 },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p, false), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.errores}
      columnas={columnas}
      filas={filas}
      idFila={(f) => f.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
