import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HandHelping } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio, type AccionSolicitud, type Solicitud } from '@/lib/datos';
import { faltaItem } from '@/lib/datos/tipos';
import Link from '@/componentes/Enlace';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { CATEGORIA_SOLICITUD, ESTADO_SOLICITUD, TIPO_ENTREGA_HERRAMIENTA, cantidadConUnidad, codigoEntrega, codigoSolicitud, estadoDeEntrega } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { SeccionArchivos } from '@/componentes/archivos/SeccionArchivos';
import { AccionesSolicitud, DerivarSolicitud, EntregarHerramientaSolicitud, PrepararEntrega } from '../AccionesSolicitud';

export const metadata: Metadata = { title: 'Solicitud' };

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Qué botones mostrar (lo mismo que controla public.cambiar_estado_solicitud). */
function accionesPosibles(s: Solicitud, yo: string, p: { aprueba: boolean; apruebo: boolean; compras: boolean; panol: boolean }): AccionSolicitud[] {
  const propia = s.solicitanteId === yo || s.paraId === yo;
  const abierta = !['entregada', 'rechazada', 'cancelada'].includes(s.estado);
  const a: AccionSolicitud[] = [];
  if (s.estado === 'nueva' && p.apruebo) a.push('aprobar');
  if (s.estado === 'en_compras' && p.compras) a.push('a_panol');
  if (s.estado === 'en_panol' && p.panol) a.push('a_compras');
  if (abierta && (propia || p.aprueba || p.compras || p.panol)) a.push('comentar');
  if ((s.estado === 'nueva' && p.aprueba) || (s.estado === 'en_compras' && p.compras) || (s.estado === 'en_panol' && p.panol)) a.push('rechazar');
  if (['nueva', 'en_compras', 'en_panol'].includes(s.estado) && propia) a.push('cancelar');
  return a;
}

export default async function PaginaSolicitud({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; actualizada?: string; preparada?: string; subido?: string; quitado?: string; herramienta?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const repo = await repositorio();
  const s = await repo.solicitud(empresa.id, id);
  if (!s) notFound();
  const aprueba = puede(permisos, 'solicitudes.aprobar');
  const p = {
    aprueba,
    apruebo: aprueba && s.estado === 'nueva' ? await repo.puedoAprobarSolicitud(empresa.id, s.id) : false,
    compras: puede(permisos, 'solicitudes.gestionar_area'),
    panol: puede(permisos, 'entregas.registrar'),
  };
  const veStock = puede(permisos, 'stock.ver');
  const prepara = p.panol && s.estado === 'en_panol';
  const deriva = ['en_panol', 'en_compras'].includes(s.estado)
    && (p.aprueba || (s.estado === 'en_panol' && p.panol) || (s.estado === 'en_compras' && p.compras));
  // Herramientas con código: el pañol las entrega desde la solicitud y quien la recibe firma (ADR 097).
  const daHerramientas = prepara && s.categoria === 'herramienta' && puede(permisos, 'herramientas.administrar');
  const [saldos, depositos, sitios, areas, archivos, herramientas] = await Promise.all([
    veStock ? repo.saldosStock(empresa.id) : Promise.resolve([]),
    veStock || prepara ? repo.depositos(empresa.id) : Promise.resolve([]),
    prepara ? repo.sitios(empresa.id) : Promise.resolve([]),
    deriva ? repo.areasSolicitud(empresa.id) : Promise.resolve([]),
    repo.archivos(empresa.id, 'solicitud', s.id),
    daHerramientas ? repo.herramientas(empresa.id) : Promise.resolve([]),
  ]);
  const disponibles = herramientas
    .filter((h) => h.estado === 'disponible')
    .map((h) => ({ id: h.id, nombre: `${h.codigo} · ${h.nombre}`, modalidad: h.modalidad, plazoDias: h.plazoDias }));
  // Con control de stock, el pañol elige de qué depósito sale (ADR 096).
  const depositosEntrega = empresa.usaStock && s.items.some((i) => i.articuloId)
    ? depositos.filter((d) => d.activo && d.tipo !== 'movil_tecnico').map((d) => ({ id: d.id, nombre: d.nombre }))
    : [];
  const enPanol = new Set(depositos.filter((d) => d.activo && d.tipo !== 'movil_tecnico').map((d) => d.id));
  const disponible = (articuloId: string) =>
    saldos.filter((x) => x.articuloId === articuloId && enPanol.has(x.depositoId)).reduce((t, x) => t + x.cantidad, 0);
  const faltaStock = veStock && s.estado === 'nueva' && s.items.some((i) => !i.articuloId || disponible(i.articuloId) < i.cantidad);
  const acciones = accionesPosibles(s, sesion.usuarioId, p);
  const reservado = s.items.some((i) => i.reservada > 0);
  // Entregas parciales (ADR 128): por renglón, cuánto se entregó, cuánto está en camino y cuánto falta.
  const conEntregas = s.entregas.length > 0;
  const porEntregar = s.items.filter((i) => faltaItem(i) > 0);
  const veEntregas = puede(permisos, 'entregas.ver') || p.panol;
  const aviso = q.creada ? textos.mensajes.solicitudCreada : q.herramienta ? textos.mensajes.herramientaEntregada : q.preparada ? textos.mensajes.entregaPreparada : q.actualizada ? textos.mensajes.solicitudActualizada : null;
  const e = ESTADO_SOLICITUD[s.estado];

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={`${codigoSolicitud(s.numero)} · ${s.tipoNombre ?? CATEGORIA_SOLICITUD[s.categoria]}`}
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            {s.urgente ? <Insignia tono="peligro">{textos.estados.urgente}</Insignia> : null}
            <Insignia tono={e.tono}>{e.texto}</Insignia>
          </div>
        }
      />
      {aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
      {faltaStock ? <Alerta tono="alerta">{textos.mensajes.faltaStock}</Alerta> : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="datos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="datos" className="text-xl font-semibold">{textos.etiquetas.queSePide}</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta={textos.etiquetas.paraQuien}>{s.paraNombre}</Dato>
            <Dato etiqueta={textos.etiquetas.pedidoPor}>
              {s.solicitanteNombre} · {fechaHora(s.creadoEn)}
            </Dato>
            {s.areaNombre ? <Dato etiqueta={textos.etiquetas.area}>{s.areaNombre}</Dato> : null}
            {s.localNombre ? <Dato etiqueta={textos.etiquetas.local}>{s.localNombre}</Dato> : null}
            {s.motivo ? <Dato etiqueta={textos.etiquetas.motivo}>{s.motivo}</Dato> : null}
          </dl>
          <ul className="flex flex-col divide-y divide-borde">
            {s.items.map((i, n) => (
              <li key={n} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <span className="numeros font-semibold">{cantidadConUnidad(i.cantidad, i.unidad)}</span>
                <span className="min-w-0 flex-1 basis-40">
                  {i.descripcion}
                  {i.talle ? ` · ${textos.etiquetas.talle} ${i.talle}` : ''}
                </span>
                {conEntregas && i.entregada > 0 ? (
                  <Insignia tono="exito">{`${textos.etiquetas.entregado}: ${cantidadConUnidad(i.entregada, i.unidad)}`}</Insignia>
                ) : null}
                {conEntregas && i.enCamino > 0 ? (
                  <Insignia tono="info">{`${textos.etiquetas.enCamino}: ${cantidadConUnidad(i.enCamino, i.unidad)}`}</Insignia>
                ) : null}
                {conEntregas && faltaItem(i) > 0 ? (
                  <Insignia tono="alerta">{`${textos.etiquetas.falta}: ${cantidadConUnidad(faltaItem(i), i.unidad)}`}</Insignia>
                ) : null}
                {i.reservada > 0 ? (
                  <Insignia tono="info">{`${textos.estados.reservado}: ${cantidadConUnidad(i.reservada, i.unidad)}`}</Insignia>
                ) : null}
                {veStock && i.articuloId ? (
                  <span className="numeros text-sm text-texto-2">
                    {textos.etiquetas.enPanolStock}: {cantidadConUnidad(disponible(i.articuloId), i.unidad)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {reservado && s.estado === 'en_panol' ? <p className="text-sm text-texto-2">{textos.ayudas.stockReservado}</p> : null}
          {conEntregas ? (
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">{textos.titulos.entregasDeSolicitud}</h3>
              <ul className="flex flex-col gap-2">
                {s.entregas.map((en) => (
                  <li key={en.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {veEntregas ? (
                      <Link href={`/admin/entregas/${encodeURIComponent(en.id)}`} className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                        {codigoEntrega(en.numero)}
                      </Link>
                    ) : (
                      <span className="numeros font-semibold">{codigoEntrega(en.numero)}</span>
                    )}
                    <Insignia tono={estadoDeEntrega(en).tono}>{estadoDeEntrega(en).texto}</Insignia>
                    <span className="numeros text-sm text-texto-2">{fechaHora(en.creadoEn)}</span>
                    <span className="min-w-0 flex-1 basis-full [overflow-wrap:anywhere] text-sm">
                      {en.items
                        .map((x) => {
                          const i = s.items.find((y) => y.id === x.itemId);
                          return i ? `${cantidadConUnidad(x.cantidad, i.unidad)} ${i.descripcion}` : '';
                        })
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : s.entregaId && veEntregas ? (
            <div>
              <BotonEnlace href={`/admin/entregas/${encodeURIComponent(s.entregaId)}`} variante="secundario" icono={<HandHelping className="size-5" />}>
                {textos.botones.verEntrega}
              </BotonEnlace>
            </div>
          ) : null}
          {s.herramientas.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">{textos.titulos.herramientasEntregadas}</h3>
              <ul className="flex flex-col gap-1">
                {s.herramientas.map((h) => (
                  <li key={h.asignacionId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="numeros font-semibold">{h.codigo}</span>
                    <span className="min-w-0 flex-1 basis-40">{h.nombre}</span>
                    <Insignia tono={h.devuelta ? 'neutro' : 'info'}>{h.devuelta ? textos.estados.devuelta : TIPO_ENTREGA_HERRAMIENTA[h.modalidad]}</Insignia>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="historial" className="hoja flex flex-col gap-4 p-5">
          <h2 id="historial" className="text-xl font-semibold">{textos.titulos.historial}</h2>
          <ol className="flex flex-col divide-y divide-borde">
            {s.historial.map((h, n) => (
              <li key={n} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Insignia tono={ESTADO_SOLICITUD[h.estado].tono}>{ESTADO_SOLICITUD[h.estado].texto}</Insignia>
                  <span className="numeros text-sm text-texto-2">{fechaHora(h.creadoEn)}</span>
                  <span className="text-sm text-texto-2">{h.usuarioNombre}</span>
                </div>
                {h.comentario ? <p className="[overflow-wrap:anywhere]">{h.comentario}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {daHerramientas ? (
        <section aria-labelledby="entregar-herramienta" className="hoja flex flex-col gap-4 p-5">
          <h2 id="entregar-herramienta" className="text-xl font-semibold">{textos.titulos.entregarHerramienta}</h2>
          {disponibles.length > 0 ? (
            <EntregarHerramientaSolicitud id={s.id} version={s.version} paraNombre={s.paraNombre} herramientas={disponibles} />
          ) : (
            <p className="text-texto-2">{textos.mensajes.sinHerramientasDisponibles}</p>
          )}
        </section>
      ) : null}
      {p.panol && s.estado === 'en_panol' && porEntregar.length > 0 ? (
        <section aria-labelledby="preparar" className="hoja flex flex-col gap-4 p-5">
          <h2 id="preparar" className="text-xl font-semibold">{textos.botones.prepararEntrega}</h2>
          <PrepararEntrega
            id={s.id}
            version={s.version}
            sitios={sitios.filter((x) => x.activo).map((x) => ({ id: x.id, nombre: x.nombre }))}
            depositos={depositosEntrega}
            items={porEntregar.map((i) => ({
              id: i.id,
              descripcion: `${i.descripcion}${i.talle ? ` · ${textos.etiquetas.talle} ${i.talle}` : ''}`,
              unidad: i.unidad,
              falta: faltaItem(i),
            }))}
          />
        </section>
      ) : null}
      {deriva && areas.some((a) => a.activo && a.id !== s.areaId) ? (
        <section aria-labelledby="derivar" className="hoja flex flex-col gap-4 p-5">
          <h2 id="derivar" className="text-xl font-semibold">{textos.botones.pasarAOtraArea}</h2>
          <DerivarSolicitud
            id={s.id}
            version={s.version}
            areas={areas.filter((a) => a.activo && a.id !== s.areaId).map((a) => ({ id: a.id, nombre: a.nombre }))}
          />
        </section>
      ) : null}
      {acciones.length > 0 ? (
        <section aria-labelledby="acciones" className="hoja flex flex-col gap-4 p-5">
          <h2 id="acciones" className="text-xl font-semibold">{textos.titulos.acciones}</h2>
          {p.aprueba && !p.apruebo && s.estado === 'nueva' && s.solicitanteId === sesion.usuarioId ? (
            <p className="text-texto-2">{textos.ayudas.apruebaOtro}</p>
          ) : null}
          <AccionesSolicitud id={s.id} version={s.version} acciones={acciones} />
        </section>
      ) : null}
      <SeccionArchivos
        entidad="solicitud"
        entidadId={s.id}
        archivos={archivos}
        puedeSubir={!['entregada', 'rechazada', 'cancelada'].includes(s.estado)}
        subido={!!q.subido}
        quitado={!!q.quitado}
      />
    </div>
  );
}
