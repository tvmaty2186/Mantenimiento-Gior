'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import { formatoCuit } from '@gior/shared';
import type { Local } from '@/lib/datos/tipos';
import { ESTADO_UBICACION } from '@/componentes/estados';
import { LogoMarcaLocal } from '@/componentes/LogoMarcaLocal';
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
  const puedeEditar = usePuede('locales.editar');
  const conCodigo = locales.some((l) => !!l.codigo);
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
      // Sin ningún código cargado la columna no aporta: se oculta (informe de prueba 15/12).
      ...(conCodigo ? [{ id: 'codigo', titulo: textos.etiquetas.codigo, valor: (l: Local) => l.codigo, anchoMin: 100 }] : []),
      {
        id: 'marca',
        titulo: textos.etiquetas.marca,
        valor: (l) => l.marca,
        // Logo de la marca al lado del nombre (ADR 113).
        celda: (l) =>
          l.marca ? (
            <span className="flex items-center gap-2">
              <LogoMarcaLocal nombre={l.marca} url={l.logoMarcaUrl} />
              <span>{l.marca}</span>
            </span>
          ) : null,
        anchoMin: 170,
      },
      { id: 'direccion', titulo: textos.etiquetas.direccion, valor: (l) => l.direccion },
      { id: 'localidad', titulo: textos.etiquetas.localidad, valor: (l) => l.localidad },
      { id: 'razonSocial', titulo: textos.etiquetas.razonSocial, valor: (l) => l.razonSocial },
      {
        id: 'cuit',
        titulo: textos.etiquetas.cuit,
        valor: (l) => (l.cuit ? formatoCuit(l.cuit) : null),
        celda: (l) => <span className="numeros">{l.cuit ? formatoCuit(l.cuit) : ''}</span>,
        anchoMin: 130,
      },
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
      ...(puedeEditar ? [columnaAcciones<Local>('local', (l) => ({ id: l.id, nombre: l.nombre, editar: `/admin/locales/${l.id}`, activo: l.activo }))] : []),
    ],
    [puedeEditar, conCodigo],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.locales}
      columnas={columnas}
      filas={locales}
      idFila={(l) => l.id}
      inactiva={(l) => !l.activo}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
