import { textos } from '@gior/ui';
import type { TipoEliminable } from '@/lib/datos/tipos';
import { BotonEliminarSinUso } from './BotonEliminarSinUso';

/** Al pie de la ficha: borrar para siempre algo cargado de prueba o por error, si nunca se usó (ADR 105). */
export function ZonaEliminar({ tipo, id }: { tipo: TipoEliminable; id: string }) {
  return (
    <section aria-labelledby="eliminar" className="hoja flex flex-col gap-3 p-5">
      <h2 id="eliminar" className="text-xl font-semibold">{textos.titulos.eliminarParaSiempre}</h2>
      <p className="text-texto-2">{textos.mensajes.eliminarParaSiempre}</p>
      <div className="flex flex-wrap gap-3">
        <BotonEliminarSinUso tipo={tipo} id={id} />
      </div>
    </section>
  );
}
