'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo, useState } from 'react';
import { EllipsisVertical, Users } from 'lucide-react';
import { companerosDe, cuadrillaDe, nombresJuntos, type CuadrillasDelDia } from '@gior/shared';
import { Boton, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import { BotonIcono } from '@/componentes/BotonIcono';
import { ChapaCuadrilla, textoCuadrilla } from '@/componentes/cuadrillas/ChapaCuadrilla';
import { useCuadrillas } from '@/componentes/cuadrillas/useCuadrillas';
import { guardarPreferencia } from '../acciones';

export interface FilaTecnico {
  id: string;
  nombre: string;
  especialidades: string;
  locales: string;
  turnoHoy: string;
}

const SIN_CUADRILLAS: CuadrillasDelDia = { fecha: '', cuadrillas: [], sueltos: [], vehiculos: [] };

export function TablaTecnicos({
  filas,
  cuadrillas,
  preferencias,
  clavePreferencias,
}: {
  filas: FilaTecnico[];
  /** Las de hoy; null si no gestiona cuadrillas. */
  cuadrillas: CuadrillasDelDia | null;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const puedeEditar = usePuede('usuarios.desactivar');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const dia = cuadrillas ?? SIN_CUADRILLAS;
  const { piezas, enviando, abrirMenu, elegir, armar, gestiona } = useCuadrillas(dia, () => setElegidos([]));
  const columnas = useMemo<Columna<FilaTecnico>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (t) => t.nombre,
        celda: (t) => (
          <span className="flex min-w-0 items-center gap-1">
            {gestiona(t.id) ? (
              <label className="-ml-2 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center sm:size-9">
                <input
                  type="checkbox"
                  className="size-5 accent-marca"
                  aria-label={textos.etiquetas.elegirTecnicoFila.replace('{nombre}', t.nombre)}
                  checked={elegidos.includes(t.id)}
                  onChange={(e) => setElegidos((x) => (e.target.checked ? [...x, t.id] : x.filter((y) => y !== t.id)))}
                />
              </label>
            ) : cuadrillas ? (
              // Mismo lugar vacío en las filas sin casilla: la columna queda alineada (auditoría de diseño, hallazgo 13).
              <span aria-hidden="true" className="-ml-2 inline-flex size-11 shrink-0 sm:size-9" />
            ) : null}
            <Link href={`/admin/tecnicos/${t.id}`} className="inline-flex min-h-11 min-w-0 items-center font-semibold text-marca underline underline-offset-4 sm:block sm:min-h-0 sm:truncate">
              {t.nombre}
            </Link>
          </span>
        ),
        ...(cuadrillas ? { anchoContenido: 230 } : {}),
      },
      ...(cuadrillas
        ? [
            {
              id: 'cuadrilla',
              titulo: textos.etiquetas.cuadrillaHoy,
              valor: (t: FilaTecnico) => {
                const x = cuadrillaDe(dia, t.id);
                return x ? textoCuadrilla(x.cuadrilla, t.id) : textos.titulos.sinCuadrilla;
              },
              anchoContenido: 330,
              celda: (t: FilaTecnico) => {
                const x = cuadrillaDe(dia, t.id);
                return (
                  <span className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                    {gestiona(t.id) ? (
                      <BotonIcono
                        etiqueta={`${textos.botones.accionesCuadrilla}: ${t.nombre}`}
                        icono={<EllipsisVertical className="size-5" />}
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          abrirMenu(t.id, t.nombre, { x: r.left, y: r.bottom + 4 });
                        }}
                      />
                    ) : null}
                    {x ? (
                      <>
                        <ChapaCuadrilla numero={x.cuadrilla.numero} />
                        <span className="min-w-0 sm:truncate" title={nombresJuntos(companerosDe(x.cuadrilla, t.id))}>
                          con {nombresJuntos(companerosDe(x.cuadrilla, t.id))}
                        </span>
                      </>
                    ) : (
                      <span className="text-texto-2">{textos.titulos.sinCuadrilla}</span>
                    )}
                  </span>
                );
              },
            },
          ]
        : []),
      { id: 'especialidades', titulo: textos.etiquetas.especialidades, valor: (t) => t.especialidades },
      { id: 'locales', secundaria: true, titulo: textos.etiquetas.localesTrabajo, valor: (t) => t.locales },
      { id: 'hoy', titulo: textos.botones.hoy, valor: (t) => t.turnoHoy },
      ...(puedeEditar ? [columnaAcciones<FilaTecnico>('persona', (t) => ({ id: t.id, nombre: t.nombre, editar: `/admin/tecnicos/${t.id}` }))] : []),
    ],
    // Las funciones de useCuadrillas dependen solo de `dia`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [puedeEditar, cuadrillas, elegidos],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  const tabla = (
    <TablaDatos
      etiqueta={textos.titulos.tecnicos}
      columnas={columnas}
      filas={filas}
      idFila={(t) => t.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
      {...(cuadrillas ? { alMenuFila: (t: FilaTecnico, punto: { x: number; y: number }) => abrirMenu(t.id, t.nombre, punto) } : {})}
    />
  );
  if (!cuadrillas) return tabla;
  return (
    <div className="flex flex-col gap-4">
      {piezas}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        {/* Con dos o más tildados la arma directo; si no, abre la ventana para elegir. */}
        <Boton icono={<Users className="size-5" />} cargando={enviando} onClick={() => (elegidos.length > 1 ? armar(elegidos) : elegir({ modo: 'armar', elegidos }))}>
          {elegidos.length > 1 ? `${textos.botones.armarCuadrilla} (${elegidos.length})` : textos.botones.armarCuadrilla}
        </Boton>
        <p className="hidden text-sm text-texto-2 lg:block">{textos.ayudas.cuadrillaMenu}</p>
      </div>
      {tabla}
    </div>
  );
}
