'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { FormularioResumen } from '@/lib/datos/tipos';
import { ESTADO_FORMULARIO, TEXTO_USO, fechaCorta } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

export function TablaFormularios({
  formularios,
  preferencias,
  clavePreferencias,
}: {
  formularios: FormularioResumen[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<FormularioResumen>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (f) => f.nombre,
        celda: (f) => (
          <Link href={`/admin/formularios/${f.id}`} className="font-semibold text-marca underline underline-offset-4">
            {f.nombre}
          </Link>
        ),
        anchoMin: 160,
      },
      { id: 'area', titulo: textos.etiquetas.area, valor: (f) => f.areaNombre },
      {
        id: 'uso',
        titulo: textos.etiquetas.usoFormulario,
        valor: (f) =>
          f.uso === 'equipo' && f.tiposEquipo?.length ? `${TEXTO_USO.equipo}: ${f.tiposEquipo.join(', ')}` : TEXTO_USO[f.uso ?? 'general'],
        anchoMin: 160,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (f) => ESTADO_FORMULARIO[f.estado].texto,
        celda: (f) => <Insignia tono={ESTADO_FORMULARIO[f.estado].tono}>{ESTADO_FORMULARIO[f.estado].texto}</Insignia>,
        anchoContenido: 130,
      },
      {
        id: 'cambios',
        titulo: textos.estados.conCambios,
        valor: (f) => (f.estado === 'publicado' && f.cambiosSinPublicar ? textos.botones.si : textos.botones.no),
      },
      { id: 'version', titulo: textos.etiquetas.version, valor: (f) => f.versionPublicada ?? '' },
      { id: 'preguntas', titulo: textos.etiquetas.preguntas, valor: (f) => f.cantidadCampos },
      { id: 'actualizado', titulo: textos.etiquetas.actualizado, valor: (f) => fechaCorta(f.actualizadoEn) },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.formularios}
      columnas={columnas}
      filas={formularios}
      idFila={(f) => f.id}
      inactiva={(f) => f.estado === 'archivado'}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
