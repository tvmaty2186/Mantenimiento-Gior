'use client';

import { useCallback, useMemo } from 'react';
import { TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { FilaReporteLocal, FilaReporteTecnico } from '@/lib/reportes';
import { guardarPreferencia } from '../acciones';

const num = (v: number | null) => (v === null ? '—' : v.toLocaleString('es-AR'));
const numero = <F,>(id: string, titulo: string, valor: (f: F) => number | null, sufijo = '', secundaria = false): Columna<F> => ({
  id,
  secundaria,
  titulo,
  tipo: 'numero',
  alinear: 'derecha',
  valor: (f) => valor(f),
  texto: (f) => (valor(f) === null ? '' : `${num(valor(f))}${sufijo}`),
  celda: (f) => <span className="numeros">{valor(f) === null ? '—' : `${num(valor(f))}${sufijo}`}</span>,
});

export function TablaReporteLocales({ filas, preferencias, clave }: { filas: FilaReporteLocal[]; preferencias: PreferenciasTabla | undefined; clave: string }) {
  const columnas = useMemo<Columna<FilaReporteLocal>[]>(
    () => [
      // Que entren a 1440 (ADR 187, auditoría hallazgo 19): el local con "…" y el desglose en "Ver más columnas".
      { id: 'local', titulo: textos.etiquetas.local, fija: true, valor: (f) => f.local, anchoMin: 160, anchoMax: 240 },
      numero('creadas', textos.etiquetas.otsCreadas, (f) => f.creadas),
      numero('correctivas', textos.etiquetas.otsCorrectivas, (f) => f.correctivas, '', true),
      numero('preventivas', textos.etiquetas.otsPreventivas, (f) => f.preventivas, '', true),
      numero('terminadas', textos.etiquetas.otsTerminadas, (f) => f.terminadas),
      numero('abiertas', textos.etiquetas.otsAbiertas, (f) => f.abiertas),
      numero('fuera', textos.etiquetas.otsFueraDePlazo, (f) => f.fueraDePlazo),
      numero('respuesta', textos.etiquetas.respuestaHoras, (f) => f.respuestaHoras),
      numero('solucion', textos.etiquetas.solucionHoras, (f) => f.solucionHoras, '', true),
      numero('alDia', textos.etiquetas.preventivasAlDiaPct, (f) => f.preventivasAlDia, ' %', true),
      numero('tickets', textos.etiquetas.ticketsCreados, (f) => f.tickets, '', true),
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clave, p), [clave]);
  return (
    <TablaDatos etiqueta={textos.titulos.reportePorLocal} columnas={columnas} filas={filas} idFila={(f) => f.id} preferencias={preferencias} alCambiarPreferencias={guardar} />
  );
}

export function TablaReporteTecnicos({ filas, preferencias, clave }: { filas: FilaReporteTecnico[]; preferencias: PreferenciasTabla | undefined; clave: string }) {
  const columnas = useMemo<Columna<FilaReporteTecnico>[]>(
    () => [
      { id: 'tecnico', titulo: textos.etiquetas.tecnico, fija: true, valor: (f) => f.tecnico, anchoMin: 160, anchoMax: 220 },
      numero('asignadas', textos.etiquetas.otsAsignadas, (f) => f.asignadas),
      numero('terminadas', textos.etiquetas.otsTerminadas, (f) => f.terminadas),
      numero('abiertas', textos.etiquetas.otsAbiertas, (f) => f.abiertas),
      numero('fuera', textos.etiquetas.otsFueraDePlazo, (f) => f.fueraDePlazo),
      numero('trabajo', textos.etiquetas.trabajoHoras, (f) => f.trabajoHoras),
      numero('locales', textos.etiquetas.localesAtendidos, (f) => f.locales, '', true),
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clave, p), [clave]);
  return (
    <TablaDatos etiqueta={textos.titulos.reportePorTecnico} columnas={columnas} filas={filas} idFila={(f) => f.id} preferencias={preferencias} alCambiarPreferencias={guardar} />
  );
}
