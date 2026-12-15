'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { EntregaResumen } from '@/lib/datos/tipos';
import { codigoEntrega, estadoDeEntrega, fechaCorta } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

export function TablaEntregas({
  filas,
  preferencias,
  clavePreferencias,
}: {
  filas: EntregaResumen[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<EntregaResumen>[]>(
    () => [
      {
        id: 'numero',
        titulo: textos.etiquetas.numero,
        fija: true,
        valor: (x) => codigoEntrega(x.numero),
        celda: (x) => (
          <Link href={`/admin/entregas/${x.id}`} className="numeros font-semibold text-marca underline underline-offset-4">
            {codigoEntrega(x.numero)}
          </Link>
        ),
        anchoContenido: 130,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (x) => estadoDeEntrega(x).texto,
        celda: (x) => <Insignia tono={estadoDeEntrega(x).tono}>{estadoDeEntrega(x).texto}</Insignia>,
        anchoContenido: 120,
      },
      { id: 'tecnico', titulo: textos.etiquetas.tecnico, valor: (x) => x.tecnicoNombre, anchoMin: 160 },
      { id: 'sitio', titulo: textos.etiquetas.retiraEn, valor: (x) => (x.modo === 'en_mano' ? textos.etiquetas.enMano : x.sitioNombre), anchoMin: 160 },
      { id: 'cosas', titulo: textos.etiquetas.cosas, tipo: 'numero', valor: (x) => x.cantidadItems },
      {
        id: 'aviso',
        titulo: textos.etiquetas.avisoLlegada,
        valor: (x) => (x.avisadoCercaEn ? fechaHora(x.avisadoCercaEn) : ''),
      },
      { id: 'creada', titulo: textos.etiquetas.creada, valor: (x) => fechaCorta(x.creadoEn) },
      { id: 'creadaPor', titulo: textos.etiquetas.creadoPor, valor: (x) => x.creadoPorNombre },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.entregas}
      columnas={columnas}
      filas={filas}
      idFila={(x) => x.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
