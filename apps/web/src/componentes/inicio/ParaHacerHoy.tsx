import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, NotebookText, PackageOpen, ShieldCheck, Ticket, UserX } from 'lucide-react';
import { puede, type PermisosEfectivos } from '@gior/shared';
import { cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { OT_VIVAS, TICKETS_PENDIENTES } from '@/lib/pedir';
import { repositorio, type EstadoOrden } from '@/lib/datos';
import { diaDe, sumarDias } from '@/lib/fechas';

const ABIERTAS: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];

type Tono = 'peligro' | 'alerta' | 'info' | 'neutro';
interface Tarjeta {
  id: string;
  etiqueta: string;
  valor: number | string;
  href: string;
  tono: Tono;
  Icono: typeof Ticket;
  /** Texto chico de abajo (quién está de guardia). */
  detalle?: string;
}

/** Círculo de color con ícono por tipo (preferencia del dueño): rojo urgente, amarillo espera, azul trabajo nuevo, gris info. */
const CIRCULO: Record<Tono, string> = {
  peligro: 'bg-peligro text-white',
  alerta: 'bg-alerta-suave text-texto ring-1 ring-alerta',
  info: 'bg-info-suave text-texto ring-1 ring-info',
  neutro: 'bg-neutro-suave text-texto ring-1 ring-neutro',
};

/**
 * "Para hacer hoy" (ADR 183, auditoría de diseño hallazgo 1): antes el Inicio era una grilla de íconos sin ningún
 * número. Cada tarjeta cuenta lo pendiente y lleva a la lista ya filtrada. Solo aparece lo que la persona puede hacer;
 * en cero se apagan (gris), y lo vencido va primero en rojo.
 */
export async function ParaHacerHoy({ empresaId, permisos, usuarioId }: { empresaId: string; permisos: PermisosEfectivos; usuarioId: string }) {
  const repo = await repositorio();
  const ahora = new Date();
  const hoy = diaDe(ahora);
  const ayer = sumarDias(hoy, -1);
  const veOt = puede(permisos, 'ordenes.ver', 'locales_asignados');
  const gestionaTickets = puede(permisos, 'tickets.gestionar', 'locales_asignados');
  const resuelvePedidos = puede(permisos, 'entregas.registrar') || puede(permisos, 'solicitudes.aprobar');
  const revisaInformes = puede(permisos, 'informe_diario.ver', 'locales_asignados');
  const veTurnos = puede(permisos, 'turnos.ver', 'empresa');
  const [ordenes, tickets, pedidos, informesAyer, turnos] = await Promise.all([
    veOt ? repo.ordenes(empresaId, { estados: OT_VIVAS }) : Promise.resolve([]),
    gestionaTickets ? repo.tickets(empresaId, { estados: TICKETS_PENDIENTES }) : Promise.resolve([]),
    resuelvePedidos ? repo.pedidos(empresaId, false).catch(() => []) : Promise.resolve([]),
    revisaInformes
      ? Promise.all([repo.tecnicosDetalle(empresaId), repo.revisionesInforme(empresaId, ayer)]).then(async ([tecnicos, revisiones]) => {
          const revisados = new Set(revisiones.map((r) => r.tecnicoId));
          const pendientes = tecnicos.filter((t) => t.id !== usuarioId && !revisados.has(t.id));
          const informes = await Promise.all(pendientes.map((t) => repo.informeDiario(empresaId, t.id, ayer).catch(() => null)));
          return informes.filter((i) => i && i.ordenes.length + i.tareas.length + i.visitas.length > 0).length;
        })
      : Promise.resolve(null),
    veTurnos ? repo.turnos(empresaId, new Date(ahora.getTime() - 86_400_000).toISOString(), new Date(ahora.getTime() + 86_400_000).toISOString()).catch(() => null) : Promise.resolve(null),
  ]);

  const t = ahora.getTime();
  const abiertas = ordenes.filter((o) => ABIERTAS.includes(o.estado));
  const tarjetas: Tarjeta[] = [];
  if (veOt) {
    const vencidas = abiertas.filter((o) => o.venceEn && new Date(o.venceEn).getTime() < t).length;
    tarjetas.push({ id: 'vencidas', etiqueta: textos.titulos.otVencidas, valor: vencidas, href: '/admin/ordenes?vencidas=1', tono: 'peligro', Icono: AlertTriangle });
  }
  if (gestionaTickets) {
    const sinOt = tickets.filter((x) => x.estado === 'abierto' || x.estado === 'en_revision').length;
    tarjetas.push({ id: 'tickets', etiqueta: textos.etiquetas.ticketsSinOt, valor: sinOt, href: '/admin/tickets?estado=pendientes', tono: 'info', Icono: Ticket });
  }
  if (veOt && puede(permisos, 'ordenes.asignar', 'locales_asignados')) {
    const sinAsignar = ordenes.filter((o) => o.estado === 'nueva').length;
    tarjetas.push({ id: 'sin-asignar', etiqueta: textos.etiquetas.otSinAsignar, valor: sinAsignar, href: '/admin/ordenes?estado=nueva', tono: 'alerta', Icono: UserX });
  }
  if (veOt) {
    const deHoy = abiertas.filter((o) => o.programadaPara && diaDe(o.programadaPara) === hoy).length;
    tarjetas.push({ id: 'hoy', etiqueta: textos.etiquetas.otDeHoy, valor: deHoy, href: '/admin/ordenes?hoy=1', tono: 'info', Icono: Clock });
  }
  if (veOt && puede(permisos, 'ordenes.validar', 'locales_asignados')) {
    const paraValidar = ordenes.filter((o) => o.estado === 'finalizada').length;
    tarjetas.push({ id: 'validar', etiqueta: textos.etiquetas.otParaValidar, valor: paraValidar, href: '/admin/ordenes?estado=finalizada', tono: 'alerta', Icono: ClipboardCheck });
  }
  if (resuelvePedidos) {
    const porResolver = pedidos.filter((p) => p.estado !== 'en_compras' && p.estado !== 'para_retirar').length;
    tarjetas.push({ id: 'pedidos', etiqueta: textos.etiquetas.pedidosPorResolver, valor: porResolver, href: '/admin/solicitudes?ver=resolver', tono: 'alerta', Icono: PackageOpen });
  }
  if (informesAyer !== null) {
    tarjetas.push({ id: 'informes', etiqueta: textos.etiquetas.informesSinRevisar, valor: informesAyer, href: `/admin/informes?dia=${ayer}`, tono: 'alerta', Icono: NotebookText });
  }
  if (turnos) {
    const guardias = [
      ...new Set(
        turnos
          .filter((x) => (x.tipo === 'guardia_activa' || x.tipo === 'guardia_pasiva') && new Date(x.inicio).getTime() <= t && new Date(x.fin).getTime() > t)
          .map((x) => x.usuarioNombre),
      ),
    ];
    tarjetas.push({
      id: 'guardia',
      etiqueta: textos.etiquetas.guardiaHoy,
      valor: guardias.length ? guardias.length : textos.etiquetas.nadieDeGuardia,
      detalle: guardias.join(', ') || undefined,
      href: '/admin/turnos/semana',
      tono: 'neutro',
      Icono: ShieldCheck,
    });
  }
  if (tarjetas.length === 0) return null;
  const pendientes = tarjetas.filter((x) => x.id !== 'guardia' && typeof x.valor === 'number' && x.valor > 0).length;

  return (
    <section aria-labelledby="para-hacer-hoy" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="para-hacer-hoy" className="text-xl font-semibold">{textos.etiquetas.paraHacerHoy}</h2>
        <p className="text-texto-2">{pendientes === 0 ? textos.mensajes.todoAlDia : textos.ayudas.paraHacerHoy}</p>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4">
        {tarjetas.map((x) => {
          const cero = x.valor === 0;
          const urgente = x.tono === 'peligro' && !cero;
          return (
            <li key={x.id}>
              <Link
                href={x.href}
                data-prueba={`hoy-${x.id}`}
                className={cx(
                  'flex h-full min-h-24 items-center gap-4 rounded-lg border p-4 shadow-sm transition-shadow hover:shadow-md',
                  urgente ? 'border-peligro bg-peligro-suave' : 'border-borde bg-fondo',
                )}
              >
                <span aria-hidden="true" className={cx('flex size-11 shrink-0 items-center justify-center rounded-full', cero ? CIRCULO.neutro : CIRCULO[x.tono])}>
                  {cero ? <CheckCircle2 className="size-5" /> : <x.Icono className="size-5" />}
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className={cx('numeros font-semibold leading-tight', typeof x.valor === 'number' ? 'text-3xl' : 'text-xl', cero && 'text-texto-2')}>{x.valor}</span>
                  <span className="font-semibold">{x.etiqueta}</span>
                  {x.detalle ? <span className="truncate text-sm text-texto-2" title={x.detalle}>{x.detalle}</span> : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
