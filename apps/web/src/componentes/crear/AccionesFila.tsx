'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import Link from '@/componentes/Enlace';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { Ventana, textos, type Columna } from '@gior/ui';
import type { TipoGestion } from '@/app/admin/crear-rapido/gestionar';
import { BotonIcono } from '@/componentes/BotonIcono';
import { GestionarItem } from './GestionarItem';

/**
 * Lápiz y tacho al final de cada fila de una tabla (ADR 091): el lápiz abre la ficha para editar y el tacho la
 * elimina (la da de baja) después de escribir el nombre para confirmar (ADR 103). Lo ya hecho queda en el historial.
 */
export function AccionesFila({
  tipo,
  id,
  nombre,
  editar,
  puedeEliminar = true,
}: {
  tipo: TipoGestion;
  id: string;
  nombre: string;
  editar: string;
  puedeEliminar?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const router = useRouter();
  const etiquetaEditar = `${textos.botones.editar} ${nombre}`;
  return (
    <span className="flex items-center gap-2">
      <Link
        href={editar}
        aria-label={etiquetaEditar}
        title={etiquetaEditar}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded border border-borde bg-fondo text-texto hover:bg-superficie-2 sm:size-10"
      >
        <Pencil aria-hidden="true" className="size-5" />
      </Link>
      {puedeEliminar ? (
        <BotonIcono etiqueta={`${textos.botones.eliminar} ${nombre}`} icono={<Trash2 className="size-5" />} peligro onClick={() => setAbierta(true)} />
      ) : null}
      {abierta && typeof document !== 'undefined'
        ? createPortal(
            <Ventana abierta titulo={`${textos.botones.eliminar} ${nombre}`} alCerrar={() => setAbierta(false)}>
              <GestionarItem
                tipo={tipo}
                modo="eliminar"
                item={{ id, nombre }}
                alListo={() => {
                  setAbierta(false);
                  router.refresh();
                }}
                alCancelar={() => setAbierta(false)}
              />
            </Ventana>,
            document.body,
          )
        : null}
    </span>
  );
}

/** Columna "Acciones" con el lápiz y el tacho (sin ordenar ni filtrar). Solo se agrega si la persona puede editar. */
export function columnaAcciones<F>(
  tipo: TipoGestion,
  fila: (f: F) => { id: string; nombre: string; editar: string; activo?: boolean; eliminable?: boolean },
): Columna<F> {
  return {
    id: 'acciones',
    titulo: textos.titulos.acciones,
    valor: () => null,
    ordenable: false,
    filtrable: false,
    anchoContenido: 110,
    celda: (f) => {
      const d = fila(f);
      // Lo que ya está dado de baja no se vuelve a eliminar. Tu propia fila o la empresa en la que estás, tampoco.
      return <AccionesFila tipo={tipo} id={d.id} nombre={d.nombre} editar={d.editar} puedeEliminar={d.activo !== false && d.eliminable !== false} />;
    },
  };
}
