import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, BarraEstados, Insignia, textos } from '@gior/ui';
import { repositorio, type EstadoOrden } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { AccionesOrden } from '../AccionesOrden';
import { Asignacion } from '../Asignacion';
import { sugerirTecnicos } from '../sugerencias';
import { FormularioOrden } from '../FormularioOrden';
import { NuevoComentario } from '../NuevoComentario';

export const metadata: Metadata = { title: 'Orden de trabajo' };

const CERRADAS: EstadoOrden[] = ['validada', 'cancelada'];
const CON_ASIGNACION: EstadoOrden[] = ['nueva', 'asignada', 'pausada', 'devuelta'];

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 hoja p-5">
      <h2 id={id} className="text-xl font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

/** Pasos del flujo normal de una OT para la barra de estados (pausada, devuelta y cancelada se ven con su insignia). */
const FLUJO_OT: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'finalizada', 'validada'];

export default async function PaginaOrden({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; estado?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const { id } = await params;
  const { creada, estado: cambioEstado } = await searchParams;
  const repo = await repositorio();
  const orden = await repo.orden(empresa.id, id);
  if (!orden) notFound();

  // Alcance amplio (empresa o locales) = coordinación; "propio" = técnico asignado.
  const coordina = (p: Parameters<typeof puede>[1]) => puede(permisos, p, 'locales_asignados');
  const cerrada = CERRADAS.includes(orden.estado);
  const puedeAsignar = coordina('ordenes.asignar') && CON_ASIGNACION.includes(orden.estado);
  const [areas, tecnicos, historial, comentarios] = await Promise.all([
    repo.areas(empresa.id),
    puedeAsignar ? repo.tecnicosDetalle(empresa.id) : Promise.resolve([]),
    repo.historialOrden(empresa.id, id),
    repo.comentariosOrden(empresa.id, id),
  ]);
  const acciones: Array<'validada' | 'devuelta' | 'cancelada'> = [];
  if (orden.estado === 'finalizada' && coordina('ordenes.validar')) acciones.push('validada', 'devuelta');
  if ((orden.estado === 'nueva' || orden.estado === 'asignada') && coordina('ordenes.crear')) acciones.push('cancelada');
  const estado = ESTADO_ORDEN[orden.estado];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/ordenes" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={`${codigoOrden(orden.numero)} · ${orden.titulo}`}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Insignia tono={estado.tono}>{estado.texto}</Insignia>
            <Insignia tono={prioridad.tono}>{prioridad.texto}</Insignia>
            <span>{orden.localNombre}</span>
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
      {creada ? <Alerta tono="exito">{textos.mensajes.ordenCreada}</Alerta> : null}
      {cambioEstado ? <Alerta tono="exito">{textos.mensajes.estadoCambiado}</Alerta> : null}
      {cerrada ? <Alerta tono="info">{textos.mensajes.ordenCerrada}</Alerta> : null}

      {acciones.length > 0 ? (
        <Seccion id="acciones" titulo={textos.titulos.acciones}>
          <AccionesOrden id={orden.id} version={orden.version} disponibles={acciones} />
        </Seccion>
      ) : null}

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

      <Seccion id="asignacion" titulo={textos.titulos.asignacion}>
        {puedeAsignar ? (
          <Asignacion orden={{ id: orden.id, version: orden.version, asignados: orden.asignados }} tecnicos={sugerirTecnicos(tecnicos, orden, areas)} />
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
        {!cerrada ? <p className="text-sm text-texto-2">{textos.mensajes.ejecucionEnApp}</p> : null}
      </Seccion>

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
          {orden.formularios.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinFormulariosOrden}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {orden.formularios.map((f) => (
                <li key={f.id} className="[overflow-wrap:anywhere]">
                  {puede(permisos, 'formularios.ver') ? (
                    <Link href={`/admin/formularios/${f.id}`} className="font-semibold text-marca underline underline-offset-4">
                      {f.nombre}
                    </Link>
                  ) : (
                    <span className="font-semibold">{f.nombre}</span>
                  )}
                  <span className="text-texto-2">
                    {' '}
                    · {textos.etiquetas.version} {f.version}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <Seccion id="comentarios" titulo={textos.titulos.comentarios}>
        {comentarios.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinComentarios}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {comentarios.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 border-l-4 border-borde pl-3">
                <span className="flex flex-wrap items-center gap-2 text-sm text-texto-2">
                  <span className="font-semibold text-texto">{c.por ?? '—'}</span>
                  <span>{fechaHora(c.fecha)}</span>
                  {c.interno ? <Insignia tono="alerta">{textos.estados.interno}</Insignia> : null}
                </span>
                <p className="whitespace-pre-line [overflow-wrap:anywhere]">{c.texto}</p>
              </li>
            ))}
          </ul>
        )}
        {!cerrada ? <NuevoComentario id={orden.id} puedeInterno={coordina('ordenes.ver')} /> : null}
      </Seccion>

      <Seccion id="historial" titulo={textos.titulos.historial}>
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
              {h.motivo ? <p className="[overflow-wrap:anywhere]">{h.motivo}</p> : null}
            </li>
          ))}
        </ol>
      </Seccion>
    </div>
  );
}
