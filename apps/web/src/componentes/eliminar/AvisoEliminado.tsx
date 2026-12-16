'use client';

import { useSearchParams } from 'next/navigation';
import { Alerta, textos } from '@gior/ui';

/** El aviso "Listo. Se eliminó." al volver a la lista (ADR 105). */
export function AvisoEliminado() {
  const q = useSearchParams();
  return q.get('eliminado') === '1' ? <Alerta tono="exito">{textos.mensajes.eliminado}</Alerta> : null;
}
