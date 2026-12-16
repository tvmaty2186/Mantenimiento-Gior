import { Insignia, textos } from '@gior/ui';
import type { Orden } from '@/lib/datos';
import { ESTADO_ORDEN, codigoOrden } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';

/**
 * El trabajo en el local visto por el encargado (ADR 110): en qué estado está, quién viene y cuándo.
 * Solo lo que le sirve para saber qué esperar; la gestión de la OT queda en el panel.
 */
export function TrabajoOt({ orden }: { orden: Orden }) {
  const tecnicos = orden.asignados.length > 0 ? orden.asignados.map((a) => a.nombre).join(', ') : null;
  const filas: Array<[string, string]> = [];
  if (orden.programadaPara) filas.push([textos.etiquetas.programadaPara, fechaHora(orden.programadaPara)]);
  if (orden.iniciadaEn) filas.push([textos.etiquetas.iniciada, fechaHora(orden.iniciadaEn)]);
  if (orden.finalizadaEn) filas.push([textos.etiquetas.finalizada, fechaHora(orden.finalizadaEn)]);
  return (
    <section aria-labelledby="trabajo-ot" className="hoja flex flex-col gap-3 p-4">
      <h2 id="trabajo-ot" className="text-xl font-semibold">{textos.titulos.trabajo}</h2>
      <p className="flex flex-wrap items-center gap-2">
        <Insignia tono={ESTADO_ORDEN[orden.estado].tono}>{ESTADO_ORDEN[orden.estado].texto}</Insignia>
        <span className="numeros text-texto-2">{codigoOrden(orden.numero)}</span>
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-texto-2">{textos.etiquetas.tecnicos}</dt>
        <dd className="[overflow-wrap:anywhere]">{tecnicos ?? textos.mensajes.sinTecnicoTodavia}</dd>
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="contents">
            <dt className="text-texto-2">{etiqueta}</dt>
            <dd className="numeros">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
