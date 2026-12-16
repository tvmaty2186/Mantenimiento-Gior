'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { Equipo } from '@/lib/datos/tipos';
import { ESTADO_EQUIPO } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

export function TablaEquipos({
  equipos,
  preferencias,
  clavePreferencias,
  mostrarLocal = true,
}: {
  equipos: Equipo[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
  mostrarLocal?: boolean;
}) {
  const puedeEditar = usePuede('equipos.editar');
  const columnas = useMemo<Columna<Equipo>[]>(() => {
    const lista: Array<Columna<Equipo> | false> = [
      {
        id: 'codigo',
        titulo: textos.etiquetas.codigo,
        fija: true,
        valor: (e) => e.codigo,
        celda: (e) => (
          <Link href={`/admin/equipos/${e.id}`} className="font-semibold text-marca underline underline-offset-4">
            {e.codigo}
          </Link>
        ),
        anchoMin: 120,
      },
      { id: 'nombre', titulo: textos.etiquetas.nombre, valor: (e) => e.nombre },
      mostrarLocal && { id: 'local', titulo: textos.etiquetas.local, valor: (e) => e.localNombre },
      { id: 'area', titulo: textos.etiquetas.area, valor: (e) => e.areaNombre },
      { id: 'tipo', titulo: textos.etiquetas.tipo, valor: (e) => e.tipo },
      { id: 'marca', titulo: textos.etiquetas.marca, valor: (e) => e.marca },
      { id: 'modelo', titulo: textos.etiquetas.modelo, valor: (e) => e.modelo },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        // Un equipo dado de baja dice "Inactivo", no "Operativo" (informe de prueba del 15/12).
        valor: (e) => (e.activo ? ESTADO_EQUIPO[e.estado].texto : textos.estados.inactivo),
        celda: (e) =>
          e.activo ? <Insignia tono={ESTADO_EQUIPO[e.estado].tono}>{ESTADO_EQUIPO[e.estado].texto}</Insignia> : <Insignia tono="neutro">{textos.estados.inactivo}</Insignia>,
        anchoContenido: 140,
      },
      puedeEditar && columnaAcciones<Equipo>('equipo', (e) => ({ id: e.id, nombre: `${e.codigo} ${e.nombre}`, editar: `/admin/equipos/${e.id}`, activo: e.activo })),
    ];
    return lista.filter((c): c is Columna<Equipo> => c !== false);
  }, [mostrarLocal, puedeEditar]);
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.equipos}
      columnas={columnas}
      filas={equipos}
      idFila={(e) => e.id}
      inactiva={(e) => !e.activo}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
