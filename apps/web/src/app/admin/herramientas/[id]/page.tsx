import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/componentes/Enlace';
import { CalendarPlus, FileText, MapPin, PackageCheck, Pencil, QrCode, RefreshCw, Undo2 } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, VerFirma, textos } from '@gior/ui';
import { repositorio, type MovimientoHerramienta } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_HERRAMIENTA, TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { AvisoFoto, FotoFicha } from '@/componentes/foto/FotoFicha';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';
import { PanelAcciones, type AccionPanel } from '@/componentes/PanelAcciones';
import { aEntradaFechaHora, diaConAnio, diaDe, fechaHora } from '@/lib/fechas';
import { ESTADO_DEVOLUCION } from '@/componentes/estados';
import { CambiarEstado, DeshacerDevolucion, DevolverHerramienta, EntregarHerramienta, ExtenderPrestamo, FormularioHerramienta, MoverHerramienta, PedidoMasDias } from '../Formularios';
import { ConfirmarEntrega, RechazarEntrega } from '../../entregas/RecibirEntrega';

export const metadata: Metadata = { title: 'Herramienta' };

const TIPO_MOVIMIENTO: Record<MovimientoHerramienta['tipo'], string> = {
  entrega: 'Entrega',
  recepcion: 'Recibida y firmada',
  rechazo: 'No la recibió',
  devolucion: 'Devolución',
  firma_devolucion: 'Devolución firmada',
  objecion_devolucion: 'No está de acuerdo con la devolución',
  devolucion_anulada: 'Devolución deshecha',
  extension: 'Préstamo extendido',
  estado: 'Cambio de estado',
  traslado: 'Cambio de lugar',
};

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export default async function PaginaHerramienta({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ guardada?: string; entregada?: string; devuelta?: string; como?: string; deshecha?: string; extendido?: string; negado?: string; estado?: string; movida?: string; confirmada?: string; rechazada?: string; foto?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const repo = await repositorio();
  const h = await repo.herramienta(empresa.id, id);
  if (!h) notFound();
  const administra = puede(permisos, 'herramientas.administrar');
  const [tecnicos, depositos] = await Promise.all([
    administra && h.estado === 'disponible' ? repo.tecnicosDetalle(empresa.id) : Promise.resolve([]),
    administra && !h.tenencia ? repo.depositos(empresa.id) : Promise.resolve([]),
  ]);
  const lugares = depositos
    .filter((d) => d.activo && d.tipo !== 'movil_tecnico' && d.id !== h.depositoId)
    .map((d) => ({ id: d.id, nombre: d.nombre }));
  const ahora = Date.now();
  const t = h.tenencia;
  const faltaFirma = !!t && !t.confirmada;
  const esMia = t?.tecnicoId === sesion.usuarioId;
  const vencido = !!t?.vence && new Date(t.vence).getTime() <= ahora;
  const e = ESTADO_HERRAMIENTA[h.estado];
  const deshacible = h.devolucionDeshacible;
  const como = deshacible ? ESTADO_DEVOLUCION[deshacible.como] : '';
  const aviso = q.entregada
    ? textos.mensajes.herramientaEntregada
    : q.deshecha && t
      ? textos.oficina.devolucionDeshecha.replace('{quien}', t.tecnicoNombre)
    : q.devuelta === 'firmada'
      ? textos.oficina.devolucionFirmadaAqui
    : q.devuelta === 'firma'
      ? textos.mensajes.devolucionParaFirmar
    : q.devuelta
      ? textos.mensajes.herramientaDevuelta
      : q.extendido
        ? textos.mensajes.prestamoExtendido
        : q.negado
          ? textos.oficina.masDiasNegado
        : q.estado
          ? textos.mensajes.estadoHerrCambiado
          : q.movida
            ? textos.mensajes.herramientaMovida
          : q.confirmada
            ? textos.mensajes.entregaConfirmada
          : q.rechazada
            ? textos.mensajes.entregaRechazada
          : q.guardada
            ? textos.mensajes.herramientaGuardada
            : null;


  const aud = h.ultimaAuditoria;
  const avisoAuditoria = aud?.situacion === 'perdida' ? 'Perdida' : aud?.estado === 'danada' ? 'Dañada' : aud?.estado === 'incompleta' ? 'Incompleta' : null;
  const acciones: AccionPanel[] = [];
  if (administra && t) {
    acciones.push({
      id: 'devolver', titulo: textos.titulos.devolucionHerramienta, icono: <Undo2 className="size-5" aria-hidden />,
      contenido: <DevolverHerramienta id={h.id} asignacionId={t.asignacionId} confirmada={t.confirmada} avisoAuditoria={avisoAuditoria} />,
    });
  }
  if (administra && h.estado === 'disponible') {
    acciones.push({
      id: 'entregar', titulo: textos.titulos.entregarHerramienta, icono: <PackageCheck className="size-5" aria-hidden />,
      contenido: (
        <EntregarHerramienta
          id={h.id}
          venceSugerido={aEntradaFechaHora(new Date(ahora + h.plazoDias * 86_400_000).toISOString())}
          tecnicos={tecnicos.map((x) => ({ id: x.id, nombre: x.nombre }))}
        />
      ),
    });
  }
  if (administra && t?.vence) {
    acciones.push({
      id: 'extender', titulo: textos.titulos.extenderPrestamo, icono: <CalendarPlus className="size-5" aria-hidden />,
      contenido: (
        <ExtenderPrestamo
          id={h.id}
          asignacionId={t.asignacionId}
          venceSugerido={aEntradaFechaHora(new Date(Math.max(ahora, new Date(t.vence).getTime()) + h.plazoDias * 86_400_000).toISOString())}
        />
      ),
    });
  }
  if (administra && !t && lugares.length > 0) {
    acciones.push({
      id: 'lugar', titulo: textos.titulos.moverHerramienta, icono: <MapPin className="size-5" aria-hidden />,
      contenido: <MoverHerramienta id={h.id} version={h.version} lugares={lugares} />,
    });
  }
  if (administra && !t) {
    acciones.push({
      id: 'estado', titulo: textos.titulos.estadoHerramienta, icono: <RefreshCw className="size-5" aria-hidden />,
      contenido: (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-texto-2">{textos.ayudas.estadoHerramienta}</p>
          <CambiarEstado id={h.id} version={h.version} actual={h.estado} />
        </div>
      ),
    });
  }
  if (administra) {
    acciones.push({ id: 'datos', titulo: textos.oficina.editarDatos, icono: <Pencil className="size-5" aria-hidden />, contenido: <FormularioHerramienta herramienta={h} lugares={[]} /> });
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Título a la izquierda y acciones de la página a la derecha, en el mismo renglón (ADR 184). */}
      <Encabezado
        titulo={`${h.codigo} · ${h.nombre}`}
        ayuda={
          <span className="flex flex-wrap items-center gap-2">
            {vencido ? <Insignia tono="peligro">{textos.estados.prestamoVencido}</Insignia> : null}
            {faltaFirma ? <Insignia tono="alerta">{textos.estados.porConfirmar}</Insignia> : null}
            <Insignia tono={e.tono}>{e.texto}</Insignia>
          </span>
        }
        acciones={
          <>
            {administra && h.estado === 'disponible' ? (
              <BotonEnlace href={`/admin/herramientas/entregar?h=${encodeURIComponent(h.id)}`} variante="secundario" icono={<PackageCheck className="size-5" />}>
                {textos.oficina.botonMostrador}
              </BotonEnlace>
            ) : null}
            <BotonEnlace href={`/admin/herramientas/etiquetas?id=${h.id}`} variante="secundario" icono={<QrCode className="size-5" />}>
              {textos.botones.imprimirEtiqueta}
            </BotonEnlace>
          </>
        }
      />
      {q.devuelta && deshacible ? (
        <Alerta tono="exito">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>
              {textos.oficina.devueltaDeshacer.replace('{como}', como)}
              {q.devuelta === 'firma' ? ` ${textos.mensajes.devolucionParaFirmar}` : ''}
            </span>
            {administra ? <DeshacerDevolucion id={h.id} asignacionId={deshacible.asignacionId} /> : null}
          </div>
        </Alerta>
      ) : aviso ? (
        <Alerta tono="exito">{aviso}</Alerta>
      ) : null}
      {!q.devuelta && deshacible && administra ? (
        <div className="hoja flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-semibold">{textos.oficina.ultimaDevolucion.replace('{como}', como).replace('{quien}', deshacible.tecnicoNombre)}</p>
            <p className="text-sm text-texto-2">{textos.oficina.deshacerAyuda}</p>
          </div>
          <DeshacerDevolucion id={h.id} asignacionId={deshacible.asignacionId} />
        </div>
      ) : null}
      {t?.pide && administra ? (
        <PedidoMasDias
          id={h.id}
          asignacionId={t.asignacionId}
          titulo={textos.oficina.pideMasDias.replace('{quien}', t.tecnicoNombre).replace('{dia}', diaConAnio(diaDe(new Date(t.pide.hasta))))}
          motivo={t.pide.motivo}
        />
      ) : null}
      {t?.pide && !administra ? <Alerta tono="info">{textos.oficina.esperandoMasDias.replace('{dia}', diaConAnio(diaDe(new Date(t.pide.hasta))))}</Alerta> : null}
      <AvisoFoto valor={q.foto} />
      {faltaFirma && !esMia && !q.entregada ? <Alerta tono="info">{textos.mensajes.esperandoConfirmacion}</Alerta> : null}

      {faltaFirma && esMia ? (
        <>
          <section aria-labelledby="confirmar" className="hoja flex flex-col gap-4 p-5">
            <h2 id="confirmar" className="text-xl font-semibold">{textos.titulos.confirmarEntrega}</h2>
            <ConfirmarEntrega id={t.asignacionId} herramientaId={h.id} />
          </section>
          <details className="hoja p-5">
            <summary className="cursor-pointer text-xl font-semibold">{textos.botones.noLoRecibi}</summary>
            <div className="mt-4">
              <RechazarEntrega id={t.asignacionId} herramientaId={h.id} />
            </div>
          </details>
        </>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section aria-labelledby="tenencia" className="hoja flex flex-col gap-4 p-5">
          <h2 id="tenencia" className="text-xl font-semibold">{textos.etiquetas.dondeEsta}</h2>
          {t ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dato etiqueta={textos.etiquetas.tecnico}>{t.tecnicoNombre}</Dato>
              <Dato etiqueta={textos.etiquetas.tipoEntregaHerr}>{TIPO_ENTREGA_HERRAMIENTA[t.modalidad]}</Dato>
              <Dato etiqueta={textos.etiquetas.desde}>
                <span className="numeros">{fechaHora(t.desde)}</span>
              </Dato>
              {t.vence ? (
                <Dato etiqueta={textos.etiquetas.devolverAntes}>
                  <span className={vencido ? 'numeros font-semibold text-peligro' : 'numeros'}>{fechaHora(t.vence)}</span>
                </Dato>
              ) : null}
              {t.motivo ? <Dato etiqueta={textos.etiquetas.motivo}>{t.motivo}</Dato> : null}
            </dl>
          ) : (
            <p>{h.depositoNombre ?? textos.estados.sinLugar}</p>
          )}
          <dl className="grid gap-4 border-t border-borde pt-4 sm:grid-cols-2">
            <Dato etiqueta={textos.etiquetas.lugarHerramienta}>{h.depositoNombre ?? textos.estados.sinLugar}</Dato>
            {h.marca ? <Dato etiqueta={textos.etiquetas.marca}>{h.marca}</Dato> : null}
            {h.nroSerie ? (
              <Dato etiqueta={textos.etiquetas.nroSerie}>
                <span className="numeros">{h.nroSerie}</span>
              </Dato>
            ) : null}
            {h.notas ? <Dato etiqueta={textos.etiquetas.notas}>{h.notas}</Dato> : null}
          </dl>
        </section>

        <FotoFicha
          entidad="herramienta"
          id={h.id}
          nombre={h.nombre}
          fotoId={h.fotoId}
          origen={
            h.fotoOrigen
              ? (h.fotoOrigen.auditoria ? textos.etiquetas.fotoDeAuditoria : textos.etiquetas.fotoCargada).replace('{f}', diaConAnio(diaDe(h.fotoOrigen.fecha)))
              : undefined
          }
          ayuda={textos.ayudas.fotoHerramienta}
          administra={administra}
        />
      </div>

      {acciones.length > 0 ? <PanelAcciones titulo={textos.oficina.queHacer} acciones={acciones} /> : null}

      <HistorialPlegable
        abiertoAlInicio
        titulo={textos.titulos.historial}
        cantidad={h.historial.length}
        resumen={h.historial.some((m) => m.esperaFirma) ? <Insignia tono="info">{textos.estados.faltaLaFirma}</Insignia> : null}
      >
        {h.historial.length === 0 ? <p className="text-texto-2">{textos.mensajes.sinMovimientos}</p> : null}
        <ol className="flex flex-col divide-y divide-borde">
          {h.historial.map((m, n) => (
            <li key={n} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">{TIPO_MOVIMIENTO[m.tipo]}</span>
                <Insignia tono={ESTADO_HERRAMIENTA[m.estado].tono}>{ESTADO_HERRAMIENTA[m.estado].texto}</Insignia>
                {m.esperaFirma ? <Insignia tono="info">{textos.estados.faltaLaFirma}</Insignia> : null}
                <span className="numeros text-sm text-texto-2">{fechaHora(m.horaServidor)}</span>
              </div>
              <p className="text-sm text-texto-2">
                {[m.tecnicoNombre, m.usuarioNombre ? `${textos.etiquetas.registradoPor}: ${m.usuarioNombre}` : null].filter(Boolean).join(' · ')}
              </p>
              {m.tipo === 'traslado' && m.depositoNombre ? (
                <p className="text-sm">
                  {textos.etiquetas.lugarHerramienta}: {m.depositoNombre}
                </p>
              ) : null}
              {m.venceEn ? (
                <p className="text-sm">
                  {textos.etiquetas.devolverAntes}: <span className="numeros">{fechaHora(m.venceEn)}</span>
                </p>
              ) : null}
              {m.comentario ? <p className="[overflow-wrap:anywhere]">{m.comentario}</p> : null}
              {m.firma ? (
                <VerFirma trazos={m.firma} etiqueta={`${textos.etiquetas.firma}: ${m.nombreFirma ?? ''}`} />
              ) : m.firmaEscrita ? (
                <p className="text-sm text-texto-2">
                  {textos.etiquetas.firmaEscrita}: {m.nombreFirma}
                </p>
              ) : null}
              {m.nombreFirma ? <p className="numeros break-all text-xs text-texto-2">SHA-256: {m.hash}</p> : null}
              {m.nombreFirma ? (
                <p>
                  <Link
                    href={`/admin/herramientas/${h.id}/comprobante/${m.hash}`}
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-marca underline underline-offset-4"
                  >
                    <FileText className="size-5" aria-hidden />
                    {textos.botones.comprobantePdf}
                  </Link>
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </HistorialPlegable>
    </div>
  );
}
