'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { EmpresaGior } from '@/lib/datos/tipos';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

function estado(e: EmpresaGior) {
  if (!e.activo) return { tono: 'neutro' as const, texto: textos.estados.inactiva };
  if (e.administradores.length === 0 && e.invitados.length === 0) return { tono: 'alerta' as const, texto: textos.estados.sinAdministrador };
  return { tono: 'exito' as const, texto: textos.estados.activa };
}

/** Quién la administra: los que ya entraron y, entre paréntesis, los invitados. */
function administracion(e: EmpresaGior) {
  return [...e.administradores, ...e.invitados.map((i) => `${i} (${textos.estados.sinEntrar.toLowerCase()})`)].join(', ');
}

export function TablaEmpresas({
  empresas,
  actualId,
  preferencias,
  clavePreferencias,
}: {
  empresas: EmpresaGior[];
  /** La empresa en la que estás: no se puede borrar desde acá. */
  actualId?: string;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<EmpresaGior>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (e) => e.nombre,
        celda: (e) => (
          <Link href={`/admin/empresas/${encodeURIComponent(e.id)}`} className="font-semibold text-marca underline underline-offset-4">
            {e.nombre}
          </Link>
        ),
        anchoMin: 200,
      },
      { id: 'cuit', titulo: textos.etiquetas.cuit, valor: (e) => e.cuit ?? '', celda: (e) => <span className="numeros">{e.cuit ?? ''}</span> },
      { id: 'administracion', titulo: textos.etiquetas.administracion, valor: administracion, anchoMin: 220 },
      { id: 'personas', titulo: textos.etiquetas.personas, tipo: 'numero', valor: (e) => e.personas },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (e) => estado(e).texto,
        celda: (e) => {
          const x = estado(e);
          return <Insignia tono={x.tono}>{x.texto}</Insignia>;
        },
        anchoContenido: 160,
      },
      {
        id: 'alta',
        titulo: textos.etiquetas.altaEn,
        tipo: 'fecha',
        valor: (e) => e.creadoEn,
        celda: (e) => <span className="numeros">{fechaHora(e.creadoEn)}</span>,
      },
      // Solo el superadministrador llega a esta pantalla.
      // Ni la única empresa activa ni la empresa en la que estás tienen tacho (informe de prueba del 15/12).
      columnaAcciones<EmpresaGior>('empresa', (e) => ({
        id: e.id,
        nombre: e.nombre,
        editar: `/admin/empresas/${encodeURIComponent(e.id)}`,
        activo: e.activo,
        eliminable: e.id !== actualId && empresas.filter((x) => x.activo).length > 1,
      })),
    ],
    [actualId, empresas],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p, false), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.empresas}
      columnas={columnas}
      filas={empresas}
      idFila={(e) => e.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
