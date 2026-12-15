import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { CalendarClock, ClipboardPlus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Insignia, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_RESPUESTA_AUDITORIA, TIPO_AUDITORIA } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { TablaAuditorias } from './TablaAuditorias';
import { ConfirmarPrestamo } from './ConfirmarPrestamo';

export const metadata: Metadata = { title: 'Auditorías' };

const CLAVE_PREFERENCIAS = 'tabla:auditorias';

/** Auditorías de herramientas (ADR 041): el pañol las manda y revisa; el técnico responde las suyas. */
export default async function PaginaAuditorias() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(['herramientas.ver', 'herramientas.auditar', 'herramientas.administrar'] as const).some((p) => puede(permisos, p))) notFound();
  const audita = puede(permisos, 'herramientas.auditar');
  const gestiona = audita || puede(permisos, 'herramientas.administrar');
  const repo = await repositorio();
  const [auditorias, mias, prestamos, preferencias] = await Promise.all([
    gestiona ? repo.auditorias(empresa.id) : Promise.resolve([]),
    repo.misAuditorias(empresa.id),
    repo.prestamosPorConfirmar(empresa.id),
    gestiona ? repo.preferencia(CLAVE_PREFERENCIAS, empresa.id) : Promise.resolve(null),
  ]);
  const ahora = Date.now();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.auditorias}
        ayuda={gestiona ? textos.ayudas.auditorias : textos.ayudas.responderAuditoria}
        acciones={
          gestiona ? (
            <div className="flex flex-wrap gap-2">
              <BotonEnlace href="/admin/auditorias/programadas" variante="secundario" icono={<CalendarClock className="size-5" />}>
                {textos.botones.verProgramadas}
              </BotonEnlace>
              {audita ? (
                <BotonEnlace href="/admin/auditorias/nueva" icono={<ClipboardPlus className="size-5" />}>
                  {textos.botones.nuevaAuditoria}
                </BotonEnlace>
              ) : null}
            </div>
          ) : undefined
        }
      />

      {prestamos.length > 0 ? (
        <section aria-labelledby="prestamos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="prestamos" className="text-xl font-semibold">{textos.titulos.prestamosPorConfirmar}</h2>
          <p className="text-sm text-texto-2">{textos.ayudas.prestamosPorConfirmar}</p>
          <ul className="flex flex-col divide-y divide-borde">
            {prestamos.map((p) => (
              <li key={p.itemId} className="flex flex-wrap items-center gap-4 py-3 first:pt-0 last:pb-0">
                {p.fotoId ? (
                  // eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la ruta de archivos.
                  <img src={`/admin/archivos/${encodeURIComponent(p.fotoId)}`} alt={p.descripcion} className="size-20 rounded border border-borde object-cover" />
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-semibold [overflow-wrap:anywhere]">{p.descripcion}</span>
                  <span className="text-sm text-texto-2">
                    {textos.etiquetas.prestadaPor}: {p.deNombre}
                  </span>
                </div>
                <ConfirmarPrestamo itemId={p.itemId} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {mias.length > 0 || !gestiona ? (
        <section aria-labelledby="mias" className="hoja flex flex-col gap-4 p-5">
          <h2 id="mias" className="text-xl font-semibold">{textos.titulos.misAuditorias}</h2>
          {mias.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinMisAuditorias}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {mias.map((r) => {
                const vencida = r.estado === 'pendiente' && new Date(r.venceEn).getTime() <= ahora;
                const e = ESTADO_RESPUESTA_AUDITORIA[r.estado];
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 flex-col gap-1">
                      <Link href={`/admin/auditorias/respuesta/${encodeURIComponent(r.id)}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                        {TIPO_AUDITORIA[r.tipo]}
                        {r.mensaje ? ` · ${r.mensaje}` : ''}
                      </Link>
                      <span className="flex flex-wrap gap-x-3 text-sm text-texto-2">
                        <span>
                          {textos.etiquetas.venceEn}: <span className="numeros">{fechaHora(r.venceEn)}</span>
                        </span>
                        {r.observados > 0 ? (
                          <span>
                            {textos.estados.itemObservado}: <span className="numeros">{r.observados}</span>
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {vencida ? <Insignia tono="peligro">{textos.estados.audVencida}</Insignia> : null}
                      <Insignia tono={e.tono}>{e.texto}</Insignia>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {gestiona ? (
        auditorias.length === 0 ? (
          <p className="hoja p-5 text-texto-2">{textos.mensajes.sinAuditorias}</p>
        ) : (
          <>
            {mias.length > 0 || prestamos.length > 0 ? <h2 className="text-xl font-semibold">{textos.titulos.auditorias}</h2> : null}
            <TablaAuditorias
              auditorias={auditorias}
              ahora={ahora}
              preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
              clavePreferencias={CLAVE_PREFERENCIAS}
            />
          </>
        )
      ) : null}
    </div>
  );
}
