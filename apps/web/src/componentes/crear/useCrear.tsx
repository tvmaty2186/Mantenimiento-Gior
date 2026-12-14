'use client';

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ventana, textos } from '@gior/ui';
import type { CodigoPermiso } from '@gior/shared';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { FormularioCrear, type Creado, type TipoRapido } from './FormulariosCrear';
import { usePuede } from './PermisosCliente';

export type TipoCrear = TipoRapido | 'especialidad';

const CONFIG: Record<TipoCrear, { permiso: CodigoPermiso; texto: string }> = {
  deposito: { permiso: 'articulos.administrar', texto: textos.botones.nuevoDeposito },
  articulo: { permiso: 'articulos.administrar', texto: textos.botones.nuevoArticulo },
  local: { permiso: 'locales.crear', texto: textos.botones.nuevoLocal },
  rol: { permiso: 'roles.administrar', texto: textos.botones.nuevoRol },
  persona: { permiso: 'usuarios.invitar', texto: textos.botones.invitarPersona },
  especialidad: { permiso: 'configuracion.administrar', texto: textos.botones.nuevaEspecialidad },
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
): { opciones: (T | Creado)[]; crear: { texto: string; alTocar: (buscado: string) => void } | undefined; ventana: ReactNode } {
  const { permiso, texto } = CONFIG[tipo];
  const habilitado = usePuede(permiso);
  const [nuevos, setNuevos] = useState<Creado[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [buscado, setBuscado] = useState('');
  const opciones = [...iniciales, ...nuevos.filter((n) => !iniciales.some((i) => i.id === n.id))].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es'),
  );
  const listo = (c: Creado) => {
    setNuevos((l) => [...l, c]);
    setAbierta(false);
    alCrear(c);
  };
  const cerrar = () => setAbierta(false);
  const ventana =
    abierta && typeof document !== 'undefined'
      ? createPortal(
          <Ventana abierta titulo={texto} alCerrar={cerrar}>
            {tipo === 'especialidad' ? (
              <NuevaEspecialidad nombreInicial={buscado} alCrear={listo} alCancelar={cerrar} />
            ) : (
              <FormularioCrear tipo={tipo} nombreInicial={buscado} alCrear={listo} alCancelar={cerrar} />
            )}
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
    ventana,
  };
}
