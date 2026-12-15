'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { AuditoriaResumen } from '@/lib/datos/tipos';
import { TIPO_AUDITORIA } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

const abierta = (a: AuditoriaResumen) => a.enviadas < a.total;

export function TablaAuditorias({
  auditorias,
  ahora,
  preferencias,
  clavePreferencias,
}: {
  auditorias: AuditoriaResumen[];
  ahora: number;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<AuditoriaResumen>[]>(
    () => [
      {
        id: 'creada',
        titulo: textos.etiquetas.fecha,
        fija: true,
        tipo: 'fecha',
        valor: (a) => a.creadoEn,
        celda: (a) => (
          <Link href={`/admin/auditorias/${encodeURIComponent(a.id)}`} className="numeros font-semibold text-marca underline underline-offset-4">
            {fechaHora(a.creadoEn)}
          </Link>
        ),
        anchoContenido: 150,
      },
      { id: 'tipo', titulo: textos.etiquetas.tipoAuditoria, valor: (a) => TIPO_AUDITORIA[a.tipo] },
      { id: 'mensaje', titulo: textos.etiquetas.mensaje, valor: (a) => a.mensaje ?? '', anchoMin: 200 },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (a) =>
          a.revisadas === a.total ? textos.estados.audRevisada : abierta(a) && new Date(a.venceEn).getTime() <= ahora ? textos.estados.audVencida
            : a.enviadas > a.revisadas ? textos.estados.audEnviada : textos.estados.audPendiente,
        celda: (a) =>
          a.revisadas === a.total ? (
            <Insignia tono="exito">{textos.estados.audRevisada}</Insignia>
          ) : abierta(a) && new Date(a.venceEn).getTime() <= ahora ? (
            <Insignia tono="peligro">{textos.estados.audVencida}</Insignia>
          ) : a.enviadas > a.revisadas ? (
            <Insignia tono="alerta">{textos.estados.audEnviada}</Insignia>
          ) : (
            <Insignia tono="info">{textos.estados.audPendiente}</Insignia>
          ),
        anchoContenido: 150,
      },
      {
        id: 'respondidas',
        titulo: textos.etiquetas.respondidas,
        valor: (a) => `${a.enviadas} de ${a.total}`,
        celda: (a) => <span className="numeros">{`${a.enviadas} de ${a.total}`}</span>,
      },
      {
        id: 'revisadas',
        titulo: textos.etiquetas.revisadasAud,
        valor: (a) => `${a.revisadas} de ${a.total}`,
        celda: (a) => <span className="numeros">{`${a.revisadas} de ${a.total}`}</span>,
      },
      {
        id: 'vence',
        titulo: textos.etiquetas.venceEn,
        tipo: 'fecha',
        valor: (a) => a.venceEn,
        celda: (a) => <span className="numeros">{fechaHora(a.venceEn)}</span>,
      },
      { id: 'origen', titulo: textos.etiquetas.origenAuditoria, valor: (a) => (a.origen === 'programada' ? textos.estados.audProgramada : textos.estados.audManual) },
      { id: 'por', titulo: textos.etiquetas.registradoPor, valor: (a) => a.creadoPorNombre ?? '' },
    ],
    [ahora],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.auditorias}
      columnas={columnas}
      filas={auditorias}
      idFila={(a) => a.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
