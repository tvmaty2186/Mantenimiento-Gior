import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonImprimir } from '@/componentes/BotonImprimir';
import { FichaConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { RespuestasFormulario } from '@/componentes/formularios/RespuestasFormulario';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { archivosSueltos } from '@/lib/informe-ot';

export const metadata: Metadata = { title: 'Informe de trabajo' };

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3 break-inside-avoid-page border-t border-borde pt-4">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-sm text-texto-2">{etiqueta}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/**
 * Informe de la OT para mandar al cliente (ADR 045): se imprime o se guarda como PDF desde el navegador.
 * Sin comentarios internos. Lo ve quien ve la OT.
 */
export default async function PaginaInformeOrden({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const orden = await repo.orden(empresa.id, id);
  if (!orden) notFound();
  const [historial, formularios, conformidades, todos] = await Promise.all([
    repo.historialOrden(empresa.id, id),
    repo.formulariosOrden(empresa.id, id),
    repo.conformidades(empresa.id, id),
    repo.archivos(empresa.id, 'orden', id),
  ]);
  const enviados = formularios.filter((f) => f.respuesta?.estado === 'enviada');
  // Cada foto y cada firma, una sola vez: acá va lo que no está en las respuestas (ADR 158).
  const archivos = archivosSueltos(todos, enviados);
  const fotos = archivos.filter((a) => a.tipoMime.startsWith('image/'));
  const otros = archivos.filter((a) => !a.tipoMime.startsWith('image/'));
  const conformidad = conformidades[0] ?? null;
  const estado = ESTADO_ORDEN[orden.estado];

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <BotonImprimir />
        <p className="text-sm text-texto-2">{textos.ayudas.informeTrabajo}</p>
      </div>

      <article className="hoja flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-4">
            {empresa.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo de la empresa (ADR 040)
              <img src={empresa.logoUrl} alt={`${textos.titulos.logoEmpresa}: ${empresa.nombre}`} className="h-14 w-auto max-w-40 object-contain" />
            ) : null}
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-semibold [overflow-wrap:anywhere]">{empresa.nombre}</p>
              <h1 className="text-2xl font-semibold">{textos.titulos.informeTrabajo}</h1>
            </div>
          </div>
          <p className="numeros text-sm text-texto-2">
            {textos.etiquetas.emitidoEl} {fechaHora(new Date().toISOString())}
          </p>
        </header>

        <div className="flex flex-col gap-2">
          <p className="text-xl font-semibold [overflow-wrap:anywhere]">
            {codigoOrden(orden.numero)} · {orden.titulo}
          </p>
          <p className="flex flex-wrap items-center gap-2">
            <Insignia tono={estado.tono}>{estado.texto}</Insignia>
            <Insignia tono={PRIORIDAD_ORDEN[orden.prioridad].tono}>{PRIORIDAD_ORDEN[orden.prioridad].texto}</Insignia>
          </p>
        </div>

        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta={textos.etiquetas.local}>{orden.localNombre}</Dato>
          <Dato etiqueta={textos.etiquetas.tipoOrden}>{orden.tipo === 'preventiva' ? textos.estados.otPreventiva : textos.estados.otCorrectiva}</Dato>
          <Dato etiqueta={textos.etiquetas.especialidad}>{orden.areaNombre ?? '—'}</Dato>
          <Dato etiqueta={textos.etiquetas.tecnicos}>{orden.asignados.map((a) => a.nombre).join(', ') || '—'}</Dato>
          {orden.proveedor ? <Dato etiqueta={textos.proveedores.seccion}>{orden.proveedor}</Dato> : null}
          <Dato etiqueta={textos.etiquetas.creada}>{fechaHora(orden.creadoEn) || '—'}</Dato>
          <Dato etiqueta={textos.etiquetas.iniciada}>{fechaHora(orden.iniciadaEn) || '—'}</Dato>
          <Dato etiqueta={textos.etiquetas.finalizada}>{fechaHora(orden.finalizadaEn) || '—'}</Dato>
          <Dato etiqueta={textos.estados.validada}>{fechaHora(orden.validadaEn) || '—'}</Dato>
        </dl>
        {orden.descripcion ? (
          <Bloque titulo={textos.etiquetas.descripcion}>
            <p className="whitespace-pre-line [overflow-wrap:anywhere]">{orden.descripcion}</p>
          </Bloque>
        ) : null}

        {orden.equipos.length > 0 ? (
          <Bloque titulo={textos.titulos.equiposOrden}>
            <ul className="flex flex-col gap-1">
              {orden.equipos.map((e) => (
                <li key={e.id} className="[overflow-wrap:anywhere]">
                  {e.codigo} · {e.nombre}
                </li>
              ))}
            </ul>
          </Bloque>
        ) : null}

        {enviados.map((f) => (
          <Bloque key={f.id} titulo={f.nombre}>
            <p className="text-sm text-texto-2">
              {f.respuesta?.enviadaPor ?? ''}
              {f.respuesta?.enviadaEn ? ` · ${fechaHora(f.respuesta.enviadaEn)}` : ''}
            </p>
            <RespuestasFormulario definicion={f.definicion} valores={f.respuesta!.valores} camposNoConformes={f.respuesta!.camposNoConformes} soloRespondidas />
          </Bloque>
        ))}

        {archivos.length > 0 ? (
          <Bloque titulo={textos.titulos.fotosArchivos}>
            {fotos.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3">
                {fotos.map((a) => (
                  <li key={a.id} className="flex break-inside-avoid flex-col gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la ruta de archivos. */}
                    <img src={`/admin/archivos/${encodeURIComponent(a.id)}`} alt={a.nombre} className="aspect-[4/3] w-full rounded border border-borde object-cover" />
                    <span className="numeros text-xs text-texto-2">
                      {fechaHora(a.creadoEn)}
                      {a.subidoPorNombre ? ` · ${a.subidoPorNombre}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {otros.length > 0 ? (
              <p className="[overflow-wrap:anywhere]">
                <span className="font-semibold">{textos.etiquetas.otrosArchivos}:</span> {otros.map((a) => a.nombre).join(', ')}
              </p>
            ) : null}
          </Bloque>
        ) : null}

        {conformidad ? (
          <Bloque titulo={textos.titulos.conformidad}>
            <FichaConformidad c={conformidad} />
          </Bloque>
        ) : null}

        <Bloque titulo={textos.titulos.historial}>
          <ol className="flex flex-col gap-1 text-sm">
            {historial.map((h) => (
              <li key={h.id} className="[overflow-wrap:anywhere]">
                <span className="numeros">{fechaHora(h.fecha)}</span> · {ESTADO_ORDEN[h.a].texto}
                {h.por ? ` · ${h.por}` : ''}
                {h.motivo ? ` · ${h.motivo}` : ''}
              </li>
            ))}
          </ol>
        </Bloque>
      </article>
    </div>
  );
}
