'use client';

import Link from 'next/link';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { Local } from '@/lib/datos/tipos';
import { ESTADO_UBICACION } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

export function TablaLocales({
  locales,
  preferencias,
  clavePreferencias,
}: {
  locales: Local[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<Local>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (l) => l.nombre,
        celda: (l) => (
          <Link href={`/admin/locales/${l.id}`} className="font-semibold text-marca underline underline-offset-4">
            {l.nombre}
          </Link>
        ),
      },
      { id: 'codigo', titulo: textos.etiquetas.codigo, valor: (l) => l.codigo, anchoMin: 100 },
      { id: 'direccion', titulo: textos.etiquetas.direccion, valor: (l) => l.direccion },
      {
        id: 'ubicacion',
        titulo: textos.etiquetas.ubicacion,
        tipo: 'estado',
        valor: (l) => ESTADO_UBICACION[l.ubicacionEstado].texto,
        celda: (l) => <Insignia tono={ESTADO_UBICACION[l.ubicacionEstado].tono}>{ESTADO_UBICACION[l.ubicacionEstado].texto}</Insignia>,
        anchoContenido: 140,
      },
      { id: 'equipos', titulo: textos.etiquetas.equipos, tipo: 'numero', valor: (l) => l.cantidadEquipos },
      {
        id: 'activo',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (l) => (l.activo ? textos.estados.activo : textos.estados.inactivo),
        celda: (l) => (
          <Insignia tono={l.activo ? 'exito' : 'neutro'}>{l.activo ? textos.estados.activo : textos.estados.inactivo}</Insignia>
        ),
        anchoContenido: 110,
      },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.locales}
      columnas={columnas}
      filas={locales}
      idFila={(l) => l.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
