'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Undo2 } from 'lucide-react';
import {
  CODIGOS_PERMISO,
  ETIQUETA_ALCANCE,
  ETIQUETA_MODULO,
  PERMISOS,
  RANGO_ALCANCE,
  type Alcance,
  type CodigoPermiso,
} from '@gior/shared';
import { Alerta, Boton, Casilla, GrupoBotones, Selector, textos } from '@gior/ui';
import type { RolConPermisos } from '@/lib/datos/tipos';
import { guardarPermisosRol } from './acciones';

/** Permisos agrupados por módulo, en el orden del catálogo. */
const MODULOS = CODIGOS_PERMISO.reduce<Array<{ modulo: string; codigos: CodigoPermiso[] }>>((lista, codigo) => {
  const m = PERMISOS[codigo].modulo;
  const grupo = lista.find((g) => g.modulo === m);
  if (grupo) grupo.codigos.push(codigo);
  else lista.push({ modulo: m, codigos: [codigo] });
  return lista;
}, []);

/** El alcance más amplio que admite el permiso: es el que queda al marcar la casilla. */
const masAmplio = (codigo: CodigoPermiso) =>
  [...PERMISOS[codigo].alcances].sort((a, b) => RANGO_ALCANCE[b] - RANGO_ALCANCE[a])[0] as Alcance;

/**
 * Un rol por vez, con sus permisos por módulo y casillas (informe de prueba 16/12: la matriz de 56 filas por 9 roles
 * era imposible de usar). Si el permiso admite varios alcances, al marcarlo aparece "Alcance".
 */
export function PermisosPorModulo({ rol, editable }: { rol: RolConPermisos; editable: boolean }) {
  const router = useRouter();
  const [permisos, setPermisos] = useState(rol.permisos);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [guardando, iniciar] = useTransition();
  const cambios = useMemo(
    () => CODIGOS_PERMISO.filter((c) => (permisos[c] ?? null) !== (rol.permisos[c] ?? null)).length,
    [permisos, rol.permisos],
  );

  const poner = (codigo: CodigoPermiso, alcance: Alcance | null) => {
    setGuardado(false);
    setPermisos((p) => {
      const s = { ...p };
      if (alcance) s[codigo] = alcance;
      else delete s[codigo];
      return s;
    });
  };

  const guardar = () =>
    iniciar(async () => {
      const lista = CODIGOS_PERMISO.flatMap((permiso) => (permisos[permiso] ? [{ permiso, alcance: permisos[permiso]! }] : []));
      const r = await guardarPermisosRol(rol.id, lista, rol.version);
      if (!r.ok) {
        setError(r.mensaje);
        return;
      }
      setError(null);
      setGuardado(true);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-5">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      {guardado && cambios === 0 ? <Alerta tono="exito">{textos.mensajes.cambiosGuardados}</Alerta> : null}
      {MODULOS.map(({ modulo, codigos }) => {
        const marcados = codigos.filter((c) => permisos[c]).length;
        return (
          <fieldset key={modulo} className="hoja flex flex-col gap-3 p-5">
            <legend className="sr-only">{ETIQUETA_MODULO[modulo] ?? modulo}</legend>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold" aria-hidden="true">
                {ETIQUETA_MODULO[modulo] ?? modulo}
              </h2>
              <span className="numeros text-sm text-texto-2">
                {marcados} {textos.etiquetas.deTotal} {codigos.length}
              </span>
            </div>
            <ul className="flex flex-col gap-3">
              {codigos.map((codigo) => {
                const actual = permisos[codigo] ?? null;
                const opciones = PERMISOS[codigo].alcances;
                return (
                  <li key={codigo} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1 basis-64">
                      <Casilla
                        etiqueta={PERMISOS[codigo].descripcion}
                        checked={!!actual}
                        disabled={!editable || guardando}
                        onChange={(e) => poner(codigo, e.target.checked ? masAmplio(codigo) : null)}
                      />
                    </div>
                    {actual && opciones.length > 1 ? (
                      <Selector
                        compacto
                        value={actual}
                        disabled={!editable || guardando}
                        onChange={(e) => poner(codigo, e.target.value as Alcance)}
                        aria-label={`${textos.etiquetas.alcance}: ${PERMISOS[codigo].descripcion}`}
                        className="w-44 max-w-full"
                      >
                        {opciones.map((a) => (
                          <option key={a} value={a}>
                            {ETIQUETA_ALCANCE[a]}
                          </option>
                        ))}
                      </Selector>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
      {editable && cambios > 0 ? (
        <div
          className="sticky bottom-0 z-30 -mx-4 flex flex-wrap items-center gap-3 border-t-2 border-alerta bg-alerta-suave px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
          role="status"
        >
          <p className="min-w-0 flex-1 font-semibold">
            {textos.mensajes.cambiosPendientes} ({cambios})
          </p>
          <GrupoBotones className="w-full sm:w-auto">
            <Boton variante="secundario" icono={<Undo2 className="size-5" />} onClick={() => setPermisos(rol.permisos)} disabled={guardando}>
              {textos.botones.descartar}
            </Boton>
            <Boton icono={<Save className="size-5" />} onClick={guardar} cargando={guardando}>
              {textos.botones.guardarCambios}
            </Boton>
          </GrupoBotones>
        </div>
      ) : null}
    </div>
  );
}
