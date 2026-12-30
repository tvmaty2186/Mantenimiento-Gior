import Link from '@/componentes/Enlace';
import { Phone } from 'lucide-react';
import type { ReporteLocal } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { ESTADO_ORDEN, ESTADO_TICKET, codigoOrden, codigoTicket, fechaCorta } from '@/componentes/estados';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';
import type { OrdenResumen, TicketResumen } from '@/lib/datos';
import { TEXTO_AFECTA, TEXTO_DESDE, TEXTO_FUNCIONA, TEXTO_HORARIO, TEXTO_PELIGRO, TEXTO_SINTOMA } from '@/lib/reporte';

const T = textos.reporte;

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/**
 * Lo que contó el local con el reporte guiado (ADR 131): peligro, qué pasa, si funciona, si afecta la venta,
 * desde cuándo, horario para ir y contacto. Sirve para saber qué pasó y a quién mandar sin llamar al local.
 */
export function FichaReporte({ reporte, incrustada = false }: { reporte: ReporteLocal; incrustada?: boolean }) {
  const telefono = reporte.contactoTelefono?.replace(/[^\d+]/g, '') ?? '';
  const contenido = (
    <>
      {reporte.peligros.length ? (
        <div className="mb-4">
          {/* Un solo ícono: el de la alerta (ADR 181). */}
          <Alerta tono="peligro">
            <span className="font-semibold">
              {T.peligro}: {reporte.peligros.map((p) => TEXTO_PELIGRO[p]).join(', ')}
            </span>
          </Alerta>
        </div>
      ) : null}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reporte.sintomas.length ? (
          <Dato etiqueta={T.sintomasEtiqueta}>{reporte.sintomas.map((s) => TEXTO_SINTOMA[s]).join(', ')}</Dato>
        ) : null}
        {reporte.funciona ? (
          <Dato etiqueta={T.funciona}>
            <Insignia tono={reporte.funciona === 'no' ? 'peligro' : reporte.funciona === 'a_medias' ? 'alerta' : 'exito'}>
              {TEXTO_FUNCIONA[reporte.funciona]}
            </Insignia>
          </Dato>
        ) : null}
        {reporte.afectaVenta ? (
          <Dato etiqueta={T.afectaVenta}>
            <Insignia tono={reporte.afectaVenta === 'paro_sector' ? 'peligro' : reporte.afectaVenta === 'un_poco' ? 'alerta' : 'neutro'}>
              {TEXTO_AFECTA[reporte.afectaVenta]}
            </Insignia>
          </Dato>
        ) : null}
        {reporte.desde ? <Dato etiqueta={T.desde}>{TEXTO_DESDE[reporte.desde]}</Dato> : null}
        {reporte.horario ? (
          <Dato etiqueta={T.horarioEtiqueta}>
            {reporte.horario === 'otro' && reporte.horarioDetalle ? reporte.horarioDetalle : TEXTO_HORARIO[reporte.horario]}
          </Dato>
        ) : null}
        {reporte.contactoNombre || reporte.contactoTelefono ? (
          <Dato etiqueta={T.contactoEtiqueta}>
            {reporte.contactoNombre}
            {reporte.contactoTelefono ? (
              <>
                {' · '}
                <a href={`tel:${telefono}`} className="inline-flex min-h-11 items-center gap-1 font-semibold text-marca underline underline-offset-4">
                  <Phone aria-hidden="true" className="size-4" />
                  <span className="numeros">{reporte.contactoTelefono}</span>
                </a>
              </>
            ) : null}
          </Dato>
        ) : null}
      </dl>
    </>
  );
  // En el portal va dentro de "Lo que contaste", sin tarjeta ni título propios (ADR 181).
  if (incrustada) return <div data-prueba="ficha-reporte">{contenido}</div>;
  return (
    <section aria-labelledby="lo-que-conto" className="hoja p-5" data-prueba="ficha-reporte">
      <h2 id="lo-que-conto" className="mb-4 text-xl font-semibold">{T.loQueConto}</h2>
      {contenido}
    </section>
  );
}

/** Lo que le pasó antes al equipo (ADR 131): últimos pedidos y OT, para ver si el problema se repite. */
export function HistorialEquipo({
  pedidos,
  ordenes,
  base = '/admin',
  limite = 8,
}: {
  pedidos: TicketResumen[];
  ordenes: OrdenResumen[];
  base?: '/admin' | '/local';
  /** `null`: todo (en la ficha del equipo, con el resumen arriba – ADR 158). */
  limite?: number | null;
}) {
  const filas = [
    ...pedidos.map((t) => ({
      id: `t-${t.id}`,
      href: `${base}/tickets/${t.id}`,
      codigo: codigoTicket(t.numero),
      titulo: t.titulo,
      estado: ESTADO_TICKET[t.estado],
      fecha: t.creadoEn,
    })),
    ...(base === '/admin'
      ? ordenes.map((o) => ({
          id: `o-${o.id}`,
          href: `/admin/ordenes/${o.id}`,
          codigo: codigoOrden(o.numero),
          titulo: o.titulo,
          estado: ESTADO_ORDEN[o.estado],
          fecha: o.finalizadaEn ?? o.creadoEn,
        }))
      : []),
  ]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, limite ?? undefined);
  const hechas = ordenes.filter((o) => o.finalizadaEn);
  const ultima = hechas.map((o) => o.finalizadaEn!).sort().at(-1);
  return (
    <HistorialPlegable titulo={T.historialEquipo} cantidad={filas.length} prueba="historial-equipo">
      {limite === null && hechas.length > 0 ? (
        <p className="mb-3">
          {T.reparaciones.replace('{n}', String(hechas.length)).replace('{fecha}', fechaCorta(ultima!))}
        </p>
      ) : null}
      {filas.length === 0 ? (
        <p className="text-texto-2">{T.sinHistorial}</p>
      ) : (
        <ul className={`flex flex-col divide-y divide-borde ${limite === null ? 'max-h-96 overflow-y-auto' : ''}`}>
          {filas.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="numeros text-texto-2">{fechaCorta(f.fecha)}</span>
              <Link href={f.href} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                {f.codigo}
              </Link>
              <span className="order-last min-w-0 basis-full [overflow-wrap:anywhere] sm:order-none sm:basis-0 sm:flex-1">{f.titulo}</span>
              <Insignia tono={f.estado.tono}>{f.estado.texto}</Insignia>
            </li>
          ))}
        </ul>
      )}
    </HistorialPlegable>
  );
}
