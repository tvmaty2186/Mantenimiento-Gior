'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla, type TonoEstado } from '@gior/ui';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

export interface FilaHistorial {
  id: string;
  creadoEn: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE';
  quien: string;
  que: string;
  registro: string;
  campos: string;
}

const ACCION: Record<FilaHistorial['accion'], { tono: TonoEstado; texto: string }> = {
  INSERT: { tono: 'exito', texto: textos.estados.accionAlta },
  UPDATE: { tono: 'neutro', texto: textos.estados.accionCambio },
  DELETE: { tono: 'peligro', texto: textos.estados.accionBaja },
};

export function TablaHistorial({
  filas,
  preferencias,
  clavePreferencias,
}: {
  filas: FilaHistorial[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<FilaHistorial>[]>(
    () => [
      {
        id: 'fecha',
        titulo: textos.etiquetas.fecha,
        fija: true,
        tipo: 'fecha',
        valor: (f) => f.creadoEn,
        celda: (f) => (
          <Link href={`/admin/historial/${encodeURIComponent(f.id)}`} className="numeros font-semibold text-marca underline underline-offset-4">
            {fechaHora(f.creadoEn)}
          </Link>
        ),
        anchoContenido: 150,
      },
      { id: 'quien', titulo: textos.etiquetas.quien, valor: (f) => f.quien, anchoMin: 160 },
      {
        id: 'accion',
        titulo: textos.etiquetas.accionCambio,
        tipo: 'estado',
        valor: (f) => ACCION[f.accion].texto,
        celda: (f) => <Insignia tono={ACCION[f.accion].tono}>{ACCION[f.accion].texto}</Insignia>,
        anchoContenido: 120,
      },
      { id: 'que', titulo: textos.etiquetas.queRegistro, valor: (f) => f.que, anchoMin: 160 },
      { id: 'registro', titulo: textos.etiquetas.registroCambio, valor: (f) => f.registro, anchoMin: 200 },
      { id: 'campos', titulo: textos.etiquetas.queCambio, valor: (f) => f.campos, anchoMin: 220 },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.historialCambios}
      columnas={columnas}
      filas={filas}
      idFila={(f) => f.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
