import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import { Insignia, textos, type TonoEstado } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { cuandoCorto, diaDe, diaLargo, horaOt } from '@/lib/fechas';
import type { EstadoOrden, TicketResumen, VisitaProgramada } from '@/lib/datos';
import { datosPortal } from '../portal';
import { TICKETS_VIVOS } from '@/lib/pedir';

/** Estado de la visita en palabras del encargado (ADR 181). */
function estadoVisita(e: EstadoOrden): { texto: string; tono: TonoEstado } {
  if (e === 'en_curso') return { texto: textos.portal.estTrabajando, tono: 'info' };
  if (e === 'pausada') return { texto: textos.portal.estPausa, tono: 'alerta' };
  return { texto: textos.portal.estProgramada, tono: 'neutro' };
}

export const metadata: Metadata = { title: 'Próximas visitas' };

/**
 * Próximas visitas al local (ADR 128): lo que se está haciendo ahora y las OT programadas para el próximo mes
 * (controles de rutina y arreglos), agrupadas por día, con quién va. La que viene de un pedido lleva a él (ADR 181).
 */
export default async function PaginaVisitas() {
  const { empresa, repo, local, variosLocales } = await datosPortal();
  const [visitas, tickets] = local
    ? await Promise.all([repo.proximasVisitasLocal(empresa.id, local.id), repo.tickets(empresa.id, { localId: local.id, estados: TICKETS_VIVOS })])
    : [[], []];
  // La visita que viene de un pedido se llama como el pedido y lleva a él (ADR 181).
  const pedidoDe = new Map(tickets.filter((t) => t.otId).map((t) => [t.otId!, t]));
  const ahora = visitas.filter((v) => v.estado === 'en_curso');
  const porDia = new Map<string, VisitaProgramada[]>();
  for (const v of visitas) {
    if (v.estado === 'en_curso' || !v.programadaPara) continue;
    const dia = diaDe(v.programadaPara);
    porDia.set(dia, [...(porDia.get(dia) ?? []), v]);
  }

  return (
    <>
      <h1 className="text-2xl font-bold">{textos.portal.visitas}</h1>
      {variosLocales && local ? <p className="-mt-4 text-texto-2">{local.nombre}</p> : null}
      {ahora.length > 0 ? (
        <section aria-labelledby="ahora" className="flex flex-col gap-3">
          <h2 id="ahora" className="text-xl font-semibold">{textos.portal.trabajandoAhora}</h2>
          <ul className="flex flex-col gap-3">
            {ahora.map((v) => (
              <Visita key={v.otId} visita={v} pedido={pedidoDe.get(v.otId)} />
            ))}
          </ul>
        </section>
      ) : null}
      {porDia.size === 0 && ahora.length === 0 ? <p className="text-texto-2">{textos.portal.sinVisitasMes}</p> : null}
      {[...porDia].map(([dia, lista]) => (
        <section key={dia} aria-labelledby={`dia-${dia}`} className="flex flex-col gap-3">
          <h2 id={`dia-${dia}`} className="text-xl font-semibold first-letter:uppercase">{diaLargo(dia)}</h2>
          <ul className="flex flex-col gap-3">
            {lista.map((v) => (
              <Visita key={v.otId} visita={v} pedido={pedidoDe.get(v.otId)} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Visita({ visita: v, pedido }: { visita: VisitaProgramada; pedido: TicketResumen | undefined }) {
  const estado = estadoVisita(v.estado);
  const contenido = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{pedido?.titulo ?? v.titulo}</span>
          <Insignia tono={estado.tono}>{estado.texto}</Insignia>
        </span>
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-texto-2">
          {pedido ? <span>{textos.portal.correctiva}</span> : v.tipo === 'preventiva' ? <span>{textos.portal.preventiva}</span> : null}
          {v.estado === 'en_curso' && v.iniciadaEn ? (
            <span className="numeros">{textos.portal.empezo.replace('{cuando}', cuandoCorto(v.iniciadaEn))}</span>
          ) : v.programadaPara ? (
            <span className="numeros">{horaOt(v.programadaPara)}</span>
          ) : null}
        </span>
        <span className="text-sm">{v.tecnicos.length > 0 ? v.tecnicos.join(', ') : textos.portal.sinTecnicoTodavia}</span>
      </span>
      {pedido ? <ChevronRight aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-texto-2" /> : null}
    </>
  );
  return (
    <li>
      {pedido ? (
        <Link href={`/local/tickets/${pedido.id}`} className="hoja flex items-start gap-3 p-4 hover:bg-superficie-2">
          {contenido}
        </Link>
      ) : (
        <div className="hoja flex items-start gap-3 p-4">{contenido}</div>
      )}
    </li>
  );
}
