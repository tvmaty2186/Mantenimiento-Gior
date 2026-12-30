'use client';

import { useState } from 'react';
import { Desplegable, type DesplegableProps } from '@gior/ui';
import { useCrear, type TipoCrear } from './useCrear';

/**
 * La misma lista desplegable, con "+ Nuevo …" al final para crear lo que falta sin salir (ADR 058 y 086).
 * Lo nuevo queda elegido (en una lista múltiple, se suma a lo elegido). Si el usuario no puede crear, no aparece.
 */
export function DesplegableConAlta({ alta, ...props }: Omit<DesplegableProps, 'crear' | 'gestionar'> & { alta: TipoCrear }) {
  const { opciones, crear, gestionar, ventana } = useCrear(
    alta,
    props.opciones as { id: string; nombre: string }[],
    (c) => props.alCambiar(props.multiple ? [...props.valor, c.id] : [c.id]),
    // Lo eliminado deja de estar elegido.
    (id) => props.valor.includes(id) && props.alCambiar(props.valor.filter((v) => v !== id)),
  );
  // Sin lápiz en las listas de personas (ADR 184): se tocaba sin querer al elegir; a una persona se la edita en su ficha.
  return (
    <>
      <Desplegable {...props} opciones={opciones} crear={crear} gestionar={alta === 'persona' ? undefined : gestionar} />
      {ventana}
    </>
  );
}

/** Una sola opción, con su propio estado: reemplaza a un `Selector` suelto de cosas que se pueden crear. */
export function ElegirConAlta({
  inicial = '',
  ...props
}: Omit<DesplegableProps, 'crear' | 'gestionar' | 'valor' | 'alCambiar' | 'multiple'> & { alta: TipoCrear; inicial?: string }) {
  const [id, setId] = useState(inicial);
  return <DesplegableConAlta {...props} valor={id ? [id] : []} alCambiar={(ids) => setId(ids[0] ?? '')} />;
}
