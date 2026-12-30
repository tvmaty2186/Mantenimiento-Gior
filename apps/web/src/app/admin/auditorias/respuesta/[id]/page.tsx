import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio, type ItemAuditoria } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import {
  CONFIRMACION_PRESTAMO,
  ESTADO_HERR_AUDITADA,
  ESTADO_RESPUESTA_AUDITORIA,
  SITUACION_AUDITADA,
  TIPO_AUDITORIA,
  TIPO_ENTREGA_HERRAMIENTA,
} from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { AceptarLasBien, AgregarItem, EnviarAuditoria, ItemRespuesta, RevisarItem } from './Componentes';

export const metadata: Metadata = { title: 'Auditoría de herramientas' };

function Foto({ id, etiqueta }: { id: string | null; etiqueta: string }) {
  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="text-sm font-semibold text-texto-2">{etiqueta}</figcaption>
      {id ? (
        <a href={`/admin/archivos/${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la ruta de archivos. */}
          <img src={`/admin/archivos/${encodeURIComponent(id)}`} alt={etiqueta} className="h-40 w-full rounded border border-borde bg-superficie-2 object-contain" />
        </a>
      ) : (
        <p className="flex h-40 items-center justify-center rounded border border-dashed border-borde text-texto-2">{textos.estados.sinFoto}</p>
      )}
    </figure>
  );
}

function Insignias({ i }: { i: ItemAuditoria }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {i.esNueva ? <Insignia tono="info">{textos.estados.herrNueva}</Insignia> : null}
      {i.situacion ? (
        <Insignia tono={SITUACION_AUDITADA[i.situacion].tono}>{SITUACION_AUDITADA[i.situacion].texto}</Insignia>
      ) : (
        <Insignia tono="alerta">{textos.estados.sinCompletar}</Insignia>
      )}
      {/* Si se perdió, no tiene sentido decir cómo está (revisión con usuario inexperto). */}
      {i.estado && i.situacion && i.situacion !== 'perdida' ? <Insignia tono={ESTADO_HERR_AUDITADA[i.estado].tono}>{ESTADO_HERR_AUDITADA[i.estado].texto}</Insignia> : null}
      {i.revision === 'aceptada' ? <Insignia tono="exito">{textos.estados.itemAceptado}</Insignia> : null}
      {i.revision === 'observada' ? <Insignia tono="peligro">{textos.estados.itemObservado}</Insignia> : null}
    </div>
  );
}

/** Respuesta de un técnico: él la completa herramienta por herramienta; el pañol la revisa (ADR 041). */
export default async function PaginaRespuesta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ enviada?: string }> }) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const repo = await repositorio();
  const r = await repo.respuestaAuditoria(empresa.id, id);
  if (!r) notFound();
  const esMia = r.tecnicoId === sesion.usuarioId;
  const editable = esMia && r.estado === 'pendiente';
  const revisa = !esMia && r.estado !== 'pendiente' && puede(permisos, 'herramientas.administrar');
  const gestiona = puede(permisos, 'herramientas.auditar') || puede(permisos, 'herramientas.administrar');
  const tecnicos = editable ? (await repo.tecnicosAuditoria(empresa.id)).filter((t) => t.id !== r.tecnicoId) : [];
  const vencida = r.estado === 'pendiente' && Date.now() >= new Date(r.venceEn).getTime();
  const e = ESTADO_RESPUESTA_AUDITORIA[r.estado];
  const faltan = r.items.filter((i) => !i.situacion).length;

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={`${textos.titulos.respuestaAuditoria} · ${TIPO_AUDITORIA[r.tipo]}`}
        ayuda={editable ? textos.ayudas.responderAuditoria : revisa ? textos.ayudas.revisarAuditoria : undefined}
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            {vencida ? <Insignia tono="peligro">{textos.estados.audVencida}</Insignia> : null}
            <Insignia tono={e.tono}>{e.texto}</Insignia>
          </div>
        }
      />
      {q.enviada ? <Alerta tono="exito">{textos.mensajes.auditoriaEnviada}</Alerta> : null}
      {editable && vencida ? <Alerta tono="alerta">{textos.mensajes.auditoriaVencidaAviso}</Alerta> : null}
      {esMia && r.estado === 'enviada' && !q.enviada ? <Alerta tono="info">{textos.mensajes.auditoriaYaEnviada}</Alerta> : null}
      {esMia && r.estado === 'revisada' ? <Alerta tono="info">{textos.mensajes.auditoriaRevisadaAviso}</Alerta> : null}

      <dl className="hoja grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.tecnico}</dt>
          <dd className="[overflow-wrap:anywhere]">{r.tecnicoNombre}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.venceEn}</dt>
          <dd className={vencida ? 'numeros font-semibold text-peligro' : 'numeros'}>{fechaHora(r.venceEn)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.enviadaEl}</dt>
          <dd className="numeros">{r.enviadaEn ? fechaHora(r.enviadaEn) : '—'}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.ubicacionEnvio}</dt>
          <dd>
            {r.lat !== null && r.lng !== null ? (
              <a
                href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=17/${r.lat}/${r.lng}`}
                target="_blank"
                rel="noreferrer"
                className="numeros inline-flex min-h-11 items-center text-marca underline underline-offset-4 sm:min-h-0"
              >
                {/* Sin coordenadas crudas (ADR 184): el enlace al mapa y cuánto puede errar. */}
                {r.precisionM !== null ? textos.oficina.verEnMapaPrecision.replace('{m}', String(Math.round(r.precisionM))) : textos.oficina.verEnMapa}
              </a>
            ) : r.estado === 'pendiente' ? (
              '—'
            ) : (
              <Insignia tono="alerta">{textos.estados.sinUbicacionAud}</Insignia>
            )}
          </dd>
        </div>
        {r.mensaje ? (
          <div className="flex flex-col gap-0.5 sm:col-span-2 xl:col-span-4">
            <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.mensaje}</dt>
            <dd className="[overflow-wrap:anywhere]">{r.mensaje}</dd>
          </div>
        ) : null}
      </dl>

      {r.items.length === 0 ? <p className="hoja p-5 text-texto-2">{textos.mensajes.sinItemsAuditoria}</p> : null}
      {revisa ? (
        <AceptarLasBien
          respuestaId={r.id}
          items={r.items
            .filter(
              (i) =>
                i.revision === null &&
                i.estado === 'bien' &&
                (i.situacion === 'la_tengo' || (i.situacion === 'prestada' && i.confirmacionPrestamo === 'confirmada')),
            )
            .map((i) => ({ id: i.id, version: i.version }))}
        />
      ) : null}
      {r.items.map((i) => (
        <section key={i.id} id={`item-${i.id}`} aria-label={i.descripcion} className="hoja flex scroll-mt-20 flex-col gap-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">
                {i.herramientaId && gestiona ? (
                  <Link href={`/admin/herramientas/${encodeURIComponent(i.herramientaId)}`} className="inline-flex min-h-11 items-center text-marca underline underline-offset-4 sm:min-h-0">
                    {i.descripcion}
                  </Link>
                ) : (
                  i.descripcion
                )}
              </h2>
              {i.modalidad ? <span className="text-sm text-texto-2">{TIPO_ENTREGA_HERRAMIENTA[i.modalidad]}</span> : null}
            </div>
            <Insignias i={i} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Foto id={i.fotoAnteriorId} etiqueta={textos.etiquetas.fotoAnterior} />
            <Foto id={i.fotoId} etiqueta={textos.etiquetas.fotoNueva} />
          </div>
          {i.situacion === 'prestada' ? (
            <p className="flex flex-wrap items-center gap-2">
              <span>
                {textos.etiquetas.prestadaA}: <span className="font-semibold">{i.prestadaANombre ?? '—'}</span>
              </span>
              {i.confirmacionPrestamo ? (
                <Insignia tono={CONFIRMACION_PRESTAMO[i.confirmacionPrestamo].tono}>{CONFIRMACION_PRESTAMO[i.confirmacionPrestamo].texto}</Insignia>
              ) : null}
            </p>
          ) : null}
          {i.respondidoEn ? (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-texto-2">
              <span className="numeros">{fechaHora(i.respondidoEn)}</span>
              {i.lat !== null && i.lng !== null ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lng}#map=17/${i.lat}/${i.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center text-marca underline underline-offset-4 sm:min-h-0"
                >
                  {textos.oficina.verEnMapa}
                </a>
              ) : null}
            </p>
          ) : null}
          {i.notaRevision ? (
            <p className="[overflow-wrap:anywhere]">
              <span className="font-semibold">{textos.etiquetas.notaRevision}:</span> {i.notaRevision}
            </p>
          ) : null}
          {editable ? <ItemRespuesta respuestaId={r.id} item={i} tecnicos={tecnicos} /> : null}
          {revisa ? <RevisarItem respuestaId={r.id} item={i} /> : null}
        </section>
      ))}

      {editable ? (
        <>
          <section aria-labelledby="otra" className="hoja flex flex-col gap-4 p-5">
            <h2 id="otra" className="text-xl font-semibold">{textos.titulos.otraHerramienta}</h2>
            <p className="text-sm text-texto-2">{textos.ayudas.otraHerramienta}</p>
            <AgregarItem respuestaId={r.id} />
          </section>
          <section aria-labelledby="enviar" className="hoja flex flex-col gap-4 p-5">
            <h2 id="enviar" className="text-xl font-semibold">{textos.titulos.enviarAuditoria}</h2>
            {faltan > 0 ? <Alerta tono="alerta">{textos.mensajes.faltanCompletar}</Alerta> : null}
            <EnviarAuditoria respuestaId={r.id} />
          </section>
        </>
      ) : null}
    </div>
  );
}
