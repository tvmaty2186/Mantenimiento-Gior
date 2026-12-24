'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { textoFrecuencia } from '@gior/shared';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { Plan } from '@/lib/datos/tipos';
import { PRIORIDAD_ORDEN, fechaCorta } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

export function TablaPlanes({
  planes,
  preferencias,
  clavePreferencias,
}: {
  planes: Plan[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<Plan>[]>(
    () => [
      {
        id: 'titulo',
        titulo: textos.etiquetas.titulo,
        fija: true,
        valor: (p) => p.titulo,
        celda: (p) => (
          <Link href={`/admin/planes/${p.id}`} className="font-semibold text-marca underline underline-offset-4">
            {p.titulo}
          </Link>
        ),
        anchoMin: 200,
      },
      { id: 'local', titulo: textos.etiquetas.local, valor: (p) => p.localNombre },
      { id: 'equipo', titulo: textos.etiquetas.equipo, valor: (p) => p.equipoNombre },
      { id: 'frecuencia', titulo: textos.etiquetas.frecuencia, valor: (p) => textoFrecuencia(p.frecuencia, p.cada) },
      {
        id: 'proxima',
        titulo: textos.etiquetas.proximaFecha,
        tipo: 'fecha',
        // Un plan pausado no tiene próxima fecha (informe de prueba del 15/12).
        valor: (p) => (p.activo ? p.proximaFecha : null),
        celda: (p) => (p.activo ? <span className="numeros">{fechaCorta(p.proximaFecha)}</span> : textos.estados.pausado),
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (p) => (p.activo ? textos.estados.activo : textos.estados.pausado),
        celda: (p) => (
          <Insignia tono={p.activo ? 'exito' : 'neutro'}>{p.activo ? textos.estados.activo : textos.estados.pausado}</Insignia>
        ),
        anchoContenido: 110,
      },
      {
        id: 'prioridad',
        secundaria: true,
        titulo: textos.etiquetas.prioridad,
        tipo: 'estado',
        valor: (p) => PRIORIDAD_ORDEN[p.prioridad].texto,
        celda: (p) => <Insignia tono={PRIORIDAD_ORDEN[p.prioridad].tono}>{PRIORIDAD_ORDEN[p.prioridad].texto}</Insignia>,
        anchoContenido: 110,
      },
      { id: 'especialidad', secundaria: true, titulo: textos.etiquetas.especialidad, valor: (p) => p.areaNombre },
      { id: 'formulario', secundaria: true, titulo: textos.etiquetas.formulario, valor: (p) => p.formularioNombre },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.planes}
      columnas={columnas}
      filas={planes}
      idFila={(p) => p.id}
      inactiva={(p) => !p.activo}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
