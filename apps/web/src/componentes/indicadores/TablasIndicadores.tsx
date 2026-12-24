'use client';

import { useCallback, useMemo } from 'react';
import { TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { fechaCorta } from '@/componentes/estados';
import type { IndicadoresLocal, IndicadoresTecnico } from '@/lib/indicadores';
import { guardarPreferencia } from '@/app/admin/acciones';

/** Tablas de indicadores por local y por técnico (ADR 117). */

const num = (v: number | null) => (v === null ? '—' : v.toLocaleString('es-AR'));
const numero = <F,>(id: string, titulo: string, valor: (f: F) => number | null, sufijo = ''): Columna<F> => ({
  id,
  titulo,
  tipo: 'numero',
  alinear: 'derecha',
  valor: (f) => valor(f),
  texto: (f) => (valor(f) === null ? '' : `${num(valor(f))}${sufijo}`),
  celda: (f) => <span className="numeros">{valor(f) === null ? '—' : `${num(valor(f))}${sufijo}`}</span>,
});
const fecha = <F,>(id: string, titulo: string, valor: (f: F) => string | null): Columna<F> => ({
  id,
  titulo,
  tipo: 'fecha',
  valor: (f) => valor(f) ?? '',
  texto: (f) => (valor(f) ? fechaCorta(valor(f)) : textos.etiquetas.nunca),
  celda: (f) => <span className="numeros">{valor(f) ? fechaCorta(valor(f)) : textos.etiquetas.nunca}</span>,
});
const enlace = (href: string, texto: string) => (
  <Link href={href} className="font-semibold text-marca underline underline-offset-4">
    {texto}
  </Link>
);

/** Dato de segunda línea: se ve con "Ver más columnas" (ADR 158). */
const masDatos = <F,>(c: Columna<F>): Columna<F> => ({ ...c, secundaria: true });

export function TablaIndicadoresLocales({
  filas,
  preferencias,
  clave,
  consulta,
}: {
  filas: IndicadoresLocal[];
  preferencias: PreferenciasTabla | undefined;
  clave: string;
  /** desde=…&hasta=… para que el tablero del local abra con el mismo período. */
  consulta: string;
}) {
  const columnas = useMemo<Columna<IndicadoresLocal>[]>(
    () => [
      {
        id: 'local',
        titulo: textos.etiquetas.local,
        fija: true,
        anchoMin: 160,
        valor: (f) => f.local,
        celda: (f) => enlace(`/admin/tablero/locales/${f.id}?${consulta}`, f.local),
      },
      numero('abiertas', textos.etiquetas.otAbiertas, (f) => f.ahora.abiertas),
      numero('vencidas', textos.etiquetas.otsVencidas, (f) => f.ahora.vencidas),
      numero('porValidar', textos.etiquetas.porValidar, (f) => f.ahora.porValidar),
      numero('ticketsAbiertos', textos.etiquetas.ticketsAbiertos, (f) => f.ahora.ticketsAbiertos),
      numero('equiposFuera', textos.etiquetas.equiposFueraCorto, (f) => f.ahora.equiposFuera),
      masDatos(numero('equiposConFalla', textos.etiquetas.equiposConFalla, (f) => f.ahora.equiposConFalla)),
      masDatos(fecha('ultimaRecorrida', textos.etiquetas.ultimaRecorrida, (f) => f.ahora.ultimaRecorrida)),
      masDatos(numero('creadas', textos.etiquetas.otsCreadas, (f) => f.periodo.creadas)),
      masDatos(numero('terminadas', textos.etiquetas.otsTerminadas, (f) => f.periodo.terminadas)),
      masDatos(numero('fuera', textos.etiquetas.otsFueraDePlazo, (f) => f.periodo.fueraDePlazo)),
      masDatos(numero('respuesta', textos.etiquetas.respuestaHoras, (f) => f.periodo.respuestaHoras)),
      masDatos(numero('solucion', textos.etiquetas.solucionHoras, (f) => f.periodo.solucionHoras)),
      masDatos(numero('alDia', textos.etiquetas.preventivasAlDiaPct, (f) => f.periodo.preventivasAlDia, ' %')),
      masDatos(numero('tickets', textos.etiquetas.ticketsCreados, (f) => f.periodo.tickets)),
      masDatos(numero('recorridas', textos.etiquetas.recorridas, (f) => f.periodo.recorridas)),
    ],
    [consulta],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clave, p), [clave]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.tableroPorLocal}
      columnas={columnas}
      filas={filas}
      idFila={(f) => f.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}

export function TablaIndicadoresTecnicos({
  filas,
  preferencias,
  clave,
  consulta,
}: {
  filas: IndicadoresTecnico[];
  preferencias: PreferenciasTabla | undefined;
  clave: string;
  consulta: string;
}) {
  const columnas = useMemo<Columna<IndicadoresTecnico>[]>(
    () => [
      {
        id: 'tecnico',
        titulo: textos.etiquetas.tecnico,
        fija: true,
        anchoMin: 160,
        valor: (f) => f.tecnico,
        celda: (f) => enlace(`/admin/tecnicos/${f.id}/indicadores?${consulta}`, f.tecnico),
      },
      numero('abiertas', textos.etiquetas.otAbiertas, (f) => f.ahora.abiertas),
      masDatos(numero('enCurso', textos.etiquetas.otsEnCurso, (f) => f.ahora.enCurso)),
      numero('vencidas', textos.etiquetas.otsVencidas, (f) => f.ahora.vencidas),
      masDatos(numero('porValidar', textos.etiquetas.porValidar, (f) => f.ahora.porValidar)),
      masDatos(numero('asignadas', textos.etiquetas.otsAsignadas, (f) => f.periodo.asignadas)),
      numero('terminadas', textos.etiquetas.otsTerminadas, (f) => f.periodo.terminadas),
      numero('aTiempo', textos.etiquetas.aTiempoPct, (f) => f.periodo.aTiempo, ' %'),
      masDatos(numero('fuera', textos.etiquetas.otsFueraDePlazo, (f) => f.periodo.fueraDePlazo)),
      masDatos(numero('respuesta', textos.etiquetas.respuestaHoras, (f) => f.periodo.respuestaHoras)),
      numero('trabajo', textos.etiquetas.trabajoHoras, (f) => f.periodo.trabajoHoras),
      masDatos(numero('locales', textos.etiquetas.localesAtendidos, (f) => f.periodo.locales)),
      masDatos(fecha('ultimaTerminada', textos.etiquetas.ultimaTerminada, (f) => f.ultimaTerminada)),
    ],
    [consulta],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clave, p), [clave]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.indicadoresTecnicos}
      columnas={columnas}
      filas={filas}
      idFila={(f) => f.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
