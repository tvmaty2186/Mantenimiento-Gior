'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { SolicitudResumen } from '@/lib/datos/tipos';
import { CATEGORIA_SOLICITUD, ESTADO_SOLICITUD, codigoSolicitud } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

export function TablaSolicitudes({
  solicitudes,
  preferencias,
  clavePreferencias,
}: {
  solicitudes: SolicitudResumen[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<SolicitudResumen>[]>(
    () => [
      {
        id: 'numero',
        titulo: textos.etiquetas.numero,
        fija: true,
        valor: (s) => codigoSolicitud(s.numero),
        celda: (s) => (
          <Link href={`/admin/solicitudes/${encodeURIComponent(s.id)}`} className="numeros font-semibold text-marca underline underline-offset-4">
            {codigoSolicitud(s.numero)}
          </Link>
        ),
        anchoContenido: 130,
      },
      { id: 'categoria', titulo: textos.etiquetas.tipo, tipo: 'estado', valor: (s) => s.tipoNombre ?? CATEGORIA_SOLICITUD[s.categoria] },
      { id: 'area', secundaria: true, titulo: textos.etiquetas.area, tipo: 'estado', valor: (s) => s.areaNombre ?? '' },
      { id: 'resumen', titulo: textos.etiquetas.queSePide, valor: (s) => s.resumen, anchoMin: 200, anchoMax: 260 },
      { id: 'para', titulo: textos.etiquetas.paraQuien, valor: (s) => s.paraNombre },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (s) => ESTADO_SOLICITUD[s.estado].texto,
        celda: (s) => <Insignia tono={ESTADO_SOLICITUD[s.estado].tono}>{ESTADO_SOLICITUD[s.estado].texto}</Insignia>,
        anchoContenido: 150,
      },
      {
        id: 'urgente',
        titulo: textos.estados.urgente,
        tipo: 'estado',
        valor: (s) => (s.urgente ? textos.estados.urgente : ''),
        celda: (s) => (s.urgente ? <Insignia tono="peligro">{textos.estados.urgente}</Insignia> : null),
        anchoContenido: 110,
      },
      { id: 'local', secundaria: true, titulo: textos.etiquetas.local, valor: (s) => s.localNombre ?? '' },
      {
        id: 'fecha',
        titulo: textos.etiquetas.fecha,
        tipo: 'fecha',
        valor: (s) => s.creadoEn,
        celda: (s) => <span className="numeros">{fechaHora(s.creadoEn)}</span>,
      },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.solicitudes}
      columnas={columnas}
      filas={solicitudes}
      idFila={(s) => s.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
