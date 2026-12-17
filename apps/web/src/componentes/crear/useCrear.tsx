'use client';

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ventana, textos, type DesplegableProps } from '@gior/ui';
import type { CodigoPermiso } from '@gior/shared';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { NuevoTipoEquipo } from '@/componentes/NuevoTipoEquipo';
import { FormularioCrear, type Creado, type TipoRapido } from './FormulariosCrear';
import { usePuede } from './PermisosCliente';
import { GestionarItem } from './GestionarItem';
import type { TipoGestion } from '@/app/admin/crear-rapido/gestionar';

export type TipoCrear = TipoRapido | 'especialidad' | 'tipoEquipo';

/** Quién puede editar o eliminar desde la lista (ADR 091). Los roles se cambian en su pantalla. */
const GESTION: Partial<Record<TipoCrear, { tipo: TipoGestion; permiso: CodigoPermiso }>> = {
  deposito: { tipo: 'deposito', permiso: 'articulos.administrar' },
  articulo: { tipo: 'articulo', permiso: 'articulos.administrar' },
  local: { tipo: 'local', permiso: 'locales.editar' },
  especialidad: { tipo: 'especialidad', permiso: 'configuracion.administrar' },
  tipoEquipo: { tipo: 'tipoEquipo', permiso: 'configuracion.administrar' },
  persona: { tipo: 'persona', permiso: 'usuarios.desactivar' },
};

const CONFIG: Record<TipoCrear, { permiso: CodigoPermiso; texto: string }> = {
  deposito: { permiso: 'articulos.administrar', texto: textos.botones.nuevoDeposito },
  articulo: { permiso: 'articulos.administrar', texto: textos.botones.nuevoArticulo },
  local: { permiso: 'locales.crear', texto: textos.botones.nuevoLocal },
  rol: { permiso: 'roles.administrar', texto: textos.botones.nuevoRol },
  persona: { permiso: 'usuarios.invitar', texto: textos.botones.invitarPersona },
  especialidad: { permiso: 'configuracion.administrar', texto: textos.botones.nuevaEspecialidad },
  // Lo puede sumar quien carga equipos (ADR 111); renombrar y dar de baja, quien administra la configuración.
  tipoEquipo: { permiso: 'equipos.crear', texto: textos.botones.nuevoTipoEquipo },
};

/**
 * "+ Nuevo …" al final de una lista (ADR 058 y 086): abre una ventana, crea lo que falta y lo deja elegido.
 * Uso: `const dep = useCrear('deposito', depositos, (d) => setDepositoId(d.id));`
 * `<Desplegable opciones={dep.opciones} crear={dep.crear} … />` y `{dep.ventana}` en cualquier lugar.
 * La ventana se dibuja aparte (portal), así no queda un formulario dentro de otro.
 */
export function useCrear<T extends Creado>(
  tipo: TipoCrear,
  iniciales: readonly T[],
  alCrear: (c: Creado) => void,
  alEliminar?: (id: string) => void,
): {
  opciones: (T | Creado)[];
  crear: { texto: string; alTocar: (buscado: string) => void } | undefined;
  gestionar: DesplegableProps['gestionar'];
  ventana: ReactNode;
} {
  const { permiso, texto } = CONFIG[tipo];
  const habilitado = usePuede(permiso);
  const gestion = GESTION[tipo];
  const puedeGestionar = usePuede(gestion?.permiso ?? permiso) && !!gestion;
  const [nuevos, setNuevos] = useState<Creado[]>([]);
  // Cambios hechos desde la lista (ADR 091): se ven ya, sin recargar la página.
  const [renombrados, setRenombrados] = useState<Record<string, string>>({});
  const [quitados, setQuitados] = useState<string[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [buscado, setBuscado] = useState('');
  const [gestionando, setGestionando] = useState<{ modo: 'editar' | 'eliminar'; item: Creado } | null>(null);
  const opciones = [...iniciales, ...nuevos.filter((n) => !iniciales.some((i) => i.id === n.id))]
    .filter((o) => !quitados.includes(o.id))
    .map((o) => (renombrados[o.id] ? { ...o, nombre: renombrados[o.id]! } : o))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const listo = (c: Creado) => {
    setNuevos((l) => [...l, c]);
    setAbierta(false);
    alCrear(c);
  };
  const cerrar = () => setAbierta(false);
  const cerrarGestion = () => setGestionando(null);
  const gestionado = (c: { id: string; nombre: string | null; eliminado: boolean }) => {
    if (c.eliminado) {
      setQuitados((l) => [...l, c.id]);
      alEliminar?.(c.id);
    } else if (c.nombre) setRenombrados((r) => ({ ...r, [c.id]: c.nombre! }));
    setGestionando(null);
  };
  const ventana =
    typeof document === 'undefined'
      ? null
      : abierta
        ? createPortal(
            <Ventana abierta titulo={texto} alCerrar={cerrar}>
              {tipo === 'especialidad' ? (
                <NuevaEspecialidad nombreInicial={buscado} alCrear={listo} alCancelar={cerrar} />
              ) : tipo === 'tipoEquipo' ? (
                <NuevoTipoEquipo nombreInicial={buscado} alCrear={listo} alCancelar={cerrar} />
              ) : (
                <FormularioCrear tipo={tipo} nombreInicial={buscado} alCrear={listo} alCancelar={cerrar} />
              )}
            </Ventana>,
            document.body,
          )
        : gestionando && gestion
          ? createPortal(
              <Ventana
                abierta
                titulo={`${gestionando.modo === 'editar' ? textos.botones.editar : textos.botones.eliminar} ${gestionando.item.nombre}`}
                alCerrar={cerrarGestion}
              >
                <GestionarItem tipo={gestion.tipo} modo={gestionando.modo} item={gestionando.item} alListo={gestionado} alCancelar={cerrarGestion} />
              </Ventana>,
              document.body,
            )
          : null;
  return {
    opciones,
    crear: habilitado
      ? {
          texto,
          alTocar: (b) => {
            setBuscado(b);
            setAbierta(true);
          },
        }
      : undefined,
    gestionar: puedeGestionar
      ? {
          // Solo editar: borrar desde una lista era peligroso (informe de prueba del 15/12). Se borra desde la tabla.
          editar: (o) => setGestionando({ modo: 'editar', item: { id: o.id, nombre: o.nombre } }),
        }
      : undefined,
    ventana,
  };
}
