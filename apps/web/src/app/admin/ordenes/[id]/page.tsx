import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { FileText, Package } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, BarraEstados, Insignia, VerFirma, textos } from '@gior/ui';
import { repositorio, type EstadoOrden } from '@/lib/datos';
import { LEJOS_DEL_LOCAL_M, type AsignacionAutomatica, type PasoHistorialOrden, type TipoTurno } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { avisoCercanos, tecnicosCercanos } from '@/lib/cercanos';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ATENCION, ESTADO_ORDEN, ESTADO_SOLICITUD, PRIORIDAD_ORDEN, TIPO_TURNO, cantidadConUnidad, codigoOrden, codigoSolicitud, codigoTicket } from '@/componentes/estados';
import { SeccionArchivos } from '@/componentes/archivos/SeccionArchivos';
import { diaDe, fechaHora } from '@/lib/fechas';
import { AccionesOrden, CancelarOrden } from '../AccionesOrden';
import { Asignacion } from '../Asignacion';
import { SeccionProveedor } from '../SeccionProveedor';
import { sugerirTecnicos } from '../sugerencias';
import { FormularioOrden } from '../FormularioOrden';
import { estadoRespuesta, puedeCompletarFormularios } from '../respuestas';
import { TicketsGenerados } from '@/componentes/formularios/TicketsGenerados';
import { TicketsDeLaOt } from './TicketsDeLaOt';
import { puedeEliminarRecorrida, puedeTerminarRecorrida } from '@/lib/recorridas';
import { EliminarRecorrida } from './EliminarRecorrida';
import { TerminarRecorrida } from './TerminarRecorrida';
import { SeccionConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { FichaReporte } from '@/componentes/tickets/FichaReporte';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';
import { OT_ABIERTAS, TICKETS_PENDIENTES } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Orden de trabajo' };

const CERRADAS: EstadoOrden[] = ['validada', 'cancelada'];
const CON_ASIGNACION: EstadoOrden[] = ['nueva', 'asignada', 'pausada', 'devuelta'];

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 hoja p-5">
      <h2 id={id} className="text-xl font-semibold">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

/** Pasos del flujo normal de una OT para la barra de estados (pausada, devuelta y cancelada se ven con su insignia). */
const FLUJO_OT: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'finalizada', 'validada'];

/** Por qué la eligió el sistema (ADR 029): zona, turno, distancia y carga. */
function motivosAsignacion(a: AsignacionAutomatica) {
  const m: string[] = [a.cobertura === 'local' ? 'cubre el local' : 'cubre todos los locales'];
  if (a.turno && a.turno in TIPO_TURNO) m.push(TIPO_TURNO[a.turno as TipoTurno].texto.toLowerCase());
  if (a.distanciaM !== null)
    m.push(a.distanciaM < 1000 ? `a ${a.distanciaM} m` : `a ${(a.distanciaM / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);
  m.push(a.carga === 1 ? '1 OT abierta' : `${a.carga} OT abiertas`);
  return m.join(' · ');
}

export default async function PaginaOrden({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; estado?: string; formulario?: string; conformidad?: string; subido?: string; quitado?: string; repuesto?: string; recorridaEliminada?: string; recorrida?: string; sumados?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const { id } = await params;
  const { creada, estado: cambioEstado, formulario: formularioEnviado, conformidad: conformidadFirmada, subido, quitado, repuesto, recorridaEliminada, recorrida, sumados } = await searchParams;
  const repo = await repositorio();
  const orden = await repo.orden(empresa.id, id);
  if (!orden) notFound();

  // Alcance amplio (empresa o locales) = coordinación; "propio" = técnico asignado.
  const coordina = (p: Parameters<typeof puede>[1]) => puede(permisos, p, 'locales_asignados');
  const cerrada = CERRADAS.includes(orden.estado);
  const puedeAsignar = coordina('ordenes.asignar') && CON_ASIGNACION.includes(orden.estado);
  const asignaProveedor = coordina('proveedores.asignar');
  const veStock = puede(permisos, 'stock.ver');
  const [areas, tecnicos, historial, formularios, otConformidad, conformidades, archivos, repuestos, cierre, proveedoresOt, proveedores, pedidos] = await Promise.all([
    repo.areas(empresa.id),
    puedeAsignar ? repo.tecnicosDetalle(empresa.id) : Promise.resolve([]),
    repo.historialOrden(empresa.id, id),
    repo.formulariosOrden(empresa.id, id),
    repo.otParaConformidad(empresa.id, id),
    repo.conformidades(empresa.id, id),
    repo.archivos(empresa.id, 'orden', id),
    veStock ? repo.movimientosStock(empresa.id, { otId: id }) : Promise.resolve([]),
    repo.cierreOrden(empresa.id, id),
    repo.proveedoresOrden(empresa.id, id),
    asignaProveedor ? repo.proveedores(empresa.id) : Promise.resolve([]),
    repo.pedidosDeOt(empresa.id, id),
  ]);
  // Recorrida enviada (ADR 114): tickets que salieron de sus respuestas.
  const relevados = formularios.some((f) => f.respuesta?.estado === 'enviada') ? await repo.ticketsRelevados(empresa.id, id) : [];
  // ADR 118: tickets que se resuelven en esta OT y, si no empezó, tickets abiertos del local para sumar.
  const veTickets = puede(permisos, 'tickets.ver');
  const sumaTickets =
    veTickets && (orden.estado === 'nueva' || orden.estado === 'asignada') && coordina('ordenes.crear') && coordina('tickets.gestionar');
  const [deLaOt, delLocal] = await Promise.all([
    veTickets ? repo.tickets(empresa.id, { otId: orden.id }) : Promise.resolve([]),
    sumaTickets ? repo.tickets(empresa.id, { localId: orden.localId, estados: TICKETS_PENDIENTES }) : Promise.resolve([]),
  ]);
  const ticketsOt = deLaOt.sort((a, b) => a.numero - b.numero);
  const ticketsParaSumar = delLocal.map((t) => ({ id: t.id, nombre: `${codigoTicket(t.numero)} · ${t.titulo}` }));
  // ADR 138: lo que contó el local, igual que lo ve el técnico en la app.
  const idOrigen = orden.ticketId ?? ticketsOt[0]?.id ?? null;
  const ticketOrigen = veTickets && idOrigen ? await repo.ticket(empresa.id, idOrigen) : null;
  // Repuestos usados (ADR 076): egresos de stock cargados a esta OT.
  const usados = repuestos.filter((m) => m.tipo === 'egreso');
  const cercanos = puedeAsignar ? await tecnicosCercanos(repo, empresa.id, permisos, orden) : null;
  // Para sugerir técnicos (ADR 058): turnos alrededor del momento de la OT y OT abiertas de cada uno.
  const momento = orden.programadaPara ? new Date(orden.programadaPara) : new Date();
  const [turnosAsignacion, ordenesAsignacion] = puedeAsignar
    ? await Promise.all([
        puede(permisos, 'turnos.ver', 'empresa')
          ? repo.turnos(empresa.id, new Date(momento.getTime() - 86_400_000).toISOString(), new Date(momento.getTime() + 86_400_000).toISOString())
          : Promise.resolve(null),
        repo.ordenes(empresa.id, { estados: OT_ABIERTAS }),
      ])
    : [null, []];
  const cuadrillas =
    puedeAsignar && diaDe(momento) === diaDe(new Date()) && puede(permisos, 'cuadrillas.gestionar', 'locales_asignados')
      ? await repo.cuadrillasDelDia(empresa.id, diaDe(momento))
      : null;
  const completa = puedeCompletarFormularios(orden, sesion.usuarioId, permisos);
  // Por qué está pausada, devuelta o cancelada: se ve aunque el historial esté cerrado (ADR 162).
  const porQue = historial[0]?.a === orden.estado && historial[0].motivo ? historial[0] : null;
  const acciones: Array<'validada' | 'devuelta' | 'cancelada'> = [];
  if (orden.estado === 'finalizada' && coordina('ordenes.validar')) acciones.push('validada', 'devuelta');
  if ((orden.estado === 'nueva' || orden.estado === 'asignada') && coordina('ordenes.crear')) acciones.push('cancelada');
  const principales = acciones.filter((a) => a !== 'cancelada');
  const estado = ESTADO_ORDEN[orden.estado];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const automatica =
    orden.asignacionAutomatica && orden.asignados.some((a) => a.id === orden.asignacionAutomatica!.usuarioId) ? orden.asignacionAutomatica : null;

  // El supervisor regional no saca a los que puso coordinación (ADR 165).
  const deOtros = puedeAsignar && !puede(permisos, 'ordenes.asignar', 'empresa') ? orden.asignados.filter((a) => !tecnicos.some((t) => t.id === a.id)) : [];
  const seccionAsignacion = (
        <Seccion key="asignacion" id="asignacion" titulo={textos.titulos.asignacion}>
          {puedeAsignar ? (
            <Asignacion
              orden={{ id: orden.id, version: orden.version, asignados: orden.asignados }}
              tecnicos={sugerirTecnicos(tecnicos, { orden, areas, turnos: turnosAsignacion, ordenes: ordenesAsignacion })}
              cuadrillas={cuadrillas}
              deOtros={deOtros}
              {...(cercanos ? { cercanos: { lista: cercanos.lista, aviso: avisoCercanos(cercanos) } } : {})}
            />
          ) : orden.asignados.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinAsignados}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {orden.asignados.map((a) => (
                <li key={a.id}>
                  {a.nombre}
                  {a.principal ? <span className="text-texto-2"> ({textos.etiquetas.principal.toLowerCase()})</span> : null}
                </li>
              ))}
            </ul>
          )}
          {automatica ? (
            <p className="text-sm">
              <span className="font-semibold">{textos.mensajes.asignadaSistema}:</span> {motivosAsignacion(automatica)}
            </p>
          ) : null}
          {!cerrada && (orden.asignados.length > 0 || !orden.proveedor) ? <p className="text-sm text-texto-2">{textos.mensajes.ejecucionEnApp}</p> : null}
        </Seccion>
  );
  // Proveedor (ADR 164): al lado de los técnicos, para quien asigna; los demás lo ven solo si va o fue alguno.
  const seccionProveedor = (asignaProveedor && CON_ASIGNACION.includes(orden.estado)) || proveedoresOt.length > 0 ? (
        <Seccion key="proveedor" id="proveedor" titulo={textos.proveedores.seccion}>
          <SeccionProveedor
            key={`proveedor-${orden.version}`}
            orden={{ id: orden.id, version: orden.version, estado: orden.estado, titulo: orden.titulo, localNombre: orden.localNombre, areaId: orden.areaId }}
            deLaOt={proveedoresOt}
            proveedores={proveedores}
            areas={areas.map((a) => ({ id: a.id, nombre: a.nombre }))}
            puedeAsignar={asignaProveedor && CON_ASIGNACION.includes(orden.estado)}
            administra={puede(permisos, 'proveedores.administrar')}
          />
        </Seccion>
  ) : null;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={`${codigoOrden(orden.numero)} · ${orden.titulo}`}
        acciones={
          <BotonEnlace href={`/admin/ordenes/${orden.id}/informe`} variante="secundario" icono={<FileText className="size-5" />}>
            {textos.botones.informePdf}
          </BotonEnlace>
        }
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            {/* El estado del flujo normal ya se ve en la barra de estados: no se repite (ADR 183). */}
            {FLUJO_OT.includes(orden.estado) ? null : <Insignia tono={estado.tono}>{estado.texto}</Insignia>}
            <Insignia tono={prioridad.tono}>{prioridad.texto}</Insignia>
            {orden.atencion === 'inmediata' ? <Insignia tono={ATENCION.inmediata.tono}>{textos.estados.inmediata}</Insignia> : null}
            <span>{orden.localNombre}</span>
            {orden.planId && (puede(permisos, 'planes.ver') || puede(permisos, 'planes.administrar')) ? (
              <Link href={`/admin/planes/${orden.planId}`} className="text-marca underline underline-offset-4">
                {textos.botones.verPlan}
              </Link>
            ) : null}
            {orden.ticketId ? (
              <Link href={`/admin/tickets/${orden.ticketId}`} className="text-marca underline underline-offset-4">
                {textos.botones.verTicket}
              </Link>
            ) : null}
          </span>
        }
      />
      {FLUJO_OT.includes(orden.estado) ? (
        <BarraEstados
          etiqueta={textos.etiquetas.estadoOt}
          actual={orden.estado}
          pasos={FLUJO_OT.map((e) => ({ id: e, texto: ESTADO_ORDEN[e].texto }))}
        />
      ) : null}
      {creada === 'sin-formulario' ? (
        <Alerta tono="alerta">{textos.mensajes.formularioNoAgregado}</Alerta>
      ) : creada === 'para-asignar' && orden.estado === 'nueva' ? (
        <Alerta tono="exito">{textos.mensajes.ordenParaAsignar}</Alerta>
      ) : creada === 'sin-asignar' ? (
        <Alerta tono="alerta">{textos.mensajes.ordenCreadaSinAsignar}</Alerta>
      ) : creada ? (
        <Alerta tono="exito">{textos.mensajes.ordenCreada}</Alerta>
      ) : null}
      {cambioEstado ? (
        <Alerta tono="exito">
          {cambioEstado in ESTADO_ORDEN
            ? `${textos.mensajes.otQuedo} ${ESTADO_ORDEN[cambioEstado as keyof typeof ESTADO_ORDEN].texto}.`
            : textos.mensajes.estadoCambiado}
        </Alerta>
      ) : null}
      {formularioEnviado ? <Alerta tono="exito">{textos.mensajes.formularioEnviado}</Alerta> : null}
      {recorrida ? <Alerta tono="exito">{textos.mensajes.recorridaTerminada}</Alerta> : null}
      {recorridaEliminada ? <Alerta tono="exito">{textos.mensajes.recorridaEliminada}</Alerta> : null}
      {sumados ? <Alerta tono="exito">{textos.mensajes.ticketsSumados}</Alerta> : null}
      {relevados.length > 0 ? <TicketsGenerados tickets={relevados} /> : null}
      {ticketsOt.length > 1 || ticketsParaSumar.length > 0 ? (
        <TicketsDeLaOt
          ordenId={orden.id}
          tickets={ticketsOt.map((t) => ({ id: t.id, numero: t.numero, titulo: t.titulo, estado: t.estado }))}
          paraSumar={ticketsParaSumar}
        />
      ) : null}
      {cerrada ? <Alerta tono="info">{textos.mensajes.ordenCerrada}</Alerta> : null}

      {puedeTerminarRecorrida(orden, sesion.usuarioId, formularios.map((f) => f.respuesta)) ? <TerminarRecorrida ordenId={orden.id} version={orden.version} /> : null}

      {/* ADR 183: orden fijo, igual en todas las OT: lo que hay que hacer, técnicos y datos, lo que contó el local,
          equipos y formularios, repuestos, cierre, fotos e historial (sin comentarios: va todo en la descripción, ADR 191). Cancelar va al pie, discreto. */}
      {principales.length > 0 ? (
        <Seccion id="acciones" titulo={textos.titulos.acciones}>
          <AccionesOrden id={orden.id} version={orden.version} disponibles={principales} />
        </Seccion>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          {seccionAsignacion}
          {seccionProveedor}
        </div>
        <Seccion id="datos" titulo={textos.titulos.datosOrden}>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            {[
              [textos.etiquetas.creada, fechaHora(orden.creadoEn)],
              [textos.etiquetas.iniciada, fechaHora(orden.iniciadaEn)],
              [textos.etiquetas.finalizada, fechaHora(orden.finalizadaEn)],
            ].map(([t, v]) => (
              <div key={t} className="flex flex-col">
                <dt className="text-texto-2">{t}</dt>
                <dd className="font-semibold">{v || '—'}</dd>
              </div>
            ))}
          </dl>
          <FormularioOrden
            orden={orden}
            areas={areas.filter((a) => a.activo || a.id === orden.areaId).map((a) => ({ id: a.id, nombre: a.nombre }))}
            editable={!cerrada && coordina('ordenes.crear')}
          />
        </Seccion>
      </div>

      {ticketOrigen?.reporte ? <FichaReporte reporte={ticketOrigen.reporte} /> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion id="equipos" titulo={textos.titulos.equiposOrden}>
          {orden.equipos.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinEquiposOrden}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {orden.equipos.map((e) => (
                <li key={e.id}>
                  <Link href={`/admin/equipos/${e.id}`} className="font-semibold text-marca underline underline-offset-4 [overflow-wrap:anywhere]">
                    {e.codigo} · {e.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
        <Seccion id="formularios" titulo={textos.titulos.formulariosOrden}>
          {formularios.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinFormulariosOrden}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {formularios.map((f) => {
                const estado = estadoRespuesta(f.respuesta);
                const enviada = f.respuesta?.estado === 'enviada';
                return (
                  <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
                      <span className="font-semibold [overflow-wrap:anywhere]">{f.nombre}</span>
                      <span className="flex flex-wrap items-center gap-2">
                        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                        {f.respuesta?.noConforme ? <Insignia tono="peligro">{textos.estados.conFallas}</Insignia> : null}
                        <span className="text-sm text-texto-2">
                          {textos.etiquetas.version} {f.versionNumero}
                        </span>
                      </span>
                    </div>
                    <BotonEnlace
                      href={`/admin/ordenes/${orden.id}/formularios/${encodeURIComponent(f.id)}`}
                      variante={completa && !enviada ? 'principal' : 'secundario'}
                      tamano="compacto"
                    >
                      {completa && !enviada ? textos.botones.completar : textos.botones.verRespuestas}
                    </BotonEnlace>
                  </li>
                );
              })}
            </ul>
          )}
        </Seccion>
      </div>

      {/* Lo que se pidió para esta OT, un renglón por material, igual que en la app (ADR 199). */}
      {pedidos.length > 0 ? (
        <Seccion id="pedidos" titulo={textos.titulos.materialesPedidos}>
          <ul className="flex flex-col divide-y divide-borde">
            {pedidos.flatMap((p) =>
              p.items.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 basis-48 flex-col">
                    <span className="font-semibold [overflow-wrap:anywhere]">
                      <span className="numeros">{cantidadConUnidad(i.cantidad, i.unidad)}</span> · {i.descripcion}
                    </span>
                    {i.observaciones ? <span className="text-sm text-texto-2 [overflow-wrap:anywhere]">{i.observaciones}</span> : null}
                  </div>
                  <Insignia tono={ESTADO_SOLICITUD[p.estado].tono}>{ESTADO_SOLICITUD[p.estado].texto}</Insignia>
                  {p.urgente ? <Insignia tono="peligro">{textos.estados.urgente}</Insignia> : null}
                  <Link href={`/admin/solicitudes/${encodeURIComponent(p.id)}`} className="inline-flex min-h-11 items-center text-marca underline underline-offset-4">
                    {codigoSolicitud(p.numero)}
                  </Link>
                </li>
              )),
            )}
          </ul>
        </Seccion>
      ) : null}

      {veStock ? (
        <Seccion id="repuestos" titulo={textos.titulos.repuestosUsados}>
          {repuesto ? <Alerta tono="exito">{textos.mensajes.repuestoRegistrado}</Alerta> : null}
          {usados.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinRepuestosOt}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {usados.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1 first:pt-0 last:pb-0">
                  <Link href={`/admin/stock/articulos/${m.articuloId}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 [overflow-wrap:anywhere]">
                    {m.articuloNombre}
                  </Link>
                  <span className="tabular-nums">
                    {(-m.cantidad).toLocaleString('es-AR', { maximumFractionDigits: 2 })} {m.unidad}
                  </span>
                  <span className="text-sm text-texto-2">
                    {m.depositoNombre} · {fechaHora(m.creadoEn)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {puede(permisos, 'stock.mover') && !cerrada ? (
            <div className="mt-4">
              <BotonEnlace href={`/admin/stock/movimiento?ot=${orden.id}`} variante="secundario" tamano="compacto" icono={<Package className="size-5" />}>
                {textos.botones.registrarRepuesto}
              </BotonEnlace>
            </div>
          ) : null}
        </Seccion>
      ) : null}

      {cierre ? (
        <Seccion id="cierre" titulo={textos.titulos.cierreOt}>
          <p className="text-texto-2">
            {cierre.tecnicoNombre} · <span className="numeros">{fechaHora(cierre.fecha)}</span>
          </p>
          {cierre.comentario ? (
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold">{textos.titulos.comentariosTrabajo}</h3>
              <p className="whitespace-pre-line [overflow-wrap:anywhere]">{cierre.comentario}</p>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold">{textos.titulos.materialesUsados}</h3>
            {cierre.materiales.length ? (
              <ul className="flex flex-col divide-y divide-borde">
                {cierre.materiales.map((m, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <span className="numeros font-semibold">
                      {String(m.cantidad).replace('.', ',')} {m.unidad}
                    </span>
                    <span className="[overflow-wrap:anywhere]">{m.descripcion}</span>
                    {m.deLoEntregado ? <Insignia tono="neutro">{textos.etiquetas.entregado}</Insignia> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-texto-2">—</p>
            )}
          </div>
          {cierre.motivoSinFirma ? (
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold">{textos.etiquetas.sinFirmaLocal}</h3>
              <p className="[overflow-wrap:anywhere]">{cierre.motivoSinFirma}</p>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold">{textos.titulos.firmaTecnico}</h3>
            <div className="max-w-sm rounded-md border border-borde bg-white p-2">
              <VerFirma trazos={cierre.firmaTecnico} etiqueta={`${textos.etiquetas.firma}: ${cierre.tecnicoNombre}`} />
            </div>
          </div>
        </Seccion>
      ) : null}

      {otConformidad && orden.estado !== 'cancelada' ? (
        <SeccionConformidad
          ordenId={orden.id}
          ot={otConformidad}
          conformidades={conformidades}
          volverA={`/admin/ordenes/${orden.id}`}
          // En la OT firma el encargado en el celular del técnico asignado.
          enDispositivoTecnico={!puede(permisos, 'tickets.firmar_conformidad', 'locales_asignados')}
          firmada={!!conformidadFirmada}
        />
      ) : null}

      <SeccionArchivos entidad="orden" entidadId={orden.id} archivos={archivos} puedeSubir={!['cancelada', 'validada'].includes(orden.estado)} subido={!!subido} quitado={!!quitado} />

      <HistorialPlegable
        titulo={textos.titulos.historial}
        cantidad={historial.length}
        resumen={
          porQue ? (
            <>
              <Insignia tono={ESTADO_ORDEN[porQue.a].tono}>{ESTADO_ORDEN[porQue.a].texto}</Insignia>
              <span className="min-w-0 [overflow-wrap:anywhere]">{porQue.motivo}</span>
            </>
          ) : null
        }
      >
        <ol className="flex flex-col gap-3">
          {historial.map((h) => (
            <li key={h.id} className="flex flex-col gap-1 border-l-4 border-marca pl-3">
              <span className="flex flex-wrap items-center gap-2">
                {h.de ? (
                  <>
                    <Insignia tono={ESTADO_ORDEN[h.de].tono}>{ESTADO_ORDEN[h.de].texto}</Insignia>
                    <span aria-hidden="true">→</span>
                  </>
                ) : null}
                <Insignia tono={ESTADO_ORDEN[h.a].tono}>{ESTADO_ORDEN[h.a].texto}</Insignia>
              </span>
              <span className="text-sm text-texto-2">
                {fechaHora(h.fecha)}
                {h.por ? ` · ${h.por}` : ''}
              </span>
              {h.horaCelular ? (
                <p className="text-sm">
                  <Insignia tono="neutro">{textos.estados.sinSenal}</Insignia>
                  {` ${textos.etiquetas.hechoALas} ${fechaHora(h.horaCelular)}`}
                </p>
              ) : null}
              {h.motivo ? <p className="[overflow-wrap:anywhere]">{h.motivo}</p> : null}
              {h.ubicacion ? <UbicacionPaso u={h.ubicacion} /> : null}
            </li>
          ))}
        </ol>
      </HistorialPlegable>

      {acciones.includes('cancelada') ? <CancelarOrden id={orden.id} version={orden.version} /> : null}

      {puedeEliminarRecorrida(orden, sesion.usuarioId, formularios.some((f) => f.respuesta?.estado === 'enviada')) ? (
        <EliminarRecorrida ordenId={orden.id} version={orden.version} />
      ) : null}
    </div>
  );
}

/** Dónde estaba el técnico en ese paso (ADR 060), con enlace al mapa. */
function UbicacionPaso({ u }: { u: NonNullable<PasoHistorialOrden['ubicacion']> }) {
  const lejos = u.distanciaLocalM !== null && u.distanciaLocalM > LEJOS_DEL_LOCAL_M;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="text-texto-2">{textos.etiquetas.ubicacion}:</span>
      {u.distanciaLocalM !== null ? (
        lejos ? (
          <Insignia tono="alerta">{`${textos.estados.lejosDelLocal} (${metros(u.distanciaLocalM)})`}</Insignia>
        ) : (
          <span>{`${textos.etiquetas.aDelLocal} ${metros(u.distanciaLocalM)} ${textos.etiquetas.delLocal}`}</span>
        )
      ) : (
        <span className="numeros">{`${u.lat.toFixed(5)}, ${u.lng.toFixed(5)}`}</span>
      )}
      <a
        href={`https://www.openstreetmap.org/?mlat=${u.lat}&mlon=${u.lng}#map=18/${u.lat}/${u.lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4"
      >
        {textos.botones.verEnMapa}
      </a>
    </p>
  );
}

const metros = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km` : `${m} m`);
