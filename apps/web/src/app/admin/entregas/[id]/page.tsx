import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, VerFirma, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { CATEGORIA_ARTICULO, cantidadConUnidad, codigoEntrega, estadoDeEntrega } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { FormularioEntrega } from '../FormularioEntrega';
import { CancelarEntrega, ConfirmarEntrega, RecibirEntrega, RechazarEntrega } from '../RecibirEntrega';

export const metadata: Metadata = { title: 'Entrega' };

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export default async function PaginaEntrega({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; guardado?: string; entregada?: string; enMano?: string; confirmada?: string; rechazada?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa) notFound();
  const { id } = await params;
  const { creado, guardado, entregada, enMano, confirmada, rechazada } = await searchParams;
  const repo = await repositorio();
  const entrega = await repo.entrega(empresa.id, id);
  if (!entrega) notFound();
  const registra = puede(permisos, 'entregas.registrar');
  const pendiente = entrega.estado === 'pendiente';
  const enManoPendiente = pendiente && entrega.modo === 'en_mano';
  // En mano: solo el técnico de la entrega la confirma con su firma (ADR 083).
  const esMia = entrega.tecnicoId === sesion.usuarioId;
  const estadoVista = estadoDeEntrega(entrega);
  const [tecnicos, sitios, articulos] =
    registra && pendiente && entrega.modo === 'retiro'
      ? await Promise.all([repo.tecnicosDetalle(empresa.id), repo.sitios(empresa.id), repo.articulos(empresa.id)])
      : [[], [], []];

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/entregas" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={`${codigoEntrega(entrega.numero)} · ${entrega.tecnicoNombre}`}
        acciones={
          <>
            <Insignia tono={estadoVista.tono}>{estadoVista.texto}</Insignia>
            {entrega.recepcion ? (
              <BotonEnlace href={`/admin/entregas/${entrega.id}/comprobante`} variante="secundario" icono={<FileText className="size-5" />}>
                {textos.botones.comprobantePdf}
              </BotonEnlace>
            ) : null}
          </>
        }
      />
      {creado ? <Alerta tono="exito">{textos.mensajes.entregaGuardada}</Alerta> : null}
      {guardado ? <Alerta tono="exito">{textos.mensajes.entregaActualizada}</Alerta> : null}
      {entregada ? <Alerta tono="exito">{textos.mensajes.entregaRegistrada}</Alerta> : null}
      {enMano ? <Alerta tono="exito">{textos.mensajes.entregaEnMano}</Alerta> : null}
      {confirmada ? <Alerta tono="exito">{textos.mensajes.entregaConfirmada}</Alerta> : null}
      {rechazada ? <Alerta tono="exito">{textos.mensajes.entregaRechazada}</Alerta> : null}
      {enManoPendiente && !esMia && !enMano ? <Alerta tono="info">{textos.mensajes.esperandoConfirmacion}</Alerta> : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="datos-entrega" className="hoja flex flex-col gap-4 p-5">
          <h2 id="datos-entrega" className="text-xl font-semibold">{textos.titulos.queSeEntrega}</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta={textos.etiquetas.tecnico}>{entrega.tecnicoNombre}</Dato>
            {entrega.modo === 'en_mano' ? (
              <Dato etiqueta={textos.etiquetas.comoSeEntrega}>{textos.etiquetas.enMano}</Dato>
            ) : (
              <Dato etiqueta={textos.etiquetas.retiraEn}>{entrega.sitioNombre}</Dato>
            )}
            <Dato etiqueta={textos.etiquetas.creada}>
              {fechaHora(entrega.creadoEn)} · {entrega.creadoPorNombre}
            </Dato>
            {entrega.modo === 'retiro' ? (
              <Dato etiqueta={textos.etiquetas.avisoLlegada}>
                {entrega.avisadoCercaEn ? fechaHora(entrega.avisadoCercaEn) : textos.estados.noAvisado}
              </Dato>
            ) : null}
            {entrega.nota ? <Dato etiqueta={textos.etiquetas.nota}>{entrega.nota}</Dato> : null}
            {entrega.motivoCancelacion ? <Dato etiqueta={textos.etiquetas.motivo}>{entrega.motivoCancelacion}</Dato> : null}
          </dl>
          <ul className="flex flex-col divide-y divide-borde">
            {entrega.items.map((i, n) => (
              <li key={n} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <span className="numeros font-semibold">{cantidadConUnidad(i.cantidad, i.unidad)}</span>
                <span className="min-w-0 flex-1 basis-40">
                  {i.codigo ? `${i.codigo} · ` : ''}
                  {i.nombre}
                </span>
                <Insignia tono="neutro">{CATEGORIA_ARTICULO[i.categoria]}</Insignia>
              </li>
            ))}
          </ul>
        </section>

        {entrega.recepcion ? (
          <section aria-labelledby="recepcion" className="hoja flex flex-col gap-4 p-5">
            <h2 id="recepcion" className="text-xl font-semibold">{textos.titulos.recepcion}</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dato etiqueta={textos.etiquetas.recibio}>{entrega.recepcion.nombreRecibe}</Dato>
              <Dato etiqueta={textos.etiquetas.entregadaPor}>{entrega.recepcion.entregadoPorNombre}</Dato>
              <Dato etiqueta={textos.etiquetas.fecha}>{fechaHora(entrega.recepcion.horaServidor)}</Dato>
            </dl>
            {entrega.recepcion.firma ? (
              <VerFirma trazos={entrega.recepcion.firma} etiqueta={`${textos.etiquetas.firma}: ${entrega.recepcion.nombreRecibe}`} />
            ) : (
              <p className="text-texto-2">{textos.etiquetas.firmaEscrita}</p>
            )}
            <p className="numeros break-all text-sm text-texto-2">SHA-256: {entrega.recepcion.hash}</p>
          </section>
        ) : enManoPendiente && esMia ? (
          <section aria-labelledby="confirmar" className="hoja flex flex-col gap-4 p-5">
            <h2 id="confirmar" className="text-xl font-semibold">{textos.titulos.confirmarEntrega}</h2>
            <ConfirmarEntrega id={entrega.id} />
          </section>
        ) : registra && pendiente && entrega.modo === 'retiro' ? (
          <section aria-labelledby="recibir" className="hoja flex flex-col gap-4 p-5">
            <h2 id="recibir" className="text-xl font-semibold">{textos.botones.registrarEntrega}</h2>
            <RecibirEntrega id={entrega.id} nombreTecnico={entrega.tecnicoNombre} />
          </section>
        ) : null}
      </div>

      {enManoPendiente && esMia ? (
        <details className="hoja p-5">
          <summary className="cursor-pointer text-xl font-semibold">{textos.botones.noLoRecibi}</summary>
          <div className="mt-4">
            <RechazarEntrega id={entrega.id} />
          </div>
        </details>
      ) : null}

      {registra && pendiente ? (
        <>
          {entrega.modo === 'retiro' ? (
          <details className="hoja p-5">
            <summary className="cursor-pointer text-xl font-semibold">{textos.botones.editar}</summary>
            <div className="mt-4">
              <FormularioEntrega
                entrega={entrega}
                tecnicos={tecnicos.map((t) => ({ id: t.id, nombre: t.nombre }))}
                sitios={sitios.filter((s) => s.activo).map((s) => ({ id: s.id, nombre: s.nombre }))}
                puedeCrearSitio={puede(permisos, 'configuracion.administrar')}
                articulos={articulos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre, codigo: a.codigo, unidad: a.unidad }))}
              />
            </div>
          </details>
          ) : null}
          <details className="hoja p-5">
            <summary className="cursor-pointer text-xl font-semibold">{textos.botones.cancelarEntrega}</summary>
            <div className="mt-4">
              <CancelarEntrega id={entrega.id} version={entrega.version} />
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
