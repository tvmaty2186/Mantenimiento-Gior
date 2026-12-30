import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/componentes/Enlace';
import { FileText, QrCode } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, VerFirma, textos } from '@gior/ui';
import { repositorio, type MovimientoHerramienta } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_HERRAMIENTA, TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { AvisoFoto, FotoFicha } from '@/componentes/foto/FotoFicha';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';
import { aEntradaFechaHora, diaConAnio, diaDe, fechaHora } from '@/lib/fechas';
import { CambiarEstado, DevolverHerramienta, EntregarHerramienta, ExtenderPrestamo, FormularioHerramienta, MoverHerramienta } from '../Formularios';
import { ConfirmarEntrega, RechazarEntrega } from '../../entregas/RecibirEntrega';

export const metadata: Metadata = { title: 'Herramienta' };

const TIPO_MOVIMIENTO: Record<MovimientoHerramienta['tipo'], string> = {
  entrega: 'Entrega',
  recepcion: 'Recibida y firmada',
  rechazo: 'No la recibió',
  devolucion: 'Devolución',
  firma_devolucion: 'Devolución firmada',
  objecion_devolucion: 'No está de acuerdo con la devolución',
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
  searchParams: Promise<{ guardada?: string; entregada?: string; devuelta?: string; extendido?: string; estado?: string; movida?: string; confirmada?: string; rechazada?: string; foto?: string }>;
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
  const aviso = q.entregada
    ? textos.mensajes.herramientaEntregada
    : q.devuelta === 'firma'
      ? textos.mensajes.devolucionParaFirmar
    : q.devuelta
      ? textos.mensajes.herramientaDevuelta
      : q.extendido
        ? textos.mensajes.prestamoExtendido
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

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap gap-3">
        <BotonEnlace href={`/admin/herramientas/etiquetas?id=${h.id}`} variante="secundario" icono={<QrCode className="size-5" />}>
          {textos.botones.imprimirEtiqueta}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={`${h.codigo} · ${h.nombre}`}
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            {vencido ? <Insignia tono="peligro">{textos.estados.prestamoVencido}</Insignia> : null}
            {faltaFirma ? <Insignia tono="alerta">{textos.estados.porConfirmar}</Insignia> : null}
            <Insignia tono={e.tono}>{e.texto}</Insignia>
          </div>
        }
      />
      {aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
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

        <HistorialPlegable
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

      {administra && h.estado === 'disponible' ? (
        <section aria-labelledby="entregar" className="hoja flex flex-col gap-4 p-5">
          <h2 id="entregar" className="text-xl font-semibold">{textos.titulos.entregarHerramienta}</h2>
          <EntregarHerramienta
            id={h.id}
            venceSugerido={aEntradaFechaHora(new Date(ahora + h.plazoDias * 86_400_000).toISOString())}
            tecnicos={tecnicos.map((x) => ({ id: x.id, nombre: x.nombre }))}
          />
        </section>
      ) : null}
      {administra && t ? (
        <section aria-labelledby="devolucion" className="hoja flex flex-col gap-4 p-5">
          <h2 id="devolucion" className="text-xl font-semibold">{textos.titulos.devolucionHerramienta}</h2>
          <DevolverHerramienta id={h.id} asignacionId={t.asignacionId} confirmada={t.confirmada} />
        </section>
      ) : null}
      {administra && t?.vence ? (
        <section aria-labelledby="extender" className="hoja flex flex-col gap-4 p-5">
          <h2 id="extender" className="text-xl font-semibold">{textos.titulos.extenderPrestamo}</h2>
          <ExtenderPrestamo
            id={h.id}
            asignacionId={t.asignacionId}
            venceSugerido={aEntradaFechaHora(new Date(Math.max(ahora, new Date(t.vence).getTime()) + h.plazoDias * 86_400_000).toISOString())}
          />
        </section>
      ) : null}
      {administra && !t && lugares.length > 0 ? (
        <section aria-labelledby="lugar" className="hoja flex flex-col gap-4 p-5">
          <h2 id="lugar" className="text-xl font-semibold">{textos.titulos.moverHerramienta}</h2>
          <MoverHerramienta id={h.id} version={h.version} lugares={lugares} />
        </section>
      ) : null}
      {administra && !t ? (
        <section aria-labelledby="estado" className="hoja flex flex-col gap-4 p-5">
          <h2 id="estado" className="text-xl font-semibold">{textos.titulos.estadoHerramienta}</h2>
          <p className="text-sm text-texto-2">{textos.ayudas.estadoHerramienta}</p>
          <CambiarEstado id={h.id} version={h.version} actual={h.estado} />
        </section>
      ) : null}
      {administra ? (
        <section aria-labelledby="datos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="datos" className="text-xl font-semibold">{textos.titulos.datosHerramienta}</h2>
          <FormularioHerramienta herramienta={h} lugares={[]} />
        </section>
      ) : null}
    </div>
  );
}
