'use client';

import { useCallback, useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Undo2 } from 'lucide-react';
import {
  CODIGOS_PERMISO,
  ETIQUETA_ALCANCE,
  ETIQUETA_ALCANCE_CORTA,
  ETIQUETA_MODULO,
  PERMISOS,
  type Alcance,
  type CodigoPermiso,
} from '@gior/shared';
import {
  Alerta,
  Boton,
  Campo,
  cx,
  GrupoBotones,
  Selector,
  TablaDatos,
  textos,
  type Columna,
  type PreferenciasTabla,
} from '@gior/ui';
import type { RolConPermisos } from '@/lib/datos/tipos';
import { guardarPreferencia } from '../acciones';
import { guardarPermisosRol } from './acciones';

interface FilaPermiso {
  codigo: CodigoPermiso;
  modulo: string;
  descripcion: string;
}

const FILAS: FilaPermiso[] = CODIGOS_PERMISO.map((codigo) => ({
  codigo,
  modulo: ETIQUETA_MODULO[PERMISOS[codigo].modulo] ?? PERMISOS[codigo].modulo,
  descripcion: PERMISOS[codigo].descripcion,
}));

const SIN_PERMISO = '';
type Cambios = Record<string, Partial<Record<CodigoPermiso, Alcance | null>>>;

/** true en pantallas chicas (menos de 768 px): se muestra un rol por vez. */
function usePantallaChica() {
  return useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia('(max-width: 767px)');
      mq.addEventListener('change', avisar);
      return () => mq.removeEventListener('change', avisar);
    },
    () => window.matchMedia('(max-width: 767px)').matches,
    () => false,
  );
}

export function MatrizPermisos({
  roles,
  editable,
  preferencias,
  clavePreferencias,
}: {
  roles: RolConPermisos[];
  editable: boolean;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const router = useRouter();
  const chica = usePantallaChica();
  const [cambios, setCambios] = useState<Cambios>({});
  const [errores, setErrores] = useState<string[]>([]);
  const [guardado, setGuardado] = useState(false);
  const [guardando, iniciar] = useTransition();
  const [rolMovil, setRolMovil] = useState(roles[0]?.id ?? '');

  const valor = useCallback(
    (rol: RolConPermisos, codigo: CodigoPermiso): Alcance | null => {
      const c = cambios[rol.id];
      if (c && codigo in c) return c[codigo] ?? null;
      return rol.permisos[codigo] ?? null;
    },
    [cambios],
  );

  const modificado = useCallback(
    (rol: RolConPermisos, codigo: CodigoPermiso) =>
      !!cambios[rol.id] && codigo in cambios[rol.id]! && (cambios[rol.id]![codigo] ?? null) !== (rol.permisos[codigo] ?? null),
    [cambios],
  );

  const cambiar = (rol: RolConPermisos, codigo: CodigoPermiso, alcance: Alcance | null) => {
    setGuardado(false);
    setCambios((prev) => {
      const delRol = { ...(prev[rol.id] ?? {}) };
      if ((rol.permisos[codigo] ?? null) === alcance) delete delRol[codigo];
      else delRol[codigo] = alcance;
      const siguiente = { ...prev, [rol.id]: delRol };
      if (Object.keys(delRol).length === 0) delete siguiente[rol.id];
      return siguiente;
    });
  };

  const cantidadCambios = Object.values(cambios).reduce((n, c) => n + Object.keys(c).length, 0);

  const guardar = () =>
    iniciar(async () => {
      const fallas: string[] = [];
      for (const rol of roles.filter((r) => cambios[r.id])) {
        const lista = CODIGOS_PERMISO.flatMap((codigo) => {
          const alcance = valor(rol, codigo);
          return alcance ? [{ permiso: codigo, alcance }] : [];
        });
        const r = await guardarPermisosRol(rol.id, lista, rol.version);
        if (!r.ok) fallas.push(`${rol.nombre}: ${r.mensaje}`);
        else setCambios((prev) => {
          const s = { ...prev };
          delete s[rol.id];
          return s;
        });
      }
      setErrores(fallas);
      setGuardado(fallas.length === 0);
      router.refresh();
    });

  const rolesVisibles = chica ? roles.filter((r) => r.id === rolMovil) : roles;

  const columnas = useMemo<Columna<FilaPermiso>[]>(
    () => [
      {
        id: 'permiso',
        titulo: 'Permiso',
        fija: true,
        valor: (f) => f.descripcion,
        anchoMax: 300,
      },
      {
        id: 'modulo',
        titulo: 'Módulo',
        valor: (f) => f.modulo,
        anchoMax: 220,
      },
      ...rolesVisibles.map(
        (rol): Columna<FilaPermiso> => ({
          id: `rol:${rol.id}`,
          titulo: rol.nombre,
          tipo: 'estado',
          valor: (f) => valor(rol, f.codigo),
          texto: (f) => {
            const a = valor(rol, f.codigo);
            return a ? ETIQUETA_ALCANCE[a] : 'Sin permiso';
          },
          anchoContenido: 136,
          anchoMax: 260,
          celda: (f) => {
            const actual = valor(rol, f.codigo);
            const cambiado = modificado(rol, f.codigo);
            const opciones = PERMISOS[f.codigo].alcances;
            return (
              <Selector
                compacto
                value={actual ?? SIN_PERMISO}
                disabled={!editable || guardando}
                onChange={(e) => cambiar(rol, f.codigo, (e.target.value || null) as Alcance | null)}
                aria-label={`${f.descripcion} para ${rol.nombre}`}
                title={actual ? ETIQUETA_ALCANCE[actual] : 'Sin permiso'}
                className={cx(cambiado && 'rounded ring-2 ring-alerta')}
              >
                <option value={SIN_PERMISO}>—</option>
                {opciones.map((a) => (
                  <option key={a} value={a}>
                    {ETIQUETA_ALCANCE_CORTA[a]}
                  </option>
                ))}
              </Selector>
            );
          },
        }),
      ),
    ],
    [rolesVisibles, valor, modificado, editable, guardando],
  );

  const guardarPreferencias = useCallback(
    (p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p),
    [clavePreferencias],
  );

  return (
    <div className="flex flex-col gap-4">
      {chica ? (
        <Campo etiqueta={textos.etiquetas.rolVisible} ayuda={textos.ayudas.matrizMovil}>
          <Selector value={rolMovil} onChange={(e) => setRolMovil(e.target.value)}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      ) : null}

      {errores.length > 0 ? (
        <Alerta tono="peligro" titulo="Algunos cambios no se guardaron">
          <ul className="list-disc pl-5">
            {errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alerta>
      ) : null}
      {guardado && cantidadCambios === 0 ? <Alerta tono="exito">{textos.mensajes.cambiosGuardados}</Alerta> : null}

      <TablaDatos
        etiqueta="Matriz de permisos por rol"
        columnas={columnas}
        filas={FILAS}
        idFila={(f) => f.codigo}
        preferencias={preferencias}
        alCambiarPreferencias={guardarPreferencias}
        densidad="compacta"
      />

      {editable && cantidadCambios > 0 ? (
        <div
          className="sticky bottom-0 z-30 -mx-4 flex flex-wrap items-center gap-3 border-t-2 border-alerta bg-alerta-suave px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
          role="status"
        >
          <p className="min-w-0 flex-1 font-semibold">
            {textos.mensajes.cambiosPendientes} ({cantidadCambios})
          </p>
          <GrupoBotones className="w-full sm:w-auto">
            <Boton variante="secundario" icono={<Undo2 className="size-5" />} onClick={() => setCambios({})} disabled={guardando}>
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
