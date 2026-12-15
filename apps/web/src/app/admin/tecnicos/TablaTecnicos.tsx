'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import { guardarPreferencia } from '../acciones';

export interface FilaTecnico {
  id: string;
  nombre: string;
  especialidades: string;
  locales: string;
  turnoHoy: string;
}

export function TablaTecnicos({
  filas,
  preferencias,
  clavePreferencias,
}: {
  filas: FilaTecnico[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const puedeEditar = usePuede('usuarios.desactivar');
  const columnas = useMemo<Columna<FilaTecnico>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (t) => t.nombre,
        celda: (t) => (
          <Link href={`/admin/tecnicos/${t.id}`} className="font-semibold text-marca underline underline-offset-4">
            {t.nombre}
          </Link>
        ),
      },
      { id: 'especialidades', titulo: textos.etiquetas.especialidades, valor: (t) => t.especialidades },
      { id: 'locales', titulo: textos.etiquetas.localesTrabajo, valor: (t) => t.locales },
      { id: 'hoy', titulo: textos.botones.hoy, valor: (t) => t.turnoHoy },
      ...(puedeEditar ? [columnaAcciones<FilaTecnico>('persona', (t) => ({ id: t.id, nombre: t.nombre, editar: `/admin/tecnicos/${t.id}` }))] : []),
    ],
    [puedeEditar],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.tecnicos}
      columnas={columnas}
      filas={filas}
      idFila={(t) => t.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
